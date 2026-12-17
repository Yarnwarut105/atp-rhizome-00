import test from "node:test";
import assert from "node:assert/strict";

import { createApp } from "../src/app.js";
import {
  createUserSession,
  setUserInstallationId
} from "../src/integrations/github/user-session-store.js";

const originalFetch = globalThis.fetch;

async function withServer(callback) {
  const previousOrigin = process.env.APP_ORIGIN;
  const previousAppId = process.env.GITHUB_APP_ID;
  process.env.APP_ORIGIN = "https://atp.example";
  process.env.GITHUB_APP_ID = "67890";

  const server = createApp();

  try {
    await new Promise((resolve, reject) => {
      server.once("error", reject);
      server.listen(0, "127.0.0.1", resolve);
    });

    const address = server.address();
    await callback({
      baseUrl: `http://127.0.0.1:${address.port}`,
      origin: process.env.APP_ORIGIN
    });
  } finally {
    await new Promise((resolve, reject) => {
      server.close(error => error ? reject(error) : resolve());
    });

    globalThis.fetch = originalFetch;

    if (previousOrigin === undefined) {
      delete process.env.APP_ORIGIN;
    } else {
      process.env.APP_ORIGIN = previousOrigin;
    }

    if (previousAppId === undefined) {
      delete process.env.GITHUB_APP_ID;
    } else {
      process.env.GITHUB_APP_ID = previousAppId;
    }
  }
}

function createSession({ installed = true } = {}) {
  const session = createUserSession(
    { id: 12345, username: "test-user" },
    "mock-user-token"
  );

  if (installed) {
    setUserInstallationId(session.sessionId, "98765");
  }

  return session;
}

function mockGitHub({ topicOk = true, createStatus = 201 } = {}) {
  const calls = [];

  globalThis.fetch = async (url, options) => {
    const parsed = new URL(url);
    calls.push({ url: parsed, options });

    if (parsed.pathname === "/user/installations") {
      return {
        ok: true,
        status: 200,
        json: async () => ({
          total_count: 1,
          installations: [{ id: 98765, app_id: 67890 }]
        })
      };
    }

    if (parsed.pathname === "/users/test-user/repos") {
      return {
        ok: true,
        status: 200,
        json: async () => ([
          {
            name: "my-notes",
            full_name: "test-user/my-notes",
            html_url: "https://github.com/test-user/my-notes",
            private: false,
            topics: ["atp-rhizome"],
            description: "My Deleuze notes",
            updated_at: "2026-12-17T00:00:00Z",
            default_branch: "main"
          },
          {
            name: "unrelated",
            full_name: "test-user/unrelated",
            html_url: "https://github.com/test-user/unrelated",
            private: false,
            topics: ["javascript"]
          },
          {
            name: "private-notes",
            full_name: "test-user/private-notes",
            html_url: "https://github.com/test-user/private-notes",
            private: true,
            topics: ["atp-rhizome"]
          }
        ])
      };
    }

    if (
      parsed.pathname ===
      "/repos/Yarnwarut105/atp-rhizome-template/generate"
    ) {
      return {
        ok: createStatus >= 200 && createStatus < 300,
        status: createStatus,
        json: async () => createStatus === 201 ? ({
          name: "my-rhizome",
          full_name: "test-user/my-rhizome",
          html_url: "https://github.com/test-user/my-rhizome",
          private: false,
          owner: { login: "test-user" }
        }) : ({})
      };
    }

    if (
      parsed.pathname ===
      "/repos/test-user/my-rhizome/topics"
    ) {
      return {
        ok: topicOk,
        status: topicOk ? 200 : 403,
        json: async () => ({ names: ["atp-rhizome"] })
      };
    }

    throw new Error(`Unexpected GitHub request: ${parsed}`);
  };

  return calls;
}


test("lists only public repositories tagged for ATP Rhizome", async () => {
  await withServer(async ({ baseUrl }) => {
    const session = createSession();
    const calls = mockGitHub();

    const response = await originalFetch(`${baseUrl}/api/repositories`, {
      headers: {
        Cookie: `atp_session=${session.sessionId}`
      }
    });

    assert.equal(response.status, 200);
    assert.deepEqual(await response.json(), {
      repositories: [{
        name: "my-notes",
        fullName: "test-user/my-notes",
        url: "https://github.com/test-user/my-notes",
        description: "My Deleuze notes",
        updatedAt: "2026-12-17T00:00:00Z",
        defaultBranch: "main"
      }],
      count: 1
    });
    assert.equal(calls.length, 1);
    assert.equal(calls[0].url.pathname, "/users/test-user/repos");
    assert.equal(calls[0].url.searchParams.get("type"), "owner");
  });
});

test("requires a signed-in user to list repositories", async () => {
  await withServer(async ({ baseUrl }) => {
    const response = await originalFetch(`${baseUrl}/api/repositories`);
    assert.equal(response.status, 401);
    assert.equal((await response.json()).error.code, "AUTHENTICATION_REQUIRED");
  });
});

test("creates a public repository from the official template and adds the discovery topic", async () => {
  await withServer(async ({ baseUrl, origin }) => {
    const session = createSession();
    const calls = mockGitHub();

    const response = await originalFetch(`${baseUrl}/api/repositories`, {
      method: "POST",
      headers: {
        Origin: origin,
        Cookie: `atp_session=${session.sessionId}`,
        "Content-Type": "application/json"
      },
      body: JSON.stringify({ name: "my-rhizome" })
    });

    assert.equal(response.status, 201);
    assert.deepEqual(await response.json(), {
      status: "repository_created",
      repository: {
        name: "my-rhizome",
        fullName: "test-user/my-rhizome",
        url: "https://github.com/test-user/my-rhizome",
        visibility: "public"
      },
      topicConfigured: true,
      warning: null
    });

    assert.equal(calls.length, 3);
    assert.equal(calls[0].url.pathname, "/user/installations");
    assert.equal(calls[1].options.method, "POST");
    assert.equal(calls[1].options.headers.Authorization, "Bearer mock-user-token");

    const createBody = JSON.parse(calls[1].options.body);
    assert.equal(createBody.owner, "test-user");
    assert.equal(createBody.name, "my-rhizome");
    assert.equal(createBody.private, false);

    assert.equal(calls[2].options.method, "PUT");
    assert.deepEqual(JSON.parse(calls[2].options.body), {
      names: ["atp-rhizome"]
    });
  });
});

test("requires a signed-in user", async () => {
  await withServer(async ({ baseUrl, origin }) => {
    const response = await originalFetch(`${baseUrl}/api/repositories`, {
      method: "POST",
      headers: {
        Origin: origin,
        "Content-Type": "application/json"
      },
      body: JSON.stringify({ name: "my-rhizome" })
    });

    assert.equal(response.status, 401);
    assert.equal((await response.json()).error.code, "AUTHENTICATION_REQUIRED");
  });
});

test("requires a verified GitHub App installation", async () => {
  await withServer(async ({ baseUrl, origin }) => {
    const session = createSession({ installed: false });

    const response = await originalFetch(`${baseUrl}/api/repositories`, {
      method: "POST",
      headers: {
        Origin: origin,
        Cookie: `atp_session=${session.sessionId}`,
        "Content-Type": "application/json"
      },
      body: JSON.stringify({ name: "my-rhizome" })
    });

    assert.equal(response.status, 403);
    assert.equal((await response.json()).error.code, "GITHUB_APP_INSTALLATION_REQUIRED");
  });
});

test("rejects a request from an untrusted origin", async () => {
  await withServer(async ({ baseUrl }) => {
    const session = createSession();

    const response = await originalFetch(`${baseUrl}/api/repositories`, {
      method: "POST",
      headers: {
        Origin: "https://attacker.example",
        Cookie: `atp_session=${session.sessionId}`,
        "Content-Type": "application/json"
      },
      body: JSON.stringify({ name: "my-rhizome" })
    });

    assert.equal(response.status, 403);
    assert.equal((await response.json()).error.code, "CSRF_VALIDATION_FAILED");
  });
});

test("rejects an invalid repository name before calling GitHub", async () => {
  await withServer(async ({ baseUrl, origin }) => {
    const session = createSession();
    const calls = mockGitHub();

    const response = await originalFetch(`${baseUrl}/api/repositories`, {
      method: "POST",
      headers: {
        Origin: origin,
        Cookie: `atp_session=${session.sessionId}`,
        "Content-Type": "application/json"
      },
      body: JSON.stringify({ name: "../other-user/repo" })
    });

    assert.equal(response.status, 400);
    assert.equal((await response.json()).error.code, "INVALID_REPOSITORY_NAME");
    assert.equal(calls.length, 0);
  });
});

test("reports topic setup failure without hiding the created repository", async () => {
  await withServer(async ({ baseUrl, origin }) => {
    const session = createSession();
    mockGitHub({ topicOk: false });

    const response = await originalFetch(`${baseUrl}/api/repositories`, {
      method: "POST",
      headers: {
        Origin: origin,
        Cookie: `atp_session=${session.sessionId}`,
        "Content-Type": "application/json"
      },
      body: JSON.stringify({ name: "my-rhizome" })
    });

    assert.equal(response.status, 201);
    const body = await response.json();
    assert.equal(body.repository.fullName, "test-user/my-rhizome");
    assert.equal(body.topicConfigured, false);
    assert.equal(body.warning.code, "TOPIC_CONFIGURATION_FAILED");
  });
});

test("maps a repository name conflict to HTTP 409", async () => {
  await withServer(async ({ baseUrl, origin }) => {
    const session = createSession();
    mockGitHub({ createStatus: 422 });

    const response = await originalFetch(`${baseUrl}/api/repositories`, {
      method: "POST",
      headers: {
        Origin: origin,
        Cookie: `atp_session=${session.sessionId}`,
        "Content-Type": "application/json"
      },
      body: JSON.stringify({ name: "my-rhizome" })
    });

    assert.equal(response.status, 409);
    assert.equal((await response.json()).error.code, "REPOSITORY_NAME_UNAVAILABLE");
  });
});


function mockOnboardingGitHub() {
  const calls = [];
  globalThis.fetch = async (url, options = {}) => {
    const parsed = new URL(url);
    calls.push({ url: parsed, options });
    const respond = (status, data) => ({
      ok: status >= 200 && status < 300,
      status,
      json: async () => data
    });
    if (parsed.pathname === "/repos/test-user/existing-notes") {
      return respond(200, {
        name: "existing-notes",
        full_name: "test-user/existing-notes",
        html_url: "https://github.com/test-user/existing-notes",
        private: false,
        owner: { login: "test-user" },
        default_branch: "main"
      });
    }
    if (parsed.pathname === "/repos/test-user/existing-notes/contents/.atp-rhizome.yml" && options.method !== "PUT") {
      return respond(404, { message: "Not Found" });
    }
    if (parsed.pathname === "/repos/test-user/existing-notes/git/trees/main") {
      return respond(200, {
        truncated: false,
        tree: [
          { type: "blob", path: "reading/first.md" },
          { type: "blob", path: "reading/second.markdown" },
          { type: "blob", path: "archive/old.md" },
          { type: "blob", path: "README.md" }
        ]
      });
    }
    if (parsed.pathname === "/repos/test-user/existing-notes/topics" && options.method === "GET") {
      return respond(200, { names: ["personal-site"] });
    }
    if (parsed.pathname === "/repos/test-user/existing-notes/contents/.atp-rhizome.yml" && options.method === "PUT") {
      return respond(201, { content: { path: ".atp-rhizome.yml" } });
    }
    if (parsed.pathname === "/repos/test-user/existing-notes/topics" && options.method === "PUT") {
      return respond(200, { names: ["personal-site", "atp-rhizome"] });
    }
    throw new Error(`Unexpected GitHub request: ${parsed} ${options.method}`);
  };
  return calls;
}

test("inspects only a public repository owned by the signed-in user", async () => {
  await withServer(async ({ baseUrl }) => {
    const session = createSession();
    mockOnboardingGitHub();
    const response = await originalFetch(`${baseUrl}/api/repositories/onboard/inspect`, {
      method: "POST",
      headers: {
        Cookie: `atp_session=${session.sessionId}`,
        "Content-Type": "application/json"
      },
      body: JSON.stringify({ name: "existing-notes" })
    });
    assert.equal(response.status, 200);
    const body = await response.json();
    assert.equal(body.repository.fullName, "test-user/existing-notes");
    assert.deepEqual(body.directories, [
      { path: "archive", markdownFiles: 1 },
      { path: "reading", markdownFiles: 2 }
    ]);
  });
});

test("writes manifest only after explicit confirmation and preserves existing topics", async () => {
  await withServer(async ({ baseUrl, origin }) => {
    const session = createSession();
    const calls = mockOnboardingGitHub();
    const response = await originalFetch(`${baseUrl}/api/repositories/onboard`, {
      method: "POST",
      headers: {
        Origin: origin,
        Cookie: `atp_session=${session.sessionId}`,
        "Content-Type": "application/json"
      },
      body: JSON.stringify({
        name: "existing-notes",
        notePaths: ["reading"],
        confirm: true
      })
    });
    assert.equal(response.status, 200);
    const body = await response.json();
    assert.equal(body.status, "repository_onboarded");
    assert.equal(body.manifestCreated, true);
    assert.equal(body.topicConfigured, true);

    const manifestWrite = calls.find(call =>
      call.url.pathname.endsWith("/contents/.atp-rhizome.yml") &&
      call.options.method === "PUT"
    );
    const manifestBody = JSON.parse(manifestWrite.options.body);
    const manifestText = Buffer.from(manifestBody.content, "base64").toString("utf8");
    assert.equal(manifestText, "version: 1\nnote_paths:\n  - reading/\n");

    const topicWrite = calls.find(call =>
      call.url.pathname.endsWith("/topics") && call.options.method === "PUT"
    );
    assert.deepEqual(JSON.parse(topicWrite.options.body).names, [
      "personal-site",
      "atp-rhizome"
    ]);
  });
});

test("rejects onboarding without explicit confirmation", async () => {
  await withServer(async ({ baseUrl, origin }) => {
    const session = createSession();
    const calls = mockOnboardingGitHub();
    const response = await originalFetch(`${baseUrl}/api/repositories/onboard`, {
      method: "POST",
      headers: {
        Origin: origin,
        Cookie: `atp_session=${session.sessionId}`,
        "Content-Type": "application/json"
      },
      body: JSON.stringify({
        name: "existing-notes",
        notePaths: ["reading"]
      })
    });
    assert.equal(response.status, 400);
    assert.equal((await response.json()).error.code, "INVALID_ONBOARDING_SELECTION");
    assert.equal(calls.length, 0);
  });
});
