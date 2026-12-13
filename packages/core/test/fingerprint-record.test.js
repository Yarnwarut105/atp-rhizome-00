
import test from "node:test";
import assert from "node:assert/strict";

import { createFingerprintRecord } from "../fingerprint-record.js";

test("creates a fingerprint record", () => {
  const record = createFingerprintRecord({
    id: "fp-001",
    source: {
      title: "Test Note",
      author: "Dev",
      url: null
    },
    fingerprint: "a1b2c3"
  });

  assert.deepEqual(record, {
    id: "fp-001",
    source: {
      title: "Test Note",
      author: "Dev",
      url: null
    },
    algorithm: "sha256",
    fingerprint: "a1b2c3",
    version: 1
  });
});

test("rejects missing id", () => {
  assert.throws(
    () => createFingerprintRecord({
      source: {},
      fingerprint: "a1b2c3"
    }),
    TypeError
  );
});

test("rejects missing fingerprint", () => {
  assert.throws(
    () => createFingerprintRecord({
      id: "fp-001",
      source: {}
    }),
    TypeError
  );
});

test("rejects null source", () => {
  assert.throws(
    () => createFingerprintRecord({
      id: "fp-001",
      source: null,
      fingerprint: "a1b2c3"
    }),
    TypeError
  );
});

test("rejects array source", () => {
  assert.throws(
    () => createFingerprintRecord({
      id: "fp-001",
      source: [],
      fingerprint: "a1b2c3"
    }),
    TypeError
  );
});

test("rejects invalid metadata field types", () => {
  const invalidCases = [
    { title: 123 },
    { author: [] },
    { url: {} }
  ];

  for (const invalidMetadata of invalidCases) {
    assert.throws(
      () =>
        createFingerprintRecord({
          id: "note-1",
          source: {
            title: "Test Note",
            author: "Developer",
            url: "https://example.com",
            ...invalidMetadata
          },
          fingerprint: "abc123"
        }),
      TypeError
    );
  }
});

