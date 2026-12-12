
import test from "node:test";
import assert from "node:assert/strict";
import { createFingerprint } from "../fingerprint.js";

test("createFingerprint returns SHA-256 hash", () => {
  const result = createFingerprint("Hello World");

  assert.equal(
    result,
    "a591a6d40bf420404a011733cfb7b190d62c65bf0bcda32b57b277d9ad9f146e"
  );
});

test("createFingerprint returns same hash for same input", () => {
  assert.equal(
    createFingerprint("Hello World"),
    createFingerprint("Hello World")
  );
});

test("createFingerprint rejects non-string input", () => {
  assert.throws(
    () => createFingerprint(123),
    TypeError
  );
});
