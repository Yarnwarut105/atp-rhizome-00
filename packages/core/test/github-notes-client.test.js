import test from "node:test";
import assert from "node:assert/strict";
import { createNotesClient, encodeContent, decodeContent } from "../github-notes-client.js";

function mock({ isPrivate = false } = {}) {
  const calls = [];
  const fetchImpl = async (url, options) => {
    const method = options.method;
    calls.push({ method, url, body: options.body && JSON.parse(options.body), headers: options.headers });
    const reply = (status, data) => ({ status, ok: status < 300, json: async () => data });
    if (url.endsWith("/repos/a/b")) return reply(200, { private: isPrivate, default_branch: "main", topics: [] });
    if (url.includes(".atp-rhizome.yml") && method === "GET") return reply(404);
    if (url.includes("/git/trees/")) {
      return reply(200, { tree: [{ type: "blob", path: "notes/x.md" }, { type: "blob", path: "README.md" }] });
    }
    if (method === "PUT") return reply(200, { content: { sha: "new" } });
    return reply(409);
  };
  return { calls, client: createNotesClient({ repository: "a/b", token: "t", fetchImpl }) };
}

test("Thai text survives base64", () => {
  assert.equal(decodeContent(encodeContent("ไรโซม 🌱")), "ไรโซม 🌱");
});

test("creates a missing manifest and lists only Notes", async () => {
  const { client, calls } = mock();
  const info = await client.open();
  assert.deepEqual(info.paths, ["notes/x.md"]);
  assert.ok(calls.some(c => c.method === "PUT" && c.url.endsWith(".atp-rhizome.yml")));
});

test("refuses private repositories before writing anything", async () => {
  const { client, calls } = mock({ isPrivate: true });
  await assert.rejects(client.open());
  assert.equal(calls.length, 1);
});

test("sends the sha on update and reports conflicts", async () => {
  const { client, calls } = mock();
  await client.open();
  assert.deepEqual(await client.save("notes/x.md", "hi", "old"), { sha: "new" });
  assert.equal(calls.at(-1).body.sha, "old");
  assert.equal(calls.at(-1).headers.Authorization, "Bearer t");
  await assert.rejects(client.remove("notes/x.md", "old"), /Reload the Note/);
});
