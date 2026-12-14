
import { test } from "node:test";
import assert from "node:assert/strict";

import { retrieveGitHubNotes } from "../github-retrieval.js";

test("retrieves Markdown files from GitHub", async () => {
  const fetchImpl = async url => {
    if (url.includes("/git/trees/")) {
      return {
        ok: true,
        json: async () => ({
          tree: [
            {
              path: "notes/philosophy.md",
              type: "blob",
              sha: "abc123"
            }
          ]
        })
      };
    }

    if (url.includes("/git/blobs/abc123")) {
      return {
        ok: true,
        json: async () => ({
          encoding: "base64",
          content: Buffer.from("# Philosophy").toString("base64")
        })
      };
    }
  };

  const result = await retrieveGitHubNotes({
    owner: "owner",
    repository: "repository",
    branch: "main",
    fetchImpl
  });

  assert.deepEqual(result, [
    {
      path: "notes/philosophy.md",
      content: "# Philosophy"
    }
  ]);
});

test("ignores non-Markdown files", async () => {
  const fetchImpl = async () => ({
    ok: true,
    json: async () => ({
      tree: [
        {
          path: "images/graph.png",
          type: "blob",
          sha: "image123"
        }
      ]
    })
  });

  const result = await retrieveGitHubNotes({
    owner: "owner",
    repository: "repository",
    branch: "main",
    fetchImpl
  });

  assert.deepEqual(result, []);
});

test("handles repositories without Markdown files", async () => {
  const fetchImpl = async () => ({
    ok: true,
    json: async () => ({
      tree: []
    })
  });

  const result = await retrieveGitHubNotes({
    owner: "owner",
    repository: "repository",
    branch: "main",
    fetchImpl
  });

  assert.deepEqual(result, []);
});

test("decodes UTF-8 Markdown content correctly", async () => {
  const expectedContent = "# ปรัชญาและความคิด";

  const encodedContent = Buffer.from(
    expectedContent,
    "utf8"
  ).toString("base64");

  const fetchImpl = async url => {
    if (url.includes("/git/trees/")) {
      return {
        ok: true,
        json: async () => ({
          tree: [
            {
              path: "notes/thai.md",
              type: "blob",
              sha: "thai123"
            }
          ]
        })
      };
    }

    if (url.includes("/git/blobs/thai123")) {
      return {
        ok: true,
        json: async () => ({
          encoding: "base64",
          content: encodedContent
        })
      };
    }
  };

  const result = await retrieveGitHubNotes({
    owner: "owner",
    repository: "repository",
    branch: "main",
    fetchImpl
  });

  assert.equal(result[0].content, expectedContent);
});

