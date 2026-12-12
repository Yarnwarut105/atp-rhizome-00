
import test from "node:test";
import assert from "node:assert/strict";

import { parseNote } from "../parse.js";
import { createFingerprint } from "../fingerprint.js";

test("Parser output can be used to create a fingerprint", () => {
  const markdown = `---
title: Test Note
author: Dev
---

This is a test note.`;

  const parsed = parseNote(markdown);
  const fingerprint = createFingerprint(parsed.body);

  assert.equal(parsed.body, "This is a test note.");
  assert.equal(
    fingerprint,
    createFingerprint("This is a test note.")
  );
});
