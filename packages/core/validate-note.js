/**
 * Validate a parsed ATP Rhizome Note against the MVP v1 metadata contract.
 * This validates one Note; cross-Note UUID uniqueness is handled separately.
 */

const NOTE_TYPES = new Set([
  "interpretation",
  "question",
  "argument",
  "connection",
  "quotation"
]);

const UUID_PATTERN = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
const DATE_PATTERN = /^\d{4}-\d{2}-\d{2}$/;

function isRealDate(value) {
  if (typeof value !== "string" || !DATE_PATTERN.test(value)) return false;
  const [year, month, day] = value.split("-").map(Number);
  const date = new Date(Date.UTC(year, month - 1, day));
  return date.getUTCFullYear() === year &&
    date.getUTCMonth() === month - 1 &&
    date.getUTCDate() === day;
}

function isNonEmptyString(value) {
  return typeof value === "string" && value.trim().length > 0;
}

export function validateNote(parsedNote) {
  if (!parsedNote || typeof parsedNote !== "object" || !parsedNote.metadata ||
      typeof parsedNote.metadata !== "object" || Array.isArray(parsedNote.metadata)) {
    throw new TypeError("parsedNote must contain a metadata object");
  }

  const metadata = parsedNote.metadata;
  const errors = [];

  if (!isNonEmptyString(metadata.id) || !UUID_PATTERN.test(metadata.id)) {
    errors.push({ field: "id", message: "id must be a valid UUID" });
  }

  for (const field of ["title", "author"]) {
    if (!isNonEmptyString(metadata[field])) {
      errors.push({ field, message: `${field} is required and must be a non-empty string` });
    }
  }

  if (!NOTE_TYPES.has(metadata.type)) {
    errors.push({
      field: "type",
      message: `type must be one of: ${[...NOTE_TYPES].join(", ")}`
    });
  }

  if (!isRealDate(metadata.date)) {
    errors.push({ field: "date", message: "date must be a real calendar date in YYYY-MM-DD format" });
  }

  for (const field of ["plateau", "pages", "links"]) {
    if (metadata[field] === undefined) continue;
    if (!Array.isArray(metadata[field]) ||
        metadata[field].some(value => !isNonEmptyString(value))) {
      errors.push({
        field,
        message: `${field} must be an array of non-empty strings when provided`
      });
    }
  }

  return {
    valid: errors.length === 0,
    errors
  };
}

/**
 * Check UUID uniqueness across parsed Notes.
 * Each input item is the result returned by parseNote().
 */
export function validateUniqueNoteIds(parsedNotes) {
  if (!Array.isArray(parsedNotes)) {
    throw new TypeError("parsedNotes must be an array");
  }

  const firstIndexById = new Map();
  const errors = [];

  parsedNotes.forEach((note, index) => {
    const id = note?.metadata?.id;
    if (!isNonEmptyString(id) || !UUID_PATTERN.test(id)) return;

    const normalizedId = id.toLowerCase();
    if (firstIndexById.has(normalizedId)) {
      errors.push({
        field: "id",
        id,
        index,
        firstIndex: firstIndexById.get(normalizedId),
        message: `duplicate Note UUID: ${id}`
      });
    } else {
      firstIndexById.set(normalizedId, index);
    }
  });

  return {
    valid: errors.length === 0,
    errors
  };
}
