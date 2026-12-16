const GITHUB_APP_URL = "https://github.com/apps";

export const GITHUB_APP = {
  appId: "6246572",
  slug: "atp-rhizome"
};

export function buildInstallationUrl() {
  return `${GITHUB_APP_URL}/${GITHUB_APP.slug}/installations/new`;
}
