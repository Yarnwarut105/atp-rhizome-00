
import test from "node:test";
import assert from "node:assert/strict";

import { createApp } from "../src/app.js";

import {
  createUserSession,
  getUserSession
} from "../src/integrations/github/user-session-store.js";

async function withServer(callback) {
  const originalAppOrigin = process.env.APP_ORIGIN;
  const originalAppId = process.env.GITHUB_APP_ID;

  const server = createApp();

  try {
    await new Promise((resolve, reject) => {
      server.once("error", reject);
      server.listen(0, "127.0.0.1", resolve);
    });

    const address = server.address();
    const baseUrl = `http://127.0.0.1:${address.port}`;

    process.env.APP_ORIGIN = "http://frontend.example";
    process.env.GITHUB_APP_ID = "54321";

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

    if (originalAppId === undefined) {
      delete process.env.GITHUB_APP_ID;
    } else {
      process.env.GITHUB_APP_ID = originalAppId;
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


const originalFetch = globalThis.fetch;

function mockGitHubApi(response) {
  globalThis.fetch = async (url, options) => {
    const requestUrl = new URL(url);

    if (requestUrl.hostname === "api.github.com") {
      assert.equal(
        requestUrl.pathname,
        "/user/installations"
      );

      assert.equal(
        options.headers.Authorization,
        "Bearer mock-access-token"
      );

      return {
        ok: response.ok ?? true,
        status: response.status ?? 200,
        json: async () => response.body
      };
    }

    return originalFetch(url, options);
  };
}

function restoreFetch() {
  globalThis.fetch = originalFetch;
}

test("verifies an accessible installation through the callback route", async () => {
  await withServer(async ({ baseUrl }) => {
    const session = createUserSession(
      {
        id: 12345,
        username: "test-user"
      },
      "mock-access-token"
    );

    mockGitHubApi({
      body: {
        total_count: 1,
        installations: [
          { id: 12345, app_id: 54321 }
        ]
      }
    });

    try {
      const response = await fetch(
        `${baseUrl}/api/github/installation/callback?installation_id=12345&setup_action=install`,
        {
          headers: {
            Cookie: `atp_session=${session.sessionId}`
          }
        }
      );

      assert.equal(response.status, 200);

      assert.deepEqual(await response.json(), {
        status: "installation_verified",
        installation: {
          id: "12345",
          setupAction: "install"
        }
      });
    } finally {
      restoreFetch();
    }
  });
});

test("rejects installation callback without a user session", async () => {
  await withServer(async ({ baseUrl }) => {
    const response = await fetch(
      `${baseUrl}/api/github/installation/callback?installation_id=12345&setup_action=install`
    );

    assert.equal(response.status, 401);

    const body = await response.json();

    assert.equal(
      body.error.code,
      "AUTHENTICATION_REQUIRED"
    );
  });
});

test("rejects installation callback when OAuth token is unavailable", async () => {
  await withServer(async ({ baseUrl }) => {
    const session = createUserSession({
      id: 12345,
      username: "test-user"
    });

    const response = await fetch(
      `${baseUrl}/api/github/installation/callback?installation_id=12345&setup_action=install`,
      {
        headers: {
          Cookie: `atp_session=${session.sessionId}`
        }
      }
    );

    assert.equal(response.status, 401);

    const body = await response.json();

    assert.equal(
      body.error.code,
      "GITHUB_ACCESS_TOKEN_UNAVAILABLE"
    );
  });
});

test("rejects installation callback when user has no installation access", async () => {
  await withServer(async ({ baseUrl }) => {
    const session = createUserSession(
      {
        id: 12345,
        username: "test-user"
      },
      "mock-access-token"
    );

    mockGitHubApi({
      body: {
        total_count: 1,
        installations: [
          { id: 99999, app_id: 54321 }
        ]
      }
    });

    try {
      const response = await fetch(
        `${baseUrl}/api/github/installation/callback?installation_id=12345&setup_action=install`,
        {
          headers: {
            Cookie: `atp_session=${session.sessionId}`
          }
        }
      );

      assert.equal(response.status, 403);

      const body = await response.json();

      assert.equal(
        body.error.code,
        "INSTALLATION_ACCESS_DENIED"
      );
    } finally {
      restoreFetch();
    }
  });
});

test("handles GitHub API failure during installation verification", async () => {
  await withServer(async ({ baseUrl }) => {
    const session = createUserSession(
      {
        id: 12345,
        username: "test-user"
      },
      "mock-access-token"
    );

    mockGitHubApi({
      ok: false,
      status: 500,
      body: {}
    });

    try {
      const response = await fetch(
        `${baseUrl}/api/github/installation/callback?installation_id=12345&setup_action=install`,
        {
          headers: {
            Cookie: `atp_session=${session.sessionId}`
          }
        }
      );

      assert.equal(response.status, 502);

      const body = await response.json();

      assert.equal(
        body.error.code,
        "INSTALLATION_VERIFICATION_FAILED"
      );
    } finally {
      restoreFetch();
    }
  });
});

test("rejects an invalid installation callback through the route", async () => {
  await withServer(async ({ baseUrl }) => {
    const response = await fetch(
      `${baseUrl}/api/github/installation/callback?installation_id=invalid&setup_action=install`
    );

    assert.equal(response.status, 400);

    const body = await response.json();

    assert.equal(
      body.error.code,
      "INVALID_INSTALLATION_CALLBACK"
    );
  });
});

