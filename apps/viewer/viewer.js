import * as THREE from "three";
import { OrbitControls } from "three/addons/controls/OrbitControls.js";
import { createGraphViewModel } from "../../packages/core/graph-view-model.js";
import { buildRelationGraph, plateausOf } from "../../packages/core/relation-graph.js";
import { parseNote } from "../../packages/core/parse.js";
import { importPublicRepositories } from "../../packages/core/github-public-repository-import.js";
import { mergeGraphs } from "../../packages/core/merge-graphs.js";
import { normalizeRepositories, repositoriesFromSearch, buildShareLink } from "../../packages/core/share-link.js";

const TYPES = {
  interpretation: ["Interpretation", "#64b5f6"],
  question: ["Question", "#ffd54f"],
  argument: ["Argument", "#ef9a9a"],
  connection: ["Connection", "#81c784"],
  quotation: ["Quotation", "#ce93d8"],
  other: ["Other", "#b0bec5"]
};

const $ = id => document.getElementById(id);
const container = $("graph");
const status = $("viewer-status");

let notes = [];
let edges = [];
let relations = [];
let selectedId = null;
const hiddenTypes = new Set();
const meshes = new Map();
const lines = [];
let renderer, camera, controls, graphGroup;

const typeOf = note => (Object.hasOwn(TYPES, note.metadata.type) ? note.metadata.type : "other");

function element(tag, text) {
  const node = document.createElement(tag);
  node.textContent = text;
  return node;
}

function noteButton(note) {
  const button = element("button", note.label);
  button.type = "button";
  button.addEventListener("click", () => selectNote(note.id));
  return button;
}

/* ---------- 3D ---------- */

function initializeScene() {
  renderer = new THREE.WebGLRenderer({ antialias: true });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
  container.appendChild(renderer.domElement);

  const scene = new THREE.Scene();
  scene.background = new THREE.Color(0xffffff);
  camera = new THREE.PerspectiveCamera(60, 1, 0.1, 100);
  camera.position.set(0, 0, 3.4);
  controls = new OrbitControls(camera, renderer.domElement);
  controls.enableDamping = true;
  graphGroup = new THREE.Group();
  scene.add(graphGroup);

  new ResizeObserver(() => {
    const { clientWidth: width, clientHeight: height } = container;
    if (!width || !height) return;
    camera.aspect = width / height;
    camera.updateProjectionMatrix();
    renderer.setSize(width, height);
  }).observe(container);

  // A drag rotates the view; only a still click selects.
  let down = null;
  const raycaster = new THREE.Raycaster();
  renderer.domElement.addEventListener("pointerdown", e => { down = [e.clientX, e.clientY]; });
  renderer.domElement.addEventListener("pointerup", e => {
    if (!down || Math.hypot(e.clientX - down[0], e.clientY - down[1]) > 5) return;
    const rect = renderer.domElement.getBoundingClientRect();
    raycaster.setFromCamera(new THREE.Vector2(
      ((e.clientX - rect.left) / rect.width) * 2 - 1,
      -((e.clientY - rect.top) / rect.height) * 2 + 1
    ), camera);
    const hit = raycaster.intersectObjects([...meshes.values()].filter(m => m.visible))
      .find(h => h.object.userData.kind === "note");
    if (hit) selectNote(hit.object.userData.id);
  });

  renderer.setAnimationLoop(() => {
    controls.update();
    renderer.render(scene, camera);
  });
}

function makeLabel(text) {
  const canvas = document.createElement("canvas");
  canvas.width = 512;
  canvas.height = 64;
  const context = canvas.getContext("2d");
  context.font = "30px Arial, sans-serif";
  context.textAlign = "center";
  context.textBaseline = "middle";
  context.fillStyle = "#222222";
  context.fillText(text.length > 30 ? text.slice(0, 29) + "…" : text, 256, 32);
  const sprite = new THREE.Sprite(new THREE.SpriteMaterial({
    map: new THREE.CanvasTexture(canvas), depthTest: false
  }));
  sprite.scale.set(1.5, 0.1875, 1);
  sprite.position.y = 0.14;
  sprite.raycast = () => {};
  return sprite;
}

function drawGraph(graph) {
  graphGroup.traverse(object => {
    object.geometry?.dispose();
    object.material?.map?.dispose();
    object.material?.dispose();
  });
  graphGroup.clear();
  meshes.clear();
  lines.length = 0;

  for (const node of graph.nodes) {
    const isHub = node.kind === "plateau";
    const mesh = new THREE.Mesh(
      isHub ? new THREE.OctahedronGeometry(0.09) : new THREE.SphereGeometry(0.06, 24, 24),
      new THREE.MeshBasicMaterial({
        color: isHub ? "#222222" : TYPES[typeOf(node)][1],
        wireframe: isHub,
        transparent: true
      })
    );
    mesh.position.copy(node.position);
    mesh.userData = node;
    mesh.add(makeLabel(node.label));
    graphGroup.add(mesh);
    meshes.set(node.id, mesh);
  }

  for (const link of graph.links) {
    const line = new THREE.Line(
      new THREE.BufferGeometry().setFromPoints(
        [link.source, link.target].map(id => meshes.get(id).position)
      ),
      new THREE.LineBasicMaterial({
        color: link.kind === "link" ? 0x222222 : 0xbbbbbb,
        transparent: true
      })
    );
    line.userData = link;
    graphGroup.add(line);
    lines.push(line);
  }
}

/* ---------- visibility, list, reading panel ---------- */

function refresh() {
  const query = $("search").value.trim().toLowerCase();
  const visible = notes.filter(note => !hiddenTypes.has(typeOf(note)) &&
    (note.label + " " + (note.metadata.author ?? "")).toLowerCase().includes(query));
  const visibleIds = new Set(visible.map(note => note.id));

  for (const link of relations) {
    if (link.kind === "plateau" && visibleIds.has(link.source)) visibleIds.add(link.target);
  }

  const near = new Set([selectedId]);
  for (const link of relations) {
    if (link.source === selectedId) near.add(link.target);
    if (link.target === selectedId) near.add(link.source);
  }

  for (const [id, mesh] of meshes) {
    mesh.visible = visibleIds.has(id);
    const opacity = !selectedId || near.has(id) ? 1 : 0.25;
    mesh.material.opacity = opacity;
    mesh.children[0].material.opacity = opacity;
    mesh.scale.setScalar(id === selectedId ? 1.5 : 1);
  }
  for (const line of lines) {
    const { source, target } = line.userData;
    line.visible = visibleIds.has(source) && visibleIds.has(target);
    line.material.opacity = !selectedId || source === selectedId || target === selectedId ? 1 : 0.2;
  }

  $("note-list").replaceChildren(...visible.map(note => {
    const button = noteButton(note);
    button.setAttribute("aria-current", String(note.id === selectedId));
    return button;
  }));
}

function relatedSection(title, items) {
  return items.length ? [element("h3", title), ...items] : [];
}

async function selectNote(id) {
  const note = notes.find(item => item.id === id);
  if (!note) return;
  selectedId = id;
  refresh();

  $("node-details").hidden = false;
  $("node-title").textContent = note.label;
  const { author, type, date, pages } = note.metadata;
  $("node-metadata").textContent = [
    author,
    TYPES[type]?.[0],
    date,
    plateausOf(note.metadata).join(", "),
    pages && "Pages " + [pages].flat().join(", ")
  ].filter(Boolean).join(" · ");
  $("open-note").href = note.noteUrl;
  $("reply-note").href = "../editor/index.html?" + new URLSearchParams({
    reply: note.noteUrl, title: note.label, plateau: plateausOf(note.metadata).join(", ")
  });
  const byId = new Map(notes.map(item => [item.id, item]));
  const outgoing = edges.filter(edge => edge.source === id).map(edge => {
    if (edge.resolved) return noteButton(byId.get(edge.target));
    const link = element("a", edge.targetTitle + " (not in the graph yet)");
    if (edge.targetUrl?.startsWith("https://")) link.href = edge.targetUrl;
    link.target = "_blank";
    link.rel = "noopener noreferrer";
    return link;
  });
  const incoming = [...new Set(edges.filter(e => e.target === id).map(e => e.source))]
    .map(source => noteButton(byId.get(source)));
  const plateaus = new Set(plateausOf(note.metadata).map(p => p.toLowerCase()));
  const neighbours = notes.filter(other => other.id !== id &&
    plateausOf(other.metadata).some(p => plateaus.has(p.toLowerCase())));

  $("node-links").replaceChildren(
    ...relatedSection("Links to", outgoing),
    ...relatedSection("Linked from", incoming),
    ...relatedSection("Same plateau", neighbours.map(noteButton))
  );

  // The public graph holds metadata only, so the body is fetched on demand.
  const body = $("node-body");
  body.textContent = "Loading…";
  let text = note.body;
  if (!text) {
    try {
      const response = await fetch(note.rawUrl);
      if (!response.ok) throw new Error("HTTP " + response.status);
      text = parseNote(await response.text()).body;
    } catch {
      text = "Could not load this Note. Try opening it on GitHub.";
    }
  }
  if (selectedId === id) body.textContent = text || "This Note has no body text.";
}

function showGraph(data, source) {
  const model = createGraphViewModel(data);
  const relationGraph = buildRelationGraph(model);
  notes = model.nodes;
  edges = model.edges;
  relations = relationGraph.links;
  selectedId = null;
  $("node-details").hidden = true;
  if (renderer) drawGraph(relationGraph);
  refresh();
  status.textContent = notes.length
    ? source + ": " + notes.length + " Notes, " +
      relations.filter(link => link.kind === "link").length + " connections"
    : "No Notes yet. Add .atp-rhizome.yml and the atp-rhizome topic to your repository.";
}

/* ---------- start ---------- */

for (const [type, [label, color]] of Object.entries(TYPES)) {
  const button = element("button", label);
  button.type = "button";
  button.style.setProperty("--color", color);
  button.setAttribute("aria-pressed", "true");
  button.addEventListener("click", () => {
    const show = hiddenTypes.delete(type);
    if (!show) hiddenTypes.add(type);
    button.setAttribute("aria-pressed", String(show));
    refresh();
  });
  $("type-filters").appendChild(button);
}
$("search").addEventListener("input", refresh);

/* The group's repository list: taken from a share link, else remembered in this browser. */
const STORAGE_KEY = "atp-repositories";
let repositories = [];
let loadNumber = 0;

function savedRepositories() {
  try { return normalizeRepositories(JSON.parse(localStorage.getItem(STORAGE_KEY)) ?? []); }
  catch { return []; }
}

function renderCollection() {
  $("repository-list").replaceChildren(...repositories.map(name => {
    const item = element("li", name + " ");
    const remove = element("button", "Remove");
    remove.type = "button";
    remove.addEventListener("click", () => setRepositories(repositories.filter(r => r !== name)));
    item.appendChild(remove);
    return item;
  }));
  $("share-button").disabled = !repositories.length;
}

/** The public graph is always the base; repositories in the list are added on top. */
async function loadGraph() {
  const current = ++loadNumber;
  status.textContent = "Loading…";
  const problems = [];

  const publicGraph = await fetch("./graph-data.json", { cache: "no-cache" })
    .then(response => {
      if (!response.ok) throw new Error("HTTP " + response.status);
      return response.json();
    })
    .catch(error => {
      problems.push("Could not load the public graph: " + error.message);
      return { nodes: [], edges: [] };
    });

  let graph = publicGraph;
  let label = "Public graph";
  if (repositories.length) {
    const result = await importPublicRepositories({ repositories });
    graph = mergeGraphs(publicGraph, result.graph);
    label = "Public graph + " + result.imported.length + " repositories";
    for (const failure of result.failed) {
      problems.push("Could not read " + failure.repository + ": " + failure.message);
    }
  }
  if (current !== loadNumber) return;
  try {
    showGraph(graph, label);
    if (problems.length) status.textContent += " · " + problems.join(" · ");
  } catch (error) {
    status.textContent = "Could not show the graph: " + error.message;
  }
}

function setRepositories(next) {
  repositories = next;
  try { localStorage.setItem(STORAGE_KEY, JSON.stringify(next)); } catch { /* optional */ }
  history.replaceState(null, "", buildShareLink(location.href, next));
  renderCollection();
  loadGraph();
}

$("repository-import").addEventListener("submit", event => {
  event.preventDefault();
  const added = normalizeRepositories([$("repository-url").value]);
  if (!added.length) {
    status.textContent = "Enter owner/repository or a GitHub repository URL.";
    return;
  }
  $("repository-url").value = "";
  setRepositories(normalizeRepositories([...repositories, ...added]));
});

$("share-button").addEventListener("click", async () => {
  const link = buildShareLink(location.href, repositories);
  try {
    await navigator.clipboard.writeText(link);
    status.textContent = "Share link copied.";
  } catch {
    status.textContent = "Copy this link: " + link;
  }
});

// Reading still works through the list if WebGL is unavailable.
try {
  initializeScene();
} catch (error) {
  console.error(error);
  renderer = null;
  container.textContent = "3D is not available on this device. You can still read Notes from the list.";
}

const shared = repositoriesFromSearch(location.search);
// A share link adds to what this browser already remembers, so nothing is lost.
repositories = normalizeRepositories([...savedRepositories(), ...shared]);
if (shared.length) setRepositories(repositories);
else { renderCollection(); loadGraph(); }
