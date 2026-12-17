
import test from "node:test";
import assert from "node:assert/strict";

import { parseNote } from "../parse.js";

test("parseNote returns raw markdown", () => {
  const result = parseNote("# Hello ATP Rhizome");
  assert.equal(result.raw, "# Hello ATP Rhizome");
});

test("parseNote rejects non-string input", () => {
  assert.throws(() => parseNote(123), TypeError);
});

test("parseNote extracts scalar metadata", () => {
  const result = parseNote(`---
title: ATP Rhizome
author: Dev
type: interpretation
date: "2026-12-17"
---
# Introduction`);

  assert.deepEqual(result.metadata, {
    title: "ATP Rhizome",
    author: "Dev",
    type: "interpretation",
    date: "2026-12-17"
  });
});

test("parseNote extracts block lists for plateau, pages, and links", () => {
  const result = parseNote(`---
plateau:
  - "Rhizome"
  - "Multiplicity"
pages:
  - "21-25"
  - "38"
links:
  - "https://github.com/example/repo/blob/main/notes/a.md"
---
Body`);

  assert.deepEqual(result.metadata, {
    plateau: ["Rhizome", "Multiplicity"],
    pages: ["21-25", "38"],
    links: ["https://github.com/example/repo/blob/main/notes/a.md"]
  });
});

test("parseNote supports inline lists and empty lists", () => {
  const result = parseNote(`---
plateau: ["Rhizome", "Multiplicity"]
pages: []
---
Body`);

  assert.deepEqual(result.metadata, {
    plateau: ["Rhizome", "Multiplicity"],
    pages: []
  });
});

test("parseNote preserves colons inside quoted values", () => {
  const result = parseNote(`---
title: "A question: what is a rhizome?"
---
Body`);

  assert.equal(result.metadata.title, "A question: what is a rhizome?");
});

test("parseNote extracts body without changing Markdown content", () => {
  const body = "# Introduction\n\nA paragraph with **bold** text.";
  const result = parseNote(`---
title: ATP Rhizome
---

${body}`);

  assert.equal(result.body, body);
});

test("parseNote handles CRLF line endings", () => {
  const result = parseNote("---\r\ntitle: Hello\r\n---\r\n\r\nBody");
  assert.equal(result.metadata.title, "Hello");
  assert.equal(result.body, "Body");
});

test("parseNote rejects duplicate frontmatter keys", () => {
  assert.throws(
    () => parseNote("---\ntitle: One\ntitle: Two\n---\nBody"),
    /Duplicate frontmatter key/
  );
});

test("parseNote rejects malformed list syntax", () => {
  assert.throws(
    () => parseNote("---\n  - orphan\n---\nBody"),
    /no parent key/
  );
});

test("parseNote extracts wikilinks from the body", () => {
  const result = parseNote("# Introduction\n\n[[Rhizome]]\n[[Deleuze]]\n[[Rhizome]]");
  assert.deepEqual(result.links, ["Rhizome", "Deleuze", "Rhizome"]);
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
