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

  return {
    raw: markdown,
    length: markdown.length
  };
}
