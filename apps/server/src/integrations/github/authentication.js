import {
  getGitHubAppOAuthConfig
} from "./github-app.js";

import {
  createHash,
  randomBytes,
  timingSafeEqual
} from "node:crypto";

import {
  getGitHubAppPublicConfig
} from "./github-app.js";

const GITHUB_AUTHORIZE_URL =
  "https://github.com/login/oauth/authorize";

function readRequiredEnv(name) {
  const value = process.env[name];

  if (!value || !value.trim()) {
    throw new Error(`Missing environment variable: ${name}`);
  }

  return value.trim();
}

export function createGitHubAuthorizationRequest() {
  const { clientId } = getGitHubAppPublicConfig();

  if (!clientId) {
    throw new Error("Missing GITHUB_CLIENT_ID");
  }

  const redirectUri = readRequiredEnv(
    "GITHUB_CALLBACK_URL"
  );

  const state = randomBytes(32).toString("base64url");

  const codeVerifier = randomBytes(32).toString("base64url");

  const codeChallenge = createHash("sha256")
    .update(codeVerifier)
    .digest("base64url");

  const url = new URL(GITHUB_AUTHORIZE_URL);

  url.searchParams.set("client_id", clientId);
  url.searchParams.set("redirect_uri", redirectUri);
  url.searchParams.set("state", state);
  url.searchParams.set("code_challenge", codeChallenge);
  url.searchParams.set("code_challenge_method", "S256");

  return {
    authorizationUrl: url.toString(),
    state,
    codeVerifier
  };
}

export function validateGitHubOAuthCallback({
  receivedState,
  expectedState,
  code,
  providerError
}) {
  if (
    typeof receivedState !== "string" ||
    typeof expectedState !== "string" ||
    !receivedState ||
    !expectedState
  ) {
    throw new Error("Missing OAuth state");
  }

  const received = Buffer.from(receivedState);
  const expected = Buffer.from(expectedState);

  if (
    received.length !== expected.length ||
    !timingSafeEqual(received, expected)
  ) {
    throw new Error("Invalid OAuth state");
  }

  if (providerError) {
    throw new Error("GitHub authorization was denied");
  }

  if (typeof code !== "string" || !code) {
    throw new Error("Missing OAuth authorization code");
  }

  return { code };
}
