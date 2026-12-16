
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

test("rejects an invalid session ID", () => {
  assert.equal(
    getUserSession("invalid-session"),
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
