
export function createCharacterShingles(
  text,
  { size = 5 } = {}
) {
  if (typeof text !== "string") {
    throw new TypeError("text must be a string");
  }

  if (!Number.isInteger(size) || size < 1) {
    throw new TypeError("size must be a positive integer");
  }

  const normalized = text
    .normalize("NFC")
    .toLowerCase()
    .replace(/\s+/g, " ")
    .trim();

  if (!normalized) {
    return [];
  }

  const characters = Array.from(normalized);

  if (characters.length < size) {
    return [normalized];
  }

  const shingles = new Set();

  for (let i = 0; i <= characters.length - size; i++) {
    shingles.add(
      characters.slice(i, i + size).join("")
    );
  }

  return [...shingles];
}

export function calculateJaccardSimilarity(
  textA,
  textB,
  { shingleSize = 5 } = {}
) {
  const shinglesA = new Set(
    createCharacterShingles(textA, {
      size: shingleSize
    })
  );

  const shinglesB = new Set(
    createCharacterShingles(textB, {
      size: shingleSize
    })
  );

  if (shinglesA.size === 0 || shinglesB.size === 0) {
    return 0;
  }

  let intersection = 0;

  for (const shingle of shinglesA) {
    if (shinglesB.has(shingle)) {
      intersection++;
    }
  }

  const union = new Set([
    ...shinglesA,
    ...shinglesB
  ]);

  return intersection / union.size;
}
