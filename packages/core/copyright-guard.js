
import { createFingerprint } from "./fingerprint.js";
import { findSimilarContent } from "./similarity.js";

export function evaluateCopyrightGuard({
  parsedNote,
  fingerprintRecords,
  onExactMatch = "block",
  similaritySources = [],
  similarityThreshold = 0.8,
  shingleSize = 5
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

  if (!Array.isArray(similaritySources)) {
    throw new TypeError("similaritySources must be an array");
  }

  const candidateFingerprint = createFingerprint(
    parsedNote.body
  );

  const exactMatches = fingerprintRecords.filter(record =>
    record &&
    record.algorithm === "sha256" &&
    record.fingerprint === candidateFingerprint
  );

  if (exactMatches.length > 0) {
    const result = {
      decision: onExactMatch,
      matches: exactMatches.map(record => ({
        id: record.id,
        algorithm: record.algorithm
      })),
      reason: "Exact fingerprint match found"
    };

    if (onExactMatch === "redact") {
      result.redactedBody = "";
    }

    if (onExactMatch === "metadata-only") {
      result.metadata = parsedNote.metadata ?? {};
    }

    return result;
  }

  const similarMatches = findSimilarContent({
    text: parsedNote.body,
    sources: similaritySources,
    threshold: similarityThreshold,
    shingleSize
  });

  if (similarMatches.length > 0) {
    return {
      decision: "review",
      matches: similarMatches,
      reason: "Similar content found; further review required"
    };
  }

  return {
    decision: "allow",
    matches: [],
    reason: "No exact or similar content found"
  };
}
