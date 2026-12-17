import {
  getUserSession,
  getUserAccessToken,
  getUserInstallationId
} from "../integrations/github/user-session-store.js";
import { getGitHubAppPublicConfig } from "../integrations/github/github-app.js";
import { userCanAccessInstallation } from "../integrations/github/installation.js";

const CREATE_REPOSITORY_PATH = "/api/repositories";
const ONBOARD_INSPECT_PATH = "/api/repositories/onboard/inspect";
const ONBOARD_CONFIRM_PATH = "/api/repositories/onboard";

function isSafeNoteDirectory(path) {
  if (typeof path !== "string" || !path.trim()) return false;
  const trimmed = path.trim();
  const value = trimmed.endsWith("/") ? trimmed.slice(0, -1) : trimmed;
  const parts = value.split("/");
  const hasControlOrBackslash = [...value].some(character => character.charCodeAt(0) < 32 || character.charCodeAt(0) === 92);
  return !value.startsWith("/") && !hasControlOrBackslash &&
    parts.every(part => part && part !== "." && part !== ".." && part.toLowerCase() !== ".git" && /^[A-Za-z0-9._ -]+$/.test(part)) &&
    value.toLowerCase() !== ".atp-rhizome.yml";
}

function isMarkdownPath(path) {
  const lower = path.toLowerCase();
  return lower.endsWith(".md") || lower.endsWith(".markdown");
}

async function getOwnedPublicRepository(accessToken, username, name) {
  if (!isValidRepositoryName(name)) return null;
  const { response, result } = await githubRequest(
    `${GITHUB_API}/repos/${encodeURIComponent(username)}/${encodeURIComponent(name)}`,
    accessToken, "GET"
  );
  if (!response.ok || !result || result.private !== false ||
      result.owner?.login?.toLowerCase() !== username.toLowerCase()) return null;
  return result;
}

async function handleInspectOnboarding(req, res) {
  const sessionId = getCookie(req, USER_COOKIE);
  const session = getUserSession(sessionId);
  const accessToken = getUserAccessToken(sessionId);
  if (!session || !accessToken) {
    sendJson(res, 401, { error: { code: "AUTHENTICATION_REQUIRED", message: "Please connect your GitHub account first" } });
    return true;
  }
  let body;
  try { body = await readJsonBody(req); }
  catch { sendJson(res, 400, { error: { code: "INVALID_REQUEST_BODY", message: "A valid JSON body is required" } }); return true; }

  try {
    const repository = await getOwnedPublicRepository(accessToken, session.user.username, body.name);
    if (!repository) {
      sendJson(res, 404, { error: { code: "REPOSITORY_NOT_AVAILABLE", message: "ไม่พบ Public Repository ที่คุณเป็นเจ้าของ" } });
      return true;
    }
    const manifestUrl = `${GITHUB_API}/repos/${encodeURIComponent(session.user.username)}/${encodeURIComponent(repository.name)}/contents/.atp-rhizome.yml`;
    const manifest = await githubRequest(manifestUrl, accessToken, "GET");
    if (manifest.response.ok) {
      sendJson(res, 409, { error: { code: "MANIFEST_ALREADY_EXISTS", message: "Repository นี้มี .atp-rhizome.yml อยู่แล้ว" } });
      return true;
    }
    if (manifest.response.status !== 404) throw new Error("Unable to check repository manifest");

    const treeUrl = `${GITHUB_API}/repos/${encodeURIComponent(session.user.username)}/${encodeURIComponent(repository.name)}/git/trees/${encodeURIComponent(repository.default_branch)}?recursive=1`;
    const treeResult = await githubRequest(treeUrl, accessToken, "GET");
    if (!treeResult.response.ok || treeResult.result?.truncated) throw new Error("Unable to inspect repository tree");
    const entries = treeResult.result.tree ?? [];
    const directories = new Set();
    for (const entry of entries) {
      if (entry.type !== "blob" || typeof entry.path !== "string" || !/\\.(md|markdown)$/i.test(entry.path)) continue;
      const parts = entry.path.split("/");
      for (let i = 1; i < parts.length; i += 1) directories.add(parts.slice(0, i).join("/"));
    }
    const candidates = [...directories].sort().map(path => ({
      path,
      markdownFiles: entries.filter(entry => entry.type === "blob" &&
        typeof entry.path === "string" && entry.path.startsWith(path + "/") &&
        /\\.(md|markdown)$/i.test(entry.path)).length
    })).filter(item => item.markdownFiles > 0);
    sendJson(res, 200, {
      repository: { name: repository.name, fullName: repository.full_name, url: repository.html_url, defaultBranch: repository.default_branch },
      directories: candidates
    });
  } catch {
    sendJson(res, 502, { error: { code: "REPOSITORY_INSPECTION_FAILED", message: "ไม่สามารถตรวจสอบโครงสร้าง Repository ได้ในขณะนี้" } });
  }
  return true;
}

async function handleConfirmOnboarding(req, res) {
  if (!validateRequestOrigin(req)) {
    sendJson(res, 403, { error: { code: "CSRF_VALIDATION_FAILED", message: "Request origin is not allowed" } });
    return true;
  }
  const sessionId = getCookie(req, USER_COOKIE);
  const session = getUserSession(sessionId);
  const accessToken = getUserAccessToken(sessionId);
  if (!session || !accessToken) {
    sendJson(res, 401, { error: { code: "AUTHENTICATION_REQUIRED", message: "Please connect your GitHub account first" } });
    return true;
  }
  let body;
  try { body = await readJsonBody(req); }
  catch { sendJson(res, 400, { error: { code: "INVALID_REQUEST_BODY", message: "A valid JSON body is required" } }); return true; }

  const paths = body.notePaths;
  if (body.confirm !== true || !Array.isArray(paths) || paths.length === 0 ||
      paths.length > 30 || paths.some(path => !isSafeNoteDirectory(path)) ||
      new Set(paths).size !== paths.length) {
    sendJson(res, 400, { error: { code: "INVALID_ONBOARDING_SELECTION", message: "กรุณาเลือกโฟลเดอร์ Note และยืนยันการเปลี่ยนแปลง" } });
    return true;
  }

  try {
    const repository = await getOwnedPublicRepository(accessToken, session.user.username, body.name);
    if (!repository) {
      sendJson(res, 404, { error: { code: "REPOSITORY_NOT_AVAILABLE", message: "ไม่พบ Public Repository ที่คุณเป็นเจ้าของ" } });
      return true;
    }
    const base = `${GITHUB_API}/repos/${encodeURIComponent(session.user.username)}/${encodeURIComponent(repository.name)}`;
    const manifestCheck = await githubRequest(base + "/contents/.atp-rhizome.yml", accessToken, "GET");
    if (manifestCheck.response.status !== 404) {
      sendJson(res, 409, { error: { code: "MANIFEST_STATE_CHANGED", message: "Manifest มีอยู่แล้วหรือไม่สามารถตรวจสอบได้ กรุณาตรวจสอบ Repository ใหม่" } });
      return true;
    }
    const treeCheck = await githubRequest(base + "/git/trees/" + encodeURIComponent(repository.default_branch) + "?recursive=1", accessToken, "GET");
    if (!treeCheck.response.ok || treeCheck.result?.truncated) throw new Error("Unable to verify selected directories");
    const entries = treeCheck.result.tree ?? [];
    for (const path of paths) {
      const hasMarkdown = entries.some(entry => entry.type === "blob" &&
        typeof entry.path === "string" && entry.path.startsWith((path.endsWith("/") ? path.slice(0, -1) : path) + "/") &&
        /\\.(md|markdown)$/i.test(entry.path));
      if (!hasMarkdown) {
        sendJson(res, 400, { error: { code: "NOTE_DIRECTORY_CHANGED", message: `ไม่พบไฟล์ Markdown ในโฟลเดอร์ ${path}` } });
        return true;
      }
    }

    const normalized = paths.map(path => path.trim().endsWith("/") ? path.trim().slice(0, -1) : path.trim());
    const sorted = [...normalized].sort();
    for (let i = 0; i < sorted.length; i += 1) {
      if (sorted.some((other, j) => j !== i && other.startsWith(sorted[i] + "/"))) {
        sendJson(res, 400, { error: { code: "OVERLAPPING_NOTE_PATHS", message: "ไม่สามารถเลือกโฟลเดอร์ที่ซ้อนทับกันได้" } });
        return true;
      }
    }

    const manifestText = "version: 1\nnote_paths:\n" + normalized.map(path => "  - " + (/[\s:#]/.test(path) ? JSON.stringify(path + "/") : path + "/") + "\n").join("");
    const contentResult = await githubRequest(base + "/contents/.atp-rhizome.yml", accessToken, "PUT", {
      message: "Join ATP Rhizome: declare Note directories",
      content: Buffer.from(manifestText, "utf8").toString("base64"),
      branch: repository.default_branch
    });
    if (!contentResult.response.ok) {
      const error = new Error("Unable to create repository manifest");
      error.status = contentResult.response.status;
      throw error;
    }

    const topicUrl = base + "/topics";
    const currentTopics = await githubRequest(topicUrl, accessToken, "GET");
    if (!currentTopics.response.ok || !Array.isArray(currentTopics.result?.names)) {
      throw new Error("Unable to read existing repository topics");
    }
    const topicResult = await githubRequest(topicUrl, accessToken, "PUT", {
      names: [...new Set([...currentTopics.result.names, "atp-rhizome"])]
    });
    sendJson(res, topicResult.response.ok ? 200 : 207, {
      status: topicResult.response.ok ? "repository_onboarded" : "manifest_created_topic_failed",
      repository: { fullName: repository.full_name, url: repository.html_url },
      manifestCreated: true,
      topicConfigured: topicResult.response.ok,
      warning: topicResult.response.ok ? null : "Manifest ถูกสร้างแล้ว แต่เพิ่ม Topic ไม่สำเร็จ กรุณาเพิ่ม atp-rhizome ใน Repository Settings"
    });
  } catch (error) {
    sendJson(res, error.status === 403 ? 403 : 502, {
      error: {
        code: error.status === 403 ? "GITHUB_WRITE_PERMISSION_REQUIRED" : "REPOSITORY_ONBOARDING_FAILED",
        message: error.status === 403
          ? "GitHub ไม่อนุญาตให้เขียนไฟล์หรือ Topic กรุณาอนุญาตสิทธิ์ public repository write แล้วเข้าสู่ระบบใหม่"
          : "ไม่สามารถเพิ่ม Repository เข้าร่วมได้ กรุณาตรวจสอบสิทธิ์และลองอีกครั้ง"
      }
    });
  }
  return true;
}

const USER_COOKIE = "atp_session";
const GITHUB_API = "https://api.github.com";
const API_VERSION = "2022-11-28";
const TEMPLATE_OWNER =
  process.env.GITHUB_TEMPLATE_OWNER || "Yarnwarut105";
const TEMPLATE_REPOSITORY =
  process.env.GITHUB_TEMPLATE_REPOSITORY || "atp-rhizome-template";
const MAX_BODY_BYTES = 4096;

function getCookie(req, name) {
  const cookies = (req.headers.cookie ?? "").split(";");
  const cookie = cookies.map(item => item.trim())
    .find(item => item.startsWith(`${name}=`));
  return cookie ? cookie.slice(name.length + 1) : null;
}

function sendJson(res, statusCode, body) {
  res.writeHead(statusCode, {
    "Content-Type": "application/json; charset=utf-8",
    "Cache-Control": "no-store"
  });
  res.end(JSON.stringify(body));
}

function validateRequestOrigin(req) {
  const allowedOrigin = process.env.APP_ORIGIN;
  const receivedOrigin = req.headers.origin;
  if (!allowedOrigin || !receivedOrigin) return false;

  try {
    const configured = new URL(allowedOrigin);
    const received = new URL(receivedOrigin);
    return configured.origin === allowedOrigin &&
      received.origin === receivedOrigin &&
      configured.origin === received.origin;
  } catch {
    return false;
  }
}

async function readJsonBody(req) {
  const chunks = [];
  let size = 0;

  for await (const chunk of req) {
    size += chunk.length;
    if (size > MAX_BODY_BYTES) {
      const error = new Error("Request body is too large");
      error.code = "BODY_TOO_LARGE";
      throw error;
    }
    chunks.push(chunk);
  }

  let body;
  try {
    body = JSON.parse(Buffer.concat(chunks).toString("utf8"));
  } catch {
    const error = new Error("Request body must be valid JSON");
    error.code = "INVALID_JSON";
    throw error;
  }

  if (!body || typeof body !== "object" || Array.isArray(body)) {
    const error = new Error("Request body must be a JSON object");
    error.code = "INVALID_JSON";
    throw error;
  }
  return body;
}

function isValidRepositoryName(name) {
  return typeof name === "string" &&
    name.length >= 1 &&
    name.length <= 100 &&
    /^[A-Za-z0-9_.-]+$/.test(name) &&
    name !== "." &&
    name !== "..";
}

async function githubRequest(url, accessToken, method, body) {
  const response = await fetch(url, {
    method,
    headers: {
      Accept: "application/vnd.github+json",
      Authorization: `Bearer ${accessToken}`,
      "X-GitHub-Api-Version": API_VERSION,
      "Content-Type": "application/json"
    },
    body: JSON.stringify(body)
  });

  let result = null;
  try {
    result = await response.json();
  } catch {
    // The caller handles an empty or invalid GitHub response.
  }
  return { response, result };
}

async function createParticipantRepository(accessToken, username, name) {
  const templateUrl =
    `${GITHUB_API}/repos/${TEMPLATE_OWNER}/${TEMPLATE_REPOSITORY}/generate`;

  const { response, result } = await githubRequest(
    templateUrl,
    accessToken,
    "POST",
    {
      owner: username,
      name,
      description: "My personal Notes space on ATP Rhizome",
      include_all_branches: false,
      private: false
    }
  );

  if (!response.ok) {
    const error = new Error("GitHub could not create the repository");
    error.status = response.status;
    throw error;
  }

  if (
    !result ||
    !result.owner ||
    typeof result.owner.login !== "string" ||
    result.owner.login.toLowerCase() !== username.toLowerCase() ||
    result.name !== name ||
    result.private !== false ||
    typeof result.html_url !== "string"
  ) {
    const error = new Error("GitHub returned an unexpected repository");
    error.code = "UNVERIFIED_REPOSITORY";
    throw error;
  }

  const topicUrl =
    `${GITHUB_API}/repos/${encodeURIComponent(result.owner.login)}/${encodeURIComponent(result.name)}/topics`;

  const topicResult = await githubRequest(
    topicUrl,
    accessToken,
    "PUT",
    { names: ["atp-rhizome"] }
  );

  return {
    repository: {
      name: result.name,
      fullName: result.full_name || `${result.owner.login}/${result.name}`,
      url: result.html_url,
      visibility: "public"
    },
    topicConfigured: topicResult.response.ok
  };
}


async function listParticipantRepositories(accessToken, username) {
  const repositories = [];
  const perPage = 100;
  let page = 1;

  while (page <= 10) {
    const url = new URL(
      `${GITHUB_API}/users/${encodeURIComponent(username)}/repos`
    );
    url.searchParams.set("type", "owner");
    url.searchParams.set("sort", "updated");
    url.searchParams.set("per_page", String(perPage));
    url.searchParams.set("page", String(page));

    const response = await fetch(url, {
      method: "GET",
      headers: {
        Accept: "application/vnd.github+json",
        Authorization: `Bearer ${accessToken}`,
        "X-GitHub-Api-Version": API_VERSION
      }
    });

    if (!response.ok) {
      throw new Error("Unable to retrieve GitHub repositories");
    }

    const result = await response.json();
    if (!Array.isArray(result)) {
      throw new Error("Invalid GitHub repositories response");
    }

    for (const repository of result) {
      if (
        repository &&
        repository.private === false &&
        Array.isArray(repository.topics) &&
        repository.topics.includes("atp-rhizome") &&
        typeof repository.name === "string" &&
        typeof repository.full_name === "string" &&
        typeof repository.html_url === "string"
      ) {
        repositories.push({
          name: repository.name,
          fullName: repository.full_name,
          url: repository.html_url,
          description: typeof repository.description === "string"
            ? repository.description
            : "",
          updatedAt: typeof repository.updated_at === "string"
            ? repository.updated_at
            : null,
          defaultBranch: typeof repository.default_branch === "string"
            ? repository.default_branch
            : "main"
        });
      }
    }

    if (result.length < perPage) break;
    page += 1;
  }

  return repositories;
}

async function handleListRepositories(req, res) {
  const sessionId = getCookie(req, USER_COOKIE);
  const session = getUserSession(sessionId);
  const accessToken = getUserAccessToken(sessionId);

  if (!session || !accessToken) {
    sendJson(res, 401, {
      error: {
        code: "AUTHENTICATION_REQUIRED",
        message: "Please connect your GitHub account first"
      }
    });
    return true;
  }

  try {
    const repositories = await listParticipantRepositories(
      accessToken,
      session.user.username
    );

    sendJson(res, 200, {
      repositories,
      count: repositories.length
    });
  } catch {
    sendJson(res, 502, {
      error: {
        code: "GITHUB_REPOSITORY_LIST_FAILED",
        message: "Unable to load your public ATP Rhizome repositories"
      }
    });
  }

  return true;
}

async function handleCreateRepository(req, res) {
  if (!validateRequestOrigin(req)) {
    sendJson(res, 403, {
      error: {
        code: "CSRF_VALIDATION_FAILED",
        message: "Request origin is not allowed"
      }
    });
    return true;
  }

  const sessionId = getCookie(req, USER_COOKIE);
  const session = getUserSession(sessionId);
  const accessToken = getUserAccessToken(sessionId);
  const installationId = getUserInstallationId(sessionId);

  if (!session || !accessToken) {
    sendJson(res, 401, {
      error: {
        code: "AUTHENTICATION_REQUIRED",
        message: "Please connect your GitHub account first"
      }
    });
    return true;
  }

  if (!installationId) {
    sendJson(res, 403, {
      error: {
        code: "GITHUB_APP_INSTALLATION_REQUIRED",
        message: "Install the ATP Rhizome GitHub App before creating a repository"
      }
    });
    return true;
  }

  let body;
  try {
    body = await readJsonBody(req);
  } catch (error) {
    const tooLarge = error.code === "BODY_TOO_LARGE";
    sendJson(res, tooLarge ? 413 : 400, {
      error: {
        code: tooLarge ? "REQUEST_TOO_LARGE" : "INVALID_REQUEST_BODY",
        message: tooLarge
          ? "Request body is too large"
          : "A valid JSON body is required"
      }
    });
    return true;
  }

  if (!isValidRepositoryName(body.name)) {
    sendJson(res, 400, {
      error: {
        code: "INVALID_REPOSITORY_NAME",
        message: "Repository name must contain 1–100 letters, numbers, dots, underscores, or hyphens"
      }
    });
    return true;
  }

  const { appId } = getGitHubAppPublicConfig();
  let hasValidInstallation = false;

  try {
    hasValidInstallation = await userCanAccessInstallation(
      accessToken,
      installationId,
      appId
    );
  } catch {
    sendJson(res, 502, {
      error: {
        code: "GITHUB_INSTALLATION_CHECK_FAILED",
        message: "Unable to verify the ATP Rhizome GitHub App installation"
      }
    });
    return true;
  }

  if (!hasValidInstallation) {
    sendJson(res, 403, {
      error: {
        code: "GITHUB_APP_INSTALLATION_REQUIRED",
        message: "The ATP Rhizome GitHub App installation is no longer available"
      }
    });
    return true;
  }

  try {
    const result = await createParticipantRepository(
      accessToken,
      session.user.username,
      body.name
    );

    sendJson(res, 201, {
      status: "repository_created",
      ...result,
      warning: result.topicConfigured
        ? null
        : {
            code: "TOPIC_CONFIGURATION_FAILED",
            message: "The repository was created, but it could not yet be added to public graph discovery"
          }
    });
  } catch (error) {
    if (error.code === "UNVERIFIED_REPOSITORY") {
      sendJson(res, 502, {
        error: {
          code: "REPOSITORY_CREATION_UNVERIFIED",
          message: "GitHub returned a repository that could not be verified"
        }
      });
      return true;
    }

    if (error.status === 422) {
      sendJson(res, 409, {
        error: {
          code: "REPOSITORY_NAME_UNAVAILABLE",
          message: "That repository name is already in use or cannot be created"
        }
      });
      return true;
    }

    if (error.status === 403) {
      sendJson(res, 403, {
        error: {
          code: "GITHUB_PERMISSION_REQUIRED",
          message: "The GitHub App does not have the permissions required to create this repository"
        }
      });
      return true;
    }

    sendJson(res, 502, {
      error: {
        code: "GITHUB_REPOSITORY_CREATION_FAILED",
        message: "Unable to create the repository through GitHub"
      }
    });
  }

  return true;
}

export function handleRepositoryRoutes(req, res) {
  const url = new URL(req.url ?? "/", "http://localhost");
  if (req.method === "POST" && url.pathname === ONBOARD_INSPECT_PATH) {
    return handleInspectOnboarding(req, res);
  }
  if (req.method === "POST" && url.pathname === ONBOARD_CONFIRM_PATH) {
    return handleConfirmOnboarding(req, res);
  }
  if (
    req.method === "GET" &&
    url.pathname === CREATE_REPOSITORY_PATH
  ) {
    return handleListRepositories(req, res);
  }

  if (
    req.method === "POST" &&
    url.pathname === CREATE_REPOSITORY_PATH
  ) {
    return handleCreateRepository(req, res);
  }
  return false;
}
