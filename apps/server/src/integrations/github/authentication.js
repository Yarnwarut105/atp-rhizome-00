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
  url.searchParams.set("scope", "public_repo");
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

const GITHUB_TOKEN_URL =
  "https://github.com/login/oauth/access_token";



export async function exchangeGitHubAuthorizationCode({
  code,
  codeVerifier
}) {
  if (
    typeof code !== "string" ||
    !code ||
    typeof codeVerifier !== "string" ||
    !codeVerifier
  ) {
    throw new TypeError("Invalid OAuth exchange parameters");
  }

  const { clientId, clientSecret } =
    getGitHubAppOAuthConfig();

  const redirectUri = readRequiredEnv(
    "GITHUB_CALLBACK_URL"
  );

  const body = new URLSearchParams({
    client_id: clientId,
    client_secret: clientSecret,
    code,
    redirect_uri: redirectUri,
    code_verifier: codeVerifier
  });

  const response = await fetch(
    "https://github.com/login/oauth/access_token",
    {
      method: "POST",
      headers: {
        Accept: "application/json",
        "Content-Type": "application/x-www-form-urlencoded"
      },
      body
    }
  );

  if (!response.ok) {
    throw new Error("GitHub token exchange failed");
  }

  const result = await response.json();

  if (
    typeof result.access_token !== "string" ||
    !result.access_token
  ) {
    throw new Error("GitHub did not return an access token");
  }

  return {
    accessToken: result.access_token
  };
}

export async function getGitHubAuthenticatedUser(accessToken) {
  if (
    typeof accessToken !== "string" ||
    !accessToken
  ) {
    throw new TypeError("Invalid GitHub access token");
  }

  const response = await fetch(
    "https://api.github.com/user",
    {
      method: "GET",
      headers: {
        Accept: "application/vnd.github+json",
        Authorization: `Bearer ${accessToken}`,
        "X-GitHub-Api-Version": "2026-03-10"
      }
    }
  );

  if (!response.ok) {
    throw new Error("Failed to retrieve GitHub user");
  }

  const user = await response.json();

  if (
    !Number.isInteger(user.id) ||
    typeof user.login !== "string"
  ) {
    throw new Error("Invalid GitHub user response");
  }

  return {
    id: user.id,
    username: user.login,
    name: user.name,
    avatarUrl: user.avatar_url,
    profileUrl: user.html_url
  };
}

