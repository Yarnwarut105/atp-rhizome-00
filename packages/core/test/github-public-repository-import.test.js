import { test } from "node:test";
import assert from "node:assert/strict";

import { importPublicGitHubRepository } from "../github-public-repository-import.js";

function createFetchMock({ isPrivate = false, truncated = false } = {}) {
  const base = "https://api.github.com/repos/reader/notes";
  const files = [
    {
      path: "notes/first.md",
      content: [
        "---",
        "title: First Note",
        "author: Reader",
        "---",
        "A connection to [Second Note](./second.md) and [Second Note again](https://github.com/reader/notes/blob/main/notes/second.md)."
      ].join("\n")
    },
    {
      path: "notes/second.md",
      content: "---\ntitle: Second Note\n---\nSecond body."
    }
  ];

  return async (url) => {
    if (url === base) {
      return {
        ok: true,
        status: 200,
        json: async () => ({
          private: isPrivate,
          default_branch: "main"
        })
      };
    }

    if (url === base + "/git/trees/main?recursive=1") {
      return {
        ok: true,
        status: 200,
        json: async () => ({
          truncated,
          tree: files.map(file => ({
            path: file.path,
            type: "blob"
          }))
        })
      };
    }

    const file = files.find(item =>
      url === "https://raw.githubusercontent.com/reader/notes/main/" + item.path
    );
    if (file) {
      return {
        ok: true,
        status: 200,
        text: async () => file.content
      };
    }

    return { ok: false, status: 404 };
  };
}

test("imports public Markdown files and resolves links into graph edges", async () => {
  const result = await importPublicGitHubRepository({
    repositoryUrl: "https://github.com/reader/notes",
    fetchImpl: createFetchMock()
  });

  assert.equal(result.repository, "reader/notes");
  assert.equal(result.branch, "main");
  assert.equal(result.graph.nodes.length, 2);
  assert.equal(result.graph.edges.length, 2);
  assert.equal(result.graph.edges.every(edge => edge.resolved), true);
  assert.equal(
    result.graph.edges[0].target,
    "reader/notes:notes/second.md"
  );
  assert.equal(
    result.graph.edges[1].target,
    "reader/notes:notes/second.md"
  );
  assert.equal(result.graph.nodes[0].body.includes("A connection"), true);
});

test("rejects private repositories", async () => {
  await assert.rejects(
    importPublicGitHubRepository({
      repositoryUrl: "reader/notes",
      fetchImpl: createFetchMock({ isPrivate: true })
    }),
    /Only public/
  );
});

test("rejects repositories whose GitHub tree is truncated", async () => {
  await assert.rejects(
    importPublicGitHubRepository({
      repositoryUrl: "reader/notes",
      fetchImpl: createFetchMock({ truncated: true })
    }),
    /too large/
  );
});

test("reports repositories that are missing or inaccessible", async () => {
  await assert.rejects(
    importPublicGitHubRepository({
      repositoryUrl: "reader/notes",
      fetchImpl: async () => ({ ok: false, status: 404 })
    }),
    /not found or not publicly accessible/
  );
});
