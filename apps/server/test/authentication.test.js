
import test from "node:test";
import assert from "node:assert/strict";
import { createHash } from "node:crypto";

import {
  createGitHubAuthorizationRequest,
  validateGitHubOAuthCallback
} from "../src/integrations/github/authentication.js";

function withEnv(values, callback) {
  const original = {};

  for (const key of Object.keys(values)) {
    original[key] = process.env[key];
    process.env[key] = values[key];
  }

  try {
    return callback();
  } finally {
    for (const key of Object.keys(values)) {
      if (original[key] === undefined) {
        delete process.env[key];
      } else {
        process.env[key] = original[key];
      }
    }
  }
}

test("creates a valid GitHub OAuth authorization request", () => {
  withEnv({
    GITHUB_CLIENT_ID: "test-client-id",
    GITHUB_CALLBACK_URL:
      "https://example.com/api/github/auth/callback"
  }, () => {
    const result = createGitHubAuthorizationRequest();

    const url = new URL(result.authorizationUrl);

    assert.equal(
      url.origin,
      "https://github.com"
    );

    assert.equal(
      url.pathname,
      "/login/oauth/authorize"
    );

    assert.equal(
      url.searchParams.get("client_id"),
      "test-client-id"
    );

    assert.equal(
      url.searchParams.get("redirect_uri"),
      "https://example.com/api/github/auth/callback"
    );

    assert.equal(
      url.searchParams.get("code_challenge_method"),
      "S256"
    );

    assert.match(result.state, /^[A-Za-z0-9_-]{43}$/);
    assert.match(result.codeVerifier, /^[A-Za-z0-9_-]{43}$/);

    const expectedChallenge = createHash("sha256")
      .update(result.codeVerifier)
      .digest("base64url");

    assert.equal(
      url.searchParams.get("code_challenge"),
      expectedChallenge
    );
  });
});

test("rejects OAuth configuration without callback URL", () => {
  withEnv({
    GITHUB_CLIENT_ID: "test-client-id",
    GITHUB_CALLBACK_URL: ""
  }, () => {
    assert.throws(
      () => createGitHubAuthorizationRequest(),
      /GITHUB_CALLBACK_URL/
    );
  });
});

test("validates a correct OAuth callback", () => {
  const result = validateGitHubOAuthCallback({
    receivedState: "valid-state",
    expectedState: "valid-state",
    code: "test-authorization-code",
    providerError: null
  });

  assert.deepEqual(result, {
    code: "test-authorization-code"
  });
});

test("rejects a callback with mismatched state", () => {
  assert.throws(
    () => validateGitHubOAuthCallback({
      receivedState: "wrong-state",
      expectedState: "valid-state",
      code: "test-code",
      providerError: null
    }),
    /Invalid OAuth state/
  );
});

test("rejects a callback with missing state", () => {
  assert.throws(
    () => validateGitHubOAuthCallback({
      receivedState: null,
      expectedState: "valid-state",
      code: "test-code"
    }),
    /Missing OAuth state/
  );
});

test("rejects a callback when GitHub authorization is denied", () => {
  assert.throws(
    () => validateGitHubOAuthCallback({
      receivedState: "valid-state",
      expectedState: "valid-state",
      code: null,
      providerError: "access_denied"
    }),
    /authorization was denied/
  );
});

test("rejects a callback with missing authorization code", () => {
  assert.throws(
    () => validateGitHubOAuthCallback({
      receivedState: "valid-state",
      expectedState: "valid-state",
      code: null,
      providerError: null
    }),
    /Missing OAuth authorization code/
  );
});
