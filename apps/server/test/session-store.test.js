
import test from "node:test";
import assert from "node:assert/strict";

import {
  createOAuthSession,
  consumeOAuthSession,
  clearExpiredOAuthSessions
} from "../src/integrations/github/session-store.js";

test("creates an OAuth session", () => {
  const session = createOAuthSession({
    state: "test-state",
    codeVerifier: "test-verifier"
  });

  assert.equal(typeof session, "string");
  assert.match(session, /^[A-Za-z0-9_-]{43}$/);
});

test("consumes an OAuth session only once", () => {
  const sessionId = createOAuthSession({
    state: "test-state",
    codeVerifier: "test-verifier"
  });

  const session = consumeOAuthSession(sessionId);

  assert.deepEqual(session, {
    state: "test-state",
    codeVerifier: "test-verifier"
  });

  assert.equal(
    consumeOAuthSession(sessionId),
    null
  );
});

test("rejects an unknown OAuth session", () => {
  assert.equal(
    consumeOAuthSession("unknown-session"),
    null
  );
});

test("rejects invalid OAuth session data", () => {
  assert.throws(() => {
    createOAuthSession({
      state: "",
      codeVerifier: "test-verifier"
    });
  });

  assert.throws(() => {
    createOAuthSession({
      state: "test-state",
      codeVerifier: ""
    });
  });
});

test("clears expired OAuth sessions", () => {
  const sessionId = createOAuthSession({
    state: "expired-state",
    codeVerifier: "expired-verifier"
  });

  // Cleanup should not remove a newly created session.
  clearExpiredOAuthSessions();

  assert.notEqual(
    consumeOAuthSession(sessionId),
    null
  );
});
