
import test from "node:test";
import assert from "node:assert/strict";

import { createFingerprint } from "../fingerprint.js";
import { evaluateCopyrightGuard } from "../copyright-guard.js";

const protectedText = "A protected source text.";

const fingerprintRecords = [
  {
    id: "source-001",
    algorithm: "sha256",
    fingerprint: createFingerprint(protectedText)
  }
];

test("allows content without an exact fingerprint match", () => {
  const result = evaluateCopyrightGuard({
    parsedNote: {
      body: "An original note."
    },
    fingerprintRecords
  });

  assert.equal(result.decision, "allow");
  assert.equal(result.matches.length, 0);
});

test("blocks content with an exact fingerprint match", () => {
  const result = evaluateCopyrightGuard({
    parsedNote: {
      body: protectedText
    },
    fingerprintRecords
  });

  assert.equal(result.decision, "block");
  assert.equal(result.matches.length, 1);
  assert.equal(result.matches[0].id, "source-001");
});

test("supports metadata-only decision", () => {
  const result = evaluateCopyrightGuard({
    parsedNote: {
      metadata: {
        title: "My Note",
        author: "Reader"
      },
      body: protectedText
    },
    fingerprintRecords,
    onExactMatch: "metadata-only"
  });

  assert.equal(result.decision, "metadata-only");
  assert.deepEqual(result.metadata, {
    title: "My Note",
    author: "Reader"
  });
});

test("redacts the entire body on an exact match", () => {
  const result = evaluateCopyrightGuard({
    parsedNote: {
      body: protectedText
    },
    fingerprintRecords,
    onExactMatch: "redact"
  });

  assert.equal(result.decision, "redact");
  assert.equal(result.redactedBody, "");
});

test("rejects invalid parsed note", () => {
  assert.throws(
    () => evaluateCopyrightGuard({
      parsedNote: {},
      fingerprintRecords
    }),
    TypeError
  );
});

test("rejects invalid fingerprint records input", () => {
  assert.throws(
    () => evaluateCopyrightGuard({
      parsedNote: {
        body: protectedText
      },
      fingerprintRecords: {}
    }),
    TypeError
  );
});

test("rejects unsupported exact-match decisions", () => {
  assert.throws(
    () => evaluateCopyrightGuard({
      parsedNote: {
        body: protectedText
      },
      fingerprintRecords,
      onExactMatch: "unknown"
    }),
    TypeError
  );
});

test("returns review when similar content is found", () => {
  const result = evaluateCopyrightGuard({
    parsedNote: {
      body: "the quick brown dog"
    },
    fingerprintRecords: [],
    similaritySources: [
      {
        id: "source-002",
        content: "the quick brown fox"
      }
    ],
    similarityThreshold: 0.1
  });

  assert.equal(result.decision, "review");
  assert.equal(result.matches.length, 1);
  assert.equal(result.matches[0].id, "source-002");
});

test("exact match takes priority over similarity match", () => {
  const result = evaluateCopyrightGuard({
    parsedNote: {
      body: protectedText
    },
    fingerprintRecords,
    similaritySources: [
      {
        id: "source-002",
        content: protectedText
      }
    ]
  });

  assert.equal(result.decision, "block");
  assert.equal(result.matches[0].id, "source-001");
});

test("allows content when no similar source meets threshold", () => {
  const result = evaluateCopyrightGuard({
    parsedNote: {
      body: "original content"
    },
    fingerprintRecords: [],
    similaritySources: [
      {
        id: "source-002",
        content: "completely different material"
      }
    ],
    similarityThreshold: 0.99
  });

  assert.equal(result.decision, "allow");
  assert.equal(result.matches.length, 0);
});

test("supports empty similarity sources", () => {
  const result = evaluateCopyrightGuard({
    parsedNote: {
      body: "original content"
    },
    fingerprintRecords: [],
    similaritySources: []
  });

  assert.equal(result.decision, "allow");
});

test("rejects invalid similarity sources", () => {
  assert.throws(
    () => evaluateCopyrightGuard({
      parsedNote: {
        body: "some content"
      },
      fingerprintRecords: [],
      similaritySources: {}
    }),
    TypeError
  );
});

test("rejects invalid similarity threshold", () => {
  assert.throws(
    () => evaluateCopyrightGuard({
      parsedNote: {
        body: "some content"
      },
      fingerprintRecords: [],
      similaritySources: [],
      similarityThreshold: 2
    }),
    TypeError
  );
});

