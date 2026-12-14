
import { parseNote } from "./parse.js";

export function buildGraph(notes) {
  if (!Array.isArray(notes)) {
    throw new TypeError("notes must be an array");
  }

  const nodes = notes.map(note => {
    const parsed = parseNote(note.markdown);

    return {
      id: note.id,
      metadata: parsed.metadata,
      body: parsed.body
    };
  });

  const titleToId = new Map();

  for (const node of nodes) {
    const title = node.metadata.title;

    if (typeof title === "string" && title) {
      titleToId.set(title, node.id);
    }
  }

  const edges = [];

  for (const note of notes) {
    const parsed = parseNote(note.markdown);

    for (const targetTitle of parsed.links) {
      const targetId = titleToId.get(targetTitle);

      edges.push({
        source: note.id,
        target: targetId ?? null,
        targetTitle,
        resolved: targetId !== undefined
      });
    }
  }

  return {
    nodes,
    edges
  };
}
