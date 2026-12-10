import test from "node:test";
import assert from "node:assert/strict";

import { parseNote } from "../parse.js";

test("parseNote returns raw markdown", () => {
  const result = parseNote("# Hello ATP Rhizome");

  assert.equal(result.raw, "# Hello ATP Rhizome");
});

test("parseNote returns string length", () => {
  const result = parseNote("# Hello ATP Rhizome");

  assert.equal(result.length, 19);
});

test("parseNote rejects non-string input", () => {
  assert.throws(
    () => parseNote(123),
    TypeError
  );
});
