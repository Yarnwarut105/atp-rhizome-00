/**
 * Read and write Notes in one participant-owned public repository, directly
 * from the browser. The token stays in memory and is only sent to GitHub.
 */
import { parseGitHubRepositoryInput } from "./parse-github-repository-input.js";
import { parseRepositoryManifest, isPathWithinNoteDirectories } from "./parse-manifest.js";

const MANIFEST = ".atp-rhizome.yml";
const DEFAULT_MANIFEST = "version: 1\nnote_paths:\n  - notes/\n";
const encodePath = path => path.split("/").map(encodeURIComponent).join("/");

export function encodeContent(text) {
  return btoa(Array.from(new TextEncoder().encode(text), byte => String.fromCharCode(byte)).join(""));
}

export function decodeContent(base64) {
  const binary = atob(base64.replace(/\s/g, ""));
  return new TextDecoder().decode(Uint8Array.from(binary, char => char.charCodeAt(0)));
}

export function createNotesClient({ repository, token, fetchImpl = (...args) => fetch(...args) }) {
  const { owner, repository: name } = parseGitHubRepositoryInput(repository);
  const base = "https://api.github.com/repos/" + encodeURIComponent(owner) + "/" + encodeURIComponent(name);
  let branch;

  async function request(path, { method = "GET", body, allowMissing = false } = {}) {
    const response = await fetchImpl(base + path, {
      method,
      cache: "no-store",
      headers: { Accept: "application/vnd.github+json", Authorization: "Bearer " + token },
      ...(body ? { body: JSON.stringify(body) } : {})
    });
    if (response.status === 404 && allowMissing) return null;
    if (!response.ok) {
      const messages = {
        401: "Invalid or expired token",
        403: "Token lacks permission (needs Contents: Read and write), or GitHub rate limit reached",
        404: "Repository or file not found, or the token cannot access it",
        409: "The file changed elsewhere. Reload the Note before saving.",
        422: "GitHub rejected the change. Reload the Note and try again."
      };
      throw new Error(messages[response.status] ?? "GitHub returned HTTP " + response.status);
    }
    return response.json();
  }

  const contents = path => "/contents/" + encodePath(path);
  const readFile = async (path, options) => {
    const file = await request(contents(path) + "?ref=" + encodeURIComponent(branch), options);
    return file && { text: decodeContent(file.content), sha: file.sha };
  };

  function writeFile(path, text, sha, message) {
    return request(contents(path), {
      method: "PUT",
      body: { message, content: encodeContent(text), branch, ...(sha ? { sha } : {}) }
    });
  }

  /** Verify the repository, create the manifest if absent, and list Notes. */
  async function open() {
    const info = await request("");
    if (info.private !== false) throw new Error("The repository must be public");
    branch = info.default_branch;

    const manifestFile = await readFile(MANIFEST, { allowMissing: true });
    if (!manifestFile) await writeFile(MANIFEST, DEFAULT_MANIFEST, null, "Join ATP Rhizome");
    const manifest = parseRepositoryManifest(manifestFile?.text ?? DEFAULT_MANIFEST);
    if (!manifest.valid) throw new Error(MANIFEST + " is invalid: " + manifest.errors.join("; "));

    const tree = await request("/git/trees/" + encodeURIComponent(branch) + "?recursive=1");
    if (tree.truncated) throw new Error("The repository is too large");

    return {
      repository: owner + "/" + name,
      owner,
      directory: manifest.notePaths[0],
      hasTopic: Array.isArray(info.topics) && info.topics.includes("atp-rhizome"),
      paths: tree.tree
        .filter(file => file.type === "blob" && /\.(md|markdown)$/i.test(file.path) &&
          isPathWithinNoteDirectories(file.path, manifest.notePaths))
        .map(file => file.path)
    };
  }

  return {
    open,
    read: path => readFile(path),
    /** Pass the sha from read() to update; omit it to create. */
    async save(path, text, sha) {
      const result = await writeFile(path, text, sha, (sha ? "Update" : "Add") + " Note " + path);
      return { sha: result.content.sha };
    },
    remove: (path, sha) => request(contents(path), {
      method: "DELETE",
      body: { message: "Delete Note " + path, sha, branch }
    }),
    noteUrl: path => "https://github.com/" + owner + "/" + name + "/blob/" +
      encodeURIComponent(branch) + "/" + encodePath(path)
  };
}
