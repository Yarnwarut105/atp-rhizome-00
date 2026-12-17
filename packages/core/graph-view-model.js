export function createGraphViewModel(graph) {
  if (!graph || typeof graph !== "object" ||
    !Array.isArray(graph.nodes) || !Array.isArray(graph.edges)) {
    throw new TypeError("graph must contain nodes and edges arrays");
  }

  const nodeCount = graph.nodes.length;
  const nodes = graph.nodes.map((node, index) => {
    if (!node || typeof node.id !== "string" || !node.id.trim()) {
      throw new TypeError("Each node must have a valid id");
    }

    const y = nodeCount === 0 ? 0 : 1 - (2 * (index + 0.5)) / nodeCount;
    const radius = Math.sqrt(1 - y * y);
    const angle = index * Math.PI * (3 - Math.sqrt(5));

    return {
      id: node.id,
      label: typeof node.metadata?.title === "string" ? node.metadata.title : node.id,
      metadata: node.metadata ?? {},
      body: node.body ?? "",
      source: node.source ?? null,
      repository: node.repository,
      noteUrl: node.noteUrl,
      rawUrl: node.rawUrl,
      position: {
        x: Math.cos(angle) * radius,
        y,
        z: Math.sin(angle) * radius
      }
    };
  });

  const nodeIds = new Set(nodes.map(node => node.id));
  const edges = graph.edges.map(edge => {
    if (!edge || typeof edge.source !== "string" ||
      typeof edge.targetTitle !== "string") {
      throw new TypeError("Invalid graph edge");
    }
    if (!nodeIds.has(edge.source)) throw new TypeError("Edge source does not exist");
    if (edge.resolved === true &&
      (typeof edge.target !== "string" || !nodeIds.has(edge.target))) {
      throw new TypeError("Resolved edge target does not exist");
    }
    return {
      source: edge.source,
      target: edge.target,
      targetTitle: edge.targetTitle,
      ...(typeof edge.targetUrl === "string" ? { targetUrl: edge.targetUrl } : {}),
      resolved: edge.resolved === true
    };
  });

  return { nodes, edges };
}
