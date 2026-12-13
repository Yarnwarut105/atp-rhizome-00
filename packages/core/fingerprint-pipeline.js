
import { parseNote } from "./parse.js";
import { createFingerprint } from "./fingerprint.js";
import { createFingerprintRecord } from "./fingerprint-record.js";

export function createNoteFingerprintRecord({
  id,
  markdown
}) {
  const parsed = parseNote(markdown);

  const fingerprint = createFingerprint(parsed.body);

  return createFingerprintRecord({
    id,
    source: parsed.metadata,
    fingerprint
  });
}
