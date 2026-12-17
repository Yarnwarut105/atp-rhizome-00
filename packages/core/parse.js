/**
 * ATP Rhizome
 * Core Markdown Note Parser
 *
 * Supports the YAML frontmatter subset used by the MVP Note contract:
 * scalar values, quoted scalars, block lists, and inline lists.
 * The Markdown body remains untouched apart from the separator newline.
 */

function parseScalar(value) {
  const trimmed = value.trim();

  if (!trimmed) return "";

  if (trimmed.startsWith('"') && trimmed.endsWith('"')) {
    try {
      return JSON.parse(trimmed);
    } catch {
      throw new SyntaxError(`Invalid quoted YAML string: ${trimmed}`);
    }
  }

  if (trimmed.startsWith("'") && trimmed.endsWith("'")) {
    return trimmed.slice(1, -1).replace(/''/g, "'");
  }

  if (trimmed === "null" || trimmed === "~") return null;
  if (trimmed === "true") return true;
  if (trimmed === "false") return false;

  return trimmed;
}

function parseInlineList(value) {
  const inner = value.trim().slice(1, -1).trim();
  if (!inner) return [];

  const items = [];
  let current = "";
  let quote = null;

  for (let i = 0; i < inner.length; i++) {
    const char = inner[i];

    if ((char === '"' || char === "'") && (quote === null || quote === char)) {
      if (quote === char && inner[i - 1] !== "\\") {
        quote = null;
      } else if (quote === null) {
        quote = char;
      }
    }

    if (char === "," && quote === null) {
      items.push(parseScalar(current));
      current = "";
    } else {
      current += char;
    }
  }

  if (quote !== null) {
    throw new SyntaxError("Unclosed quote in YAML inline list");
  }

  items.push(parseScalar(current));
  return items;
}

function parseFrontmatter(lines) {
  const metadata = {};
  let activeListKey = null;

  for (const line of lines) {
    if (!line.trim() || line.trimStart().startsWith("#")) continue;

    const listItem = line.match(/^\s+-\s+(.*)$/);
    if (listItem) {
      if (!activeListKey) {
        throw new SyntaxError("YAML list item has no parent key");
      }
      metadata[activeListKey].push(parseScalar(listItem[1]));
      continue;
    }

    const separatorIndex = line.indexOf(":");
    if (separatorIndex === -1) {
      throw new SyntaxError(`Invalid frontmatter line: ${line}`);
    }

    const key = line.slice(0, separatorIndex).trim();
    const value = line.slice(separatorIndex + 1).trim();

    if (!/^[A-Za-z][A-Za-z0-9_-]*$/.test(key)) {
      throw new SyntaxError(`Invalid frontmatter key: ${key}`);
    }
    if (Object.hasOwn(metadata, key)) {
      throw new SyntaxError(`Duplicate frontmatter key: ${key}`);
    }

    activeListKey = null;

    if (!value) {
      metadata[key] = [];
      activeListKey = key;
    } else if (value.startsWith("[") && value.endsWith("]")) {
      metadata[key] = parseInlineList(value);
    } else if (value.startsWith("[") || value.endsWith("]")) {
      throw new SyntaxError(`Invalid inline list for key: ${key}`);
    } else {
      metadata[key] = parseScalar(value);
    }
  }

  return metadata;
}

export function parseNote(markdown) {
  if (typeof markdown !== "string") {
    throw new TypeError("Input must be a string");
  }

  const normalized = markdown.replace(/\r\n?/g, "\n");
  const lines = normalized.split("\n");
  const hasFrontmatter = lines[0]?.trim() === "---";
  let closingIndex = -1;

  if (hasFrontmatter) {
    for (let i = 1; i < lines.length; i++) {
      if (lines[i].trim() === "---") {
        closingIndex = i;
        break;
      }
    }
  }

  const hasValidFrontmatter = hasFrontmatter && closingIndex !== -1;
  const metadata = hasValidFrontmatter
    ? parseFrontmatter(lines.slice(1, closingIndex))
    : {};

  const bodyLines = hasValidFrontmatter
    ? lines.slice(closingIndex + 1)
    : lines;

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
