import * as THREE from "three";
import { OrbitControls } from "three/addons/controls/OrbitControls.js";
import { createGraphViewModel } from "../../packages/core/graph-view-model.js";
import { importPublicGitHubRepository } from "../../packages/core/github-public-repository-import.js";

const container = document.getElementById("graph");
const status = document.getElementById("viewer-status");
const importForm = document.getElementById("repository-import");
const repositoryInput = document.getElementById("repository-url");
const importButton = document.getElementById("import-button");
const nodeTitle = document.getElementById("node-title");
const nodeMetadata = document.getElementById("node-metadata");
const nodeBody = document.getElementById("node-body");
const nodeLinks = document.getElementById("node-links");

let graphEdges = [];
const nodeObjects = new Map();
let scene;
let camera;
let renderer;
let controls;
let graphGroup;

function initializeScene() {
  scene = new THREE.Scene();
  scene.background = new THREE.Color(0x10131a);

  camera = new THREE.PerspectiveCamera(
    60,
    container.clientWidth / container.clientHeight,
    0.1,
    100
  );
  camera.position.set(0, 0, 4);

  renderer = new THREE.WebGLRenderer({ antialias: true });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
  renderer.setSize(container.clientWidth, container.clientHeight);
  container.appendChild(renderer.domElement);

  controls = new OrbitControls(camera, renderer.domElement);
  controls.enableDamping = true;

  scene.add(new THREE.AmbientLight(0xffffff, 1.5));
  const light = new THREE.DirectionalLight(0xffffff, 2);
  light.position.set(3, 4, 5);
  scene.add(light);

  graphGroup = new THREE.Group();
  scene.add(graphGroup);

  setupNodeSelection();
  setupResize();
  animate();
}

function clearGraph() {
  graphGroup.traverse(object => {
    if (object.geometry) object.geometry.dispose();

    if (object.material) {
      const materials = Array.isArray(object.material)
        ? object.material
        : [object.material];
      for (const material of materials) material.dispose();
    }
  });

  graphGroup.clear();
  nodeObjects.clear();
}

function renderGraph(graph) {
  clearGraph();
  graphEdges = graph.edges;

  for (const node of graph.nodes) {
    const sphere = new THREE.Mesh(
      new THREE.SphereGeometry(0.06, 24, 24),
      new THREE.MeshStandardMaterial({ color: 0x64b5f6 })
    );
    sphere.position.set(node.position.x, node.position.y, node.position.z);
    sphere.userData = node;
    graphGroup.add(sphere);
    nodeObjects.set(node.id, sphere);
  }

  for (const edge of graph.edges) {
    if (!edge.resolved) continue;

    const source = nodeObjects.get(edge.source);
    const target = nodeObjects.get(edge.target);
    if (!source || !target) continue;

    const geometry = new THREE.BufferGeometry().setFromPoints([
      source.position,
      target.position
    ]);
    graphGroup.add(
      new THREE.Line(geometry, new THREE.LineBasicMaterial({ color: 0x65758b }))
    );
  }

  nodeTitle.textContent = "Select a node to read its Note.";
  nodeMetadata.textContent = "";
  nodeBody.textContent = "";
  nodeLinks.replaceChildren();
}

async function showNode(node) {
  nodeTitle.textContent = node.label;
  nodeMetadata.textContent = JSON.stringify(node.metadata, null, 2);
  nodeBody.textContent = node.body || "This Note has no body text.";
  nodeLinks.replaceChildren();

  const outgoing = graphEdges.filter(edge => edge.source === node.id);
  if (outgoing.length === 0) {
    nodeLinks.textContent = "No outgoing links.";
    return;
  }

  for (const edge of outgoing) {
    const link = document.createElement("a");
    if (edge.targetUrl) {
      link.href = edge.targetUrl;
      link.target = "_blank";
      link.rel = "noopener noreferrer";
    }
    link.textContent = edge.targetTitle +
      (edge.resolved ? "" : " (not imported)");
    nodeLinks.appendChild(link);
  }
}

function setupNodeSelection() {
  const raycaster = new THREE.Raycaster();
  const pointer = new THREE.Vector2();

  renderer.domElement.addEventListener("click", event => {
    const rect = renderer.domElement.getBoundingClientRect();
    pointer.x = ((event.clientX - rect.left) / rect.width) * 2 - 1;
    pointer.y = -((event.clientY - rect.top) / rect.height) * 2 + 1;

    raycaster.setFromCamera(pointer, camera);
    const hits = raycaster.intersectObjects([...nodeObjects.values()]);
    if (hits.length) showNode(hits[0].object.userData);
  });
}

function setupResize() {
  window.addEventListener("resize", () => {
    const width = container.clientWidth;
    const height = container.clientHeight;
    if (!width || !height) return;

    camera.aspect = width / height;
    camera.updateProjectionMatrix();
    renderer.setSize(width, height);
  });
}

function animate() {
  requestAnimationFrame(animate);
  controls.update();
  renderer.render(scene, camera);
}

async function handleRepositoryImport(event) {
  event.preventDefault();

  const repositoryUrl = repositoryInput.value.trim();
  if (!repositoryUrl) return;

  importButton.disabled = true;
  status.textContent = "Checking repository visibility and access…";

  try {
    const result = await importPublicGitHubRepository({ repositoryUrl });
    status.textContent = "Reading Markdown Notes from " + result.repository + "…";

    const graph = createGraphViewModel(result.graph);
    renderGraph(graph);

    status.textContent = "Imported " + result.repository + ": " +
      graph.nodes.length + " Notes, " + graph.edges.length + " links.";
  } catch (error) {
    console.error("Repository import failed:", error);
    status.textContent = "Import failed: " + error.message;
  } finally {
    importButton.disabled = false;
  }
}

if (!container || !status || !importForm || !repositoryInput ||
    !importButton || !nodeTitle || !nodeMetadata || !nodeBody || !nodeLinks) {
  throw new Error("Viewer HTML is missing a required element");
}

initializeScene();
importForm.addEventListener("submit", handleRepositoryImport);
