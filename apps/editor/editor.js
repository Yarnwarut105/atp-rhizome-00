import { createNotesClient } from "../../packages/core/github-notes-client.js";
import { parseNote } from "../../packages/core/parse.js";
import { serializeNote, addConnections } from "../../packages/core/note-document.js";
import { validateNote } from "../../packages/core/validate-note.js";
import { importPublicRepositories } from "../../packages/core/github-public-repository-import.js";
import { normalizeRepositories, buildShareLink } from "../../packages/core/share-link.js";

const $ = id => document.getElementById(id);
const params = new URLSearchParams(location.search);

let client;
let info;
let current = null; // { path, sha, metadata } of the Note being edited
let connections = [];
let publicNotes = [];
let dirty = false;

const say = message => { $("status").textContent = message; };
const splitList = value => value.split(",").map(item => item.trim()).filter(Boolean);
const joinList = value => [value ?? []].flat().join(", ");
const option = (value, label) => new Option(label, value);

function remember(value) {
  try {
    if (value === undefined) return localStorage.getItem("atp-repository") ?? "";
    localStorage.setItem("atp-repository", value); // repository name only, never the token
  } catch { /* storage is optional */ }
  return "";
}

function savedRepositories() {
  try { return JSON.parse(localStorage.getItem("atp-repositories")) ?? []; }
  catch { return []; }
}

/** Disable a control while a request runs, and show any error. */
async function run(button, task) {
  button.disabled = true;
  try {
    await task();
  } catch (error) {
    say("Failed: " + error.message);
  } finally {
    button.disabled = false;
  }
}

function renderConnections() {
  $("connections").replaceChildren(...connections.map((connection, index) => {
    const label = document.createElement("label");
    label.textContent = "Linked to “" + connection.title + "” because…";
    const reason = document.createElement("input");
    reason.value = connection.reason;
    reason.placeholder = "e.g. builds on this question / disagrees about hierarchy";
    reason.addEventListener("input", () => { connection.reason = reason.value; dirty = true; });
    const remove = document.createElement("button");
    remove.type = "button";
    remove.textContent = "Remove";
    remove.addEventListener("click", () => {
      connections.splice(index, 1);
      renderConnections();
    });
    label.append(reason, remove);
    return label;
  }));
}

function connect(title, url) {
  if (!connections.some(c => c.url === url)) connections.push({ title, url, reason: "" });
  renderConnections();
}

function fill(metadata = {}, body = "") {
  $("title").value = metadata.title ?? "";
  $("type").value = metadata.type ?? "interpretation";
  if (!$("type").value) $("type").value = "interpretation";
  $("plateau").value = joinList(metadata.plateau);
  $("pages").value = joinList(metadata.pages);
  $("body").value = body.trim();
  $("draft").checked = metadata.status === "draft";
  $("delete").hidden = !current;
  connections = [];
  renderConnections();
  dirty = false;
}

function listNotes(selected = "") {
  $("note-select").replaceChildren(
    option("", "+ New Note"),
    ...info.paths.map(path => option(path, path))
  );
  $("note-select").value = selected;
}

async function loadNote(path) {
  if (!path) {
    current = null;
    fill();
    return;
  }
  const file = await client.read(path);
  const parsed = parseNote(file.text); // throws rather than overwrite a file we cannot read
  current = { path, sha: file.sha, metadata: parsed.metadata };
  fill(parsed.metadata, parsed.body);
}

$("connect").addEventListener("submit", event => {
  event.preventDefault();
  run(event.submitter, async () => {
    say("Connecting…");
    const next = createNotesClient({
      repository: $("repository").value.trim(),
      token: $("token").value.trim()
    });
    info = await next.open();
    client = next;
    current = null;
    remember(info.repository);
    $("token").value = "";
    $("workspace").hidden = false;
    listNotes();
    fill();

    const replyUrl = params.get("reply");
    if (replyUrl?.startsWith("https://github.com/")) {
      const title = params.get("title") ?? "Note";
      $("title").value = "Re: " + title;
      $("plateau").value = params.get("plateau") ?? "";
      connect(title, replyUrl);
    }
    say("Connected to " + info.repository + (info.hasTopic ? "" :
      ". Add the topic atp-rhizome (gear icon next to About) so it appears in the public graph."));
  });
});

let openPath = "";
$("note-select").addEventListener("change", () => {
  const select = $("note-select");
  if (dirty && !confirm("You have unsaved changes. Discard them?")) {
    select.value = openPath;
    return;
  }
  run(select, async () => {
    try {
      await loadNote(select.value);
      openPath = select.value;
      say("");
    } catch (error) {
      select.value = openPath;
      throw error;
    }
  });
});

$("editor").addEventListener("input", () => { dirty = true; });
addEventListener("beforeunload", event => { if (dirty) event.preventDefault(); });

$("add-link").addEventListener("click", () => {
  const note = publicNotes.find(item => item.noteUrl === $("link-target").value);
  if (note) connect(note.metadata.title, note.noteUrl);
});

$("editor").addEventListener("submit", event => {
  event.preventDefault();
  run($("save"), async () => {
    const id = current?.metadata.id ?? crypto.randomUUID();
    const today = new Date().toLocaleDateString("sv-SE");
    const plateau = splitList($("plateau").value);
    const pages = splitList($("pages").value);
    const metadata = {
      ...current?.metadata,
      id,
      title: $("title").value.trim(),
      author: current?.metadata.author ?? info.owner,
      type: $("type").value,
      date: current?.metadata.date ?? today,
      plateau: plateau.length ? plateau : undefined,
      pages: pages.length ? pages : undefined,
      status: $("draft").checked ? "draft" : "published"
    };
    const text = serializeNote(metadata, addConnections($("body").value, connections));
    const check = validateNote(parseNote(text));
    if (!check.valid) throw new Error(check.errors.map(e => e.message).join("; "));

    const path = current?.path ?? info.directory + "/" + today + "-" + id.slice(0, 8) + ".md";
    say("Saving…");
    const { sha } = await client.save(path, text, current?.sha);
    if (!current) info.paths.push(path);
    current = { path, sha, metadata };
    openPath = path;
    listNotes(path);
    fill(metadata, parseNote(text).body);

    const view = document.createElement("a");
    const group = normalizeRepositories([...savedRepositories(), info.repository]);
    view.href = buildShareLink(new URL("../viewer/index.html", location.href), group);
    view.textContent = "Preview your repository now";
    $("status").replaceChildren("Saved. The public graph updates every 6 hours. ", view);
  });
});

$("delete").addEventListener("click", () => {
  if (!current || !confirm("Delete “" + $("title").value + "” from the repository? (It stays in the GitHub history.)")) return;
  run($("delete"), async () => {
    await client.remove(current.path, current.sha);
    info.paths = info.paths.filter(path => path !== current.path);
    current = null;
    openPath = "";
    listNotes();
    fill();
    say("Deleted. It leaves the public graph at the next update.");
  });
});

$("repository").value = remember();

try {
  const data = await (await fetch("../viewer/graph-data.json", { cache: "no-cache" })).json();
  publicNotes = data.nodes;
} catch { /* linking by hand in the body still works */ }
if (savedRepositories().length) {
  // Also offer Notes from the group's repository list.
  const { graph } = await importPublicRepositories({ repositories: savedRepositories() });
  const known = new Set(publicNotes.map(note => note.noteUrl));
  publicNotes = [...publicNotes, ...graph.nodes.filter(note => !known.has(note.noteUrl))];
}
$("link-target").replaceChildren(
  option("", publicNotes.length ? "Choose a Note from the graph…" : "No Notes yet (paste links in the Body)"),
  ...publicNotes.map(note => option(note.noteUrl, note.metadata.title + " — " + (note.metadata.author ?? note.repository)))
);
$("plateaus").replaceChildren(
  ...[...new Set(publicNotes.flatMap(note => note.metadata.plateau ?? []))].map(name => option(name, name))
);
