/**
 * ATP Rhizome
 * Core Markdown Parser
 *
 * Status: Initial implementation
 */

export function parseNote(markdown) {
  if (typeof markdown !== "string") {
    throw new TypeError("Input must be a string");
  }

  const lines = markdown.split("\n");
  const hasFrontmatter = lines[0] === "---";

  let metadataLines = [];
  let closingIndex = -1;

  if (hasFrontmatter) {
    for (let i = 1; i < lines.length; i++) {
      if (lines[i] === "---") {
        closingIndex = i;
        break;
      }
    }
  }

  if (hasFrontmatter && closingIndex !== -1) {
    metadataLines = lines.slice(1, closingIndex);
  }

  let bodyLines;

  if (hasFrontmatter && closingIndex !== -1) {
    bodyLines = lines.slice(closingIndex + 1);
  } else {
    bodyLines = lines;
  }

  const metadata = {};

  for (const line of metadataLines) {
    if (!line.trim()) continue;

    const separatorIndex = line.indexOf(":");
    if (separatorIndex === -1) continue;

    const key = line.slice(0, separatorIndex).trim();
    const value = line.slice(separatorIndex + 1).trim();

    if (!key) continue;

    metadata[key] = value;
  }

  const body = bodyLines.join("\n").replace(/^\n/, "");

  return {
    raw: markdown,
    metadata,
    body,
    links: [...body.matchAll(/\[\[(.*?)\]\]/g)]
  .map(match => match[1].trim())
  .filter(Boolean)
  };
}
