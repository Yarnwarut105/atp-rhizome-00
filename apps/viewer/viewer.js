
import * as THREE from "three";
import { OrbitControls } from "three/addons/controls/OrbitControls.js";

import { buildRepositoryGraph } from "../../packages/core/repository-pipeline.js";
import { createGraphViewModel } from "../../packages/core/graph-view-model.js";

// GitHub repository configuration
const REPOSITORY = {
  owner: "Yarnwarut105",
  repository: "atp-rhizome-00",
  branch: "main"
};

// Viewer elements
const container = document.getElementById("graph");
const status = document.getElementById("viewer-status");
const nodeTitle = document.getElementById("node-title");
const nodeMetadata = document.getElementById("node-metadata");
const nodeBody = document.getElementById("node-body");

if (!container) {
  throw new Error("Graph container not found");
}

if (!status) {
  throw new Error("Viewer status element not found");
}

if (!nodeTitle) {
  throw new Error("Node title element not found");
}
if (!nodeMetadata) {
  throw new Error("Node metadata element not found");
}

if (!nodeBody) {
  throw new Error("Node body element not found");
}

// Three.js objects
let scene;
let camera;
let renderer;
let controls;

const nodeObjects = new Map();

// Initialize the 3D scene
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

  renderer = new THREE.WebGLRenderer({
    antialias: true
  });

  renderer.setPixelRatio(
    Math.min(window.devicePixelRatio, 2)
  );

  renderer.setSize(
    container.clientWidth,
    container.clientHeight
  );

  container.appendChild(renderer.domElement);

  controls = new OrbitControls(
    camera,
    renderer.domElement
  );

  controls.enableDamping = true;

  scene.add(
    new THREE.AmbientLight(0xffffff, 1.5)
  );

  const light = new THREE.DirectionalLight(
    0xffffff,
    2
  );

  light.position.set(3, 4, 5);
  scene.add(light);
}

// Render graph nodes
function renderNodes(graph) {
  for (const node of graph.nodes) {
    const geometry = new THREE.SphereGeometry(
      0.06,
      24,
      24
    );

    const material = new THREE.MeshStandardMaterial({
      color: 0x64b5f6
    });

    const sphere = new THREE.Mesh(
      geometry,
      material
    );

    sphere.position.set(
      node.position.x,
      node.position.y,
      node.position.z
    );

    sphere.userData = {
      id: node.id,
      label: node.label,
      metadata: node.metadata,
      body: node.body
    };

    scene.add(sphere);
    nodeObjects.set(node.id, sphere);
  }
}

// Render graph edges
function renderEdges(graph) {
  for (const edge of graph.edges) {
    if (!edge.resolved) continue;

    const source = nodeObjects.get(edge.source);
    const target = nodeObjects.get(edge.target);

    if (!source || !target) continue;

    const geometry =
      new THREE.BufferGeometry().setFromPoints([
        source.position,
        target.position
      ]);

    const material = new THREE.LineBasicMaterial({
      color: 0x65758b
    });

    const line = new THREE.Line(
      geometry,
      material
    );

    scene.add(line);
  }
}

// Handle node selection
function setupNodeSelection() {
  const raycaster = new THREE.Raycaster();
  const pointer = new THREE.Vector2();

  renderer.domElement.addEventListener(
    "click",
    event => {
      const rect =
        renderer.domElement.getBoundingClientRect();

      pointer.x =
        ((event.clientX - rect.left) / rect.width) * 2 - 1;

      pointer.y =
        -((event.clientY - rect.top) / rect.height) * 2 + 1;

      raycaster.setFromCamera(pointer, camera);

      const intersections =
        raycaster.intersectObjects(
          [...nodeObjects.values()]
        );

      if (intersections.length > 0) {
        const selected = intersections[0].object;
        const data = selected.userData;
      
        nodeTitle.textContent = data.label;
      
        nodeMetadata.textContent =
          JSON.stringify(data.metadata, null, 2);
      
        nodeBody.textContent = data.body;
      }
    }
  );
}

// Handle window resize
function setupResize() {
  window.addEventListener("resize", () => {
    const width = container.clientWidth;
    const height = container.clientHeight;

    if (width === 0 || height === 0) return;

    camera.aspect = width / height;
    camera.updateProjectionMatrix();

    renderer.setSize(width, height);
  });
}

// Animation loop
function animate() {
  requestAnimationFrame(animate);

  controls.update();
  renderer.render(scene, camera);
}

// Load repository and build graph

async function loadGraph() {
  try {
    status.textContent = "Loading GitHub repository...";

    const graphData = await buildRepositoryGraph({
      owner: REPOSITORY.owner,
      repository: REPOSITORY.repository,
      branch: REPOSITORY.branch
    });

    status.textContent = "Building 3D graph...";

    const graph = createGraphViewModel(graphData);

    renderNodes(graph);
    renderEdges(graph);

    const resolvedEdges =
      graph.edges.filter(edge => edge.resolved).length;

    const unresolvedEdges =
      graph.edges.length - resolvedEdges;

    status.textContent =
      `3D graph ready: ${graph.nodes.length} nodes, ` +
      `${resolvedEdges} resolved links, ` +
      `${unresolvedEdges} unresolved links`;

  } catch (error) {
    console.error("Failed to load graph:", error);

    status.textContent =
      `Failed to load graph: ${error.message}`;
  }
}

// Start viewer
async function startViewer() {
  try {
    status.textContent = "Initializing 3D viewer...";

    initializeScene();

    setupNodeSelection();
    setupResize();

    animate();

    await loadGraph();
  } catch (error) {
    console.error("Viewer initialization failed:", error);

    status.textContent =
      `Viewer initialization failed: ${error.message}`;
  }
}

startViewer();
