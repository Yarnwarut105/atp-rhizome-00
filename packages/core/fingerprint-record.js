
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
  
  for (const field of ["title", "author", "url"]) {
    const value = source[field];

    if (
      value !== undefined &&
      value !== null &&
      typeof value !== "string"
    ) {
      throw new TypeError(`${field} must be a string or null`);
    }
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

