import test from "node:test";
import assert from "node:assert/strict";
import {
  buildPublicGraph,
  canonicalizeGitHubNoteUrl,
  extractGitHubNoteLinks
} from "../build-graph.js";

const UUID_A = "550e8400-e29b-41d4-a716-446655440000";
const UUID_B = "6ba7b810-9dad-41d1-80b4-00c04fd430c8";

test("canonicalizes GitHub blob note URLs", () => {
  assert.equal(
    canonicalizeGitHubNoteUrl("https://github.com/Writer/Notes/blob/main/notes/a.md"),
    "writer/notes:notes/a.md"
  );
});

test("canonicalizes raw GitHub note URLs", () => {
  assert.equal(
    canonicalizeGitHubNoteUrl("https://raw.githubusercontent.com/Writer/Notes/main/notes/a.md"),
    "writer/notes:notes/a.md"
  );
});

test("ignores unsupported URLs and non-Markdown files", () => {
  assert.equal(canonicalizeGitHubNoteUrl("https://example.com/a.md"), null);
  assert.equal(canonicalizeGitHubNoteUrl("https://github.com/a/b"), null);
  assert.equal(canonicalizeGitHubNoteUrl("https://github.com/a/b/blob/main/readme.txt"), null);
});

test("extracts direct Markdown hyperlinks to GitHub Notes", () => {
  const links = extractGitHubNoteLinks(
    "[Note](https://github.com/a/b/blob/main/notes/a.md) [Site](https://example.com)"
  );
  assert.equal(links.length, 1);
  assert.equal(links[0].targetId, "a/b:notes/a.md");
});

test("builds metadata-only nodes and resolves cross-repository links", () => {
  const graph = buildPublicGraph([
    {
      owner: "alice",
      repository: "notes",
      branch: "main",
      path: "notes/idea.md",
      markdown: `---
id: "${UUID_A}"
title: Idea
author: Alice
type: interpretation
date: 2026-12-17
status: published
---
See [other](https://github.com/bob/notes/blob/main/notes/other.md).`
    },
    {
      owner: "bob",
      repository: "notes",
      branch: "main",
      path: "notes/other.md",
      markdown: `---
id: "${UUID_B}"
title: Other
author: Bob
type: interpretation
date: 2026-12-17
---
An original note.`
    }
  ]);

  assert.equal(graph.nodes.length, 2);
  assert.equal(graph.edges.length, 1);
  assert.equal(graph.edges[0].resolved, true);
  assert.equal(graph.edges[0].target, "bob/notes:notes/other.md");
  assert.equal("body" in graph.nodes[0], false);
  assert.equal("markdown" in graph.nodes[0], false);
});

test("excludes draft Notes and keeps missing targets unresolved", () => {
  const graph = buildPublicGraph([
    {
      owner: "alice",
      repository: "notes",
      branch: "main",
      path: "notes/draft.md",
      markdown: `---
id: "7ba7b810-9dad-41d1-80b4-00c04fd430c8"
title: Draft
author: Alice
type: question
date: 2026-12-17
status: draft
---
Draft content.`
    },
    {
      owner: "alice",
      repository: "notes",
      branch: "main",
      path: "notes/idea.md",
      markdown: `---
id: "${UUID_A}"
title: Idea
author: Alice
type: interpretation
date: 2026-12-17
---
[missing](https://github.com/bob/notes/blob/main/notes/missing.md)`
    }
  ]);

  assert.equal(graph.nodes.length, 1);
  assert.equal(graph.edges.length, 1);
  assert.equal(graph.edges[0].resolved, false);
  assert.equal(graph.edges[0].target, null);
});

test("skips invalid Notes and reports validation errors without failing the graph build", () => {
  const invalid = [];
  const graph = buildPublicGraph([{
    owner: "alice",
    repository: "notes",
    branch: "main",
    path: "notes/bad.md",
    markdown: `---
title: Missing identity
---
Body`
  }], { onInvalid: issue => invalid.push(issue) });

  assert.equal(graph.nodes.length, 0);
  assert.equal(invalid.length, 1);
  assert.equal(invalid[0].errors.some(error => error.field === "id"), true);
});

test("skips duplicate Note UUIDs and reports the later duplicate", () => {
  const invalid = [];
  const makeRecord = path => ({
    owner: "alice",
    repository: "notes",
    branch: "main",
    path,
    markdown: `---
id: "${UUID_A}"
title: "${path}"
author: Alice
type: interpretation
date: 2026-12-17
---
Body`
  });
  const graph = buildPublicGraph(
    [makeRecord("notes/one.md"), makeRecord("notes/two.md")],
    { onInvalid: issue => invalid.push(issue) }
  );

  assert.equal(graph.nodes.length, 1);
  assert.equal(invalid.length, 1);
  assert.match(invalid[0].errors[0].message, /duplicate Note UUID/);
});
