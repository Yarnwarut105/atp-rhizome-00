
const GITHUB_APP_URL = "https://github.com/apps";

function readRequiredEnv(name) {
  const value = process.env[name];

  if (!value || !value.trim()) {
    throw new Error(`Missing environment variable: ${name}`);
  }

  return value.trim();
}

export function getGitHubAppConfig() {
  const appId = readRequiredEnv("GITHUB_APP_ID");
  const appSlug = readRequiredEnv("GITHUB_APP_SLUG");
  const clientId = readRequiredEnv("GITHUB_CLIENT_ID");
  const clientSecret = readRequiredEnv("GITHUB_CLIENT_SECRET");

  const privateKey = readRequiredEnv(
    "GITHUB_APP_PRIVATE_KEY"
  ).replace(/\\n/g, "\n");

  return {
    appId,
    appSlug,
    clientId,
    clientSecret,
    privateKey
  };
}

export function buildInstallationUrl() {
  const { appSlug } = getGitHubAppConfig();

  return `${GITHUB_APP_URL}/${encodeURIComponent(appSlug)}/installations/new`;
}
