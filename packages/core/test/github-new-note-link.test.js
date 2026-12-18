import test from "node:test";
import assert from "node:assert/strict";
import { buildNewFileLink, buildNoteTemplate } from "../github-new-note-link.js";
import { parseNote } from "../parse.js";
import { validateNote } from "../validate-note.js";

test("template is a valid Note and survives the link round trip", () => {
  const { content } = buildNoteTemplate({ owner: "me", plateau: ["Rhizome"],
    reply: { title: "T", url: "https://github.com/a/b/blob/main/notes/x.md" } },
  { id: "0b8c1d9e-3f5a-4b7c-9d2e-1a2b3c4d5e6f", date: "2026-12-18" });
  assert.equal(validateNote(parseNote(content)).valid, true);

  const link = new URL(buildNewFileLink({ repository: "me/notes", filename: "notes/a b.md", content }));
  assert.equal(link.pathname, "/me/notes/new/main");
  assert.equal(link.searchParams.get("filename"), "notes/a b.md");
  assert.equal(link.searchParams.get("value"), content);
});
