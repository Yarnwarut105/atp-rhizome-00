
import { test } from "node:test";
import assert from "node:assert/strict";

import { buildGraph } from "../graph-builder.js";

test("buildGraph creates nodes from Markdown notes", () => {
  const graph = buildGraph([
    {
      id: "note-001",
      markdown: `---
title: Philosophy
---

Introduction`
    }
  ]);

  assert.equal(graph.nodes.length, 1);
  assert.equal(graph.nodes[0].id, "note-001");
  assert.equal(graph.nodes[0].metadata.title, "Philosophy");
});

test("buildGraph resolves Wikilinks using note titles", () => {
  const graph = buildGraph([
    {
      id: "note-001",
      markdown: `---
title: Philosophy
---

See [[Deleuze]]`
    },
    {
      id: "note-002",
      markdown: `---
title: Deleuze
---

A philosophical concept.`
    }
  ]);

  assert.equal(graph.edges.length, 1);

  assert.deepEqual(graph.edges[0], {
    source: "note-001",
    target: "note-002",
    targetTitle: "Deleuze",
    resolved: true
  });
});

test("buildGraph preserves unresolved Wikilinks", () => {
  const graph = buildGraph([
    {
      id: "note-001",
      markdown: `---
title: Philosophy
---

See [[Unknown]]`
    }
  ]);

  assert.equal(graph.edges.length, 1);

  assert.deepEqual(graph.edges[0], {
    source: "note-001",
    target: null,
    targetTitle: "Unknown",
    resolved: false
  });
});

test("buildGraph handles an empty collection", () => {
  const graph = buildGraph([]);

  assert.deepEqual(graph, {
    nodes: [],
    edges: []
  });
});
