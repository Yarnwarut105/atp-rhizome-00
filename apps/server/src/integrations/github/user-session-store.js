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

function findActiveSession(sessionId) {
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

  return session;
}

export function createUserSession(user, accessToken) {
  if (
    !user ||
    !Number.isSafeInteger(user.id) ||
    typeof user.username !== "string" ||
    !user.username
  ) {
    throw new TypeError("Invalid user data");
  }

  if (
    accessToken !== undefined &&
    (
      typeof accessToken !== "string" ||
      !accessToken
    )
  ) {
    throw new TypeError("Invalid GitHub access token");
  }

  cleanupExpiredSessions();

  const sessionId = randomBytes(32).toString("base64url");
  const sessionKey = hashSessionId(sessionId);
  const now = Date.now();

  sessions.set(sessionKey, {
    user: {
      id: user.id,
      username: user.username
    },
    accessToken: accessToken ?? null,
    installationId: null,
    createdAt: now,
    expiresAt: now + SESSION_TTL_MS
  });

  return {
    sessionId,
    expiresAt: now + SESSION_TTL_MS
  };
}

export function getUserSession(sessionId) {
  const session = findActiveSession(sessionId);

  if (!session) {
    return null;
  }

  return {
    user: { ...session.user },
    expiresAt: session.expiresAt
  };
}

export function getUserAccessToken(sessionId) {
  const session = findActiveSession(sessionId);

  if (!session) {
    return null;
  }

  return session.accessToken;
}

export function setUserInstallationId(sessionId, installationId) {
  if (
    typeof installationId !== "string" ||
    !/^\d+$/.test(installationId)
  ) {
    return false;
  }

  const session = findActiveSession(sessionId);

  if (!session) {
    return false;
  }

  session.installationId = installationId;
  return true;
}

export function getUserInstallationId(sessionId) {
  const session = findActiveSession(sessionId);

  if (!session) {
    return null;
  }

  return session.installationId;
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
