import test from "node:test";
import assert from "node:assert/strict";
import { serializeNote, addConnections } from "../note-document.js";
import { parseNote } from "../parse.js";

test("round-trips metadata, including keys the editor does not show", () => {
  const metadata = { id: "x", title: 'ไรโซม: "ทดสอบ"', plateau: ["A, B"], tags: [], extra: true };
  const parsed = parseNote(serializeNote(metadata, "เนื้อหา"));
  assert.deepEqual(parsed.metadata, metadata);
  assert.equal(parsed.body.trim(), "เนื้อหา");
});

test("adds explained links under one heading", () => {
  const url = "https://github.com/a/b/blob/main/notes/x (1).md";
  const once = addConnections("body", [{ title: "[X]", url, reason: "เพราะ\nต่อยอด" }]);
  const twice = addConnections(once, [{ title: "Y", url }]);
  assert.equal(twice.match(/## Connections/g).length, 1);
  assert.ok(once.endsWith("- [X](https://github.com/a/b/blob/main/notes/x%20%281%29.md) — เพราะ ต่อยอด"));
});
