import {
  getUserSession,
  getUserAccessToken,
  setUserInstallationId
} from "../integrations/github/user-session-store.js";
import {
  getGitHubAppPublicConfig,
  buildInstallationUrl
} from "../integrations/github/github-app.js";
import {
  parseInstallationCallback,
  userCanAccessInstallation
} from "../integrations/github/installation.js";

const INSTALLATION_CALLBACK_PATH = "/api/github/installation/callback";
const APP_CONFIG_PATH = "/api/github/app";
const USER_COOKIE = "atp_session";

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


function handleAppConfig(req, res) {
  try {
    sendJson(res, 200, {
      installationUrl: buildInstallationUrl()
    });
  } catch {
    sendJson(res, 503, {
      error: {
        code: "GITHUB_APP_NOT_CONFIGURED",
        message: "The GitHub App installation link is not configured"
      }
    });
  }
  return true;
}

async function handleInstallationCallback(req, res) {
  let callback;
  try {
    callback = parseInstallationCallback(req.url ?? "/");
  } catch {
    sendJson(res, 400, {
      error: {
        code: "INVALID_INSTALLATION_CALLBACK",
        message: "Installation callback is invalid"
      }
    });
    return true;
  }

  const sessionId = getCookie(req, USER_COOKIE);
  const userSession = getUserSession(sessionId);
  if (!userSession) {
    sendJson(res, 401, {
      error: {
        code: "AUTHENTICATION_REQUIRED",
        message: "Please sign in before continuing"
      }
    });
    return true;
  }

  const accessToken = getUserAccessToken(sessionId);
  if (!accessToken) {
    sendJson(res, 401, {
      error: {
        code: "GITHUB_ACCESS_TOKEN_UNAVAILABLE",
        message: "GitHub authentication must be renewed"
      }
    });
    return true;
  }

  try {
    const { appId } = getGitHubAppPublicConfig();
    const hasAccess = await userCanAccessInstallation(
      accessToken,
      callback.installationId,
      appId
    );

    if (!hasAccess) {
      sendJson(res, 403, {
        error: {
          code: "INSTALLATION_ACCESS_DENIED",
          message: "This installation does not belong to the ATP Rhizome GitHub App"
        }
      });
      return true;
    }

    setUserInstallationId(sessionId, callback.installationId);
    sendJson(res, 200, {
      status: "installation_verified",
      installation: {
        id: callback.installationId,
        setupAction: callback.setupAction
      }
    });
  } catch {
    sendJson(res, 502, {
      error: {
        code: "INSTALLATION_VERIFICATION_FAILED",
        message: "Unable to verify the GitHub App installation"
      }
    });
  }

  return true;
}

export function handleInstallationRoutes(req, res) {
  const url = new URL(req.url ?? "/", "http://localhost");
  if (
    req.method === "GET" &&
    url.pathname === APP_CONFIG_PATH
  ) {
    return handleAppConfig(req, res);
  }

  if (
    req.method === "GET" &&
    url.pathname === INSTALLATION_CALLBACK_PATH
  ) {
    return handleInstallationCallback(req, res);
  }
  return false;
}
