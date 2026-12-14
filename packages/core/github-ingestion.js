
export function ingestGitHubNotes({
  repository,
  files
}) {
  if (typeof repository !== "string" || !repository.trim()) {
    throw new TypeError("repository must be a non-empty string");
  }

  if (!Array.isArray(files)) {
    throw new TypeError("files must be an array");
  }

  return files
    .filter(file => {
      if (!file || typeof file.path !== "string") {
        return false;
      }

      return /\.(md|markdown)$/i.test(file.path);
    })
    .map(file => {
      if (typeof file.content !== "string") {
        throw new TypeError("Markdown file content must be a string");
      }

      return {
        id: `${repository}:${file.path}`,
        markdown: file.content
      };
    });
}
