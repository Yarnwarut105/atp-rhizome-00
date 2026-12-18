import test from "node:test";
import assert from "node:assert/strict";
import { mergeGraphs } from "../merge-graphs.js";

const note = (id, noteUrl) => ({ id, noteUrl, metadata: { title: id } });
const edge = (source, target) => ({ source, target, targetTitle: "t", resolved: true });

test("keeps public Notes, adds live ones, and de-duplicates by noteUrl", () => {
  const base = { nodes: [note("uuid-a", "u/a"), note("uuid-b", "u/b")], edges: [edge("uuid-a", "uuid-b")] };
  const live = { nodes: [note("r:a", "u/a"), note("r:c", "u/c")], edges: [edge("r:c", "r:a")] };
  const merged = mergeGraphs(base, live);
  assert.deepEqual(merged.nodes.map(n => n.id).sort(), ["r:a", "r:c", "uuid-b"]);
  assert.deepEqual(merged.edges.map(e => [e.source, e.target]).sort(),
    [["r:a", "uuid-b"], ["r:c", "r:a"]]);
});

test("an empty side changes nothing", () => {
  const live = { nodes: [note("x", "u/x")], edges: [] };
  assert.deepEqual(mergeGraphs({ nodes: [], edges: [] }, live), live);
  assert.deepEqual(mergeGraphs(live, { nodes: [], edges: [] }), live);
});
