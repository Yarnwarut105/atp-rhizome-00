
import { createFingerprint } from "./fingerprint.js";

export function evaluateCopyrightGuard({
  parsedNote,
  fingerprintRecords,
  onExactMatch = "block"
}) {
  if (
    !parsedNote ||
    typeof parsedNote !== "object" ||
    typeof parsedNote.body !== "string"
  ) {
    throw new TypeError("parsedNote.body must be a string");
  }

  if (!Array.isArray(fingerprintRecords)) {
    throw new TypeError("fingerprintRecords must be an array");
  }

  const allowedDecisions = [
    "block",
    "redact",
    "metadata-only"
  ];

  if (!allowedDecisions.includes(onExactMatch)) {
    throw new TypeError("Invalid exact-match decision");
  }

  const candidateFingerprint = createFingerprint(
    parsedNote.body
  );

  const matches = fingerprintRecords.filter(record =>
    record &&
    record.algorithm === "sha256" &&
    record.fingerprint === candidateFingerprint
  );

  if (matches.length === 0) {
    return {
      decision: "allow",
      matches: [],
      reason: "No exact fingerprint match found"
    };
  }

  const result = {
    decision: onExactMatch,
    matches: matches.map(record => ({
      id: record.id,
      algorithm: record.algorithm
    })),
    reason: "Exact fingerprint match found"
  };

  if (onExactMatch === "metadata-only") {
    result.metadata = parsedNote.metadata ?? {};
  }

  if (onExactMatch === "redact") {
    result.redactedBody = "";
  }

  return result;
}
