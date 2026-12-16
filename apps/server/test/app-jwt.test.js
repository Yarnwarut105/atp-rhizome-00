
import test from "node:test";
import assert from "node:assert/strict";

import {
  generateKeyPairSync,
  verify
} from "node:crypto";

import {
  createGitHubAppJWT
} from "../src/integrations/github/app-jwt.js";

function createTestKeys() {
  return generateKeyPairSync("rsa", {
    modulusLength: 2048,
    publicKeyEncoding: {
      type: "spki",
      format: "pem"
    },
    privateKeyEncoding: {
      type: "pkcs8",
      format: "pem"
    }
  });
}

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

test("creates a JWT with three segments", () => {
  const keys = createTestKeys();

  withEnv({
    GITHUB_CLIENT_ID: "test-client-id",
    GITHUB_APP_PRIVATE_KEY: keys.privateKey
  }, () => {
    const token = createGitHubAppJWT();

    assert.equal(token.split(".").length, 3);
  });
});

test("creates a JWT with the correct header and payload", () => {
  const keys = createTestKeys();

  withEnv({
    GITHUB_CLIENT_ID: "test-client-id",
    GITHUB_APP_PRIVATE_KEY: keys.privateKey
  }, () => {
    const token = createGitHubAppJWT();

    const [encodedHeader, encodedPayload] = token.split(".");

    const header = JSON.parse(
      Buffer.from(encodedHeader, "base64url").toString()
    );

    const payload = JSON.parse(
      Buffer.from(encodedPayload, "base64url").toString()
    );

    const now = Math.floor(Date.now() / 1000);

    assert.deepEqual(header, {
      alg: "RS256",
      typ: "JWT"
    });

    assert.equal(payload.iss, "test-client-id");
    assert.ok(payload.iat <= now);
    assert.ok(payload.iat >= now - 61);
    assert.equal(payload.exp - payload.iat, 600);
  });
});

test("creates a JWT with a valid RSA signature", () => {
  const keys = createTestKeys();

  withEnv({
    GITHUB_CLIENT_ID: "test-client-id",
    GITHUB_APP_PRIVATE_KEY: keys.privateKey
  }, () => {
    const token = createGitHubAppJWT();

    const parts = token.split(".");
    const unsignedToken = `${parts[0]}.${parts[1]}`;

    const signature = Buffer.from(
      parts[2],
      "base64url"
    );

    const isValid = verify(
      "RSA-SHA256",
      Buffer.from(unsignedToken),
      keys.publicKey,
      signature
    );

    assert.equal(isValid, true);
  });
});

test("rejects missing GitHub Client ID", () => {
  const keys = createTestKeys();

  withEnv({
    GITHUB_CLIENT_ID: "",
    GITHUB_APP_PRIVATE_KEY: keys.privateKey
  }, () => {
    assert.throws(
      () => createGitHubAppJWT(),
      /GITHUB_CLIENT_ID/
    );
  });
});

test("rejects missing GitHub App Private Key", () => {
  withEnv({
    GITHUB_CLIENT_ID: "test-client-id",
    GITHUB_APP_PRIVATE_KEY: ""
  }, () => {
    assert.throws(
      () => createGitHubAppJWT(),
      /GITHUB_APP_PRIVATE_KEY/
    );
  });
});
