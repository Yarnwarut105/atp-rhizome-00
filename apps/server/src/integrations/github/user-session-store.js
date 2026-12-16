
import {
  createHash,
  randomBytes
} from "node:crypto";

const sessions = new Map();

const SESSION_TTL_MS = 12 * 60 * 60 * 1000;

function hashSessionId(sessionId) {
  return createHash("sha256")
    .update(sessionId)
    .digest("hex");
}

function cleanupExpiredSessions() {
  const now = Date.now();

  for (const [key, session] of sessions) {
    if (now >= session.expiresAt) {
      sessions.delete(key);
    }
  }
}

export function createUserSession(user) {
  if (
    !user ||
    !Number.isSafeInteger(user.id) ||
    typeof user.username !== "string" ||
    !user.username
  ) {
    throw new TypeError("Invalid user data");
  }

  cleanupExpiredSessions();

  const sessionId = randomBytes(32).toString("base64url");
  const sessionKey = hashSessionId(sessionId);

  sessions.set(sessionKey, {
    user: {
      id: user.id,
      username: user.username
    },
    createdAt: Date.now(),
    expiresAt: Date.now() + SESSION_TTL_MS
  });

  return {
    sessionId,
    expiresAt: Date.now() + SESSION_TTL_MS
  };
}

export function getUserSession(sessionId) {
  if (
    typeof sessionId !== "string" ||
    !/^[A-Za-z0-9_-]{43}$/.test(sessionId)
  ) {
    return null;
  }

  const sessionKey = hashSessionId(sessionId);
  const session = sessions.get(sessionKey);

  if (!session) {
    return null;
  }

  if (Date.now() >= session.expiresAt) {
    sessions.delete(sessionKey);
    return null;
  }

  return {
    user: { ...session.user },
    expiresAt: session.expiresAt
  };
}

export function destroyUserSession(sessionId) {
  if (
    typeof sessionId !== "string" ||
    !/^[A-Za-z0-9_-]{43}$/.test(sessionId)
  ) {
    return false;
  }

  return sessions.delete(hashSessionId(sessionId));
}
