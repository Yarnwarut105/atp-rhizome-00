import test from "node:test";
import assert from "node:assert/strict";
import { buildRelationGraph, plateausOf } from "../relation-graph.js";

const model = {
  nodes: [
    { id: "a", metadata: { plateau: ["Rhizome"] } },
    { id: "b", metadata: { plateau: ["rhizome", "Refrain"] } }
  ],
  edges: [
    { source: "a", target: "b", resolved: true },
    { source: "a", target: "b", resolved: true },
    { source: "a", target: null, resolved: false }
  ]
};

test("adds one hub per plateau and removes duplicate links", () => {
  const graph = buildRelationGraph(model);
  assert.equal(graph.nodes.filter(n => n.kind === "plateau").length, 2);
  assert.equal(graph.links.filter(l => l.kind === "link").length, 1);
  assert.equal(graph.links.filter(l => l.kind === "plateau").length, 3);
});

test("produces the same finite layout every time", () => {
  const first = buildRelationGraph(model);
  assert.deepEqual(first, buildRelationGraph(model));
  for (const node of first.nodes) {
    assert.ok(Object.values(node.position).every(Number.isFinite));
  }
});

test("handles an empty graph and a single-string plateau", () => {
  assert.deepEqual(buildRelationGraph({ nodes: [], edges: [] }), { nodes: [], links: [] });
  assert.deepEqual(plateausOf({ plateau: "Rhizome" }), ["Rhizome"]);
});
