import test from "node:test";
import assert from "node:assert/strict";
import {
  parseRepositoryManifest,
  isPathWithinNoteDirectories
} from "../parse-manifest.js";

test("parses multiple declared Note directories", () => {
  const result = parseRepositoryManifest(
    "version: 1\nnote_paths:\n  - reading-notes/\n  - philosophy/deleuze/\n"
  );
  assert.equal(result.valid, true);
  assert.deepEqual(result.notePaths, ["reading-notes", "philosophy/deleuze"]);
  assert.deepEqual(result.errors, []);
});

test("accepts CRLF and quoted directory paths", () => {
  const result = parseRepositoryManifest(
    "version: 1\r\nnote_paths:\r\n  - \"my notes/\"\r\n"
  );
  assert.equal(result.valid, true);
  assert.deepEqual(result.notePaths, ["my notes"]);
});

test("rejects missing, empty, or unsupported manifest fields", () => {
  assert.equal(parseRepositoryManifest("version: 1\n").valid, false);
  assert.equal(parseRepositoryManifest("note_paths:\n  - notes/\n").valid, false);
  assert.equal(parseRepositoryManifest(
    "version: 1\nnote_paths:\n  - notes/\nunknown: true\n"
  ).valid, false);
});

test("rejects unsafe, duplicate, and overlapping paths", () => {
  for (const path of ["../private", "/absolute", "notes/../private", ".git/data"]) {
    const result = parseRepositoryManifest(
      "version: 1\nnote_paths:\n  - " + path + "\n"
    );
    assert.equal(result.valid, false, path);
  }

  assert.equal(parseRepositoryManifest(
    "version: 1\nnote_paths:\n  - notes/\n  - notes/\n"
  ).valid, false);
  assert.equal(parseRepositoryManifest(
    "version: 1\nnote_paths:\n  - notes/\n  - notes/archive/\n"
  ).valid, false);
});

test("matches only files inside declared directories", () => {
  const paths = ["notes", "philosophy/deleuze"];
  assert.equal(isPathWithinNoteDirectories("notes/idea.md", paths), true);
  assert.equal(isPathWithinNoteDirectories("philosophy/deleuze/book.md", paths), true);
  assert.equal(isPathWithinNoteDirectories("notes-extra/idea.md", paths), false);
  assert.equal(isPathWithinNoteDirectories("notes.md", paths), false);
  assert.equal(isPathWithinNoteDirectories("README.md", paths), false);
});
