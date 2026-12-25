import * as THREE from "three";
import "./style.css";

import {
  CUT_RANGE,
  createWireLayout,
  distance2D,
  movePlayer,
  nearestCuttableWire,
  updateBattery,
  updateDetection,
} from "./gameLogic.js";

const sceneHost = document.querySelector("#scene");
const scoreElement = document.querySelector("#score");
const detectionFill = document.querySelector("#detection-fill");
const detectionValue = document.querySelector("#detection-value");
const batteryFill = document.querySelector("#battery-fill");
const batteryValue = document.querySelector("#battery-value");
const statusElement = document.querySelector("#status");
const promptElement = document.querySelector("#prompt");
const overlay = document.querySelector("#overlay");
const overlayTitle = document.querySelector("#overlay-title");
const overlayText = document.querySelector("#overlay-text");
const startButton = document.querySelector("#start-button");

const renderer = new THREE.WebGLRenderer({ antialias: true });
renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
renderer.setSize(window.innerWidth, window.innerHeight);
renderer.shadowMap.enabled = true;
sceneHost.appendChild(renderer.domElement);

const scene = new THREE.Scene();
scene.background = new THREE.Color(0x070b16);
scene.fog = new THREE.Fog(0x070b16, 30, 70);

const camera = new THREE.PerspectiveCamera(
  50,
  window.innerWidth / window.innerHeight,
  0.1,
  120,
);
camera.position.set(0, 30, 32);
camera.lookAt(0, 0, 0);

scene.add(new THREE.HemisphereLight(0x9bc7ff, 0x111827, 1.8));
const sun = new THREE.DirectionalLight(0xffffff, 2.2);
sun.position.set(10, 25, 12);
sun.castShadow = true;
sun.shadow.mapSize.set(1024, 1024);
scene.add(sun);

const ground = new THREE.Mesh(
  new THREE.PlaneGeometry(44, 44),
  new THREE.MeshStandardMaterial({ color: 0x101a2b, roughness: 0.9 }),
);
ground.rotation.x = -Math.PI / 2;
ground.receiveShadow = true;
scene.add(ground);

const grid = new THREE.GridHelper(44, 22, 0x1d4ed8, 0x1e293b);
grid.position.y = 0.02;
scene.add(grid);

function createDrone(color, scale = 1) {
  const group = new THREE.Group();
  const bodyMaterial = new THREE.MeshStandardMaterial({
    color,
    emissive: color,
    emissiveIntensity: 0.25,
    metalness: 0.5,
    roughness: 0.3,
  });
  const body = new THREE.Mesh(new THREE.BoxGeometry(1.1, 0.35, 0.8), bodyMaterial);
  body.castShadow = true;
  group.add(body);

  const armMaterial = new THREE.MeshStandardMaterial({ color: 0x64748b });
  const rotorMaterial = new THREE.MeshBasicMaterial({
    color: 0x94a3b8,
    transparent: true,
    opacity: 0.55,
  });
  for (const [x, z] of [[-0.8, -0.6], [0.8, -0.6], [-0.8, 0.6], [0.8, 0.6]]) {
    const arm = new THREE.Mesh(new THREE.BoxGeometry(1, 0.08, 0.12), armMaterial);
    arm.position.set(x * 0.55, 0.05, z * 0.55);
    arm.rotation.y = Math.atan2(z, x);
    group.add(arm);
    const rotor = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.32, 0.04, 16), rotorMaterial);
    rotor.position.set(x, 0.22, z);
    group.add(rotor);
  }
  group.scale.setScalar(scale);
  return group;
}

const wires = createWireLayout();
const wireVisuals = new Map();
const up = new THREE.Vector3(0, 1, 0);
for (const wire of wires) {
  const start = new THREE.Vector3(wire.a.x, 0.65, wire.a.z);
  const end = new THREE.Vector3(wire.b.x, 0.65, wire.b.z);
  const direction = end.clone().sub(start);
  const cable = new THREE.Mesh(
    new THREE.CylinderGeometry(0.07, 0.07, direction.length(), 8),
    new THREE.MeshStandardMaterial({
      color: 0x38bdf8,
      emissive: 0x0e7490,
      emissiveIntensity: 0.6,
    }),
  );
  cable.position.copy(start).add(end).multiplyScalar(0.5);
  cable.quaternion.setFromUnitVectors(up, direction.clone().normalize());
  cable.castShadow = true;
  scene.add(cable);
  wireVisuals.set(wire.id, { cable });

  for (const point of [start, end]) {
    const pole = new THREE.Mesh(
      new THREE.CylinderGeometry(0.1, 0.1, 1.3, 8),
      new THREE.MeshStandardMaterial({ color: 0x475569 }),
    );
    pole.position.set(point.x, 0.65, point.z);
    scene.add(pole);
  }
}

const player = createDrone(0x38bdf8);
player.position.set(0, 2.2, 16);
scene.add(player);

const DETECTION_RADIUS = 4.2;
const patrolDefinitions = [
  { points: [{ x: -13, z: -12 }, { x: 13, z: -12 }], speed: 2.4 },
  { points: [{ x: -13, z: 0 }, { x: 13, z: 0 }], speed: 2 },
  { points: [{ x: -13, z: 12 }, { x: 13, z: 12 }], speed: 2.6 },
];
const patrols = patrolDefinitions.map((definition) => {
  const group = createDrone(0xf87171, 0.65);
  const start = definition.points[0];
  group.position.set(start.x, 2, start.z);
  scene.add(group);

  const ring = new THREE.Mesh(
    new THREE.RingGeometry(DETECTION_RADIUS - 0.12, DETECTION_RADIUS, 64),
    new THREE.MeshBasicMaterial({
      color: 0xf87171,
      transparent: true,
      opacity: 0.3,
      side: THREE.DoubleSide,
    }),
  );
  ring.rotation.x = -Math.PI / 2;
  ring.position.set(start.x, 0.04, start.z);
  scene.add(ring);
  return { ...definition, group, ring, targetIndex: 1 };
});

let running = false;
let score = 0;
let detection = 0;
let battery = 100;
let elapsed = 0;
let lastTime = performance.now();
const keys = new Set();

function updatePatrol(patrol, delta) {
  const target = patrol.points[patrol.targetIndex];
  const dx = target.x - patrol.group.position.x;
  const dz = target.z - patrol.group.position.z;
  const distance = Math.hypot(dx, dz);
  if (distance < 0.2) {
    patrol.targetIndex = patrol.targetIndex === 0 ? 1 : 0;
  } else {
    const step = Math.min(distance, patrol.speed * delta);
    patrol.group.position.x += (dx / distance) * step;
    patrol.group.position.z += (dz / distance) * step;
  }
  patrol.ring.position.set(patrol.group.position.x, 0.04, patrol.group.position.z);
}

function getMovementInput() {
  const left = keys.has("KeyA") || keys.has("ArrowLeft");
  const right = keys.has("KeyD") || keys.has("ArrowRight");
  const upKey = keys.has("KeyW") || keys.has("ArrowUp");
  const down = keys.has("KeyS") || keys.has("ArrowDown");
  return { x: Number(right) - Number(left), z: Number(down) - Number(upKey) };
}

function updateHud(nearbyWire = null, detected = false, charging = false) {
  scoreElement.textContent = `${score} / ${wires.length}`;
  detectionFill.style.width = `${detection}%`;
  detectionValue.textContent = `${Math.round(detection)}%`;
  batteryFill.style.width = `${battery}%`;
  batteryValue.textContent = `${Math.round(battery)}%`;
  statusElement.textContent = !running
    ? "SYSTEM READY"
    : charging
      ? "INDUCTIVE CHARGING"
      : detected
        ? "PATROL DETECTION"
        : "IN FLIGHT";
  statusElement.style.color = detected ? "#f87171" : charging ? "#4ade80" : "#38bdf8";
  promptElement.textContent = nearbyWire ? "SPACE  •  CUT WIRE" : "FIND A WIRE";
}

function resetGame() {
  running = false;
  score = 0;
  detection = 0;
  battery = 100;
  elapsed = 0;
  keys.clear();
  player.position.set(0, 2.2, 16);

  for (const wire of wires) {
    wire.cut = false;
    const { cable } = wireVisuals.get(wire.id);
    cable.material.color.set(0x38bdf8);
    cable.material.emissive.set(0x0e7490);
    cable.scale.y = 1;
    cable.position.y = 0.65;
  }
  for (const patrol of patrols) {
    const start = patrol.points[0];
    patrol.group.position.set(start.x, 2, start.z);
    patrol.targetIndex = 1;
    patrol.ring.position.set(start.x, 0.04, start.z);
    patrol.ring.material.opacity = 0.3;
  }
  updateHud();
}

function showOverlay(title, text, buttonLabel) {
  overlayTitle.textContent = title;
  overlayText.textContent = text;
  startButton.textContent = buttonLabel;
  overlay.classList.remove("hidden");
}

function startGame() {
  resetGame();
  running = true;
  overlay.classList.add("hidden");
  lastTime = performance.now();
}

function endGame(title) {
  running = false;
  showOverlay(
    title,
    `You cut ${score} of ${wires.length} wires. Try a new route and stay outside the patrol rings.`,
    "FLY AGAIN",
  );
  updateHud();
}

function tryCut() {
  if (!running || battery < 8) return;
  const wire = nearestCuttableWire(wires, player.position, CUT_RANGE);
  if (!wire) return;

  wire.cut = true;
  score += 1;
  battery = Math.max(0, battery - 8);
  const { cable } = wireVisuals.get(wire.id);
  cable.material.color.set(0x475569);
  cable.material.emissive.set(0x000000);
  cable.scale.y = 0.65;
  cable.position.y = 0.25;
}

function updateGame(delta) {
  if (!running) return;
  elapsed += delta;
  const input = getMovementInput();
  const moving = input.x !== 0 || input.z !== 0;
  if (moving) {
    const next = movePlayer(
      { x: player.position.x, z: player.position.z },
      input,
      delta,
    );
    player.position.x = next.x;
    player.position.z = next.z;
  }
  player.position.y = 2.2 + Math.sin(elapsed * 5) * 0.08;

  for (const patrol of patrols) updatePatrol(patrol, delta);

  const nearbyWire = nearestCuttableWire(wires, player.position, CUT_RANGE);
  const charging = Boolean(nearbyWire) && !moving;
  battery = updateBattery(battery, moving, charging, delta);

  let detected = false;
  for (const patrol of patrols) {
    const inRange = distance2D(player.position, patrol.group.position) <= DETECTION_RADIUS;
    detected ||= inRange;
    patrol.ring.material.opacity = inRange ? 0.65 : 0.3;
  }
  detection = updateDetection(detection, detected, delta);
  updateHud(nearbyWire, detected, charging);

  if (detection >= 100) endGame("DETECTED");
  else if (battery <= 0) endGame("BATTERY DEPLETED");
  else if (score === wires.length) endGame("SECTION CLEARED");
}

function animate(now) {
  const delta = Math.min((now - lastTime) / 1000, 0.05);
  lastTime = now;
  updateGame(delta);
  renderer.render(scene, camera);
  requestAnimationFrame(animate);
}

window.addEventListener("resize", () => {
  camera.aspect = window.innerWidth / window.innerHeight;
  camera.updateProjectionMatrix();
  renderer.setSize(window.innerWidth, window.innerHeight);
});

window.addEventListener("keydown", (event) => {
  if (["Space", "ArrowUp", "ArrowDown", "ArrowLeft", "ArrowRight"].includes(event.code)) {
    event.preventDefault();
  }
  keys.add(event.code);
  if (event.code === "Space" && !event.repeat) tryCut();
  if (event.code === "KeyR" && !event.repeat) startGame();
});
window.addEventListener("keyup", (event) => keys.delete(event.code));
startButton.addEventListener("click", startGame);

resetGame();
requestAnimationFrame(animate);
