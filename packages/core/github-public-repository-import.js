import { parseNote } from "./parse.js";
import { parseGitHubRepositoryInput } from "./parse-github-repository-input.js";
import { parseRepositoryManifest, isPathWithinNoteDirectories } from "./parse-manifest.js";

const API = "https://api.github.com";
const FILE_BATCH_SIZE = 8;

function encodePath(path) {
  return path.split("/").map(segment => encodeURIComponent(segment)).join("/");
}

function repositoryNoteKey(owner, repository, path) {
  return owner.toLowerCase() + "/" + repository.toLowerCase() + ":" + path;
}

function canonicalizeNoteUrl(value) {
  let url;
  try {
    url = new URL(value);
  } catch {
    return null;
  }

  const parts = url.pathname.split("/").filter(Boolean);
  let owner;
  let repository;
  let notePath;

  if (url.hostname.toLowerCase() === "github.com" &&
      parts.length >= 5 && parts[2] === "blob") {
    [owner, repository] = parts;
    notePath = parts.slice(4).join("/");
  } else if (url.hostname.toLowerCase() === "raw.githubusercontent.com" &&
      parts.length >= 4) {
    [owner, repository] = parts;
    notePath = parts.slice(3).join("/");
  } else {
    return null;
  }

  try {
    notePath = decodeURIComponent(notePath);
  } catch {
    return null;
  }

  if (!owner || !repository || !/\.(md|markdown)$/i.test(notePath)) {
    return null;
  }

  return repositoryNoteKey(owner, repository, notePath);
}

function resolveMarkdownTarget(value, record) {
  const destination = value.replace(/&amp;/g, "&");

  const absoluteTarget = canonicalizeNoteUrl(destination);
  if (absoluteTarget) return { url: destination, targetKey: absoluteTarget };

  if (/^[a-z][a-z0-9+.-]*:/i.test(destination) ||
      destination.startsWith("//") || destination.startsWith("#")) {
    return null;
  }

  let targetPath;
  try {
    const basePath = "https://local/" + record.path;
    targetPath = decodeURIComponent(new URL(destination, basePath).pathname.slice(1));
  } catch {
    return null;
  }

  if (!/\.(md|markdown)$/i.test(targetPath)) return null;

  return {
    url: "https://github.com/" + record.owner + "/" + record.repository +
      "/blob/" + encodeURIComponent(record.branch) + "/" + encodePath(targetPath),
    targetKey: repositoryNoteKey(record.owner, record.repository, targetPath)
  };
}

function extractMarkdownLinks(markdown, record) {
  const links = [];
  const pattern = /\[[^\]]*\]\(([^)\s]+)\)/g;

  for (const match of markdown.matchAll(pattern)) {
    const resolved = resolveMarkdownTarget(match[1], record);
    if (resolved) links.push(resolved);
  }

  return links;
}

function makeGraph(records) {
  const nodes = [];
  const pendingEdges = [];

  for (const record of records) {
    let parsed;
    try {
      parsed = parseNote(record.markdown);
    } catch {
      continue; // one broken file must not abort the whole import
    }
    if (String(parsed.metadata.status ?? "").toLowerCase() === "draft") continue;
    const id = repositoryNoteKey(record.owner, record.repository, record.path);
    const encodedBranch = encodeURIComponent(record.branch);
    const encodedFilePath = encodePath(record.path);

    nodes.push({
      id,
      metadata: {
        ...parsed.metadata,
        title: typeof parsed.metadata.title === "string" && parsed.metadata.title.trim()
          ? parsed.metadata.title
          : record.path.split("/").at(-1).replace(/\.(md|markdown)$/i, "")
      },
      body: parsed.body,
      source: {
        owner: record.owner,
        repository: record.repository,
        branch: record.branch,
        path: record.path
      },
      repository: record.owner + "/" + record.repository,
      noteUrl: "https://github.com/" + record.owner + "/" + record.repository +
        "/blob/" + encodedBranch + "/" + encodedFilePath,
      rawUrl: "https://raw.githubusercontent.com/" + record.owner + "/" +
        record.repository + "/" + encodedBranch + "/" + encodedFilePath
    });

    const declared = (Array.isArray(parsed.metadata.links) ? parsed.metadata.links : [])
      .flatMap(value => {
        const resolved = typeof value === "string" ? resolveMarkdownTarget(value, record) : null;
        return resolved ? [resolved] : [];
      });
    const bodyLinks = extractMarkdownLinks(parsed.body, record);
    const inBody = new Set(bodyLinks.map(link => link.targetKey));
    const extra = new Map(declared
      .filter(link => !inBody.has(link.targetKey))
      .map(link => [link.targetKey, link]));

    for (const link of [...bodyLinks, ...extra.values()]) {
      pendingEdges.push({
        source: id,
        targetKey: link.targetKey,
        targetTitle: link.targetKey.split(":").at(-1).split("/").at(-1),
        targetUrl: link.url
      });
    }
  }

  const ids = new Set(nodes.map(node => node.id));
  const edges = pendingEdges.map(edge => {
    const target = ids.has(edge.targetKey) ? edge.targetKey : null;
    return {
      source: edge.source,
      target,
      targetTitle: edge.targetTitle,
      targetUrl: edge.targetUrl,
      resolved: target !== null
    };
  });

  return { schemaVersion: 1, nodes, edges };
}

/**
 * Read the Note files of one public repository. A .atp-rhizome.yml manifest
 * limits which folders are read; without one, all Markdown files are read.
 */
async function readRepository(repositoryUrl, fetchImpl) {
  if (typeof fetchImpl !== "function") {
    throw new TypeError("fetchImpl must be a function");
  }

  const parsedInput = parseGitHubRepositoryInput(repositoryUrl);
  const baseUrl = API + "/repos/" + encodeURIComponent(parsedInput.owner) +
    "/" + encodeURIComponent(parsedInput.repository);
  const headers = { Accept: "application/vnd.github+json" };

  const repositoryResponse = await fetchImpl(baseUrl, { headers });
  if (repositoryResponse.status === 404) {
    throw new Error("Repository not found or not publicly accessible");
  }
  if (repositoryResponse.status === 403) {
    throw new Error("GitHub API rate limit reached or access was denied");
  }
  if (!repositoryResponse.ok) {
    throw new Error("Unable to verify repository (HTTP " + repositoryResponse.status + ")");
  }

  const repositoryData = await repositoryResponse.json();
  if (repositoryData.private !== false) {
    throw new Error("Only public GitHub repositories can be imported");
  }
  if (typeof repositoryData.default_branch !== "string" ||
      !repositoryData.default_branch) {
    throw new Error("Repository default branch is unavailable");
  }

  const branch = repositoryData.default_branch;
  const treeResponse = await fetchImpl(
    baseUrl + "/git/trees/" + encodeURIComponent(branch) + "?recursive=1",
    { headers }
  );
  if (!treeResponse.ok) {
    throw new Error("Unable to read repository files (HTTP " + treeResponse.status + ")");
  }

  const treeData = await treeResponse.json();
  if (treeData.truncated === true) {
    throw new Error("Repository is too large to read completely in one import");
  }
  if (!Array.isArray(treeData.tree)) {
    throw new Error("GitHub returned an invalid repository file tree");
  }

  let notePaths = null;
  if (treeData.tree.some(file => file.path === ".atp-rhizome.yml")) {
    const response = await fetchImpl("https://raw.githubusercontent.com/" +
      encodeURIComponent(parsedInput.owner) + "/" +
      encodeURIComponent(parsedInput.repository) + "/" +
      encodeURIComponent(branch) + "/.atp-rhizome.yml");
    if (!response.ok) throw new Error("Unable to read .atp-rhizome.yml");
    const manifest = parseRepositoryManifest(await response.text());
    if (!manifest.valid) throw new Error("Invalid .atp-rhizome.yml: " + manifest.errors.join("; "));
    notePaths = manifest.notePaths;
  }

  const markdownFiles = treeData.tree.filter(file =>
    file.type === "blob" &&
    typeof file.path === "string" &&
    /\.(md|markdown)$/i.test(file.path) &&
    (!notePaths || isPathWithinNoteDirectories(file.path, notePaths))
  );

  const records = [];
  for (let start = 0; start < markdownFiles.length; start += FILE_BATCH_SIZE) {
    const batch = markdownFiles.slice(start, start + FILE_BATCH_SIZE);
    const contents = await Promise.all(batch.map(async file => {
      const rawUrl = "https://raw.githubusercontent.com/" +
        encodeURIComponent(parsedInput.owner) + "/" +
        encodeURIComponent(parsedInput.repository) + "/" +
        encodeURIComponent(branch) + "/" + encodePath(file.path);
      const response = await fetchImpl(rawUrl);
      if (!response.ok) {
        throw new Error("Unable to read Markdown file " + file.path +
          " (HTTP " + response.status + ")");
      }

      return {
        owner: parsedInput.owner,
        repository: parsedInput.repository,
        branch,
        path: file.path,
        markdown: await response.text()
      };
    }));
    records.push(...contents);
  }

  return { repository: parsedInput.fullName, branch, records };
}

/**
 * Import the Notes of one public GitHub repository.
 * The operation is read-only and uses unauthenticated GitHub endpoints.
 */
export async function importPublicGitHubRepository({ repositoryUrl, fetchImpl = fetch }) {
  if (typeof fetchImpl !== "function") {
    throw new TypeError("fetchImpl must be a function");
  }
  const { repository, branch, records } = await readRepository(repositoryUrl, fetchImpl);
  return { repository, branch, graph: makeGraph(records) };
}

/**
 * Combine several repositories into one graph, so links between them resolve.
 * A repository that cannot be read is reported and does not stop the others.
 */
export async function importPublicRepositories({
  repositories,
  fetchImpl = (...args) => fetch(...args)
}) {
  const imported = [];
  const failed = [];
  const records = [];
  const seen = new Set();

  for (const value of repositories) {
    try {
      const key = parseGitHubRepositoryInput(value).fullName.toLowerCase();
      if (seen.has(key)) continue;
      seen.add(key);
      const result = await readRepository(value, fetchImpl);
      imported.push(result.repository);
      records.push(...result.records);
    } catch (error) {
      failed.push({ repository: value, message: error.message });
    }
  }
  return { imported, failed, graph: makeGraph(records) };
}
