/**
 * Parse the intentionally small YAML subset used by .atp-rhizome.yml.
 * Supported format: version: 1 and a block-list note_paths field.
 */
export function parseRepositoryManifest(source) {
  if (typeof source !== "string") {
    throw new TypeError("manifest source must be a string");
  }

  const lines = source.replace(/\r\n?/g, "\n").split("\n");
  const values = new Map();
  let activeList = null;
  const errors = [];

  for (let index = 0; index < lines.length; index += 1) {
    const line = lines[index];
    if (!line.trim() || line.trimStart().startsWith("#")) continue;

    const item = line.match(/^\s+-\s+(.+?)\s*$/);
    if (item) {
      if (activeList !== "note_paths") {
        errors.push(`Line ${index + 1}: list item must belong to note_paths`);
      } else {
        values.get("note_paths").push(unquote(item[1]));
      }
      continue;
    }

    const pair = line.match(/^([A-Za-z][A-Za-z0-9_-]*):(?:\s*(.*))?$/);
    if (!pair) {
      errors.push(`Line ${index + 1}: invalid manifest syntax`);
      activeList = null;
      continue;
    }

    const key = pair[1];
    const value = pair[2] ?? "";
    if (key !== "version" && key !== "note_paths") {
      errors.push(`Line ${index + 1}: unsupported manifest key ${key}`);
      activeList = null;
      continue;
    }
    if (values.has(key)) {
      errors.push(`Line ${index + 1}: duplicate key ${key}`);
      activeList = null;
      continue;
    }

    if (key === "note_paths" && value === "") {
      values.set(key, []);
      activeList = key;
    } else {
      values.set(key, value.trim());
      activeList = null;
    }
  }

  if (values.get("version") !== "1") {
    errors.push("version must be 1");
  }
  if (!Array.isArray(values.get("note_paths")) || values.get("note_paths").length === 0) {
    errors.push("note_paths must be a non-empty block list");
  }

  const normalized = [];
  for (const rawPath of Array.isArray(values.get("note_paths")) ? values.get("note_paths") : []) {
    if (typeof rawPath !== "string" || !rawPath.trim()) {
      errors.push("note_paths entries must be non-empty strings");
      continue;
    }

    const path = rawPath.trim().replace(/\/$/, "");
    const segments = path.split("/");
    if (
      path.startsWith("/") ||
      path.includes("\\") ||
      segments.some(segment => !segment || segment === "." || segment === "..") ||
      segments.some(segment => segment.toLowerCase() === ".git") ||
      path.toLowerCase() === ".atp-rhizome.yml"
    ) {
      errors.push(`unsafe note path: ${rawPath}`);
      continue;
    }
    normalized.push(path);
  }

  const unique = new Set(normalized);
  if (unique.size !== normalized.length) {
    errors.push("note_paths must not contain duplicates");
  }

  const sorted = [...unique].sort();
  for (let index = 0; index < sorted.length; index += 1) {
    for (let next = index + 1; next < sorted.length; next += 1) {
      if (sorted[next].startsWith(sorted[index] + "/")) {
        errors.push("note_paths must not overlap: " + sorted[index] + " and " + sorted[next]);
      }
    }
  }

  return {
    valid: errors.length === 0,
    version: 1,
    notePaths: [...unique],
    errors
  };
}

function unquote(value) {
  const trimmed = value.trim();
  if (trimmed.startsWith('"') && trimmed.endsWith('"')) {
    return trimmed.slice(1, -1).replace(/\\"/g, '"');
  }
  if (trimmed.startsWith("'") && trimmed.endsWith("'")) {
    return trimmed.slice(1, -1).replace(/''/g, "'");
  }
  return trimmed;
}

export function isPathWithinNoteDirectories(filePath, notePaths) {
  if (typeof filePath !== "string" || !Array.isArray(notePaths)) return false;
  return notePaths.some(directory =>
    typeof directory === "string" && filePath.startsWith(directory + "/")
  );
}
