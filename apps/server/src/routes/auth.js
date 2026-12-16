import { createServer } from "node:http";
import { handleHealthRoute } from "./routes/health.js";
import { handleAuthRoutes } from "./routes/auth.js";

import {
  createGitHubAuthorizationRequest
} from "../integrations/github/authentication.js";

import {
  createOAuthSession
} from "../integrations/github/session-store.js";

const CALLBACK_PATH = "/api/github/auth/callback";

export function handleAuthRoutes(req, res) {
  const url = new URL(
    req.url ?? "/",
    "http://localhost"
  );

  if (
    req.method !== "GET" ||
    url.pathname !== "/api/github/auth"
  ) {
    return false;
  }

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
      `atp_oauth_session=${sessionId}`,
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

    return true;
  } catch {
    res.writeHead(503, {
      "Content-Type": "application/json; charset=utf-8",
      "Cache-Control": "no-store"
    });

    res.end(JSON.stringify({
      error: {
        code: "AUTH_CONFIGURATION_ERROR",
        message: "GitHub authentication is not configured"
      }
    }));

    return true;
  }
}
