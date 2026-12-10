/**
 * ATP Rhizome
 * Core Markdown Parser
 *
 * Status: Initial implementation
 */
export function parseNote(markdown) {
  if (typeof markdown !== "string") {
    throw new TypeError("Input must be a string");
  }

  const lines = markdown.split("\n");

  return {
    raw: markdown,
    lines
  };
}
