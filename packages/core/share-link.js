/** The shared repository list travels in the page URL: ?repos=owner/a,owner/b */
import { parseGitHubRepositoryInput } from "./parse-github-repository-input.js";

export function normalizeRepositories(values) {
  const byKey = new Map();
  for (const value of values) {
    try {
      const { fullName } = parseGitHubRepositoryInput(value.trim());
      if (!byKey.has(fullName.toLowerCase())) byKey.set(fullName.toLowerCase(), fullName);
    } catch { /* skip entries that are not GitHub repositories */ }
  }
  return [...byKey.values()];
}

export function repositoriesFromSearch(search) {
  const params = new URLSearchParams(search);
  return normalizeRepositories(
    [params.get("repos"), params.get("repo")].filter(Boolean).join(",").split(",")
  );
}

export function buildShareLink(pageUrl, repositories) {
  const url = new URL(pageUrl);
  url.hash = "";
  url.search = repositories.length
    ? "?repos=" + repositories.map(name => name.split("/").map(encodeURIComponent).join("/")).join(",")
    : "";
  return url.href;
}
