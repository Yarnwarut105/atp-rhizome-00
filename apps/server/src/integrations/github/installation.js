
/**
 * Parse the callback query parameters sent by GitHub
 * after a user installs or updates the GitHub App.
 *
 * Important:
 * installation_id is untrusted input.
 * It must be verified against the authenticated user
 * before accessing any repository.
 */
export function parseInstallationCallback(requestUrl) {
  if (
    typeof requestUrl !== "string" ||
    !requestUrl.trim()
  ) {
    throw new TypeError("requestUrl must be a non-empty string");
  }

  const url = new URL(requestUrl, "http://localhost");

  const installationId =
    url.searchParams.get("installation_id");

  const setupAction =
    url.searchParams.get("setup_action");

  if (
    !installationId ||
    !/^\d+$/.test(installationId)
  ) {
    throw new Error("Invalid installation_id");
  }

  if (
    setupAction !== "install" &&
    setupAction !== "update"
  ) {
    throw new Error("Invalid setup_action");
  }

  return {
    installationId,
    setupAction
  };
}
