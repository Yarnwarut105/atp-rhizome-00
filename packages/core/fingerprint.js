
import { createHash } from "node:crypto";

export function createFingerprint(text) {
  if (typeof text !== "string") {
    throw new TypeError("Input must be a string");
  }

  return createHash("sha256")
    .update(text, "utf8")
    .digest("hex");
}
