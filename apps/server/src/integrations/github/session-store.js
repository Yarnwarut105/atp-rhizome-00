
import { randomBytes } from "node:crypto";

const sessions = new Map();

const SESSION_TTL_MS = 10 * 60 * 1000;

export function createOAuthSession({
  state,
  codeVerifier
}) {
  if (
    typeof state !== "string" ||
    !state ||
    typeof codeVerifier !== "string" ||
    !codeVerifier
  ) {
    throw new TypeError("Invalid OAuth session data");
  }

  const sessionId = randomBytes(32).toString("base64url");

  sessions.set(sessionId, {
    state,
    codeVerifier,
    expiresAt: Date.now() + SESSION_TTL_MS
  });

  return sessionId;
}

export function consumeOAuthSession(sessionId) {
  if (
    typeof sessionId !== "string" ||
    !sessionId
  ) {
    return null;
  }

  const session = sessions.get(sessionId);

  // Always remove the session after retrieval.
  sessions.delete(sessionId);

  if (!session) {
    return null;
  }

  if (Date.now() > session.expiresAt) {
    return null;
  }

  return {
    state: session.state,
    codeVerifier: session.codeVerifier
  };
}

export function clearExpiredOAuthSessions() {
  const now = Date.now();

  for (const [sessionId, session] of sessions) {
    if (now > session.expiresAt) {
      sessions.delete(sessionId);
    }
  }
}
