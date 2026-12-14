
import * as THREE from "three";
import { OrbitControls } from "three/addons/controls/OrbitControls.js";
import { createGraphViewModel } from "../../packages/core/graph-view-model.js";

const container = document.getElementById("graph");
const status = document.getElementById("viewer-status");
const nodeTitle = document.getElementById("node-title");

if (!container) {
  throw new Error("Graph container not found");
}

// 1. Create scene
const scene = new THREE.Scene();
scene.background = new THREE.Color(0x10131a);

// 2. Create camera
const camera = new THREE.PerspectiveCamera(
  60,
  container.clientWidth / container.clientHeight,
  0.1,
  100
);

camera.position.set(0, 0, 4);

// 3. Create renderer
const renderer = new THREE.WebGLRenderer({
  antialias: true
});

renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
renderer.setSize(
  container.clientWidth,
  container.clientHeight
);

container.appendChild(renderer.domElement);

// 4. Enable camera controls
const controls = new OrbitControls(
  camera,
  renderer.domElement
);

controls.enableDamping = true;

// 5. Add lighting
scene.add(new THREE.AmbientLight(0xffffff, 1.5));

const light = new THREE.DirectionalLight(0xffffff, 2);
light.position.set(3, 4, 5);
scene.add(light);

// 6. Temporary sample graph
const sampleGraph = {
  nodes: [
    { id: "note-1", metadata: { title: "Rhizome" } },
    { id: "note-2", metadata: { title: "Multiplicity" } },
    { id: "note-3", metadata: { title: "Connection" } }
  ],

  edges: [
    {
      source: "note-1",
      target: "note-2",
      targetTitle: "Multiplicity",
      resolved: true
    },
    {
      source: "note-1",
      target: "note-3",
      targetTitle: "Connection",
      resolved: true
    }
  ]
};

// 7. Convert graph into view model
const graph = createGraphViewModel(sampleGraph);

const nodeObjects = new Map();

// 8. Render nodes
for (const node of graph.nodes) {
  const geometry = new THREE.SphereGeometry(
    0.06,
    24,
    24
  );

  const material = new THREE.MeshStandardMaterial({
    color: 0x64b5f6
  });

  const sphere = new THREE.Mesh(geometry, material);

  sphere.position.set(
    node.position.x,
    node.position.y,
    node.position.z
  );

  sphere.userData = {
    id: node.id,
    label: node.label
  };

  scene.add(sphere);
  nodeObjects.set(node.id, sphere);
}

// 9. Render edges
for (const edge of graph.edges) {
  if (!edge.resolved) continue;

  const source = nodeObjects.get(edge.source);
  const target = nodeObjects.get(edge.target);

  if (!source || !target) continue;

  const geometry = new THREE.BufferGeometry().setFromPoints([
    source.position,
    target.position
  ]);

  const material = new THREE.LineBasicMaterial({
    color: 0x65758b
  });

  const line = new THREE.Line(geometry, material);
  scene.add(line);
}

// 10. Detect node selection
const raycaster = new THREE.Raycaster();
const pointer = new THREE.Vector2();

renderer.domElement.addEventListener("click", event => {
  const rect = renderer.domElement.getBoundingClientRect();

  pointer.x =
    ((event.clientX - rect.left) / rect.width) * 2 - 1;

  pointer.y =
    -((event.clientY - rect.top) / rect.height) * 2 + 1;

  raycaster.setFromCamera(pointer, camera);

  const intersections = raycaster.intersectObjects(
    [...nodeObjects.values()]
  );

  if (intersections.length > 0) {
    const selected = intersections[0].object;
    nodeTitle.textContent = selected.userData.label;
  }
});

// 11. Handle window resize
function resize() {
  const width = container.clientWidth;
  const height = container.clientHeight;

  if (width === 0 || height === 0) return;

  camera.aspect = width / height;
  camera.updateProjectionMatrix();

  renderer.setSize(width, height);
}

window.addEventListener("resize", resize);

// 12. Animation loop
function animate() {
  requestAnimationFrame(animate);

  controls.update();
  renderer.render(scene, camera);
}

status.textContent = "3D graph ready";

animate();
