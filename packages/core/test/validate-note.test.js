import test from "node:test";
import assert from "node:assert/strict";

import { parseNote } from "../parse.js";
import { validateNote, validateUniqueNoteIds } from "../validate-note.js";

const UUID_A = "550e8400-e29b-41d4-a716-446655440000";
const UUID_B = "6ba7b810-9dad-41d1-80b4-00c04fd430c8";

function parsed(overrides = {}) {
  return parseNote(`---
id: "${UUID_A}"
title: "Thinking through the Rhizome"
author: "octocat"
type: "interpretation"
date: "2026-12-17"
plateau:
  - "Rhizome"
pages:
  - "21-25"
links: []
---
Body`.replace('id: "' + UUID_A + '"', 'id: "' + (overrides.id ?? UUID_A) + '"')
  .replace('title: "Thinking through the Rhizome"', 'title: "' + (overrides.title ?? "Thinking through the Rhizome") + '"')
  .replace('author: "octocat"', 'author: "' + (overrides.author ?? "octocat") + '"')
  .replace('type: "interpretation"', 'type: "' + (overrides.type ?? "interpretation") + '"')
  .replace('date: "2026-12-17"', 'date: "' + (overrides.date ?? "2026-12-17") + '"'));
}

test("validateNote accepts a valid MVP Note", () => {
  assert.deepEqual(validateNote(parsed()), { valid: true, errors: [] });
});

test("validateNote rejects a missing or malformed UUID", () => {
  const result = validateNote(parsed({ id: "not-a-uuid" }));
  assert.equal(result.valid, false);
  assert.equal(result.errors[0].field, "id");
});

test("validateNote requires a non-empty title and author", () => {
  const result = validateNote(parsed({ title: "", author: "" }));
  assert.deepEqual(result.errors.map(error => error.field), ["title", "author"]);
});

test("validateNote accepts only supported Note types", () => {
  const result = validateNote(parsed({ type: "essay" }));
  assert.equal(result.errors[0].field, "type");
});

test("validateNote rejects impossible and malformed dates", () => {
  for (const date of ["2026-02-30", "17-12-2026", "2026-2-7"]) {
    assert.equal(validateNote(parsed({ date })).valid, false);
  }
});

test("validateNote requires optional collection fields to be arrays of non-empty strings", () => {
  const note = parsed();
  note.metadata.plateau = "Rhizome";
  const result = validateNote(note);
  assert.equal(result.errors[0].field, "plateau");
});

test("validateNote accepts empty optional arrays", () => {
  const note = parsed();
  note.metadata.plateau = [];
  note.metadata.pages = [];
  note.metadata.links = [];
  assert.equal(validateNote(note).valid, true);
});

test("validateNote rejects an invalid parsed-note shape", () => {
  assert.throws(() => validateNote({}), TypeError);
});

test("validateUniqueNoteIds accepts distinct UUIDs", () => {
  const result = validateUniqueNoteIds([
    parsed(),
    parsed({ id: UUID_B })
  ]);
  assert.deepEqual(result, { valid: true, errors: [] });
});

test("validateUniqueNoteIds reports duplicates and their positions", () => {
  const result = validateUniqueNoteIds([parsed(), parsed()]);
  assert.equal(result.valid, false);
  assert.deepEqual(result.errors[0], {
    field: "id",
    id: UUID_A,
    index: 1,
    firstIndex: 0,
    message: `duplicate Note UUID: ${UUID_A}`
  });
});

test("validateUniqueNoteIds compares UUIDs case-insensitively", () => {
  const upper = UUID_A.toUpperCase();
  const result = validateUniqueNoteIds([parsed(), parsed({ id: upper })]);
  assert.equal(result.valid, false);
});

test("validateUniqueNoteIds rejects non-array input", () => {
  assert.throws(() => validateUniqueNoteIds({}), TypeError);
});
