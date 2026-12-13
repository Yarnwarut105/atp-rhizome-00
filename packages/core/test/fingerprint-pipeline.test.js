
import test from "node:test";
import assert from "node:assert/strict";

import { createNoteFingerprintRecord } from "../fingerprint-pipeline.js";
import { createFingerprint } from "../fingerprint.js";

test("creates a fingerprint record from markdown", () => {
  const markdown = `---
title: Test Note
author: Dev
---

This is a test note.`;

  const record = createNoteFingerprintRecord({
    id: "fp-001",
    markdown
  });

  assert.deepEqual(record, {
    id: "fp-001",
    source: {
      title: "Test Note",
      author: "Dev",
      url: null
    },
    algorithm: "sha256",
    fingerprint: createFingerprint("This is a test note."),
    version: 1
  });
});

test("rejects non-string markdown", () => {
  assert.throws(
    () => createNoteFingerprintRecord({
      id: "fp-001",
      markdown: null
    }),
    TypeError
  );
});

test("rejects invalid id through fingerprint record validation", () => {
  assert.throws(
    () =>
      createNoteFingerprintRecord({
        id: "",
        markdown: "This is a test note."
      }),
    TypeError
  );
});

test("rejects missing markdown", () => {
  assert.throws(
    () =>
      createNoteFingerprintRecord({
        id: "note-1"
      }),
    TypeError
  );
});

test("rejects non-string markdown", () => {
  assert.throws(
    () =>
      createNoteFingerprintRecord({
        id: "note-1",
        markdown: 123
      }),
    TypeError
  );
});

test("rejects missing id", () => {
  assert.throws(
    () =>
      createNoteFingerprintRecord({
        markdown: "This is a test note."
      }),
    TypeError
  );
});

