
import {
  createGitHubAuthorizationRequest,
  validateGitHubOAuthCallback
} from "../integrations/github/authentication.js";

import {
  createOAuthSession,
  consumeOAuthSession
} from "../integrations/github/session-store.js";

const CALLBACK_PATH = "/api/github/auth/callback";
const LOGIN_PATH = "/api/github/auth";
const COOKIE_NAME = "atp_oauth_session";

function getSessionId(req) {
  const cookies = (req.headers.cookie ?? "").split(";");

  const sessionCookie = cookies
    .map(cookie => cookie.trim())
    .find(cookie => cookie.startsWith(`${COOKIE_NAME}=`));

  if (!sessionCookie) {
    return null;
  }

  const sessionId = sessionCookie.slice(
    COOKIE_NAME.length + 1
  );

  return /^[A-Za-z0-9_-]{43}$/.test(sessionId)
    ? sessionId
    : null;
}

function sendJson(res, statusCode, body, clearCookie = false) {
  const headers = {
    "Content-Type": "application/json; charset=utf-8",
    "Cache-Control": "no-store"
  };

  if (clearCookie) {
    headers["Set-Cookie"] =
      `${COOKIE_NAME}=; HttpOnly; SameSite=Lax; Path=${CALLBACK_PATH}; Max-Age=0` +
      (process.env.NODE_ENV === "production" ? "; Secure" : "");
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

    const cookieParts = [
      `${COOKIE_NAME}=${sessionId}`,
      "HttpOnly",
      "SameSite=Lax",
      `Path=${CALLBACK_PATH}`,
      "Max-Age=600"
    ];

    if (process.env.NODE_ENV === "production") {
      cookieParts.push("Secure");
    }

    res.writeHead(302, {
      Location: authorizationUrl,
      "Set-Cookie": cookieParts.join("; "),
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

function handleCallback(req, res) {
  const url = new URL(
    req.url ?? "/",
    "http://localhost"
  );

  const sessionId = getSessionId(req);
  const session = consumeOAuthSession(sessionId);

  if (!session) {
    sendJson(res, 400, {
      error: {
        code: "INVALID_SESSION",
        message: "OAuth session is missing or expired"
      }
    }, true);

    return true;
  }

  try {
    const { code } = validateGitHubOAuthCallback({
      receivedState: url.searchParams.get("state"),
      expectedState: session.state,
      code: url.searchParams.get("code"),
      providerError: url.searchParams.get("error")
    });

    // PKCE verifier remains server-side.
    // Token exchange will be implemented separately.
    void code;
    void session.codeVerifier;

    sendJson(res, 202, {
      status: "callback_validated",
      message: "GitHub authorization callback validated. Token exchange is pending."
    }, true);
  } catch {
    sendJson(res, 400, {
      error: {
        code: "INVALID_OAUTH_CALLBACK",
        message: "GitHub authorization could not be validated"
      }
    }, true);
  }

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

  return false;
}
