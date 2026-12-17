import { test } from "node:test";
import assert from "node:assert/strict";

import { parseGitHubRepositoryInput } from "../parse-github-repository-input.js";

test("parses a GitHub repository URL", () => {
  assert.deepEqual(
    parseGitHubRepositoryInput("https://github.com/Writer/Reading-Notes"),
    {
      owner: "Writer",
      repository: "Reading-Notes",
      fullName: "Writer/Reading-Notes"
    }
  );
});

test("parses owner/repository shorthand", () => {
  assert.deepEqual(
    parseGitHubRepositoryInput("Writer/Reading-Notes"),
    {
      owner: "Writer",
      repository: "Reading-Notes",
      fullName: "Writer/Reading-Notes"
    }
  );
});

test("rejects non-GitHub URLs and repository subpaths", () => {
  assert.throws(
    () => parseGitHubRepositoryInput("https://example.com/Writer/Notes"),
    /Only https/
  );
  assert.throws(
    () => parseGitHubRepositoryInput("https://github.com/Writer/Notes/tree/main"),
    /Use a repository URL/
  );
});

test("rejects empty input and .git suffix", () => {
  assert.throws(() => parseGitHubRepositoryInput(" "), /Enter a GitHub/);
  assert.throws(() => parseGitHubRepositoryInput("Writer/Notes.git"), /without the .git suffix/);
});
