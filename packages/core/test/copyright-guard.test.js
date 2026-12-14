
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

  assert.equal(result.decision, "metadata-only");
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
