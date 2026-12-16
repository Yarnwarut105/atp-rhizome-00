
import test from "node:test";
import assert from "node:assert/strict";

import { createApp } from "../src/app.js";

import {
  createUserSession,
  getUserSession
} from "../src/integrations/github/user-session-store.js";

async function withServer(callback) {
  const originalAppOrigin = process.env.APP_ORIGIN;

  const server = createApp();

  try {
    await new Promise((resolve, reject) => {
      server.once("error", reject);
      server.listen(0, "127.0.0.1", resolve);
    });

    const address = server.address();
    const baseUrl = `http://127.0.0.1:${address.port}`;

    process.env.APP_ORIGIN = "http://frontend.example";

    await callback({
      baseUrl,
      allowedOrigin: process.env.APP_ORIGIN
    });
  } finally {
    await new Promise((resolve, reject) => {
      server.close(error => {
        if (error) reject(error);
        else resolve();
      });
    });

    if (originalAppOrigin === undefined) {
      delete process.env.APP_ORIGIN;
    } else {
      process.env.APP_ORIGIN = originalAppOrigin;
    }
  }
}

test("logs out successfully with a valid Origin", async () => {
  await withServer(async ({ baseUrl, allowedOrigin }) => {
    const session = createUserSession({
      id: 12345,
      username: "test-user"
    });

    const response = await fetch(
      `${baseUrl}/api/auth/logout`,
      {
        method: "POST",
        headers: {
          Origin: allowedOrigin,
          Cookie: `atp_session=${session.sessionId}`
        }
      }
    );

    assert.equal(response.status, 200);

    const body = await response.json();

    assert.equal(body.authenticated, false);
    assert.equal(body.message, "Logged out successfully");

    assert.equal(
      getUserSession(session.sessionId),
      null
    );

    assert.match(
      response.headers.get("set-cookie"),
      /atp_session=/
    );

    const meResponse = await fetch(
      `${baseUrl}/api/auth/me`,
      {
        headers: {
          Cookie: `atp_session=${session.sessionId}`
        }
      }
    );

    assert.equal(meResponse.status, 401);

    assert.deepEqual(await meResponse.json(), {
      authenticated: false,
      user: null
    });
  });
});

test("rejects logout with an incorrect Origin", async () => {
  await withServer(async ({ baseUrl }) => {
    const session = createUserSession({
      id: 12345,
      username: "test-user"
    });

    const response = await fetch(
      `${baseUrl}/api/auth/logout`,
      {
        method: "POST",
        headers: {
          Origin: "https://attacker.example",
          Cookie: `atp_session=${session.sessionId}`
        }
      }
    );

    assert.equal(response.status, 403);

    const body = await response.json();

    assert.equal(
      body.error.code,
      "CSRF_VALIDATION_FAILED"
    );

    assert.notEqual(
      getUserSession(session.sessionId),
      null
    );
  });
});

test("rejects logout when Origin is missing", async () => {
  await withServer(async ({ baseUrl }) => {
    const session = createUserSession({
      id: 12345,
      username: "test-user"
    });

    const response = await fetch(
      `${baseUrl}/api/auth/logout`,
      {
        method: "POST",
        headers: {
          Cookie: `atp_session=${session.sessionId}`
        }
      }
    );

    assert.equal(response.status, 403);

    const body = await response.json();

    assert.equal(
      body.error.code,
      "CSRF_VALIDATION_FAILED"
    );

    assert.notEqual(
      getUserSession(session.sessionId),
      null
    );
  });
});

test("rejects logout when APP_ORIGIN is not configured", async () => {
  await withServer(async ({ baseUrl }) => {
    delete process.env.APP_ORIGIN;

    const session = createUserSession({
      id: 12345,
      username: "test-user"
    });

    const response = await fetch(
      `${baseUrl}/api/auth/logout`,
      {
        method: "POST",
        headers: {
          Origin: "http://frontend.example",
          Cookie: `atp_session=${session.sessionId}`
        }
      }
    );

    assert.equal(response.status, 403);

    assert.notEqual(
      getUserSession(session.sessionId),
      null
    );
  });
});
