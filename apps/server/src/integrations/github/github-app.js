
const GITHUB_APP_URL = "https://github.com/apps";

function readRequiredEnv(name) {
  const value = process.env[name];

  if (!value || !value.trim()) {
    throw new Error(`Missing environment variable: ${name}`);
  }

  return value.trim();
}

export function getGitHubAppPublicConfig() {
  return {
    appId: process.env.GITHUB_APP_ID,
    appSlug: process.env.GITHUB_APP_SLUG,
    clientId: process.env.GITHUB_CLIENT_ID
  };
}

export function getGitHubAppPrivateConfig() {
  return {
    clientSecret: readRequiredEnv("GITHUB_CLIENT_SECRET"),
    privateKey: readRequiredEnv(
      "GITHUB_APP_PRIVATE_KEY"
    ).replace(/\\n/g, "\n")
  };
}

export function getGitHubAppSigningConfig() {
  const { clientId } = getGitHubAppPublicConfig();

  if (!clientId) {
    throw new Error("Missing GITHUB_CLIENT_ID");
  }

  const privateKey = readRequiredEnv(
    "GITHUB_APP_PRIVATE_KEY"
  ).replace(/\\n/g, "\n");

  return {
    clientId,
    privateKey
  };
}

export function buildInstallationUrl() {
  const { appSlug } = getGitHubAppPublicConfig();

  if (!appSlug) {
    throw new Error("Missing GITHUB_APP_SLUG");
  }

  return `${GITHUB_APP_URL}/${encodeURIComponent(appSlug)}/installations/new`;
}

export function getGitHubAppOAuthConfig() {
  const { clientId } = getGitHubAppPublicConfig();

  if (!clientId) {
    throw new Error("Missing GITHUB_CLIENT_ID");
  }

  const clientSecret = readRequiredEnv(
    "GITHUB_CLIENT_SECRET"
  );

  return {
    clientId,
    clientSecret
  };
}
