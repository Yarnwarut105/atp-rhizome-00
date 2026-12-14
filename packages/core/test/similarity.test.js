
import test from "node:test";
import assert from "node:assert/strict";

import {
  createCharacterShingles,
  calculateJaccardSimilarity
} from "../similarity.js";

test("creates character shingles", () => {
  const result = createCharacterShingles("abcdef", {
    size: 3
  });

  assert.deepEqual(result, [
    "abc",
    "bcd",
    "cde",
    "def"
  ]);
});

test("returns identical similarity for identical text", () => {
  const result = calculateJaccardSimilarity(
    "This is a sample text",
    "This is a sample text"
  );

  assert.equal(result, 1);
});

test("normalizes case and whitespace", () => {
  const result = calculateJaccardSimilarity(
    "Hello   World",
    "hello world"
  );

  assert.equal(result, 1);
});

test("detects partial similarity", () => {
  const result = calculateJaccardSimilarity(
    "the quick brown fox",
    "the quick brown dog"
  );

  assert.ok(result > 0);
  assert.ok(result < 1);
});

test("returns zero for empty text", () => {
  const result = calculateJaccardSimilarity(
    "",
    "some content"
  );

  assert.equal(result, 0);
});

test("rejects non-string input", () => {
  assert.throws(
    () => createCharacterShingles(123),
    TypeError
  );
});

test("rejects invalid shingle size", () => {
  assert.throws(
    () => createCharacterShingles("hello", {
      size: 0
    }),
    TypeError
  );
});
