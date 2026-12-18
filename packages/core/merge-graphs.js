/**
 * Combine the public graph with graphs read live from repositories.
 * A Note present in both (same noteUrl) is kept once, from the live copy, and
 * edges that pointed at the public copy follow it.
 */
export function mergeGraphs(base, live) {
  const liveByUrl = new Map(live.nodes.filter(n => n.noteUrl).map(n => [n.noteUrl, n.id]));
  const remap = new Map();
  const nodes = [...live.nodes];
  for (const node of base.nodes) {
    const replacement = liveByUrl.get(node.noteUrl);
    if (replacement) remap.set(node.id, replacement);
    else nodes.push(node);
  }
  const ids = new Set(nodes.map(n => n.id));
  const mapId = id => remap.get(id) ?? id;

  const edges = [...live.edges];
  for (const edge of base.edges) {
    const source = mapId(edge.source);
    if (!ids.has(source)) continue;
    const target = edge.target == null ? edge.target : mapId(edge.target);
    const resolved = edge.resolved === true && ids.has(target);
    edges.push({ ...edge, source, target: resolved ? target : undefined, resolved });
  }

  const seen = new Set();
  return {
    nodes,
    edges: edges.filter(edge => {
      const key = JSON.stringify([edge.source, edge.target ?? edge.targetUrl ?? edge.targetTitle]);
      if (seen.has(key)) return false;
      seen.add(key);
      return true;
    })
  };
}
