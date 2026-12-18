import { serializeNote, addConnections } from "./note-document.js";

export const MANIFEST_TEXT = "version: 1\nnote_paths:\n  - notes/\n";

/** A link to GitHub's own "new file" page, prefilled with a Note template. */
export function buildNewFileLink({ repository, branch = "main", filename, content }) {
  const [owner, name] = repository.split("/");
  const path = [owner, name, "new", branch].map(encodeURIComponent).join("/");
  return "https://github.com/" + path + "?" +
    new URLSearchParams({ filename, value: content }).toString();
}

export function buildNoteTemplate({ owner, title = "", plateau = [], reply = null }, {
  id = crypto.randomUUID(),
  date = new Date().toLocaleDateString("sv-SE")
} = {}) {
  const metadata = {
    id, title: title || "Untitled", author: owner, type: "interpretation", date,
    plateau: plateau.length ? plateau : undefined, status: "published"
  };
  const body = addConnections("Write your note here.", reply
    ? [{ title: reply.title, url: reply.url, reason: "reply" }] : []);
  return { id, date, content: serializeNote(metadata, body) };
}
