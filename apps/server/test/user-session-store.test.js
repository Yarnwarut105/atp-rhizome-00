
import test from "node:test";
import assert from "node:assert/strict";

import {
  createUserSession,
  getUserSession,
  destroyUserSession
} from "../src/integrations/github/user-session-store.js";

test("creates a valid user session", () => {
  const session = createUserSession({
    id: 12345,
    username: "test-user"
  });

  assert.match(
    session.sessionId,
    /^[A-Za-z0-9_-]{43}$/
  );

  assert.ok(session.expiresAt > Date.now());
});

test("retrieves the correct user from a session", () => {
  const session = createUserSession({
    id: 12345,
    username: "test-user"
  });

  const result = getUserSession(session.sessionId);

  assert.deepEqual(result.user, {
    id: 12345,
    username: "test-user"
  });
});

test("allows retrieving a session more than once", () => {
  const session = createUserSession({
    id: 12345,
    username: "test-user"
  });

  assert.notEqual(
    getUserSession(session.sessionId),
    null
  );

  assert.notEqual(
    getUserSession(session.sessionId),
    null
  );
});

test("rejects an invalid session ID", () => {
  assert.equal(
    getUserSession("invalid-session"),
    null
  );
});

test("rejects an unknown but correctly formatted session ID", () => {
  const unknownSessionId = "A".repeat(43);

  assert.equal(
    getUserSession(unknownSessionId),
    null
  );
});

test("rejects invalid user data", () => {
  assert.throws(() => {
    createUserSession({
      id: "12345",
      username: "test-user"
    });
  });

  assert.throws(() => {
    createUserSession({
      id: 12345,
      username: ""
    });
  });

  assert.throws(() => {
    createUserSession({
      id: Number.MAX_SAFE_INTEGER + 1,
      username: "test-user"
    });
  });
});

test("does not expose internal session user data", () => {
  const session = createUserSession({
    id: 12345,
    username: "test-user"
  });

  const result = getUserSession(session.sessionId);

  result.user.username = "modified-user";

  const secondResult = getUserSession(session.sessionId);

  assert.equal(
    secondResult.user.username,
    "test-user"
  );
});

test("destroys a user session", () => {
  const session = createUserSession({
    id: 12345,
    username: "test-user"
  });

  assert.equal(
    destroyUserSession(session.sessionId),
    true
  );

  assert.equal(
    getUserSession(session.sessionId),
    null
  );
});

test("rejects destroying an invalid session ID", () => {
  assert.equal(
    destroyUserSession("invalid-session"),
    false
  );
});

test("rejects destroying an unknown session", () => {
  assert.equal(
    destroyUserSession("A".repeat(43)),
    false
  );
});
