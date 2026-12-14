
import test from "node:test";
import assert from "node:assert/strict";
import { findSimilarContent } from "../similarity.js";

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

test("finds content above the similarity threshold", () => {
  const results = findSimilarContent({
    text: "the quick brown fox",
    sources: [
      {
        id: "source-001",
        content: "the quick brown fox"
      },
      {
        id: "source-002",
        content: "completely unrelated content"
      }
    ],
    threshold: 0.8
  });

  assert.equal(results.length, 1);
  assert.equal(results[0].id, "source-001");
  assert.equal(results[0].similarity, 1);
});

test("sorts similar content by descending similarity", () => {
  const results = findSimilarContent({
    text: "the quick brown fox",
    sources: [
      {
        id: "source-001",
        content: "the quick brown dog"
      },
      {
        id: "source-002",
        content: "the quick brown fox"
      }
    ],
    threshold: 0.1
  });

  assert.ok(
    results[0].similarity >= results[1].similarity
  );
});

test("returns an empty array when no source meets threshold", () => {
  const results = findSimilarContent({
    text: "original content",
    sources: [
      {
        id: "source-001",
        content: "unrelated material"
      }
    ],
    threshold: 0.9
  });

  assert.deepEqual(results, []);
});

test("returns an empty array for empty source collection", () => {
  const results = findSimilarContent({
    text: "some content",
    sources: []
  });

  assert.deepEqual(results, []);
});

test("rejects invalid threshold", () => {
  assert.throws(
    () => findSimilarContent({
      text: "hello",
      sources: [],
      threshold: 1.5
    }),
    TypeError
  );
});

test("rejects invalid source records", () => {
  assert.throws(
    () => findSimilarContent({
      text: "hello",
      sources: [
        {
          id: "source-001"
        }
      ]
    }),
    TypeError
  );
});
