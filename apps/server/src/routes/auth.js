import {
  getUserSession
} from "../integrations/github/user-session-store.js";

import {
  createGitHubAuthorizationRequest,
  validateGitHubOAuthCallback,
  exchangeGitHubAuthorizationCode,
  getGitHubAuthenticatedUser
} from "../integrations/github/authentication.js";

import {
  createOAuthSession,
  consumeOAuthSession
} from "../integrations/github/session-store.js";

import {
  createUserSession
} from "../integrations/github/user-session-store.js";

const CALLBACK_PATH = "/api/github/auth/callback";
const LOGIN_PATH = "/api/github/auth";

const OAUTH_COOKIE = "atp_oauth_session";
const USER_COOKIE = "atp_session";

function getCookie(req, name) {
  const cookies = (req.headers.cookie ?? "").split(";");

  const cookie = cookies
    .map(item => item.trim())
    .find(item => item.startsWith(`${name}=`));

  if (!cookie) {
    return null;
  }

  return cookie.slice(name.length + 1);
}

function clearOAuthCookie() {
  return (
    `${OAUTH_COOKIE}=; HttpOnly; SameSite=Lax; ` +
    `Path=${CALLBACK_PATH}; Max-Age=0` +
    (process.env.NODE_ENV === "production" ? "; Secure" : "")
  );
}

function createUserCookie(sessionId) {
  return (
    `${USER_COOKIE}=${sessionId}; HttpOnly; SameSite=Lax; ` +
    "Path=/; Max-Age=43200" +
    (process.env.NODE_ENV === "production" ? "; Secure" : "")
  );
}

function sendJson(res, statusCode, body, cookies = []) {
  const headers = {
    "Content-Type": "application/json; charset=utf-8",
    "Cache-Control": "no-store"
  };

  if (cookies.length > 0) {
    headers["Set-Cookie"] = cookies;
  }

  res.writeHead(statusCode, headers);
  res.end(JSON.stringify(body));
}

function handleLogin(req, res) {
  try {
    const {
      authorizationUrl,
      state,
      codeVerifier
    } = createGitHubAuthorizationRequest();

    const sessionId = createOAuthSession({
      state,
      codeVerifier
    });

    const cookie = [
      `${OAUTH_COOKIE}=${sessionId}`,
      "HttpOnly",
      "SameSite=Lax",
      `Path=${CALLBACK_PATH}`,
      "Max-Age=600"
    ];

    if (process.env.NODE_ENV === "production") {
      cookie.push("Secure");
    }

    res.writeHead(302, {
      Location: authorizationUrl,
      "Set-Cookie": cookie.join("; "),
      "Cache-Control": "no-store"
    });

    res.end();
  } catch {
    sendJson(res, 503, {
      error: {
        code: "AUTH_CONFIGURATION_ERROR",
        message: "GitHub authentication is not configured"
      }
    });
  }

  return true;
}

async function handleCallback(req, res) {
  const url = new URL(
    req.url ?? "/",
    "http://localhost"
  );

  const sessionId = getCookie(req, OAUTH_COOKIE);
  const session = consumeOAuthSession(sessionId);

  if (!session) {
    sendJson(res, 400, {
      error: {
        code: "INVALID_SESSION",
        message: "OAuth session is missing or expired"
      }
    }, [clearOAuthCookie()]);

    return true;
  }

  let code;

  try {
    ({ code } = validateGitHubOAuthCallback({
      receivedState: url.searchParams.get("state"),
      expectedState: session.state,
      code: url.searchParams.get("code"),
      providerError: url.searchParams.get("error")
    }));
  } catch {
    sendJson(res, 400, {
      error: {
        code: "INVALID_OAUTH_CALLBACK",
        message: "GitHub authorization could not be validated"
      }
    }, [clearOAuthCookie()]);

    return true;
  }

  try {
    const token = await exchangeGitHubAuthorizationCode({
      code,
      codeVerifier: session.codeVerifier
    });

    const user = await getGitHubAuthenticatedUser(
      token.accessToken
    );

    const userSession = createUserSession(user);

    sendJson(res, 200, {
      status: "authenticated",
      user: {
        id: user.id,
        username: user.username,
        name: user.name,
        avatarUrl: user.avatarUrl,
        profileUrl: user.profileUrl
      }
    }, [
      clearOAuthCookie(),
      createUserCookie(userSession.sessionId)
    ]);
  } catch {
    sendJson(res, 502, {
      error: {
        code: "GITHUB_AUTHENTICATION_FAILED",
        message: "Unable to complete GitHub authentication"
      }
    }, [clearOAuthCookie()]);
  }

  return true;
}
function handleMe(req, res) {
  const sessionId = getCookie(req, USER_COOKIE);
  const session = getUserSession(sessionId);

  if (!session) {
    sendJson(res, 401, {
      authenticated: false,
      user: null
    });

    return true;
  }

  sendJson(res, 200, {
    authenticated: true,
    user: {
      id: session.user.id,
      username: session.user.username
    }
  });

  return true;
}

export function handleAuthRoutes(req, res) {
  const url = new URL(
    req.url ?? "/",
    "http://localhost"
  );

  if (req.method !== "GET") {
    return false;
  }

  if (url.pathname === LOGIN_PATH) {
    return handleLogin(req, res);
  }

  if (url.pathname === CALLBACK_PATH) {
    return handleCallback(req, res);
  }
  
  if (url.pathname === "/api/auth/me") {
  return handleMe(req, res);
}
  return false;
}
