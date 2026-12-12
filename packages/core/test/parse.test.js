
import test from "node:test";
import assert from "node:assert/strict";

import { parseNote } from "../parse.js";

test("parseNote returns raw markdown", () => {
  const result = parseNote("# Hello ATP Rhizome");

  assert.equal(result.raw, "# Hello ATP Rhizome");
});

test("parseNote rejects non-string input", () => {
  assert.throws(
    () => parseNote(123),
    TypeError
  );
});

test("parseNote extracts metadata", () => {
  const result = parseNote(`---
title: ATP Rhizome
author: Dev
---

# Introduction`);

  assert.deepEqual(result.metadata, {
    title: "ATP Rhizome",
    author: "Dev"
  });
});

test("parseNote extracts body", () => {
  const result = parseNote(`---
title: ATP Rhizome
---

# Introduction

Hello World`);

  assert.equal(result.body, "# Introduction\n\nHello World");
});

test("parseNote extracts wikilinks", () => {
  const result = parseNote(`
# Introduction

[[Rhizome]]
[[Deleuze]]
[[Rhizome]]
`);

  assert.deepEqual(result.links, [
    "Rhizome",
    "Deleuze",
    "Rhizome"
  ]);
});
test("parseNote handles empty wikilinks", () => {
  const result = parseNote("[[]]");

  assert.deepEqual(result.links, []);
});

test("parseNote trims wikilink whitespace", () => {
  const result = parseNote("[[ Alpha ]]");

  assert.deepEqual(result.links, ["Alpha"]);
});

test("parseNote ignores unclosed wikilinks", () => {
  const result = parseNote("[[Alpha");

  assert.deepEqual(result.links, []);
});
