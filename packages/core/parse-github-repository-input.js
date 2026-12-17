/**
 * Parse a GitHub repository URL or owner/repository shorthand.
 * Only public GitHub.com repository URLs are accepted by the import UI.
 */
export function parseGitHubRepositoryInput(value) {
  if (typeof value !== "string" || !value.trim()) {
    throw new TypeError("Enter a GitHub repository URL");
  }

  const input = value.trim();
  let parts;

  if (/^[A-Za-z0-9_.-]+\/[A-Za-z0-9_.-]+$/.test(input)) {
    parts = input.split("/");
  } else {
    let url;
    try {
      url = new URL(input);
    } catch {
      throw new TypeError("Enter a valid GitHub repository URL");
    }

    if (url.protocol !== "https:" || url.hostname.toLowerCase() !== "github.com") {
      throw new TypeError("Only https://github.com repository URLs are supported");
    }

    parts = url.pathname.split("/").filter(Boolean);
    if (parts.length !== 2) {
      throw new TypeError("Use a repository URL such as https://github.com/owner/repository");
    }
  }

  const [owner, repository] = parts;
  if (!owner || !repository || repository.endsWith(".git")) {
    throw new TypeError("Enter a repository URL without the .git suffix");
  }

  return {
    owner,
    repository,
    fullName: owner + "/" + repository
  };
}
