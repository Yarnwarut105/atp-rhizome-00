
import test from "node:test";
import assert from "node:assert/strict";

import { buildRepositoryGraph } from "../repository-pipeline.js";

function createMockFetch(files) {
  const blobs = Object.fromEntries(
    files.map(file => [
      file.sha,
      Buffer.from(file.content).toString("base64")
    ])
  );

  return async url => {
    if (url.includes("/git/trees/")) {
      return {
        ok: true,
        json: async () => ({
          tree: files.map(file => ({
            path: file.path,
            type: "blob",
            sha: file.sha
          }))
        })
      };
    }

    const sha = url.split("/").pop();

    return {
      ok: true,
      json: async () => ({
        encoding: "base64",
        content: blobs[sha]
      })
    };
  };
}

test("builds a graph from GitHub Markdown files", async () => {
  const fetchImpl = createMockFetch([
    {
      path: "notes/a.md",
      sha: "blob-a",
      content: "---\ntitle: Note A\n---\nLinks to [[Note B]]"
    },
    {
      path: "notes/b.md",
      sha: "blob-b",
      content: "---\ntitle: Note B\n---\nSecond note"
    }
  ]);

  const graph = await buildRepositoryGraph({
    owner: "reader",
    repository: "knowledge",
    branch: "main",
    fetchImpl
  });

  assert.equal(graph.nodes.length, 2);
  assert.equal(graph.edges.length, 1);
  assert.equal(graph.edges[0].resolved, true);
  assert.equal(
    graph.edges[0].target,
    "reader/knowledge:notes/b.md"
  );
});

test("ignores non-Markdown files", async () => {
  const fetchImpl = createMockFetch([
    {
      path: "notes/image.png",
      sha: "blob-image",
      content: "not markdown"
    },
    {
      path: "notes/a.md",
      sha: "blob-a",
      content: "---\ntitle: Note A\n---\nHello"
    }
  ]);

  const graph = await buildRepositoryGraph({
    owner: "reader",
    repository: "knowledge",
    branch: "main",
    fetchImpl
  });

  assert.equal(graph.nodes.length, 1);
  assert.equal(graph.edges.length, 0);
});

test("returns an empty graph for an empty repository", async () => {
  const fetchImpl = createMockFetch([]);

  const graph = await buildRepositoryGraph({
    owner: "reader",
    repository: "knowledge",
    branch: "main",
    fetchImpl
  });

  assert.deepEqual(graph, {
    nodes: [],
    edges: []
  });
});
