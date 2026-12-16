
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

const GITHUB_API_VERSION = "2026-03-10";

export async function userCanAccessInstallation(
  accessToken,
  installationId
) {
  if (
    typeof accessToken !== "string" ||
    !accessToken
  ) {
    throw new TypeError("Invalid GitHub access token");
  }

  if (
    typeof installationId !== "string" ||
    !/^\d+$/.test(installationId)
  ) {
    throw new TypeError("Invalid installation ID");
  }

  const perPage = 100;
  let page = 1;
  let scanned = 0;
  let totalCount = null;

  while (totalCount === null || scanned < totalCount) {
    const url = new URL(
      "https://api.github.com/user/installations"
    );

    url.searchParams.set("per_page", String(perPage));
    url.searchParams.set("page", String(page));

    const response = await fetch(url, {
      method: "GET",
      headers: {
        Accept: "application/vnd.github+json",
        Authorization: `Bearer ${accessToken}`,
        "X-GitHub-Api-Version": GITHUB_API_VERSION
      }
    });

    if (!response.ok) {
      throw new Error(
        "Failed to retrieve accessible GitHub installations"
      );
    }

    const result = await response.json();

    if (
      !result ||
      !Number.isSafeInteger(result.total_count) ||
      !Array.isArray(result.installations)
    ) {
      throw new Error(
        "Invalid GitHub installations response"
      );
    }

    if (totalCount === null) {
      totalCount = result.total_count;
    }

    for (const installation of result.installations) {
      if (
        !installation ||
        !Number.isSafeInteger(installation.id)
      ) {
        throw new Error(
          "Invalid GitHub installation data"
        );
      }

      if (String(installation.id) === installationId) {
        return true;
      }
    }

    scanned += result.installations.length;

    if (
      result.installations.length === 0 &&
      scanned < totalCount
    ) {
      throw new Error(
        "Incomplete GitHub installations response"
      );
    }

    page += 1;
  }

  return false;
}

