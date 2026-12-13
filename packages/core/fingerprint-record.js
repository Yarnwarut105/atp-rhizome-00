
export function createFingerprintRecord({
  id,
  source,
  fingerprint
}) {
  if (!id || typeof id !== "string") {
    throw new TypeError("id must be a non-empty string");
  }

  if (
    !source ||
    typeof source !== "object" ||
    Array.isArray(source)
  ) {
    throw new TypeError("source must be an object");
  }

  if (typeof fingerprint !== "string" || !fingerprint) {
    throw new TypeError("fingerprint must be a non-empty string");
  }

  return {
    id,
    source: {
      title: source.title ?? null,
      author: source.author ?? null,
      url: source.url ?? null
    },
    algorithm: "sha256",
    fingerprint,
    version: 1
  };
}

