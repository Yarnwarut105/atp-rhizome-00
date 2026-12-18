import test from "node:test";
import assert from "node:assert/strict";
import { normalizeRepositories, repositoriesFromSearch, buildShareLink } from "../share-link.js";
import { importPublicRepositories } from "../github-public-repository-import.js";

test("share links round-trip and drop duplicates and junk", () => {
  const list = normalizeRepositories(["a/b", "https://github.com/A/B", "c/d", "nonsense"]);
  assert.deepEqual(list, ["a/b", "c/d"]);
  const link = buildShareLink("https://x.io/apps/viewer/index.html?repo=old/one#h", list);
  assert.equal(link, "https://x.io/apps/viewer/index.html?repos=a/b,c/d");
  assert.deepEqual(repositoriesFromSearch(new URL(link).search), list);
});

test("combines repositories, resolves cross links, follows manifests, reports failures", async () => {
  const repos = {
    "a/one": { "notes/x.md": "[y](https://github.com/b/two/blob/main/notes/y.md)", "README.md": "read me",
      ".atp-rhizome.yml": "version: 1\nnote_paths:\n  - notes/\n" },
    "b/two": { "notes/y.md": "hello" }
  };
  const fetchImpl = async url => {
    const api = url.match(/repos\/([^/]+\/[^/?]+)(\/git\/trees)?/);
    const raw = url.match(/raw\.githubusercontent\.com\/([^/]+\/[^/]+)\/main\/(.+)$/);
    const files = repos[(api ?? raw)?.[1]];
    if (!files) return { ok: false, status: 404 };
    if (raw) return { ok: true, text: async () => files[raw[2]] };
    return { ok: true, json: async () => api[2]
      ? { tree: Object.keys(files).map(path => ({ path, type: "blob" })) }
      : { private: false, default_branch: "main" } };
  };

  const result = await importPublicRepositories({ repositories: ["a/one", "b/two", "no/such"], fetchImpl });
  assert.deepEqual(result.imported, ["a/one", "b/two"]);
  assert.equal(result.failed.length, 1);
  assert.equal(result.graph.nodes.length, 2);
  assert.equal(result.graph.edges[0].resolved, true);
});
