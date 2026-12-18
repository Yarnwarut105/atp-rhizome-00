/**
 * Turn a Graph View Model into what the Viewer draws: Note nodes, one hub per
 * plateau, and a deterministic force-directed layout that pulls related items
 * together. Pure functions, no DOM.
 */

export function plateausOf(metadata) {
  const value = metadata?.plateau;
  const list = Array.isArray(value) ? value : [value];
  return [...new Set(list
    .filter(item => typeof item === "string" && item.trim())
    .map(item => item.trim()))];
}

export function buildRelationGraph(viewModel) {
  const nodes = viewModel.nodes.map(node => ({ ...node, kind: "note" }));
  const links = viewModel.edges
    .filter(edge => edge.resolved && edge.source !== edge.target)
    .map(edge => ({ source: edge.source, target: edge.target, kind: "link" }));

  const hubs = new Map();
  for (const node of viewModel.nodes) {
    for (const name of plateausOf(node.metadata)) {
      const key = name.toLowerCase();
      if (!hubs.has(key)) {
        hubs.set(key, { id: "plateau:" + key, kind: "plateau", label: name });
      }
      links.push({ source: node.id, target: hubs.get(key).id, kind: "plateau" });
    }
  }

  const seen = new Set();
  const uniqueLinks = links.filter(link => {
    const key = JSON.stringify([link.source, link.target, link.kind]);
    if (seen.has(key)) return false;
    seen.add(key);
    return true;
  });

  return { nodes: layout([...nodes, ...hubs.values()], uniqueLinks), links: uniqueLinks };
}

function layout(nodes, links, iterations = 200) {
  const count = nodes.length;
  // Golden-angle sphere as a stable starting point.
  const points = nodes.map((node, index) => {
    const y = 1 - (2 * (index + 0.5)) / count;
    const radius = Math.sqrt(1 - y * y);
    const angle = index * Math.PI * (3 - Math.sqrt(5));
    return { x: Math.cos(angle) * radius, y, z: Math.sin(angle) * radius };
  });
  const indexById = new Map(nodes.map((node, index) => [node.id, index]));
  const axes = ["x", "y", "z"];

  for (let step = 0; step < iterations; step += 1) {
    const forces = points.map(point => ({
      x: -0.12 * point.x, y: -0.12 * point.y, z: -0.12 * point.z
    }));

    for (let a = 0; a < count; a += 1) {
      for (let b = a + 1; b < count; b += 1) {
        const delta = axes.map(axis => points[a][axis] - points[b][axis]);
        const squared = Math.max(delta.reduce((sum, d) => sum + d * d, 0), 0.01);
        axes.forEach((axis, i) => {
          const push = (0.2 * delta[i]) / squared;
          forces[a][axis] += push;
          forces[b][axis] -= push;
        });
      }
    }

    for (const link of links) {
      const a = indexById.get(link.source);
      const b = indexById.get(link.target);
      for (const axis of axes) {
        const pull = 0.06 * (points[b][axis] - points[a][axis]);
        forces[a][axis] += pull;
        forces[b][axis] -= pull;
      }
    }

    const limit = 0.1 * (1 - step / iterations);
    points.forEach((point, index) => {
      for (const axis of axes) {
        point[axis] += Math.max(-limit, Math.min(limit, forces[index][axis]));
      }
    });
  }

  const extent = Math.max(1e-9, ...points.map(p => Math.hypot(p.x, p.y, p.z)));
  return nodes.map((node, index) => ({
    ...node,
    position: {
      x: (points[index].x / extent) * 1.6,
      y: (points[index].y / extent) * 1.6,
      z: (points[index].z / extent) * 1.6
    }
  }));
}
