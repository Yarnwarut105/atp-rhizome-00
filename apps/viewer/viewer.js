import * as THREE from "three";
import { OrbitControls } from "three/addons/controls/OrbitControls.js";
import { createGraphViewModel } from "../../packages/core/graph-view-model.js";

const container = document.getElementById("graph");
const status = document.getElementById("viewer-status");
const nodeTitle = document.getElementById("node-title");
const nodeMetadata = document.getElementById("node-metadata");
const nodeBody = document.getElementById("node-body");
const nodeLinks = document.getElementById("node-links");
let graphEdges = [];
const nodeObjects = new Map();
let scene, camera, renderer, controls;

function initializeScene() {
  scene = new THREE.Scene();
  scene.background = new THREE.Color(0x10131a);
  camera = new THREE.PerspectiveCamera(60, container.clientWidth / container.clientHeight, 0.1, 100);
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
}

function renderNodes(graph) {
  for (const node of graph.nodes) {
    const sphere = new THREE.Mesh(
      new THREE.SphereGeometry(0.06, 24, 24),
      new THREE.MeshStandardMaterial({ color: 0x64b5f6 })
    );
    sphere.position.set(node.position.x, node.position.y, node.position.z);
    sphere.userData = node;
    scene.add(sphere);
    nodeObjects.set(node.id, sphere);
  }
}

function renderEdges(graph) {
  for (const edge of graph.edges) {
    if (!edge.resolved) continue;
    const source = nodeObjects.get(edge.source);
    const target = nodeObjects.get(edge.target);
    if (!source || !target) continue;
    const geometry = new THREE.BufferGeometry().setFromPoints([source.position, target.position]);
    scene.add(new THREE.Line(geometry, new THREE.LineBasicMaterial({ color: 0x65758b })));
  }
}

async function showNode(node) {
  nodeTitle.textContent = node.label;
  nodeMetadata.textContent = JSON.stringify(node.metadata, null, 2);
  nodeBody.textContent = "Loading Note…";
  nodeLinks.replaceChildren();
  const outgoing = graphEdges.filter(edge => edge.source === node.id);
  if (outgoing.length === 0) {
    nodeLinks.textContent = "No outgoing links.";
  } else {
    for (const edge of outgoing) {
      const link = document.createElement("a");
      link.href = edge.targetUrl;
      link.textContent = edge.targetTitle;
      link.target = "_blank";
      link.rel = "noopener noreferrer";
      nodeLinks.appendChild(link);
    }
  }

  if (!node.rawUrl) {
    nodeBody.textContent = "Note content is not available.";
    return;
  }

  try {
    const response = await fetch(node.rawUrl);
    if (!response.ok) throw new Error("HTTP " + response.status);
    nodeBody.textContent = await response.text();
  } catch (error) {
    nodeBody.textContent = "Unable to load Note: " + error.message;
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

async function startViewer() {
  try {
    status.textContent = "Loading published graph…";
    const response = await fetch("./graph-data.json", { cache: "no-cache" });
    if (!response.ok) throw new Error("Graph data request failed: " + response.status);
    const graph = createGraphViewModel(await response.json());
    graphEdges = graph.edges;
    initializeScene();
    renderNodes(graph);
    renderEdges(graph);
    setupNodeSelection();
    setupResize();
    animate();
    status.textContent = "Graph ready: " + graph.nodes.length + " Notes, " + graph.edges.length + " links";
  } catch (error) {
    console.error("Failed to start graph viewer:", error);
    status.textContent = "Unable to load graph: " + error.message;
  }
}

if (!container || !status || !nodeTitle || !nodeMetadata || !nodeBody || !nodeLinks) {
  throw new Error("Viewer HTML is missing a required element");
}
startViewer();
