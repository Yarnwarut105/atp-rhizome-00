
import { test } from "node:test";
import assert from "node:assert/strict";

import { ingestGitHubNotes } from "../github-ingestion.js";

test("ingests Markdown files from a repository", () => {
  const result = ingestGitHubNotes({
    repository: "owner/repository",
    files: [
      {
        path: "notes/philosophy.md",
        content: "# Philosophy"
      }
    ]
  });

  assert.deepEqual(result, [
    {
      id: "owner/repository:notes/philosophy.md",
      markdown: "# Philosophy"
    }
  ]);
});

test("ignores non-Markdown files", () => {
  const result = ingestGitHubNotes({
    repository: "owner/repository",
    files: [
      {
        path: "notes/philosophy.md",
        content: "# Philosophy"
      },
      {
        path: "images/graph.png",
        content: "image data"
      }
    ]
  });

  assert.equal(result.length, 1);
});

test("supports the markdown extension", () => {
  const result = ingestGitHubNotes({
    repository: "owner/repository",
    files: [
      {
        path: "notes/philosophy.markdown",
        content: "# Philosophy"
      }
    ]
  });

  assert.equal(result.length, 1);
});

test("handles an empty file collection", () => {
  const result = ingestGitHubNotes({
    repository: "owner/repository",
    files: []
  });

  assert.deepEqual(result, []);
});
