
import test from "node:test";
import assert from "node:assert/strict";

import {
  parseInstallationCallback,
  userCanAccessInstallation
} from "../src/integrations/github/installation.js";

const originalFetch = globalThis.fetch;

function mockFetch(responses) {
  const calls = [];

  globalThis.fetch = async (url, options) => {
    calls.push({
      url: new URL(url),
      options
    });

    const response = responses.shift();

    if (!response) {
      throw new Error("Unexpected fetch call");
    }

    if (response.error) {
      throw response.error;
    }

    return {
      ok: response.ok ?? true,
      status: response.status ?? 200,
      json: async () => response.body
    };
  };

  return calls;
}

function restoreFetch() {
  globalThis.fetch = originalFetch;
}

test("parses a valid installation callback", () => {
  const result = parseInstallationCallback(
    "https://example.com/callback?installation_id=12345&setup_action=install"
  );

  assert.deepEqual(result, {
    installationId: "12345",
    setupAction: "install"
  });
});

test("rejects an invalid installation ID", () => {
  assert.throws(
    () => parseInstallationCallback(
      "https://example.com/callback?installation_id=abc&setup_action=install"
    ),
    /Invalid installation_id/
  );
});

test("finds an accessible installation", async () => {
  mockFetch([
    {
      body: {
        total_count: 1,
        installations: [
          { id: 12345 }
        ]
      }
    }
  ]);

  try {
    const result = await userCanAccessInstallation(
      "test-access-token",
      "12345"
    );

    assert.equal(result, true);
  } finally {
    restoreFetch();
  }
});

test("returns false when installation is not accessible", async () => {
  mockFetch([
    {
      body: {
        total_count: 1,
        installations: [
          { id: 99999 }
        ]
      }
    }
  ]);

  try {
    const result = await userCanAccessInstallation(
      "test-access-token",
      "12345"
    );

    assert.equal(result, false);
  } finally {
    restoreFetch();
  }
});

test("searches multiple pages of installations", async () => {
  const firstPage = Array.from(
    { length: 100 },
    (_, index) => ({ id: index + 1 })
  );

  const calls = mockFetch([
    {
      body: {
        total_count: 101,
        installations: firstPage
      }
    },
    {
      body: {
        total_count: 101,
        installations: [
          { id: 12345 }
        ]
      }
    }
  ]);

  try {
    const result = await userCanAccessInstallation(
      "test-access-token",
      "12345"
    );

    assert.equal(result, true);
    assert.equal(calls.length, 2);
    assert.equal(
      calls[0].url.searchParams.get("page"),
      "1"
    );
    assert.equal(
      calls[1].url.searchParams.get("page"),
      "2"
    );
  } finally {
    restoreFetch();
  }
});

test("throws when GitHub API returns an error", async () => {
  mockFetch([
    {
      ok: false,
      status: 401,
      body: {}
    }
  ]);

  try {
    await assert.rejects(
      userCanAccessInstallation(
        "test-access-token",
        "12345"
      ),
      /Failed to retrieve accessible GitHub installations/
    );
  } finally {
    restoreFetch();
  }
});

test("rejects an invalid GitHub installations response", async () => {
  mockFetch([
    {
      body: {
        total_count: "invalid",
        installations: []
      }
    }
  ]);

  try {
    await assert.rejects(
      userCanAccessInstallation(
        "test-access-token",
        "12345"
      ),
      /Invalid GitHub installations response/
    );
  } finally {
    restoreFetch();
  }
});
