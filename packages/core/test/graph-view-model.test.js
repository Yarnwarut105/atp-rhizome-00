
import test from "node:test";
import assert from "node:assert/strict";

import { createGraphViewModel } from "../graph-view-model.js";

test("creates 3D positions for graph nodes", () => {
  const result = createGraphViewModel({
    nodes: [
      {
        id: "a",
        metadata: { title: "Note A" }
      },
      {
        id: "b",
        metadata: { title: "Note B" }
      }
    ],
    edges: []
  });

  assert.equal(result.nodes.length, 2);
  assert.equal(result.nodes[0].label, "Note A");
  assert.equal(typeof result.nodes[0].position.x, "number");
  assert.equal(typeof result.nodes[0].position.y, "number");
  assert.equal(typeof result.nodes[0].position.z, "number");
});

test("places nodes on a unit sphere", () => {
  const result = createGraphViewModel({
    nodes: [
      { id: "a" },
      { id: "b" },
      { id: "c" }
    ],
    edges: []
  });

  for (const node of result.nodes) {
    const { x, y, z } = node.position;
    const distance = Math.sqrt(x * x + y * y + z * z);

    assert.ok(Math.abs(distance - 1) < 1e-10);
  }
});

test("uses node id when title is unavailable", () => {
  const result = createGraphViewModel({
    nodes: [{ id: "note-001" }],
    edges: []
  });

  assert.equal(result.nodes[0].label, "note-001");
});

test("preserves resolved graph edges", () => {
  const result = createGraphViewModel({
    nodes: [
      { id: "a" },
      { id: "b" }
    ],
    edges: [
      {
        source: "a",
        target: "b",
        targetTitle: "Note B",
        resolved: true
      }
    ]
  });

  assert.deepEqual(result.edges[0], {
    source: "a",
    target: "b",
    targetTitle: "Note B",
    resolved: true
  });
});

test("preserves unresolved graph edges", () => {
  const result = createGraphViewModel({
    nodes: [{ id: "a" }],
    edges: [
      {
        source: "a",
        target: null,
        targetTitle: "Missing Note",
        resolved: false
      }
    ]
  });

  assert.equal(result.edges[0].resolved, false);
  assert.equal(result.edges[0].target, null);
});

test("supports an empty graph", () => {
  const result = createGraphViewModel({
    nodes: [],
    edges: []
  });

  assert.deepEqual(result, {
    nodes: [],
    edges: []
  });
});

test("rejects invalid graph input", () => {
  assert.throws(
    () => createGraphViewModel({ nodes: [] }),
    TypeError
  );
});

test("rejects edges with missing source nodes", () => {
  assert.throws(
    () => createGraphViewModel({
      nodes: [{ id: "a" }],
      edges: [
        {
          source: "missing",
          target: null,
          targetTitle: "Unknown",
          resolved: false
        }
      ]
    }),
    TypeError
  );
});

test("preserves node metadata and body", () => {
  const metadata = {
    title: "Note A",
    tags: ["research", "philosophy"]
  };

  const body = "This is the note content.";

  const result = createGraphViewModel({
    nodes: [
      {
        id: "a",
        metadata,
        body
      }
    ],
    edges: []
  });

  assert.deepEqual(result.nodes[0].metadata, metadata);
  assert.equal(result.nodes[0].body, body);
});

test("supports nodes without metadata and body", () => {
  const result = createGraphViewModel({
    nodes: [{ id: "a" }],
    edges: []
  });

  assert.equal(result.nodes[0].label, "a");
});


test("preserves stable source references and URLs", () => {
  const source = {
    owner: "alice",
    repository: "notes",
    branch: "main",
    path: "reading/idea.md"
  };
  const result = createGraphViewModel({
    nodes: [{
      id: "550e8400-e29b-41d4-a716-446655440000",
      metadata: { title: "Idea" },
      source,
      repository: "alice/notes",
      noteUrl: "https://github.com/alice/notes/blob/main/reading/idea.md",
      rawUrl: "https://raw.githubusercontent.com/alice/notes/main/reading/idea.md"
    }],
    edges: []
  });

  assert.deepEqual(result.nodes[0].source, source);
  assert.equal(result.nodes[0].repository, "alice/notes");
  assert.equal(result.nodes[0].rawUrl.endsWith("reading/idea.md"), true);
});
