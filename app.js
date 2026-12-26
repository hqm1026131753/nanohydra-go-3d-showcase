import * as THREE from "three";
import { OrbitControls } from "three/addons/controls/OrbitControls.js";
import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js";
import { RoomEnvironment } from "three/addons/environments/RoomEnvironment.js";
import { OledDisplayController } from "./oled-ui.js?v=v18_responsive_pc";
import { TactileSoundEngine } from "./sound-fx.js?v=v18_responsive_pc";
import {
  createSkincareStudioEnvironment,
  HandRig3D,
  ExplodedHardwareRig,
  RefillSequenceRig,
  loadGltfFast,
} from "./scene-skincare.js?v=draco2";

// ============================================================================
// 0. CAD BLUEPRINT PRELOADER
// ============================================================================
const preloaderEl = document.getElementById("preloader");
const preloaderCanvas = document.getElementById("preloader-canvas");
const preloaderPctEl = document.getElementById("preloader-pct");
const pctx = preloaderCanvas.getContext("2d");
let loadRatio = 0;
let preloaderDone = false;

function drawPreloader(progress, t) {
  if (preloaderDone) return;
  const W = 320, H = 320, cx = 160, cy = 160;
  pctx.clearRect(0, 0, W, H);
  pctx.strokeStyle = "rgba(250, 241, 236, 0.14)";
  pctx.lineWidth = 1;
  pctx.setLineDash([3, 5]);
  for (const r of [66, 104, 138]) {
    pctx.beginPath(); pctx.arc(cx, cy, r, 0, Math.PI * 2); pctx.stroke();
  }
  pctx.setLineDash([]);
  pctx.strokeStyle = "#e05a74";
  pctx.lineWidth = 2;
  pctx.beginPath();
  pctx.arc(cx, cy, 104, -Math.PI * 0.5, -Math.PI * 0.5 + progress * Math.PI * 2);
  pctx.stroke();

  pctx.strokeStyle = "rgba(224, 90, 116, 0.72)";
  pctx.fillStyle = "#1b1216";
  for (let k = 0; k < 4; k++) {
    const a = k * Math.PI * 0.5 + t * 0.3;
    const ax = cx + Math.cos(a) * 104, ay = cy + Math.sin(a) * 104;
    const tx = -Math.sin(a) * 22, ty = Math.cos(a) * 22;
    pctx.beginPath(); pctx.moveTo(ax - tx, ay - ty); pctx.lineTo(ax + tx, ay + ty); pctx.stroke();
    pctx.fillRect(ax - 3.5, ay - 3.5, 7, 7);
    pctx.strokeRect(ax - 3.5, ay - 3.5, 7, 7);
  }
}

// ============================================================================
// 1. THREE.JS SOP V3.2 RENDERER, SHADOWS & SKINCARE VANITY ENVIRONMENTS
// ============================================================================
const canvas = document.getElementById("webgl-canvas");
const tooltip = document.getElementById("cursor-tooltip");
const tooltipText = document.getElementById("cursor-tooltip-text");
const toastEl = document.getElementById("telemetry-toast");

const renderer = new THREE.WebGLRenderer({
  canvas,
  antialias: true,
  alpha: true,
  preserveDrawingBuffer: true,
  powerPreference: "high-performance",
});
renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
renderer.setSize(window.innerWidth, window.innerHeight);
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.05;
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFShadowMap;

const scene = new THREE.Scene();

// Custom Seamless Cosmetic Softbox Dome Environment (eliminates RoomEnvironment ceiling grid stripes on satin covers!)
function createSoftCosmeticStudioEnv() {
  const envScene = new THREE.Scene();
  const domeGeo = new THREE.SphereGeometry(14, 48, 32);
  const domeCols = [];
  const dPos = domeGeo.attributes.position;
  const cTop = new THREE.Color(0xfffaf7);
  const cMid = new THREE.Color(0xf0dfe2);
  const cBot = new THREE.Color(0x8e787e);
  const tmp = new THREE.Color();
  for (let i = 0; i < dPos.count; i++) {
    const ny = dPos.getY(i) / 14;
    if (ny >= 0) tmp.copy(cMid).lerp(cTop, Math.pow(ny, 0.65));
    else tmp.copy(cMid).lerp(cBot, Math.pow(-ny, 0.75));
    domeCols.push(tmp.r, tmp.g, tmp.b);
  }
  domeGeo.setAttribute("color", new THREE.Float32BufferAttribute(domeCols, 3));
  const domeMesh = new THREE.Mesh(domeGeo, new THREE.MeshBasicMaterial({ vertexColors: true, side: THREE.BackSide }));
  envScene.add(domeMesh);

  // Smooth round overhead cosmetic softbox + warm champagne rim orb (zero sharp bars!)
  const keyOrb = new THREE.Mesh(
    new THREE.SphereGeometry(4.2, 32, 24),
    new THREE.MeshBasicMaterial({ color: new THREE.Color(2.4, 2.25, 2.18) })
  );
  keyOrb.position.set(-4.5, 8.5, 4.5);
  envScene.add(keyOrb);

  const rimOrb = new THREE.Mesh(
    new THREE.SphereGeometry(3.6, 32, 24),
    new THREE.MeshBasicMaterial({ color: new THREE.Color(2.1, 1.85, 1.92) })
  );
  rimOrb.position.set(5.5, 4.0, -5.5);
  envScene.add(rimOrb);

  return envScene;
}

const pmrem = new THREE.PMREMGenerator(renderer);
scene.environment = pmrem.fromScene(createSoftCosmeticStudioEnv(), 0.06).texture;
scene.environmentIntensity = 0.54;

const camera = new THREE.PerspectiveCamera(26, window.innerWidth / window.innerHeight, 0.01, 8);
camera.position.set(0.0, 0.88, 0.14);

const controls = new OrbitControls(camera, canvas);
controls.enableDamping = true;
controls.dampingFactor = 0.07;
controls.target.set(0, 0.058, 0);
controls.minDistance = 0.18;
controls.maxDistance = 1.1;
controls.enabled = false;

const hemiLight = new THREE.HemisphereLight(0xfffaf8, 0xd8c4bc, 0.72);
scene.add(hemiLight);

// Exact 1:1 Cycles MorningSun (+0.264, +0.463, +0.846) — casts soft ray-aligned silhouette shadows in Act 1 & Act 7 ("lying" mode), disabled in Act 4 ("standing" mode)!
const sunKeyLight = new THREE.DirectionalLight(0xfff4ea, 2.15);
sunKeyLight.position.set(0.264, 0.463, 0.846);
sunKeyLight.castShadow = true;
sunKeyLight.shadow.mapSize.set(2048, 2048);
sunKeyLight.shadow.camera.near = 0.05;
sunKeyLight.shadow.camera.far = 2.2;
sunKeyLight.shadow.camera.left = -0.22;
sunKeyLight.shadow.camera.right = 0.22;
sunKeyLight.shadow.camera.top = 0.22;
sunKeyLight.shadow.camera.bottom = -0.22;
sunKeyLight.shadow.bias = -0.0005;
sunKeyLight.shadow.normalBias = 0.012;
sunKeyLight.shadow.radius = 8.5;
scene.add(sunKeyLight);

const chamferFillLight = new THREE.DirectionalLight(0xfffdf9, 1.15);
chamferFillLight.position.set(-0.38, 0.32, 0.42);
scene.add(chamferFillLight);

const rimGlowLight = new THREE.DirectionalLight(0xffdde6, 1.35);
rimGlowLight.position.set(0.24, 0.30, -0.52);
scene.add(rimGlowLight);

const skincareEnv = createSkincareStudioEnvironment(scene);
const oled = new OledDisplayController();
const sfx = new TactileSoundEngine();

// ============================================================================
// 2. VIRTUAL TIMELINE & HARDWARE STATE
// ============================================================================
const state = {
  s: 0,
  targetS: 0,
  sku: "pink",
  spraying: false,
  podMm: 0,
  targetPodMm: 0,
  podVel: 0,
  useSpringPod: true,
  topLatchPress: 0,
  btnOPress: 0,
  handBlend: 0,
  userToggledMistInHand: false,
  climateTemp: 1.00,      // [0..1] 0.0 = -10°C Cold, 1.0 = +45°C Heat
  userTouchedClimate: false,
  bpFocusModule: -1,      // Act 5 CAD module highlight (-1 = all 7 columns, 0..3 = group)
  refillManualU: null,
  refillAutoPlaying: false,
  freeOrbitLab: false,
  showCmf: false,
  mouseX: 0,
  mouseY: 0,
  smoothMouseX: 0,
  smoothMouseY: 0,
};

let toastTimer = null;
function showTelemetry(msg) {
  if (!toastEl) return;
  toastEl.textContent = msg;
  toastEl.classList.add("show");
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => toastEl.classList.remove("show"), 2200);
}

function linColor(r, g, b) {
  return new THREE.Color().setRGB(r, g, b, THREE.LinearSRGBColorSpace);
}

const SKU_SPECS = {
  pink: {
    label: "Sakura Blush",
    anodizedColor: linColor(0.840, 0.382, 0.365),
    satinColor: linColor(0.850, 0.340, 0.320),
    sheenColor: linColor(0.95, 0.68, 0.70),
    crownColor: linColor(0.4919, 0.1549, 0.1193),
    stickerColor: linColor(0.76, 0.24, 0.28),
    chamberGlow: new THREE.Color(0xffcfd8),
    handImg: "./assets/hand_hold_v2_pink.png",
    cmf: [
      { code: "PANTONE 7605 C", finish: "Anodized Rose Gold", part: "Top Push-Latch Key (Pop Pod)", hex: "#d68d82", pos: [-0.004, 0.1165, 0.0], side: "left" },
      { code: "CNC 316L STEEL", finish: "Radial Lathe Polish", part: "3.8μm Supersonic Nozzle", hex: "#d8dde4", pos: [-0.030, 0.0974, 0.0], side: "left" },
      { code: "OPTICAL BLACK", finish: "2.5D Glass + [O] Switch", part: "Mode UI & Mist Trigger", hex: "#141519", pos: [-0.0295, 0.056, 0.0], side: "left" },
      { code: "ICE-FROSTED PC", finish: "Thermal-Lock Serum Pod", part: "Open Refillable Reservoir", hex: "#dfe5ec", pos: [0.020, 0.101, 0.0], side: "right", isPod: true },
      { code: "SAKURA ANODIZED", finish: "240-Grit Matte Al (M=0.48)", part: "Surround Metal Midframe", hex: "#e8a5a2", pos: [0.0295, 0.068, 0.0], side: "right" },
      { code: "PANTONE 706 C", finish: "Silk Satin ABS + 12× Logo", part: "Dual Brand Side Covers", hex: "#eab0b5", pos: [0.020, 0.020, 0.0142], side: "right" },
    ],
  },
  white: {
    label: "Ivory Oatmeal",
    anodizedColor: linColor(0.745, 0.678, 0.570),
    satinColor: linColor(0.740, 0.670, 0.560),
    sheenColor: linColor(0.96, 0.92, 0.84),
    crownColor: linColor(0.5382, 0.2738, 0.0946),
    stickerColor: linColor(0.92, 0.89, 0.83),
    chamberGlow: new THREE.Color(0xffeed6),
    handImg: "./assets/hand_hold_v2_ivory.png",
    cmf: [
      { code: "PANTONE 466 C", finish: "Champagne Warm Gold", part: "Top Push-Latch Key (Pop Pod)", hex: "#d4b078", pos: [-0.004, 0.1165, 0.0], side: "left" },
      { code: "CNC 316L STEEL", finish: "Radial Lathe Polish", part: "3.8μm Supersonic Nozzle", hex: "#d8dde4", pos: [-0.030, 0.0974, 0.0], side: "left" },
      { code: "OPTICAL BLACK", finish: "2.5D Glass + [O] Switch", part: "Mode UI & Mist Trigger", hex: "#141519", pos: [-0.0295, 0.056, 0.0], side: "left" },
      { code: "ICE-FROSTED PC", finish: "Thermal-Lock Serum Pod", part: "Open Refillable Reservoir", hex: "#e6eaef", pos: [0.020, 0.101, 0.0], side: "right", isPod: true },
      { code: "IVORY ANODIZED", finish: "240-Grit Matte Al (M=0.48)", part: "Surround Metal Midframe", hex: "#dfd5c3", pos: [0.0295, 0.068, 0.0], side: "right" },
      { code: "WARM GRAY 1 C", finish: "Silk Satin ABS + 12× Logo", part: "Dual Brand Side Covers", hex: "#e4dccb", pos: [0.020, 0.020, 0.0142], side: "right" },
    ],
  },
};

// ============================================================================
// 3. SOP V3.2 MATERIALS, CAD REFILL RIG & VOLUMETRIC MIST
// ============================================================================
const texLoader = new THREE.TextureLoader();
function loadGlbTex(url, { srgb = true, repeat = false } = {}) {
  const t = texLoader.load(url);
  t.flipY = false;
  t.wrapS = repeat ? THREE.RepeatWrapping : THREE.ClampToEdgeWrapping;
  t.wrapT = repeat ? THREE.RepeatWrapping : THREE.ClampToEdgeWrapping;
  if (srgb) t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 8;
  return t;
}

const logoTex = loadGlbTex("./assets/logo_inewme_web.png", { srgb: true });
logoTex.generateMipmaps = false;
logoTex.minFilter = THREE.LinearFilter;
const halftoneTex = loadGlbTex("./assets/cartridge_halftone_web.png", { srgb: true });
halftoneTex.generateMipmaps = false;
halftoneTex.minFilter = THREE.LinearFilter;
const sandNormTex = loadGlbTex("./assets/anodized_sandblast_normal.png", { srgb: false, repeat: true });
const nozNormTex = loadGlbTex("./assets/nozzle_radial_normal.png", { srgb: false });

const btnOCanvas = document.createElement("canvas");
btnOCanvas.width = 512; btnOCanvas.height = 512;
const bctx = btnOCanvas.getContext("2d");
bctx.fillStyle = "#000000"; bctx.fillRect(0, 0, 512, 512);
bctx.strokeStyle = "#eef3fa"; bctx.lineWidth = 14.5;
bctx.beginPath(); bctx.arc(256, 256, 110, 0, Math.PI * 2); bctx.stroke();
const btnOTex = new THREE.CanvasTexture(btnOCanvas);
btnOTex.flipY = false; btnOTex.colorSpace = THREE.SRGBColorSpace;
btnOTex.anisotropy = 8;

// Authentic 19-Pinhole ToF Automatic Distance Sensor Rosette on Lower Front Spine (below [O] bezel)
const sensorCanvas = document.createElement("canvas");
sensorCanvas.width = 256; sensorCanvas.height = 256;
const sctx = sensorCanvas.getContext("2d");
sctx.clearRect(0, 0, 256, 256);
sctx.fillStyle = "#ffffff";
sctx.beginPath(); sctx.arc(128, 128, 12.5, 0, Math.PI * 2); sctx.fill();
for (let k = 0; k < 6; k++) {
  const a = (k / 6) * Math.PI * 2;
  sctx.beginPath(); sctx.arc(128 + Math.cos(a) * 44, 128 + Math.sin(a) * 44, 11.5, 0, Math.PI * 2); sctx.fill();
}
for (let k = 0; k < 12; k++) {
  const a = (k / 12) * Math.PI * 2 + Math.PI / 12;
  sctx.beginPath(); sctx.arc(128 + Math.cos(a) * 86, 128 + Math.sin(a) * 86, 10.5, 0, Math.PI * 2); sctx.fill();
}
const sensorAlphaTex = new THREE.CanvasTexture(sensorCanvas);
sensorAlphaTex.colorSpace = THREE.NoColorSpace;

function createSopV32Materials(palKey) {
  const spec = SKU_SPECS[palKey];
  const midframeMat = new THREE.MeshPhysicalMaterial({
    color: spec.anodizedColor.clone(),
    metalness: 0.48,
    roughness: 0.385,
    ior: 1.46,
    specularIntensity: 0.42,
    clearcoat: 0.0,
    normalMap: sandNormTex,
    normalScale: new THREE.Vector2(0.085, 0.085),
  });
  const sideSatinMat = new THREE.MeshPhysicalMaterial({
    color: spec.satinColor.clone(),
    metalness: 0.0,
    roughness: 0.278,
    clearcoat: 0.19,
    clearcoatRoughness: 0.20,
    sheen: 0.16,
    sheenColor: spec.sheenColor.clone(),
  });
  const logoMat = new THREE.MeshStandardMaterial({
    color: 0x454850,
    metalness: 0.84,
    roughness: 0.23,
    alphaMap: logoTex,
    alphaTest: 0.06,
    transparent: true,
    depthWrite: false,
    polygonOffset: true,
    polygonOffsetFactor: -1,
  });
  const crownMat = new THREE.MeshPhysicalMaterial({
    color: spec.crownColor.clone(),
    metalness: 0.80,
    roughness: 0.25,
    clearcoat: 0.15,
  });
  const tankMat = new THREE.MeshPhysicalMaterial({
    color: 0xf6f8fb,
    roughness: 0.215,
    transmission: 0.90,
    ior: 1.49,
    thickness: 0.014,
    transparent: true,
  });
  const stickerMat = new THREE.MeshStandardMaterial({
    color: spec.stickerColor.clone(),
    roughness: 0.25,
    alphaMap: halftoneTex,
    transparent: true,
    depthWrite: false,
    polygonOffset: true,
    polygonOffsetFactor: -1,
  });
  const chamberMat = new THREE.MeshPhysicalMaterial({
    color: 0xf3eeef,
    roughness: 0.38,
    emissive: spec.chamberGlow.clone(),
    emissiveIntensity: 0.0,
  });
  const podInnerMat = new THREE.MeshPhysicalMaterial({
    color: 0xf7f5f3,
    roughness: 0.30,
    emissive: spec.chamberGlow.clone(),
    emissiveIntensity: 0.0,
  });
  const oledMat = new THREE.MeshPhysicalMaterial({
    color: 0x010102,
    roughness: 0.14,
    clearcoat: 0.52,
    emissive: 0xffffff,
    emissiveMap: oled.texture,
    emissiveIntensity: 1.08,
  });
  const btnOMat = new THREE.MeshPhysicalMaterial({
    color: 0x030305,
    roughness: 0.15,
    clearcoat: 0.42,
    emissive: 0xf0f5ff,
    emissiveMap: btnOTex,
    emissiveIntensity: 0.92,
  });
  const steelMat = new THREE.MeshStandardMaterial({
    color: 0xeef2f7,
    metalness: 0.94,
    roughness: 0.16,
    normalMap: nozNormTex,
    normalScale: new THREE.Vector2(0.58, 0.58),
  });
  const bezelMat = new THREE.MeshPhysicalMaterial({ color: 0x040406, roughness: 0.16, clearcoat: 0.4 });
  const internalMat = new THREE.MeshStandardMaterial({ color: 0xc8cdd6, metalness: 0.65, roughness: 0.32 });
  const sensorMat = new THREE.MeshStandardMaterial({
    color: palKey === "white" ? 0x9b8e7e : 0xb46269,
    roughness: 0.55,
    metalness: 0.15,
    alphaMap: sensorAlphaTex,
    transparent: true,
    depthWrite: false,
    polygonOffset: true,
    polygonOffsetFactor: -2,
  });

  return {
    midframeMat, sideSatinMat, logoMat, crownMat, tankMat,
    stickerMat, chamberMat, podInnerMat, oledMat, btnOMat, steelMat, bezelMat, internalMat, sensorMat,
  };
}

const stageGroup = new THREE.Group();
scene.add(stageGroup);

let heroUnit = null;
let companionUnit = null;
let handRig = null;
let explodedRig = null;
let refillRig = null;
const clickableMeshes = [];

function buildDeviceInstance(gltfScene, palKey, interactive = false) {
  const root = new THREE.Group();
  root.rotation.order = "YXZ";
  const spinGroup = gltfScene.clone(true);
  root.add(spinGroup);

  const mats = createSopV32Materials(palKey);
  const bayLight = new THREE.PointLight(SKU_SPECS[palKey].chamberGlow, 0.0, 0.09);
  bayLight.position.set(0.018, 0.086, 0.0);
  spinGroup.add(bayLight);

  const overlayRecords = [];
  const sensorDecal = new THREE.Mesh(new THREE.PlaneGeometry(0.0032, 0.0032), mats.sensorMat);
  sensorDecal.position.set(-0.02945, 0.0248, 0.0);
  sensorDecal.rotation.y = -Math.PI * 0.5;
  sensorDecal.renderOrder = 3;
  spinGroup.add(sensorDecal);

  const refs = { root, spinGroup, mats, bayLight, overlayRecords, sensorDecal, podGroup: null, crownBtn: null, btnO: null };
  const toOverlay = [];

  spinGroup.traverse((obj) => {
    if (obj.name === "Pod_Group") refs.podGroup = obj;
    if (!obj.isMesh) return;
    obj.castShadow = true;
    obj.receiveShadow = false;
    const nm = obj.name;

    if (nm === "Anodized_Midframe" || nm === "Outer_Shell" || nm === "Pod_Collar") {
      obj.material = mats.midframeMat;
      if (interactive && nm === "Pod_Collar") { obj.userData.action = "pod"; clickableMeshes.push(obj); }
      else if (interactive && nm === "Anodized_Midframe") { obj.userData.action = "shake-body"; clickableMeshes.push(obj); }
    } else if (nm === "Side_Panel_A" || nm === "Side_Panel_B") {
      obj.material = mats.sideSatinMat;
      toOverlay.push({ mesh: obj, mat: mats.logoMat });
      if (interactive) { obj.userData.action = "shake-body"; clickableMeshes.push(obj); }
    } else if (nm === "OLED_Screen") {
      obj.material = mats.oledMat;
      if (interactive) { obj.userData.action = "select-mode"; clickableMeshes.push(obj); }
    } else if (nm === "Mode_Button_O") {
      obj.material = mats.btnOMat;
      refs.btnO = obj;
      if (interactive) { obj.userData.action = "toggle-mist"; clickableMeshes.push(obj); }
    } else if (nm === "Top_Crown_Button") {
      obj.material = mats.crownMat;
      refs.crownBtn = obj;
      if (interactive) { obj.userData.action = "top-latch"; clickableMeshes.push(obj); }
    } else if (nm === "Nozzle_Steel") {
      obj.material = mats.steelMat;
      if (interactive) { obj.userData.action = "toggle-mist"; clickableMeshes.push(obj); }
    } else if (nm === "Nozzle_Cone_Bezel") obj.material = mats.bezelMat;
    else if (nm === "Pod_Bay_Chamber") obj.material = mats.chamberMat;
    else if (nm === "Pod_Internals") obj.material = mats.podInnerMat;
    else if (nm === "Pod_Tank") {
      obj.material = mats.tankMat;
      obj.castShadow = false;
      toOverlay.push({ mesh: obj, mat: mats.stickerMat });
      if (interactive) { obj.userData.action = "pod"; clickableMeshes.push(obj); }
    } else {
      obj.material = mats.internalMat;
    }
  });

  for (const { mesh, mat } of toOverlay) {
    const ov = new THREE.Mesh(mesh.geometry, mat);
    ov.position.copy(mesh.position);
    ov.quaternion.copy(mesh.quaternion);
    ov.scale.copy(mesh.scale);
    ov.renderOrder = 2;
    mesh.parent.add(ov);
    overlayRecords.push({ mesh, ov });
  }
  return refs;
}

// Volumetric 3D Supersonic Mist Plume
const MIST_COUNT = 800;
const mistGeo = new THREE.BufferGeometry();
const mistPos = new Float32Array(MIST_COUNT * 3);
const mistVel = new Float32Array(MIST_COUNT * 3);
const mistLife = new Float32Array(MIST_COUNT);
for (let i = 0; i < MIST_COUNT; i++) {
  mistLife[i] = -1;
  mistPos[i * 3 + 1] = -999;
}
mistGeo.setAttribute("position", new THREE.BufferAttribute(mistPos, 3));

const spCan = document.createElement("canvas");
spCan.width = 64; spCan.height = 64;
const spCtx = spCan.getContext("2d");
const spGrad = spCtx.createRadialGradient(32, 32, 0, 32, 32, 32);
spGrad.addColorStop(0, "rgba(255,255,255,0.72)");
spGrad.addColorStop(0.45, "rgba(225,244,255,0.32)");
spGrad.addColorStop(1, "rgba(255,255,255,0)");
spCtx.fillStyle = spGrad; spCtx.fillRect(0, 0, 64, 64);

const mistMat = new THREE.PointsMaterial({
  size: 0.027,
  map: new THREE.CanvasTexture(spCan),
  transparent: true,
  opacity: 0.86,
  depthWrite: false,
});
const mistPoints = new THREE.Points(mistGeo, mistMat);
mistPoints.renderOrder = 20;
mistPoints.frustumCulled = false;
scene.add(mistPoints);

let spawnCursor = 0;
const _nozWorld = new THREE.Vector3();
const _nozDir = new THREE.Vector3();
const _unproj = new THREE.Vector3();
const _mistHotCol = new THREE.Color(0xff9248);
const _mistColdCol = new THREE.Color(0x52eaff);

function updateMistParticles(dt, elapsed, active, climateBlend, tempNorm) {
  if (!heroUnit) return;

  // Nozzle world origin & spray direction ALWAYS come directly from the real 3D Nozzle_Steel transform!
  heroUnit.spinGroup.updateWorldMatrix(true, false);
  _nozWorld.set(-0.0315, 0.0974, 0).applyMatrix4(heroUnit.spinGroup.matrixWorld);
  _nozDir.set(-1, 0, 0).transformDirection(heroUnit.spinGroup.matrixWorld).normalize();

  // Pure, consistent, natural translucent skincare mist color across ALL climates (-10°C to +45°C) and ALL acts!
  mistMat.color.setHex(0xf4f9fc);
  if (state.handBlend > 0.25) {
    mistMat.opacity = 0.92;
    mistMat.size = 0.030;
  } else {
    mistMat.opacity = 0.88;
    mistMat.size = 0.027;
  }

  const mode = oled.currentMode;
  const pulseGate = mode === "clean" ? (Math.sin(elapsed * 14) > -0.25 ? 1 : 0.15) : 1;
  const jetSpeed = mode === "infuse" ? 0.36 : 0.28;
  const spread = mode === "infuse" ? 0.055 : 0.072;

  if (active) {
    const rate = Math.min(24, Math.ceil(dt * 540 * pulseGate));
    for (let k = 0; k < rate; k++) {
      const i = spawnCursor % MIST_COUNT;
      spawnCursor++;
      mistLife[i] = 0.001;
      mistPos[i * 3] = _nozWorld.x + (Math.random() - 0.5) * 0.003;
      mistPos[i * 3 + 1] = _nozWorld.y + (Math.random() - 0.5) * 0.003;
      mistPos[i * 3 + 2] = _nozWorld.z + (Math.random() - 0.5) * 0.003;
      const spd = jetSpeed + Math.random() * 0.18;
      mistVel[i * 3] = _nozDir.x * spd + (Math.random() - 0.5) * spread;
      mistVel[i * 3 + 1] = _nozDir.y * spd + (Math.random() - 0.38) * spread;
      mistVel[i * 3 + 2] = _nozDir.z * spd + (Math.random() - 0.5) * spread;
    }
  }

  let anyAlive = false;
  for (let i = 0; i < MIST_COUNT; i++) {
    if (mistLife[i] < 0) continue;
    mistLife[i] += dt;
    if (mistLife[i] > 0.95) {
      mistLife[i] = -1;
      mistPos[i * 3 + 1] = -999;
      continue;
    }
    anyAlive = true;
    const drag = Math.pow(0.19, dt);
    mistVel[i * 3] *= drag;
    mistVel[i * 3 + 1] = mistVel[i * 3 + 1] * drag + 0.022 * dt;
    mistVel[i * 3 + 2] *= drag;
    mistPos[i * 3] += mistVel[i * 3] * dt;
    mistPos[i * 3 + 1] += mistVel[i * 3 + 1] * dt;
    mistPos[i * 3 + 2] += mistVel[i * 3 + 2] * dt;
  }
  mistPoints.visible = anyAlive;
  if (anyAlive) mistGeo.attributes.position.needsUpdate = true;
}

// ============================================================================
// 4. LOAD SOP V3.2 GLB + POD-CONFORMING REFILL KIT GLB
// ============================================================================
Promise.all([
  oled.loadModes(),
  loadGltfFast("assets/nanohydra_go_web.glb?v=draco2", (ev) => {
    if (ev.total) {
      loadRatio = Math.min(1, ev.loaded / ev.total);
      if (preloaderPctEl) preloaderPctEl.textContent = `${String(Math.round(loadRatio * 100)).padStart(3, "0")}%`;
    }
  }),
]).then(async ([_, gltf]) => {
  loadRatio = 1;
  if (preloaderPctEl) preloaderPctEl.textContent = "100%";

  gltf.scene.traverse((obj) => {
    if (obj.isMesh && obj.name === "Mode_Button_O") {
      obj.geometry.computeBoundingBox();
      const bb = obj.geometry.boundingBox;
      const cy = (bb.min.y + bb.max.y) * 0.5, cz = (bb.min.z + bb.min.z + (bb.max.z - bb.min.z)) * 0.5;
      const span = Math.max(0.002, (bb.max.z - bb.min.z) * 0.88);
      const pos = obj.geometry.attributes.position, nrm = obj.geometry.attributes.normal, uv = obj.geometry.attributes.uv;
      if (pos && uv) {
        for (let i = 0; i < pos.count; i++) {
          if (nrm && nrm.getX(i) < -0.25) uv.setXY(i, (pos.getZ(i) - cz) / span + 0.5, 0.5 - (pos.getY(i) - cy) / span);
          else uv.setXY(i, -1, -1);
        }
        uv.needsUpdate = true;
      }
    }
  });

  heroUnit = buildDeviceInstance(gltf.scene, "pink", true);
  companionUnit = buildDeviceInstance(gltf.scene, "white", false);
  companionUnit.root.visible = false;
  stageGroup.add(heroUnit.root);
  stageGroup.add(companionUnit.root);

  handRig = new HandRig3D(stageGroup);
  explodedRig = new ExplodedHardwareRig(heroUnit.spinGroup, heroUnit.overlayRecords, heroUnit.mats.sideSatinMat);
  refillRig = new RefillSequenceRig(heroUnit.spinGroup, halftoneTex);

  buildExplodedCalloutsDom();
  rebuildCmfCards();
  syncHardwareLabels();

  // Reveal Act 1 immediately — stream Act 5/6 auxiliary GLBs & thumbnail video in background!
  setTimeout(() => {
    preloaderEl.classList.add("hidden");
    setTimeout(() => { preloaderDone = true; }, 650);
    Promise.allSettled([
      handRig.load(),
      explodedRig.load(),
      refillRig.load(heroUnit.mats.midframeMat),
    ]);
    setTimeout(() => {
      const tv = document.querySelector("#hero-video-wrapper .thumb-vid");
      if (tv && tv.dataset.src && !tv.getAttribute("src")) {
        tv.src = tv.dataset.src;
        tv.play().catch(() => {});
      }
    }, 1200);
  }, 150);
});

// ============================================================================
// 5. HARDWARE INTERACTIONS & G-SENSOR SHAKE-TO-SWITCH ENGINE
// ============================================================================
const MODE_ORDER = ["hydrate", "infuse", "clean"];
const MODE_RETICLE_TITLES = {
  hydrate: "01 / 03 · HYDRATE",
  infuse: "02 / 03 · INFUSE",
  clean: "03 / 03 · CLEAN",
};

const shakeState = {
  active: false,
  t: 0,
  duration: 0.82,
  dir: 1,
  switchedMidway: false,
  pendingMode: null,
  lastScrollBucket: 0,
  wasInShakeZone: false,
  idleDemoTimer: 0,
  lastMoveX: null,
  lastMoveT: 0,
  cooldownUntil: 0,
};

function clearMistParticles() {
  for (let i = 0; i < MIST_COUNT; i++) {
    mistLife[i] = -1;
    mistPos[i * 3 + 1] = -999;
  }
  mistPoints.visible = false;
  mistGeo.attributes.position.needsUpdate = true;
}

function selectUiMode(mode, silent = false, slideDir = 0) {
  oled.setMode(mode, slideDir);
  const idx = MODE_ORDER.indexOf(mode);
  if (!silent) sfx.playModeSelect(idx);
  document.querySelectorAll("[data-ui-mode]").forEach((b) => b.classList.toggle("active", b.dataset.uiMode === mode));
  document.querySelectorAll("[data-shake-mode]").forEach((b) => b.classList.toggle("active", b.dataset.shakeMode === mode));
  const rlmTxt = document.getElementById("reticle-live-mode-txt");
  if (rlmTxt && MODE_RETICLE_TITLES[mode]) rlmTxt.textContent = MODE_RETICLE_TITLES[mode];
  const inl = document.getElementById("inline-mode-lbl");
  if (inl) inl.textContent = mode.toUpperCase();
  const handBadge = document.getElementById("hand-oled-badge");
  if (handBadge) handBadge.textContent = mode.toUpperCase();
  if (!silent) showTelemetry(`[ MODE: ${mode.toUpperCase()} · CLICK [ O ] TO MIST ]`);
}

function triggerDeviceShake(targetMode = null, dirHint = 0, silentToast = false) {
  const curIdx = MODE_ORDER.indexOf(oled.currentMode);
  const nextMode = targetMode && MODE_ORDER.includes(targetMode)
    ? targetMode
    : MODE_ORDER[(curIdx + 1) % MODE_ORDER.length];
  const nextIdx = MODE_ORDER.indexOf(nextMode);

  shakeState.dir = dirHint !== 0 ? Math.sign(dirHint) : -shakeState.dir;
  shakeState.active = true;
  shakeState.t = 0;
  shakeState.idleDemoTimer = 0;
  shakeState.switchedMidway = false;
  shakeState.pendingMode = nextMode;

  if (state.spraying && state.s >= 0.215 && state.s < 0.290) {
    setMistActive(false, false);
  }

  if (!silentToast) sfx.playShakeSwitch(nextIdx);
  const rlm = document.getElementById("reticle-live-mode");
  if (rlm) {
    rlm.classList.add("is-pulsing");
    setTimeout(() => rlm.classList.remove("is-pulsing"), 380);
  }
  if (!silentToast) {
    showTelemetry(`[ G-SENSOR SHAKE -> ${MODE_RETICLE_TITLES[nextMode]} ]`);
  }
}

function setMistActive(nextActive, fromUser = true) {
  if (nextActive && state.targetPodMm > 1.5) {
    state.useSpringPod = true;
    state.podVel = -45;
    state.targetPodMm = 0;
    sfx.playPodSnapLock();
    showTelemetry("[ SERUM POD LOCKED -> SUPERSONIC MIST ON ]");
  } else if (fromUser) {
    showTelemetry(nextActive ? `[ O-KEY · MIST ON · ${oled.currentMode.toUpperCase()} 3.8μm ]` : `[ O-KEY · MIST STANDBY ]`);
  }
  state.spraying = nextActive;
  document.body.classList.toggle("is-spraying", nextActive);
  if (fromUser) {
    if (state.handBlend > 0.25) state.userToggledMistInHand = true;
    state.btnOPress = 1.0;
    sfx.playOButtonToggle(nextActive);
  }
  if (nextActive) sfx.startMist();
  else sfx.stopMist();
  syncHardwareLabels();
}

function toggleMist() { setMistActive(!state.spraying, true); }

let ejectTimer = null;
function triggerTopLatchEject() {
  clearTimeout(ejectTimer);
  if (state.targetPodMm < 2.0) {
    if (state.spraying) setMistActive(false, false);
    state.topLatchPress = 1.0;
    sfx.playTopLatchEject();
    showTelemetry("[ TOP KEY DEPRESSED -> SERUM POD POPPED +20MM ]");
    ejectTimer = setTimeout(() => {
      state.useSpringPod = true;
      state.podVel = 115;
      state.targetPodMm = 20.0;
      syncHardwareLabels();
    }, 105);
  } else {
    state.useSpringPod = true;
    state.podVel = -45;
    state.targetPodMm = 0.0;
    sfx.playPodSnapLock();
    showTelemetry("[ SERUM POD SEATED & LOCKED ]");
    syncHardwareLabels();
  }
}

function syncHardwareLabels() {
  const popped = state.targetPodMm >= 2.0;
  document.querySelectorAll(".js-mist-toggle").forEach((b) => b.classList.toggle("active", state.spraying));
  document.querySelectorAll(".js-mist-text").forEach((el) => {
    el.textContent = state.spraying ? "● MISTING — CLICK [ O ] TO STOP" : "CLICK [ O ] TO START MIST";
  });
  document.querySelectorAll(".js-mist-short").forEach((el) => {
    el.textContent = state.spraying ? "● [ O ] STOP" : "[ O ] MIST";
  });
  document.querySelectorAll(".js-latch-text").forEach((el) => {
    el.textContent = popped ? "PUSH POD · SNAP LOCK (0MM)" : "PRESS TOP KEY · POP POD (+20MM)";
  });
  document.querySelectorAll(".js-latch-short").forEach((el) => {
    el.textContent = popped ? "[ ↑ ] LOCK POD" : "[ ↓ ] POP POD";
  });
}

function applySkuMode(sku) {
  state.sku = sku;
  const activeKey = sku === "white" ? "white" : "pink";
  document.body.dataset.sku = activeKey;
  document.querySelectorAll("[data-sku-btn]").forEach((b) => b.classList.toggle("active", b.dataset.skuBtn === sku));

  const handImg = document.getElementById("ai-hand-img");
  if (handImg) handImg.src = SKU_SPECS[activeKey].handImg;

  if (heroUnit && companionUnit) {
    const spec = SKU_SPECS[activeKey];
    heroUnit.mats.midframeMat.color.copy(spec.anodizedColor);
    heroUnit.mats.sideSatinMat.color.copy(spec.satinColor);
    heroUnit.mats.sideSatinMat.sheenColor.copy(spec.sheenColor);
    heroUnit.mats.crownMat.color.copy(spec.crownColor);
    heroUnit.mats.stickerMat.color.copy(spec.stickerColor);
    heroUnit.mats.chamberMat.emissive.copy(spec.chamberGlow);
    heroUnit.mats.podInnerMat.emissive.copy(spec.chamberGlow);
    heroUnit.mats.sensorMat.color.setHex(activeKey === "white" ? 0x9b8e7e : 0xb46269);
    heroUnit.bayLight.color.copy(spec.chamberGlow);
    companionUnit.root.visible = sku === "duo";
    if (sku === "duo") state.showCmf = false;
  }
  rebuildCmfCards();
  sfx.playClick(880);
}

document.getElementById("hand-hotspot-oled")?.addEventListener("click", () => selectUiMode(oled.cycleMode()));
document.getElementById("hand-hotspot-o")?.addEventListener("click", () => toggleMist());

// ============================================================================
// 6. SUB-WIDGETS: VIDEO OVERLAY, CLIMATE CHART, ACT 5 INTERNAL DRAFTS, REFILL
// ============================================================================
const heroVideoBtn = document.getElementById("hero-video-wrapper");
const mainCinemaVideo = document.getElementById("main-cinema-video");
let videoOpen = false;

function setVideoOverlay(open) {
  videoOpen = open;
  document.body.classList.toggle("video-open", open);
  if (mainCinemaVideo) {
    if (open) mainCinemaVideo.play().catch(() => {});
    else mainCinemaVideo.pause();
  }
  sfx.playClick(open ? 960 : 720);
}
heroVideoBtn?.addEventListener("click", () => setVideoOverlay(!videoOpen));
document.getElementById("btn-open-reel-bottom")?.addEventListener("click", () => setVideoOverlay(true));
document.getElementById("video-overlay")?.addEventListener("click", (e) => {
  if (e.target.id === "video-overlay") setVideoOverlay(false);
});
document.querySelectorAll(".reel-chip").forEach((chip) => {
  chip.addEventListener("click", () => {
    document.querySelectorAll(".reel-chip").forEach((c) => c.classList.toggle("active", c === chip));
    if (mainCinemaVideo) {
      mainCinemaVideo.src = chip.dataset.reel;
      mainCinemaVideo.play().catch(() => {});
    }
  });
});
document.getElementById("btn-video-mute")?.addEventListener("click", (e) => {
  if (!mainCinemaVideo) return;
  mainCinemaVideo.muted = !mainCinemaVideo.muted;
  e.target.textContent = mainCinemaVideo.muted ? "SOUND OFF · PURE VISUAL" : "SOUND ON";
});

// Act 4 Sub-Slide 2: All-Climate Solvent Storage & Mist Quality Curve (-10°C ↔ +45°C)
const curveCanvas = document.getElementById("hydration-curve-canvas");
const curveCtx = curveCanvas?.getContext("2d");
const spectralSlider = document.getElementById("spectral-v-slider");
const climateZoneLbl = document.getElementById("climate-zone-lbl");
const spectralDepthVal = document.getElementById("spectral-depth-val");

function syncClimateReadouts(tempNorm) {
  const degC = Math.round(-10 + tempNorm * 55);
  const sign = degC > 0 ? "+" : "";
  const zone = degC >= 30 ? "SUMMER HEAT" : degC <= 6 ? "WINTER COLD" : "ROOM IDEAL";
  if (climateZoneLbl) {
    climateZoneLbl.textContent = `AMBIENT: ${sign}${degC}°C ${zone}`;
    climateZoneLbl.style.color = degC >= 30 ? "#ff9452" : degC <= 6 ? "#52e8ff" : "#d8f4ff";
  }
  if (spectralDepthVal) {
    spectralDepthVal.textContent = `3.8μm · 99.4% ACTIVE`;
  }
}

function drawClimateStabilityCurve(tempNorm, time) {
  if (!curveCtx) return;
  const W = 268, H = 86;
  curveCtx.clearRect(0, 0, W, H);

  // Subtle -10°C (left) to +45°C (right) axis grid
  curveCtx.strokeStyle = "rgba(255,255,255,0.12)";
  curveCtx.setLineDash([2, 4]);
  curveCtx.beginPath();
  curveCtx.moveTo(0, H * 0.42); curveCtx.lineTo(W, H * 0.42);
  curveCtx.stroke();
  curveCtx.setLineDash([]);

  // Unprotected ordinary sprayer dropoff curve (dashed dim reference)
  curveCtx.strokeStyle = "rgba(255,255,255,0.22)";
  curveCtx.lineWidth = 1.2;
  curveCtx.beginPath();
  for (let x = 0; x <= W; x += 6) {
    const u = x / W;
    const drop = Math.pow(Math.abs(u - 0.5) * 1.85, 2.2) * 36;
    const y = H * 0.42 + drop;
    if (x === 0) curveCtx.moveTo(x, y); else curveCtx.lineTo(x, y);
  }
  curveCtx.stroke();

  // inewme GO Flat Closed-Loop Stability Line (3.8μm rock-steady from -10°C to +45°C!)
  const grad = curveCtx.createLinearGradient(0, 0, W, 0);
  grad.addColorStop(0, "#4ce6ff");
  grad.addColorStop(0.5, "#f5efe8");
  grad.addColorStop(1, "#ff7e42");
  curveCtx.strokeStyle = grad;
  curveCtx.lineWidth = 2.4;
  curveCtx.beginPath();
  for (let x = 0; x <= W; x += 4) {
    const u = x / W;
    const microWave = Math.sin(u * 12 - time * 3.0) * 1.2;
    const y = H * 0.36 + microWave;
    if (x === 0) curveCtx.moveTo(x, y); else curveCtx.lineTo(x, y);
  }
  curveCtx.stroke();

  // Current Operating Temperature Marker Dot
  const mx = 10 + tempNorm * (W - 20);
  const my = H * 0.36 + Math.sin(tempNorm * 12 - time * 3.0) * 1.2;
  curveCtx.fillStyle = tempNorm > 0.6 ? "#ff8246" : tempNorm < 0.35 ? "#4ce6ff" : "#ffffff";
  curveCtx.beginPath(); curveCtx.arc(mx, my, 4.5, 0, Math.PI * 2); curveCtx.fill();

  curveCtx.fillStyle = "rgba(250,241,236,0.52)";
  curveCtx.font = "600 9px 'JetBrains Mono', monospace";
  curveCtx.fillText("-10°C", 4, H - 5);
  curveCtx.fillText("+22°C", W * 0.44, H - 5);
  curveCtx.fillText("+45°C", W - 34, H - 5);
}

spectralSlider?.addEventListener("input", (e) => {
  state.userTouchedClimate = true;
  const v = parseFloat(e.target.value) / 100;
  state.climateTemp = v;
  syncClimateReadouts(v);
});

// ============================================================================
// ACT 5: CLEAN 3D EXPLODED CALLOUTS OVERLAY (Zero Cluttered Canvas Doodles!)
// ============================================================================
const EXPLODED_SPECS = [
  { idx: "01 // ULTRASONIC CORE", title: "316L Nozzle & 110kHz Piezo", sub: "1,200 micro-pores · d50 = 3.8μm", side: "left", slot: 0 },
  { idx: "02 // SMART TELEMETRY", title: "2.5D OLED & BLE 5.3 PCB", sub: "Dual-NTC closed-loop thermal drive", side: "left", slot: 1 },
  { idx: "03 // TOP-RELEASE BAY", title: "1.6mm Helical Latch & Pod", sub: "Damped +20mm pop · Dual N52 magnets", side: "right", slot: 0 },
  { idx: "04 // CHASSIS & POWER", title: "Anodized Midframe & Li-Po", sub: "240-grit 6063 Al · High-density cell", side: "right", slot: 1 },
];

const expOverlay = document.getElementById("exploded-callouts-overlay");
const expSvg = document.getElementById("exploded-svg-lines");
const expCardsBox = document.getElementById("exploded-cards-box");
let expDomItems = [];

function setExplodedFocus(idx) {
  state.bpFocusModule = idx;
  document.querySelectorAll("[data-bp-focus]").forEach((b) => {
    b.classList.toggle("active", parseInt(b.dataset.bpFocus, 10) === idx);
  });
  expDomItems.forEach((it, k) => {
    it.card.classList.toggle("is-active", k === idx);
    it.line.classList.toggle("is-active", k === idx);
  });
}

function buildExplodedCalloutsDom() {
  if (!expCardsBox || !expSvg) return;
  expCardsBox.innerHTML = "";
  expSvg.innerHTML = "";
  expDomItems = [];
  EXPLODED_SPECS.forEach((sp, idx) => {
    const card = document.createElement("div");
    card.className = `exp-callout-card${idx === 0 ? " is-active" : ""}`;
    card.innerHTML = `<small>${sp.idx}</small><strong>${sp.title}</strong><span>${sp.sub}</span>`;
    card.addEventListener("click", () => {
      setExplodedFocus(idx);
      sfx.playClick(920);
    });
    expCardsBox.appendChild(card);

    const line = document.createElementNS("http://www.w3.org/2000/svg", "polyline");
    line.setAttribute("class", `exp-leader${idx === 0 ? " is-active" : ""}`);
    expSvg.appendChild(line);

    const dot = document.createElementNS("http://www.w3.org/2000/svg", "circle");
    dot.setAttribute("class", "exp-dot");
    dot.setAttribute("r", "4");
    expSvg.appendChild(dot);

    expDomItems.push({ sp, card, line, dot });
  });
}

document.querySelectorAll("[data-bp-focus]").forEach((btn) => {
  btn.addEventListener("click", () => {
    const v = parseInt(btn.dataset.bpFocus, 10);
    setExplodedFocus(Number.isNaN(v) ? -1 : v);
    sfx.playClick(920);
  });
});

function updateExplodedCallouts(_explodeU) {
  expOverlay?.classList.remove("visible");
}

// Act 6 Refill Stepper & Auto-Play Controls
const REFILL_STEP_CAPTIONS = [
  "01 · Front View: Flush 2.5D optical-black OLED display, concave [ O ] mist switch, and 316L steel nozzle.",
  "02 · Rear View: Smoothly rotates to reveal the top metal push-latch and translucent rear serum pod.",
  "03 · Pod Pop-Up: Press the top key (-1.6mm) — the serum pod springs out and uncaps its circular fill port.",
  "04 · Add Solvent: Drip pure hyaluronic essence or hydrosol — liquid conforms seamlessly to the curved pod walls.",
  "05 · Golden 3/4 Mist: Snap the serum pod flush into the body and spray an ultra-fine 3.8μm veil.",
  "05 · Golden 3/4 Mist: Snap the serum pod flush into the body and spray an ultra-fine 3.8μm veil.",
];

document.querySelectorAll("[data-rf-jump]").forEach((btn) => {
  btn.addEventListener("click", () => {
    const uGoal = parseFloat(btn.dataset.rfJump);
    state.refillAutoPlaying = false;
    jumpToS(0.580 + uGoal * 0.158);
    sfx.playClick(920);
  });
});

document.getElementById("btn-replay-refill")?.addEventListener("click", () => {
  state.refillManualU = 0.0;
  state.refillAutoPlaying = true;
  sfx.playTopLatchEject();
  showTelemetry("[ REPLAYING: TURN REAR -> POP POD -> DRIP SOLVENT -> GOLDEN 3/4 MIST ]");
});

// CMF Callouts (Finale 3D Lab)
const cmfOverlay = document.getElementById("cmf-overlay");
const cmfSvg = document.getElementById("cmf-svg-lines");
const cmfCardsBox = document.getElementById("cmf-cards-container");
let cmfDomItems = [];

function rebuildCmfCards() {
  cmfCardsBox.innerHTML = ""; cmfSvg.innerHTML = ""; cmfDomItems = [];
  const spec = SKU_SPECS[state.sku === "white" ? "white" : "pink"];
  spec.cmf.forEach((item) => {
    const card = document.createElement("div");
    card.className = "cmf-card";
    card.innerHTML = `<div class="cmf-swatch" style="background:${item.hex}"></div>
      <div><div class="cmf-code">${item.code}</div><div class="cmf-finish">${item.finish}</div><div class="cmf-part">${item.part}</div></div>`;
    cmfCardsBox.appendChild(card);
    const path = document.createElementNS("http://www.w3.org/2000/svg", "polyline");
    path.setAttribute("class", "cmf-leader-line");
    cmfSvg.appendChild(path);
    const dot = document.createElementNS("http://www.w3.org/2000/svg", "circle");
    dot.setAttribute("class", "cmf-anchor-dot"); dot.setAttribute("r", "4");
    cmfSvg.appendChild(dot);
    cmfDomItems.push({ item, card, path, dot });
  });
}

const _projVec = new THREE.Vector3();
function updateCmfLines() {
  const show = state.showCmf && state.s >= 0.885 && state.s <= 0.940 && state.sku !== "duo";
  cmfOverlay.classList.toggle("visible", show);
  document.body.classList.toggle("cmf-open", show);
  if (!show || !heroUnit) return;
  const W = window.innerWidth, H = window.innerHeight;
  cmfSvg.setAttribute("viewBox", `0 0 ${W} ${H}`);
  let lIdx = 0, rIdx = 0;
  for (const { item, card, path, dot } of cmfDomItems) {
    _projVec.set(item.pos[0], item.pos[1] + (item.isPod ? state.podMm * 0.001 : 0), item.pos[2]);
    _projVec.applyMatrix4(heroUnit.spinGroup.matrixWorld).project(camera);
    const ax = (_projVec.x * 0.5 + 0.5) * W, ay = (-_projVec.y * 0.5 + 0.5) * H;
    const isLeft = item.side === "left";
    const slot = isLeft ? lIdx++ : rIdx++;
    const cardX = isLeft ? Math.max(28, W * 0.5 - Math.max(340, H * 0.38)) : Math.min(W - 228, W * 0.5 + Math.max(168, H * 0.19));
    const cardY = Math.round(H * 0.20 + slot * Math.min(96, H * 0.112));
    card.style.left = `${cardX}px`; card.style.top = `${cardY}px`;
    const ex = isLeft ? cardX + 206 : cardX, ey = cardY + 24, kx = isLeft ? ex + 22 : ex - 22;
    path.setAttribute("points", `${ex},${ey} ${kx},${ey} ${ax},${ay}`);
    dot.setAttribute("cx", ax); dot.setAttribute("cy", ay);
  }
}

// ============================================================================
// 7. UI BUTTONS & RAYCASTING WIRING
// ============================================================================
function jumpToS(sGoal) {
  state.refillAutoPlaying = false;
  state.refillManualU = null;
  const maxScroll = Math.max(1, document.documentElement.scrollHeight - window.innerHeight);
  window.scrollTo({ top: sGoal * maxScroll, behavior: "smooth" });
}
window.addEventListener("wheel", () => {
  if (state.refillAutoPlaying) {
    state.refillAutoPlaying = false;
    state.refillManualU = null;
    state.smoothRefillU = null;
  }
}, { passive: true });

document.querySelectorAll("[data-jump-s]").forEach((el) => {
  el.addEventListener("click", (e) => {
    e.preventDefault();
    jumpToS(parseFloat(el.dataset.jumpS));
  });
});
document.getElementById("right-model-tab")?.addEventListener("click", () => jumpToS(0.964));

document.querySelectorAll("[data-sku-btn]").forEach((b) => b.addEventListener("click", () => applySkuMode(b.dataset.skuBtn)));
document.querySelectorAll("[data-ui-mode]").forEach((b) => b.addEventListener("click", () => selectUiMode(b.dataset.uiMode)));
document.querySelectorAll("[data-shake-mode]").forEach((b) => {
  b.addEventListener("click", () => triggerDeviceShake(b.dataset.shakeMode, 0, false));
});
document.getElementById("btn-trigger-shake")?.addEventListener("click", () => triggerDeviceShake(null, 0, false));
document.querySelectorAll(".js-mist-toggle").forEach((b) => b.addEventListener("click", () => toggleMist()));
document.querySelectorAll(".js-top-latch-btn").forEach((b) => b.addEventListener("click", () => triggerTopLatchEject()));

document.getElementById("btn-sfx-toggle")?.addEventListener("click", (e) => {
  const on = sfx.toggle();
  e.target.textContent = on ? "♪ SFX" : "✕ MUTE";
});
document.getElementById("btn-cycle-mode-inline")?.addEventListener("click", () => selectUiMode(oled.cycleMode()));
document.getElementById("btn-toggle-orbit")?.addEventListener("click", (e) => {
  state.freeOrbitLab = !state.freeOrbitLab;
  e.currentTarget.classList.toggle("active", state.freeOrbitLab);
  controls.enabled = state.freeOrbitLab;
  if (state.freeOrbitLab) showTelemetry("[ 360° FREE ORBIT UNLOCKED · DRAG MODEL ]");
});
document.getElementById("btn-toggle-cmf")?.addEventListener("click", (e) => {
  if (state.sku === "duo") applySkuMode("pink");
  state.showCmf = !state.showCmf;
  e.currentTarget.classList.toggle("active", state.showCmf);
});
document.getElementById("btn-snapshot-png")?.addEventListener("click", () => {
  renderer.render(scene, camera);
  const a = document.createElement("a");
  a.href = canvas.toDataURL("image/png");
  a.download = `inewme_GO_Studio_Capture.png`;
  a.click();
});
document.getElementById("btn-copy-url")?.addEventListener("click", (e) => {
  navigator.clipboard?.writeText(window.location.href).catch(() => {});
  e.target.textContent = "COPIED ✓";
  setTimeout(() => { e.target.textContent = "COPY URL"; }, 1800);
});
document.getElementById("btn-news-submit")?.addEventListener("click", () => {
  const inp = document.getElementById("news-email");
  if (inp) inp.value = "";
  showTelemetry("[ SUBSCRIBED TO INEWME SKINCARE STUDIO ]");
});

const raycaster = new THREE.Raycaster();
const pointer = new THREE.Vector2(-9, -9);
let hoveredAction = null;
let downPos = { x: 0, y: 0 };
const ACTION_LABELS = {
  "select-mode": "[ OLED ] CLICK OR SHAKE TO SWITCH MODE",
  "shake-body": "[ G-SENSOR ] CLICK TO SHAKE & SWITCH MODE",
  "toggle-mist": "[ O-KEY ] CLICK TO START / STOP MIST",
  "top-latch": "[ TOP KEY ] PRESS TO POP SERUM POD",
  "pod": "[ SERUM POD ] CLICK TO SNAP / EJECT",
};

window.addEventListener("pointermove", (e) => {
  state.mouseX = (e.clientX / window.innerWidth) * 2 - 1;
  state.mouseY = (e.clientY / window.innerHeight) * 2 - 1;
  pointer.set(state.mouseX, -state.mouseY);

  const inAct3ShakeZone = state.s >= 0.216 && state.s < 0.284;

  // Interactive Cursor-Flick Gesture across the Center CAD Reticle in Act 3A
  const nowMs = performance.now();
  if (inAct3ShakeZone && Math.abs(e.clientX - window.innerWidth * 0.5) < 250 && Math.abs(e.clientY - window.innerHeight * 0.5) < 235) {
    if (shakeState.lastMoveX !== null) {
      const dtMs = Math.max(8, nowMs - shakeState.lastMoveT);
      const vx = ((e.clientX - shakeState.lastMoveX) / dtMs) * 1000;
      if (Math.abs(vx) > 1350 && nowMs > shakeState.cooldownUntil) {
        shakeState.cooldownUntil = nowMs + 620;
        triggerDeviceShake(null, Math.sign(vx), false);
      }
    }
    shakeState.lastMoveX = e.clientX;
    shakeState.lastMoveT = nowMs;
  } else {
    shakeState.lastMoveX = null;
  }

  if (e.target === canvas && clickableMeshes.length && (state.s < 0.808 || state.s > 0.888)) {
    raycaster.setFromCamera(pointer, camera);
    const hits = raycaster.intersectObjects(clickableMeshes, false);
    const rawAct = hits.length ? hits[0].object.userData.action : null;
    hoveredAction = (rawAct === "shake-body" && !inAct3ShakeZone) ? null : rawAct;
  } else {
    hoveredAction = null;
  }

  if (hoveredAction) {
    canvas.style.cursor = "pointer";
    tooltipText.textContent = ACTION_LABELS[hoveredAction];
    tooltip.style.left = `${e.clientX}px`;
    tooltip.style.top = `${e.clientY}px`;
    tooltip.classList.add("visible");
  } else {
    canvas.style.cursor = state.freeOrbitLab ? "grab" : "default";
    tooltip.classList.remove("visible");
  }
});
canvas.addEventListener("pointerdown", (e) => { downPos = { x: e.clientX, y: e.clientY }; });
canvas.addEventListener("pointerup", (e) => {
  if (Math.hypot(e.clientX - downPos.x, e.clientY - downPos.y) < 6 && hoveredAction) {
    const inAct3ShakeZone = state.s >= 0.216 && state.s < 0.284;
    if (hoveredAction === "shake-body" || (hoveredAction === "select-mode" && inAct3ShakeZone)) {
      triggerDeviceShake(null, 0, false);
    } else if (hoveredAction === "select-mode") {
      selectUiMode(oled.cycleMode(1));
    } else if (hoveredAction === "toggle-mist") {
      toggleMist();
    } else if (hoveredAction === "top-latch" || hoveredAction === "pod") {
      triggerTopLatchEject();
    }
  }
});

window.addEventListener("resize", () => {
  camera.aspect = window.innerWidth / window.innerHeight;
  camera.updateProjectionMatrix();
  renderer.setSize(window.innerWidth, window.innerHeight);
});

// ============================================================================
// 8. NINE-ACT CHOREOGRAPHED TIMELINE ENGINE (s ∈ [0.00 .. 1.00])
// ============================================================================
const STAGES = {
  hero: document.getElementById("stage-hero"),
  ai: document.getElementById("stage-ai"),
  portable: document.getElementById("stage-portable"),
  features: document.getElementById("stage-features"),
  blueprint: document.getElementById("stage-blueprint"),
  refill: document.getElementById("stage-refill"),
  vanityReturn: document.getElementById("stage-vanity-return"),
  posters: document.getElementById("stage-posters"),
  finale: document.getElementById("stage-finale"),
};

function smoothStepRange(x, a, b) {
  const t = THREE.MathUtils.clamp((x - a) / Math.max(0.0001, b - a), 0, 1);
  return t * t * (3 - 2 * t);
}

// Keyframe table across s ∈ [0..1]:
// [s, camX, camY, camZ, tgtX, tgtY, tgtZ, posX, posY, posZ, rotX, rotY, rotZ, shadowVis, centerLock, climateVis]
const TIMELINE_KEYS = [
  // ACT 01 [0.000..0.072]: Overhead Luxury Skincare Vanity — Balanced 0.575m Hero Framing (1:1 Native Scale) & Flush Grounding!
  [0.000,  0.000, 0.575, 0.068,  0.000, 0.010, 0.000,  0.038, 0.0152, 0.025,  -1.36,  1.48, -0.38,  1.0, 0.0, 0.0],
  [0.055,  0.000, 0.475, 0.205,  0.000, 0.030, 0.000,  0.016, 0.0120, 0.010,  -0.68,  1.92, -0.35,  0.0, 0.5, 0.0],

  // ACT 02 [0.092..0.212]: Dead-Center Solo 3D Product -> 360° Spin -> Sub-Pixel Registered Photorealistic Hand PNG Composite!
  [0.096,  0.00, 0.0585, 0.46, 0.00, 0.0585, 0.00,    0.000,  0.000, 0.000,   0.07411, 2.72651, -0.36424,  0.0, 1.0, 0.0],
  [0.148,  0.00, 0.0510, 0.50, 0.00, 0.0510, 0.00,   -0.004,  0.002, 0.000,   0.07411, 2.72651, -0.36424,  0.0, 1.0, 0.0],
  [0.204,  0.00, 0.0510, 0.50, 0.00, 0.0510, 0.00,   -0.004,  0.002, 0.000,   0.07411, 2.72651, -0.36424,  0.0, 1.0, 0.0],

  // ACT 03 [0.220..0.376]: Phase 3A Exact 55.6vh Symmetric Front Capsule Alignment -> Phase 3B Magnifier Portal -> Act 4 Vanity!
  [0.222, -0.455, 0.0587, 0.000, 0.00, 0.0587, 0.00,   0.000, 0.000, 0.000,   0.00,  0.00,  0.00,  0.0, 1.0, 0.0],
  [0.278, -0.455, 0.0587, 0.000, 0.00, 0.0587, 0.00,   0.000, 0.000, 0.000,   0.00,  0.00,  0.00,  0.0, 1.0, 0.0],
  [0.296, -0.48,  0.0585, 0.14,  0.00, 0.0585, 0.00,   0.000, 0.000, 0.000,   0.02,  0.34, -0.10,  0.0, 1.0, 0.0],
  [0.374, -0.34,  0.078,  0.41, -0.03, 0.066, -0.02,   0.022, 0.003, 0.000,   0.01,  0.24,  0.00,  1.0, 0.0, 0.0],

  // ACT 04 [0.380..0.490]: Exact Matched Cycles Skincare Vanity -> Smooth Cold (-10°C) & Hot (+45°C) Crossfade!
  [0.382, -0.34, 0.078,  0.41, -0.03, 0.066, -0.02,   0.022, 0.003, 0.000,   0.01,  0.24,  0.00,  1.0, 0.0, 0.0],
  [0.408, -0.34, 0.078,  0.41, -0.03, 0.066, -0.02,   0.022, 0.003, 0.000,   0.01,  0.24,  0.00,  1.0, 0.0, 0.0],
  [0.436, -0.34, 0.078,  0.41, -0.03, 0.066, -0.02,   0.022, 0.003, 0.000,   0.01,  0.24,  0.00,  1.0, 0.0, 1.0],
  [0.484, -0.34, 0.078,  0.41, -0.03, 0.066, -0.02,   0.022, 0.003, 0.000,   0.01,  0.24,  0.00,  1.0, 0.0, 1.0],

  // ACT 05 [0.496..0.572]: 1:1 Screenshot-3 Pure Studio 7-Column Horizontal Real CAD Explosion (Heroic 0.56m Close-Up Scale!)
  [0.504,  0.00, 0.068,  0.56,  0.00, 0.062,  0.00,  -0.006, 0.000, 0.000,   0.05,  1.05,  0.00,  0.0, 1.0, 0.0],
  [0.566,  0.00, 0.068,  0.56,  0.00, 0.062,  0.00,  -0.006, 0.000, 0.000,   0.05,  1.08,  0.00,  0.0, 1.0, 0.0],

  // ACT 06 [0.580..0.742]: Expanded Unhurried Skincare Formulation Atelier Podium + Conforming Drip & Golden 3/4 Mist
  [0.584, -0.44, 0.090,  0.24,  0.00, 0.076,  0.00,   0.010, 0.014, 0.000,   0.02,  0.18,  0.00,  0.8, 0.0, 0.0],
  [0.740, -0.44, 0.090,  0.24,  0.00, 0.076,  0.00,   0.010, 0.014, 0.000,   0.02,  0.18,  0.00,  0.8, 0.0, 0.0],

  // ACT 07 [0.752..0.804]: Tactile 45° Macro Skincare Vanity Return (Flush Grounded on Leather Tray!)
  [0.758, -0.10, 0.44,   0.36,  0.018, 0.010, 0.006,  0.018, 0.0152, 0.006, -1.36,  1.44, -0.35,  1.0, 0.0, 0.0],
  [0.800, -0.10, 0.44,   0.36,  0.018, 0.010, 0.006,  0.018, 0.0152, 0.006, -1.36,  1.46, -0.35,  1.0, 0.0, 0.0],

  // ACT 08 [0.816..0.884]: Three Bespoke Campaign Posters
  [0.822,  0.00, 0.0585, 0.56,  0.00, 0.0585, 0.00,   0.000, 0.000, 0.000,   0.08,  0.42, -0.24,  0.0, 1.0, 0.0],

  // ACT 09 [0.890..1.000]: 1:1 Fig 5 Pinned Center 3D Product -> Rises Cleanly as Luxury Collection & Spec Atelier Enters!
  [0.896,  0.00, 0.0585, 0.68,  0.00, 0.0585, 0.00,   0.000,  0.004, 0.000,   0.14,  0.46, -0.36,  0.0, 1.0, 0.0],
  [0.952,  0.00, 0.0585, 0.68,  0.00, 0.0585, 0.00,   0.000,  0.006, 0.000,   0.14,  1.18, -0.32,  0.0, 1.0, 0.0],
  [0.972,  0.00, 0.0585, 0.68,  0.00, 0.0585, 0.00,   0.000,  0.340, 0.000,   0.14,  1.32, -0.30,  0.0, 1.0, 0.0],
  [1.000,  0.00, 0.0585, 0.68,  0.00, 0.0585, 0.00,   0.000,  0.380, 0.000,   0.14,  1.38, -0.30,  0.0, 1.0, 0.0],
];

function sampleTimeline(s) {
  if (s <= TIMELINE_KEYS[0][0]) return TIMELINE_KEYS[0].slice(1);
  const last = TIMELINE_KEYS[TIMELINE_KEYS.length - 1];
  if (s >= last[0]) return last.slice(1);
  for (let i = 0; i < TIMELINE_KEYS.length - 1; i++) {
    const k0 = TIMELINE_KEYS[i], k1 = TIMELINE_KEYS[i + 1];
    if (s >= k0[0] && s <= k1[0]) {
      const u = smoothStepRange(s, k0[0], k1[0]);
      const out = [];
      for (let c = 1; c < k0.length; c++) out.push(THREE.MathUtils.lerp(k0[c], k1[c], u));
      return out;
    }
  }
  return last.slice(1);
}

let autoPoppedInBp = false;
let refillAutoMistActive = false;

const railIcons = Array.from(document.querySelectorAll("[data-f-ico]"));
const railSlides = Array.from(document.querySelectorAll("[data-f-slide]"));
const railFoots = Array.from(document.querySelectorAll("[data-f-foot]"));
const mathSlides = Array.from(document.querySelectorAll("[data-f-math]"));

function updateFeaturesChoreography(s, elapsed) {
  const rail = document.getElementById("features-left-rail");
  const enterU = smoothStepRange(s, 0.365, 0.384);
  const exitU = 1 - smoothStepRange(s, 0.482, 0.496);
  const railVis = enterU * exitU;
  if (rail) {
    rail.style.opacity = `${railVis}`;
    rail.style.transform = `translateX(${(1 - railVis) * -40}px)`;
  }

  // Smooth transition between Sub-Slide 0 (Vanity Mist) and Sub-Slide 1 (-10°C..+45°C Climate Stability)
  const fPos = smoothStepRange(s, 0.418, 0.446);

  for (let k = 0; k < 2; k++) {
    const delta = k - fPos;
    const absD = Math.abs(delta);
    const alpha = Math.max(0, 1 - absD * 1.35);

    const ico = railIcons[k];
    if (ico) {
      ico.style.opacity = `${alpha}`;
      ico.style.transform = `translateY(${delta * 26}px) scale(${1 - Math.min(0.25, absD * 0.25)})`;
    }

    const sl = railSlides[k];
    if (sl) {
      sl.style.opacity = `${alpha}`;
      sl.style.transform = `translateY(${delta * 32}px)`;
      sl.style.filter = `blur(${Math.min(5, absD * 5).toFixed(1)}px)`;
      sl.style.pointerEvents = absD < 0.35 ? "auto" : "none";
      const wipePct = Math.round(THREE.MathUtils.clamp(1.15 - absD * 1.15, 0, 1) * 100);
      const maskGrad = `linear-gradient(180deg, #000 0%, #000 ${Math.max(0, wipePct - 18)}%, transparent ${wipePct + 8}%)`;
      sl.style.webkitMaskImage = absD < 0.04 ? "none" : maskGrad;
      sl.style.maskImage = absD < 0.04 ? "none" : maskGrad;
    }

    const foot = railFoots[k];
    if (foot) {
      foot.style.opacity = absD > 0.98 ? "0" : "1";
      const lines = foot.querySelectorAll(".line-inner");
      lines.forEach((ln, lineIdx) => {
        const stagger = lineIdx * 0.14 * Math.sign(delta || 1);
        const shiftPct = THREE.MathUtils.clamp((delta + stagger) * 112, -112, 112);
        ln.style.transform = `translateY(${shiftPct.toFixed(1)}%)`;
        ln.style.opacity = `${Math.max(0, 1 - absD * 1.15)}`;
      });
    }

    const ms = mathSlides[k];
    if (ms) {
      ms.style.opacity = `${alpha}`;
      ms.style.transform = `translateY(${delta * 24}px)`;
    }
  }

  const inClimate = fPos > 0.48;
  document.getElementById("spectral-slider-wrap")?.classList.toggle("visible", inClimate);

  if (!state.userTouchedClimate) {
    // Stay smoothly at +45°C (1.0) during initial climate crossfade, then sweep smoothly to -10°C (0.0) — ZERO jump!
    const sweep = smoothStepRange(s, 0.436, 0.482);
    state.climateTemp = THREE.MathUtils.lerp(1.00, 0.00, sweep);
    if (spectralSlider) spectralSlider.value = String(Math.round(state.climateTemp * 100));
    syncClimateReadouts(state.climateTemp);
  }
  if (fPos > 0.15) {
    drawClimateStabilityCurve(state.climateTemp, elapsed);
  }
}

const ENV_PLATES = {
  act1: document.getElementById("env-act1"),
  act4Day: document.getElementById("env-act4-day"),
  act4Hot: document.getElementById("env-act4-hot"),
  act4Cold: document.getElementById("env-act4-cold"),
  act6: document.getElementById("env-act6"),
  act7: document.getElementById("env-act7"),
};

function updateCyclesBackdropPlates(s, climateVis, tempNorm) {
  const px = (state.smoothMouseX * -10).toFixed(1);
  const py = (state.smoothMouseY * -7).toFixed(1);

  // Act 1 -> Act 2 Smooth Dissolve & Soft Blur (Mathematically Zero Hard Horizon Line!)
  const a1 = 1 - smoothStepRange(s, 0.018, 0.084);
  if (ENV_PLATES.act1) {
    ENV_PLATES.act1.style.opacity = `${a1}`;
    if (a1 > 0.005) {
      const sc = 1.012 + (1 - a1) * 0.08;
      ENV_PLATES.act1.style.transform = `translate3d(${px}px, ${py}px, 0) scale(${sc.toFixed(3)})`;
      ENV_PLATES.act1.style.filter = `blur(${((1 - a1) * 9).toFixed(1)}px)`;
    }
  }

  // Act 4 Unified Vanity + Pixel-Registered Hot (+45°C) & Cold (-10°C) Smooth Crossfade!
  const a4Base = smoothStepRange(s, 0.356, 0.374) * (1 - smoothStepRange(s, 0.484, 0.498));
  const a4Day = a4Base * (1 - climateVis);
  const a4Hot = a4Base * climateVis * tempNorm;
  const a4Cold = a4Base * climateVis * (1 - tempNorm);

  if (ENV_PLATES.act4Day) {
    ENV_PLATES.act4Day.style.opacity = `${a4Day}`;
    if (a4Base > 0.005) ENV_PLATES.act4Day.style.transform = `translate3d(${px}px, ${py}px, 0) scale(1.025)`;
  }
  if (ENV_PLATES.act4Hot) {
    ENV_PLATES.act4Hot.style.opacity = `${a4Hot}`;
    if (a4Hot > 0.005) ENV_PLATES.act4Hot.style.transform = `translate3d(${px}px, ${py}px, 0) scale(1.025)`;
  }
  if (ENV_PLATES.act4Cold) {
    ENV_PLATES.act4Cold.style.opacity = `${a4Cold}`;
    if (a4Cold > 0.005) ENV_PLATES.act4Cold.style.transform = `translate3d(${px}px, ${py}px, 0) scale(1.025)`;
  }

  // Act 6 Skincare Formulation Atelier Podium & Bokeh Flacons
  const a6 = smoothStepRange(s, 0.572, 0.586) * (1 - smoothStepRange(s, 0.740, 0.754));
  if (ENV_PLATES.act6) {
    ENV_PLATES.act6.style.opacity = `${a6}`;
    if (a6 > 0.005) ENV_PLATES.act6.style.transform = `translate3d(${px}px, ${py}px, 0) scale(1.025)`;
  }

  // Act 7 Dedicated 45° Macro Skincare Vanity Return
  const a7 = smoothStepRange(s, 0.748, 0.760) * (1 - smoothStepRange(s, 0.800, 0.814));
  if (ENV_PLATES.act7) {
    ENV_PLATES.act7.style.opacity = `${a7}`;
    if (a7 > 0.005) ENV_PLATES.act7.style.transform = `translate3d(${px}px, ${py}px, 0) scale(1.025)`;
  }
}

function updateStageDom(s, elapsed) {
  const pastHero = s > 0.058;
  document.body.classList.toggle("past-hero", pastHero);
  const fill = document.getElementById("right-scroll-fill");
  if (fill) fill.style.height = `${(s * 100).toFixed(1)}%`;

  const activeKey =
    s < 0.082 ? "hero" :
    s < 0.215 ? "ai" :
    s < 0.380 ? "portable" :
    s < 0.495 ? "features" :
    s < 0.575 ? "blueprint" :
    s < 0.748 ? "refill" :
    s < 0.808 ? "vanityReturn" :
    s < 0.888 ? "posters" : "finale";

  for (const [k, el] of Object.entries(STAGES)) {
    el?.classList.toggle("is-active", k === activeKey);
  }

  // Theme Polarity across 9 Acts
  let theme = "dark";
  if (activeKey === "hero" || activeKey === "vanityReturn") theme = "vanity";
  else if (activeKey === "ai") theme = "void";
  else if (activeKey === "blueprint") theme = "cadwhite";
  else if (activeKey === "refill") theme = "refill";
  else if (activeKey === "posters" && s >= 0.812) theme = "pearl";
  document.body.dataset.theme = theme;
  document.body.classList.toggle("in-rail-stage", activeKey === "features");
  document.body.classList.toggle("in-vanity-return", activeKey === "vanityReturn");
  document.body.classList.toggle("in-finale-stage", activeKey === "finale");

  // Top 4-Link Nav Active Underline
  const navGroup =
    s < 0.380 ? "intro" :
    s < 0.575 ? "features" :
    s < 0.888 ? "refill" : "model";
  document.querySelectorAll(".o-nav-btn").forEach((b) => {
    b.classList.toggle("active", b.dataset.navGroup === navGroup);
  });

  // --------------------------------------------------------------------------
  // ACT 1: HERO VANITY WORDMARK EXIT
  // --------------------------------------------------------------------------
  if (activeKey === "hero") {
    const hw = document.getElementById("hero-wordmark-wrap");
    const eb = document.getElementById("hero-eyebrow");
    const u = smoothStepRange(s, 0.016, 0.074);
    if (hw) {
      hw.style.opacity = `${1 - u}`;
      hw.style.transform = `translateY(${-u * 34}px) scale(${1 - u * 0.16})`;
      hw.style.filter = `blur(${u * 5}px)`;
    }
    if (eb) eb.style.opacity = `${1 - u * 1.3}`;
  }

  // --------------------------------------------------------------------------
  // ACT 2: CENTERED SOLO 3D PRODUCT -> 360° SPIN -> REAL 3D HAND CATCH!
  // --------------------------------------------------------------------------
  const handIn = smoothStepRange(s, 0.128, 0.156);
  const handOut = 1 - smoothStepRange(s, 0.196, 0.214);
  state.handBlend = activeKey === "ai" ? handIn * handOut : 0;

  const isAiB = activeKey === "ai" && s >= 0.142;
  document.body.classList.toggle("in-hand-climax", state.handBlend > 0.35);
  document.getElementById("ai-iridescent-border")?.classList.toggle("active", isAiB && s < 0.210);

  if (activeKey === "ai") {
    const pa = document.getElementById("ai-phase-a"), pb = document.getElementById("ai-phase-b");
    const fadeSplitA = 1 - smoothStepRange(s, 0.128, 0.144);
    const fadeInB = smoothStepRange(s, 0.144, 0.156);
    if (pa) pa.style.opacity = `${fadeSplitA}`;
    if (pb) pb.style.opacity = `${fadeInB}`;
  } else {
    state.userToggledMistInHand = false;
  }

  // --------------------------------------------------------------------------
  // ACT 3: PHASE A SHAKE-TO-SWITCH MODES -> PHASE B MAGNIFIER PORTAL -> ACT 4!
  // --------------------------------------------------------------------------
  const zoomBackdrop = document.getElementById("portable-giant-backdrop");
  const zoomWord = document.getElementById("portable-zoom-word");

  if (activeKey === "portable") {
    const shakeIn = smoothStepRange(s, 0.216, 0.226);
    const zoomIn = smoothStepRange(s, 0.222, 0.278);
    const galEnter = smoothStepRange(s, 0.282, 0.298);
    const portalExpand = smoothStepRange(s, 0.348, 0.373);
    const portalFadeOut = 1 - smoothStepRange(s, 0.365, 0.384);

    // Scroll-driven Shake-to-Switch checkpoints across Phase 3A (Hydrate -> Infuse -> Clean)
    if (s >= 0.218 && s < 0.281) {
      const bucket = s < 0.241 ? 0 : (s < 0.261 ? 1 : 2);
      if (!shakeState.wasInShakeZone) {
        shakeState.wasInShakeZone = true;
        shakeState.lastScrollBucket = bucket;
        shakeState.idleDemoTimer = 0.6;
        if (!state.spraying) clearMistParticles();
        selectUiMode(MODE_ORDER[bucket], true, 0);
      } else if (bucket !== shakeState.lastScrollBucket) {
        const dir = bucket > shakeState.lastScrollBucket ? 1 : -1;
        shakeState.lastScrollBucket = bucket;
        triggerDeviceShake(MODE_ORDER[bucket], dir, true);
      }
    } else {
      shakeState.wasInShakeZone = false;
      shakeState.idleDemoTimer = 0;
    }

    if (zoomBackdrop && zoomWord) {
      const zAlpha = smoothStepRange(s, 0.220, 0.232) * (1 - smoothStepRange(s, 0.276, 0.290)) * 0.11;
      const zScale = 0.62 + zoomIn * 0.42 + galEnter * 0.18;
      zoomBackdrop.style.opacity = `${zAlpha.toFixed(3)}`;
      zoomWord.style.transform = `scale(${zScale.toFixed(3)})`;
      zoomWord.style.filter = `blur(${(galEnter * 8).toFixed(1)}px)`;
    }

    const shakeLeft = document.getElementById("shake-stage-left");
    const shakeRight = document.getElementById("shake-stage-right");
    const imuTag = document.getElementById("reticle-imu-tag");
    const rlm = document.getElementById("reticle-live-mode");
    const shakeVis = shakeIn * (1 - smoothStepRange(s, 0.278, 0.290));

    if (shakeLeft) {
      shakeLeft.style.opacity = `${shakeVis}`;
      shakeLeft.style.transform = `translateY(-50%) translateX(${(1 - shakeVis) * -28}px)`;
      shakeLeft.style.pointerEvents = shakeVis > 0.45 ? "auto" : "none";
    }
    if (shakeRight) {
      shakeRight.style.opacity = `${shakeVis}`;
      shakeRight.style.transform = `translateY(-50%) translateX(${(1 - shakeVis) * 28}px)`;
      shakeRight.style.pointerEvents = shakeVis > 0.45 ? "auto" : "none";
    }
    if (imuTag) imuTag.style.opacity = `${1 - galEnter}`;
    if (rlm) rlm.style.opacity = `${1 - galEnter}`;

    const dBox = document.getElementById("portable-dashed-box");
    const fDot = document.getElementById("portable-frame-dot");
    const ret = document.getElementById("portable-reticle");
    const bgStage = document.getElementById("filmstrip-bg-stage");
    const bgTrack = document.getElementById("filmstrip-bg-track");
    const innerClip = document.getElementById("magnifier-inner-clip");
    const zoomTrack = document.getElementById("filmstrip-zoom-track");
    const bridgeCard = document.getElementById("act3-last-bridge-card");
    const bridgeBanner = document.getElementById("bridge-card-banner");
    const bridgeEmpty = document.getElementById("bridge-card-empty");
    const pCopy = document.getElementById("portable-copy");
    const pSub = document.getElementById("portable-settled-sub");
    const pPrompt = document.getElementById("portable-scroll-prompt");
    const dot = document.getElementById("cad-orbit-dot");

    const W = window.innerWidth, H = window.innerHeight;
    const shakeEnvW = H * 0.44;
    const shakeEnvH = H * 0.70;
    const basePortalW = 418;
    const basePortalH = Math.min(680, H * 0.76);
    const curW = THREE.MathUtils.lerp(THREE.MathUtils.lerp(shakeEnvW, basePortalW, galEnter), W, portalExpand);
    const curH = THREE.MathUtils.lerp(THREE.MathUtils.lerp(shakeEnvH, basePortalH, galEnter), H, portalExpand);
    const curPad = THREE.MathUtils.lerp(6, 0, portalExpand);
    const curRad = THREE.MathUtils.lerp(THREE.MathUtils.lerp(56, 4, galEnter), 0, portalExpand);

    if (dBox) {
      dBox.style.width = `${curW.toFixed(1)}px`;
      dBox.style.height = `${curH.toFixed(1)}px`;
      dBox.style.padding = `${curPad.toFixed(1)}px`;
      dBox.style.borderRadius = `${curRad.toFixed(1)}px`;
      dBox.style.borderColor = `rgba(250, 241, 236, ${(THREE.MathUtils.lerp(0.32, 0.56, galEnter) * (1 - portalExpand)).toFixed(2)})`;
      dBox.style.opacity = `${portalFadeOut}`;
      dBox.classList.toggle("is-portal", galEnter > 0.55);
    }
    if (fDot) fDot.style.opacity = `${1 - galEnter}`;
    if (ret) ret.style.opacity = `${1 - galEnter}`;

    const chromeVis = galEnter * (1 - portalExpand);
    if (bgStage) bgStage.style.opacity = `${chromeVis}`;
    if (innerClip) innerClip.style.opacity = `${galEnter}`;
    if (pCopy) pCopy.style.opacity = `${chromeVis}`;
    if (pPrompt) pPrompt.style.opacity = `${0.82 * (1 - portalExpand)}`;
    if (pSub) pSub.classList.toggle("visible", galEnter > 0.45 && portalExpand < 0.5);
    if (bridgeBanner) bridgeBanner.style.opacity = `${Math.max(0, 1 - portalExpand * 1.6)}`;
    if (bridgeEmpty) bridgeEmpty.style.opacity = `${smoothStepRange(s, 0.356, 0.374)}`;

    // Synchronized Dual-Track Translation -> Final Card #8 Expands to 100vw x 100vh!
    if (galEnter > 0.02 && bgTrack && zoomTrack) {
      const stripU = smoothStepRange(s, 0.298, 0.348);
      const steps = 7;
      bgTrack.style.transform = `translateX(${(-stripU * steps * 188).toFixed(1)}px)`;
      if (bridgeCard) {
        const card8W = Math.max(406, curW - curPad * 2);
        bridgeCard.style.width = `${card8W.toFixed(1)}px`;
      }
      zoomTrack.style.transform = `translateX(${(-stripU * steps * 406).toFixed(1)}px)`;
    }
  } else {
    shakeState.wasInShakeZone = false;
    if (zoomBackdrop) zoomBackdrop.style.opacity = "0";
  }

  // --------------------------------------------------------------------------
  // ACT 4: ALL-CLIMATE FEATURES STAGE
  // --------------------------------------------------------------------------
  if (activeKey === "features") {
    updateFeaturesChoreography(s, elapsed);
  } else {
    document.getElementById("spectral-slider-wrap")?.classList.remove("visible");
  }

  // --------------------------------------------------------------------------
  // ACT 5: 3D EXPLODED ARCHITECTURE RAIL
  // --------------------------------------------------------------------------
  if (activeKey === "blueprint") {
    const bpIn = smoothStepRange(s, 0.495, 0.512);
    const bpOut = 1 - smoothStepRange(s, 0.562, 0.575);
    const bpVis = bpIn * bpOut;
    const bpRail = document.getElementById("blueprint-left-rail");
    if (bpRail) {
      bpRail.style.opacity = `${bpVis}`;
      bpRail.style.transform = `translateX(${(1 - bpVis) * -36}px)`;
    }
  }

  // --------------------------------------------------------------------------
  // ACT 8 & ACT 9: BESPOKE POSTERS & 1:1 FIG 5 PINNED-3D REVIEW STREAM
  // --------------------------------------------------------------------------
  if (activeKey === "posters") {
    const grid = document.getElementById("eco-cards-grid");
    const u = smoothStepRange(s, 0.812, 0.842);
    if (grid) {
      grid.style.opacity = `${u}`;
      grid.style.transform = `translateY(${(1 - u) * 44}px)`;
    }
  }

  if (activeKey === "finale") {
    const flow = document.getElementById("finale-flow");
    const pinCtrl = document.getElementById("finale-pinned-controls");
    if (flow) {
      const sheetU = smoothStepRange(s, 0.906, 0.998);
      const maxSheet = Math.max(0, flow.scrollHeight - window.innerHeight);
      flow.style.transform = `translateY(${-sheetU * maxSheet}px)`;
    }
    if (pinCtrl) {
      pinCtrl.classList.toggle("is-hidden", s > 0.954);
    }
    // Highlight whichever review row is closest to the upper-middle active reading band (1:1 Fig 5!)
    const rows = document.querySelectorAll(".oryzo-review-row");
    const focusY = window.innerHeight * 0.48;
    let bestIdx = 0;
    let bestDist = Infinity;
    rows.forEach((row, idx) => {
      const r = row.getBoundingClientRect();
      const cy = r.top + r.height * 0.5;
      const d = Math.abs(cy - focusY);
      if (d < bestDist) {
        bestDist = d;
        bestIdx = idx;
      }
    });
    rows.forEach((row, idx) => row.classList.toggle("is-current", idx === bestIdx));
  }
}

// ============================================================================
// 9. MAIN 60–120 FPS RENDER LOOP
// ============================================================================
const clock = new THREE.Clock();

function animate() {
  requestAnimationFrame(animate);
  const dt = Math.min(0.05, clock.getDelta());
  const elapsed = clock.elapsedTime;

  drawPreloader(loadRatio, elapsed);

  state.smoothMouseX = THREE.MathUtils.lerp(state.smoothMouseX, state.mouseX, Math.min(1, dt * 7.0));
  state.smoothMouseY = THREE.MathUtils.lerp(state.smoothMouseY, state.mouseY, Math.min(1, dt * 7.0));

  const maxScroll = Math.max(1, document.documentElement.scrollHeight - window.innerHeight);
  state.targetS = THREE.MathUtils.clamp(window.scrollY / maxScroll, 0, 1);
  const sDamp = (state.s >= 0.570 && state.s <= 0.750) ? 4.4 : 8.5;
  state.s = THREE.MathUtils.lerp(state.s, state.targetS, Math.min(1, dt * sDamp));

  updateStageDom(state.s, elapsed);

  let [cx, cy, cz, tx, ty, tz, px, py, pz, rx, ry, rz, shadowVis, centerLock, climateVis] = sampleTimeline(state.s);

  if (state.s < 0.082 && camera.aspect < 1.85) {
    const narrowHero = THREE.MathUtils.clamp((1.85 - camera.aspect) / 0.35, 0, 1) * (1 - smoothStepRange(state.s, 0.040, 0.080));
    px -= 0.012 * narrowHero;
  }

  updateCyclesBackdropPlates(state.s, climateVis, state.climateTemp);

  // Exact Projective Cover-FOV Compensation on Wide (>16:9) Monitors during 16:9 Cycles Plate Acts!
  // Keeps the 3D NanoHydra Go 100% locked to the raytraced leather tray across 1920x895, 1536x730, and 2560x1080,
  // while keeping strictly 26.0 deg vertical FOV in Act 2 Hand, Act 3 Capsule CAD, Act 5 Explosion & Act 9!
  const plateLock = Math.max(
    1 - smoothStepRange(state.s, 0.018, 0.084),
    smoothStepRange(state.s, 0.354, 0.372) * (1 - smoothStepRange(state.s, 0.484, 0.498)),
    smoothStepRange(state.s, 0.572, 0.586) * (1 - smoothStepRange(state.s, 0.740, 0.754)),
    smoothStepRange(state.s, 0.748, 0.760) * (1 - smoothStepRange(state.s, 0.800, 0.814))
  );
  const wideCoverScale = THREE.MathUtils.clamp(camera.aspect / (16 / 9), 1.0, 1.34);
  const plateMatchedFov = THREE.MathUtils.radToDeg(
    2 * Math.atan(Math.tan(THREE.MathUtils.degToRad(13)) / wideCoverScale)
  );
  const desiredFov = THREE.MathUtils.lerp(26.0, plateMatchedFov, plateLock);
  if (Math.abs(camera.fov - desiredFov) > 0.005) {
    camera.fov = desiredFov;
    camera.updateProjectionMatrix();
  }

  // ==========================================================================
  // ACT 2 360° AXIAL PRODUCT SPIN -> CAUGHT BY LAYERED REAL HAND PNG COMPOSITE!
  // ==========================================================================
  let act2SpinAngle = 0;
  if (state.s >= 0.112 && state.s < 0.215) {
    const spinU = smoothStepRange(state.s, 0.114, 0.144);
    act2SpinAngle = spinU * Math.PI * 2.0;
  }
  const handHoverX = state.handBlend * state.smoothMouseX * 0.0075;
  const handHoverY = state.handBlend * (-state.smoothMouseY * 0.0055);
  if (handRig) {
    handRig.update(state.handBlend, handHoverX, handHoverY);
  }

  // ==========================================================================
  // ACT 5 TRUE 3D EXPLODED INTERNAL HARDWARE ARCHITECTURE
  // ==========================================================================
  const explodeU = smoothStepRange(state.s, 0.494, 0.514) * (1 - smoothStepRange(state.s, 0.560, 0.576));
  if (explodeU > 0.01 && camera.aspect < 1.68) {
    // Responsive horizontal fit guard for narrower (<16:10) viewports while keeping full heroic 0.56m scale on 16:9 / 21:9!
    cz *= THREE.MathUtils.lerp(1.0, 1.68 / Math.max(0.85, camera.aspect), explodeU);
  }

  // ==========================================================================
  // ACT 6 CHOREOGRAPHY: FRONT -> TURN REAR -> POP POD -> CONFORMING DRIP -> GOLDEN 3/4 MIST!
  // ==========================================================================
  const inRefillAct = state.s >= 0.575 && state.s < 0.748;
  let refillOverrideSpray = false;

  if (inRefillAct && refillRig) {
    let targetRefillU = THREE.MathUtils.clamp((state.s - 0.580) / 0.158, 0, 1);
    if (state.refillAutoPlaying) {
      state.refillManualU = (state.refillManualU ?? 0) + dt / 14.5;
      if (state.refillManualU >= 1.0) {
        state.refillManualU = 1.0;
        state.refillAutoPlaying = false;
      }
      state.smoothRefillU = state.refillManualU;
    } else {
      state.smoothRefillU = THREE.MathUtils.lerp(
        state.smoothRefillU ?? targetRefillU,
        targetRefillU,
        Math.min(1, dt * 2.8)
      );
    }
    const refillU = state.smoothRefillU;

    const rInfo = refillRig.update(refillU, elapsed);
    refillOverrideSpray = rInfo.shouldSpray;

    const pillStep = Math.min(4, rInfo.activeStep === 5 ? 4 : rInfo.activeStep);
    document.querySelectorAll("[data-rf-step]").forEach((b) => {
      b.classList.toggle("active", parseInt(b.dataset.rfStep, 10) === pillStep);
    });
    const capEl = document.getElementById("refill-live-caption");
    if (capEl) capEl.textContent = REFILL_STEP_CAPTIONS[rInfo.activeStep];

    // Smooth 3D rotation & Golden 3/4 Showcase Angle (1:1 matching sop32_sakura_kv.jpg!) in Beat 5:
    const toRear = smoothStepRange(refillU, 0.10, 0.22);
    const backToGolden3Q = smoothStepRange(refillU, 0.80, 0.90);
    const rearWeight = toRear * (1 - backToGolden3Q);

    // Front (ry=0.16) -> Rear (ry=2.74) -> Golden 3/4 Hero Showcase (OLED front-left, broad inewme cover right, ~22° clockwise hero tilt!)
    const frontOrGoldenRy = THREE.MathUtils.lerp(0.16, 0.18, backToGolden3Q);
    ry = THREE.MathUtils.lerp(frontOrGoldenRy, 2.74, rearWeight);
    rx = THREE.MathUtils.lerp(THREE.MathUtils.lerp(0.02, -0.14, backToGolden3Q), 0.06, rearWeight);
    rz = THREE.MathUtils.lerp(0.0, -0.38, backToGolden3Q * (1 - rearWeight));

    const focusPod = smoothStepRange(refillU, 0.21, 0.34) * (1 - smoothStepRange(refillU, 0.78, 0.86));
    cy = THREE.MathUtils.lerp(THREE.MathUtils.lerp(0.090, 0.082, backToGolden3Q), 0.116, focusPod);
    ty = THREE.MathUtils.lerp(THREE.MathUtils.lerp(0.072, 0.058, backToGolden3Q), 0.092, focusPod);
    tx = THREE.MathUtils.lerp(0.00, -0.012, backToGolden3Q * (1 - focusPod));
    cx = THREE.MathUtils.lerp(THREE.MathUtils.lerp(-0.44, -0.27, backToGolden3Q), -0.60, focusPod);
    cz = THREE.MathUtils.lerp(THREE.MathUtils.lerp(0.24, 0.48, backToGolden3Q), 0.29, focusPod);
    px = THREE.MathUtils.lerp(0.010, 0.026, backToGolden3Q * (1 - focusPod));
    py = THREE.MathUtils.lerp(THREE.MathUtils.lerp(0.014, 0.002, backToGolden3Q), 0.016, focusPod);

    if (heroUnit?.podGroup) heroUnit.podGroup.visible = !rInfo.useOpenRig;
    state.useSpringPod = false;
    state.podMm = rInfo.seatedPodMm;
    state.topLatchPress = Math.max(state.topLatchPress, rInfo.topKeyPress);
    refillAutoMistActive = true;
  } else {
    if (refillRig) refillRig.root.visible = false;
    if (heroUnit?.podGroup) heroUnit.podGroup.visible = true;
    if (refillAutoMistActive) {
      refillAutoMistActive = false;
      state.useSpringPod = true;
      state.podMm = state.targetPodMm;
    }
    state.refillAutoPlaying = false;
    state.refillManualU = null;
    state.smoothRefillU = null;
  }

  const climateAutoSpray = climateVis > 0.45;
  const handWelcomeSpray = state.handBlend > 0.72 && state.s >= 0.148 && state.s <= 0.198 && !state.userToggledMistInHand;
  const effectiveSpraying = state.spraying || refillOverrideSpray || climateAutoSpray || handWelcomeSpray;

  oled.update(dt, effectiveSpraying);

  const isStandingOnTable = state.s >= 0.365 && state.s < 0.495;
  const shadowMode = inRefillAct ? "floating" : (isStandingOnTable ? "standing" : "lying");
  sunKeyLight.castShadow = (shadowMode === "lying" && shadowVis > 0.02);
  let effShadowAlpha = shadowVis;
  if (inRefillAct) {
    const refillU = state.smoothRefillU ?? THREE.MathUtils.clamp((state.s - 0.580) / 0.158, 0, 1);
    const focusPod = smoothStepRange(refillU, 0.21, 0.34) * (1 - smoothStepRange(refillU, 0.78, 0.86));
    effShadowAlpha = shadowVis * (1 - focusPod * 0.65);
  }

  const inCadWhiteStage = explodeU > 0.05;
  const studioBright = Math.max(shadowVis, inRefillAct ? 0.90 : (inCadWhiteStage ? 1.0 : state.handBlend * 0.35));

  // Harmonize environment & 4-point lighting across Studio, Act 2 Human Skin, Act 4 Cold/Hot Room & Act 5 White CAD:
  scene.environmentIntensity = THREE.MathUtils.lerp(
    THREE.MathUtils.lerp(0.54, 0.42, state.handBlend),
    0.22,
    climateVis
  );

  // Calibrate intensities so Act 2 human skin keeps rich warm subsurface flesh tones (never ACES-bleached!)
  // and Act 4 Cold/Hot matches the diffused window-lit Cycles vanity room 1:1!
  const baseKeyInt = THREE.MathUtils.lerp(2.20, 1.58, state.handBlend);
  hemiLight.intensity = THREE.MathUtils.lerp(
    THREE.MathUtils.lerp(0.42, inCadWhiteStage ? 1.15 : 0.86, studioBright),
    1.05,
    climateVis
  );
  sunKeyLight.intensity = THREE.MathUtils.lerp(
    THREE.MathUtils.lerp(baseKeyInt, inCadWhiteStage ? 2.40 : 1.95, studioBright),
    1.45,
    climateVis
  );
  chamferFillLight.intensity = THREE.MathUtils.lerp(
    THREE.MathUtils.lerp(1.05, 0.78, state.handBlend),
    1.55,
    climateVis
  );
  rimGlowLight.intensity = THREE.MathUtils.lerp(
    THREE.MathUtils.lerp(1.90, inCadWhiteStage ? 1.35 : 1.15, studioBright),
    2.45,
    climateVis
  );

  // Smoothly align light vectors in Act 4 to match the BRIGHT LEFT WINDOW (`BackRim` at (-0.55, 0.42, -0.20) in Cycles!)
  // and in Act 2B to a flattering portrait front-left key light for natural finger & knuckle modeling!
  const keyX = THREE.MathUtils.lerp(THREE.MathUtils.lerp(0.264, -0.22, state.handBlend), -0.42, climateVis);
  const keyY = THREE.MathUtils.lerp(0.463, 0.38, climateVis);
  const keyZ = THREE.MathUtils.lerp(0.846, 0.52, climateVis);
  sunKeyLight.position.set(keyX, keyY, keyZ);

  chamferFillLight.position.set(
    THREE.MathUtils.lerp(-0.38, -0.52, climateVis),
    THREE.MathUtils.lerp(0.32, 0.28, climateVis),
    THREE.MathUtils.lerp(0.42, 0.34, climateVis)
  );
  rimGlowLight.position.set(
    THREE.MathUtils.lerp(0.24, -0.56, climateVis),
    THREE.MathUtils.lerp(0.30, 0.42, climateVis),
    THREE.MathUtils.lerp(-0.52, -0.18, climateVis)
  );

  // Smooth continuous chromatic harmony across all 4 lights (Day <-> -10°C Alpine Frost <-> +45°C Summer Solar!)
  const clmKeyR = THREE.MathUtils.lerp(0.50, 1.00, state.climateTemp);
  const clmKeyG = THREE.MathUtils.lerp(0.78, 0.60, state.climateTemp);
  const clmKeyB = THREE.MathUtils.lerp(1.00, 0.24, state.climateTemp);
  sunKeyLight.color.setRGB(
    THREE.MathUtils.lerp(1.000, clmKeyR, climateVis),
    THREE.MathUtils.lerp(0.955, clmKeyG, climateVis),
    THREE.MathUtils.lerp(0.915, clmKeyB, climateVis)
  );

  const clmFillR = THREE.MathUtils.lerp(0.42, 1.00, state.climateTemp);
  const clmFillG = THREE.MathUtils.lerp(0.72, 0.54, state.climateTemp);
  const clmFillB = THREE.MathUtils.lerp(1.00, 0.20, state.climateTemp);
  chamferFillLight.color.setRGB(
    THREE.MathUtils.lerp(1.00, clmFillR, climateVis),
    THREE.MathUtils.lerp(0.98, clmFillG, climateVis),
    THREE.MathUtils.lerp(0.96, clmFillB, climateVis)
  );

  const clmSkyR = THREE.MathUtils.lerp(0.40, 1.00, state.climateTemp);
  const clmSkyG = THREE.MathUtils.lerp(0.66, 0.58, state.climateTemp);
  const clmSkyB = THREE.MathUtils.lerp(0.96, 0.26, state.climateTemp);
  hemiLight.color.setRGB(
    THREE.MathUtils.lerp(1.00, clmSkyR, climateVis),
    THREE.MathUtils.lerp(0.98, clmSkyG, climateVis),
    THREE.MathUtils.lerp(0.97, clmSkyB, climateVis)
  );
  const clmGndR = THREE.MathUtils.lerp(0.18, 0.52, state.climateTemp);
  const clmGndG = THREE.MathUtils.lerp(0.30, 0.24, state.climateTemp);
  const clmGndB = THREE.MathUtils.lerp(0.46, 0.10, state.climateTemp);
  hemiLight.groundColor.setRGB(
    THREE.MathUtils.lerp(0.847, clmGndR, climateVis),
    THREE.MathUtils.lerp(0.769, clmGndG, climateVis),
    THREE.MathUtils.lerp(0.737, clmGndB, climateVis)
  );

  if (inCadWhiteStage) {
    rimGlowLight.color.setHex(0xf2f6ff);
  } else {
    const rBaseR = THREE.MathUtils.lerp(1.00, 0.96, state.handBlend);
    const rBaseG = THREE.MathUtils.lerp(0.87, 0.78, state.handBlend);
    const rBaseB = THREE.MathUtils.lerp(0.90, 0.74, state.handBlend);
    const rClmR = THREE.MathUtils.lerp(0.54, 1.00, state.climateTemp);
    const rClmG = THREE.MathUtils.lerp(0.88, 0.66, state.climateTemp);
    const rClmB = THREE.MathUtils.lerp(1.00, 0.22, state.climateTemp);
    rimGlowLight.color.setRGB(
      THREE.MathUtils.lerp(rBaseR, rClmR, climateVis),
      THREE.MathUtils.lerp(rBaseG, rClmG, climateVis),
      THREE.MathUtils.lerp(rBaseB, rClmB, climateVis)
    );
  }

  if (!state.freeOrbitLab) {
    const parScale = shadowVis > 0.5 ? 0.004 : 0.012;
    camera.position.set(cx + state.smoothMouseX * parScale, cy - state.smoothMouseY * (parScale * 0.7), cz);
    controls.target.set(tx, ty, tz);
    camera.lookAt(controls.target);
  } else {
    controls.update();
  }

  if (heroUnit) {
    const inAct3Gallery = state.s >= 0.292 && state.s < 0.364;
    if (heroUnit.sensorDecal) heroUnit.sensorDecal.visible = explodeU < 0.01;

    // Autonomous Idle Shake Demo Loop in Act 3A (every 3.1s when stationary so visitors immediately see Shake-to-Switch!)
    if (state.s >= 0.220 && state.s < 0.278 && Math.abs(state.targetS - state.s) < 0.002 && !shakeState.active) {
      shakeState.idleDemoTimer += dt;
      if (shakeState.idleDemoTimer >= 3.1) {
        shakeState.idleDemoTimer = 0;
        triggerDeviceShake(null, 0, true);
      }
    }

    // Advance Expressive Bilateral G-Sensor Wrist-Shake Impulse (left-right-settle around lower-palm fulcrum!)
    let shakeRoll = 0, shakeYaw = 0, shakeArcZ = 0, shakeArcY = 0;
    if (shakeState.active) {
      shakeState.t += dt;
      const u = Math.min(1, shakeState.t / shakeState.duration);
      if (u >= 0.28 && !shakeState.switchedMidway && shakeState.pendingMode) {
        shakeState.switchedMidway = true;
        selectUiMode(shakeState.pendingMode, true, shakeState.dir);
      }
      // Crisp 2-oscillation bilateral wrist shake: +/-22.5 deg primary swing -> -/+16 deg counter swing -> smooth settle!
      const env = Math.sin(Math.PI * Math.pow(u, 0.58)) * Math.exp(-1.55 * u);
      const wave = Math.sin(u * Math.PI * 3.4) * env * shakeState.dir;
      shakeRoll = wave * 0.54;
      shakeYaw = -wave * 0.26;
      shakeArcZ = Math.sin(shakeRoll) * 0.038;
      shakeArcY = -(1 - Math.cos(shakeRoll)) * 0.020;
      if (u >= 1) shakeState.active = false;
    }
    const arcLeft = document.getElementById("shake-arc-left");
    const arcRight = document.getElementById("shake-arc-right");
    const ghostLeft = document.getElementById("cad-ghost-left");
    const ghostRight = document.getElementById("cad-ghost-right");
    const protractorDot = document.getElementById("cad-orbit-dot");
    if (arcLeft) arcLeft.classList.toggle("is-active", shakeRoll < -0.06);
    if (arcRight) arcRight.classList.toggle("is-active", shakeRoll > 0.06);
    if (ghostLeft) ghostLeft.classList.toggle("is-active", shakeRoll < -0.06);
    if (ghostRight) ghostRight.classList.toggle("is-active", shakeRoll > 0.06);
    if (protractorDot) {
      const tiltNorm = THREE.MathUtils.clamp(shakeRoll / 0.34, -1, 1);
      const pxDot = 220 + tiltNorm * 88 + Math.sin(elapsed * 1.4) * 3.5 * (shakeState.active ? 0 : 1);
      const pyDot = 26 + Math.pow(Math.abs((pxDot - 220) / 102), 2) * 12;
      protractorDot.setAttribute("cx", pxDot.toFixed(1));
      protractorDot.setAttribute("cy", pyDot.toFixed(1));
      protractorDot.setAttribute("fill", Math.abs(shakeRoll) > 0.06 ? "#ff6e89" : "#faf1ec");
    }

    if (state.useSpringPod) {
      const force = (state.targetPodMm - state.podMm) * 185;
      state.podVel = (state.podVel + force * dt) * Math.exp(-15.5 * dt);
      state.podMm = Math.max(0, Math.min(24.5, state.podMm + state.podVel * dt));
      if (Math.abs(state.targetPodMm - state.podMm) < 0.03 && Math.abs(state.podVel) < 0.5) {
        state.podMm = state.targetPodMm;
        state.podVel = 0;
      }
    }

    if (explodedRig) {
      explodedRig.update(explodeU, state.bpFocusModule, state.podMm * 0.001);
    } else if (heroUnit.podGroup) {
      heroUnit.podGroup.position.y = state.podMm * 0.001;
    }

    const openGlow = THREE.MathUtils.clamp(state.podMm / 18.0, 0, 1);
    heroUnit.mats.chamberMat.emissiveIntensity = openGlow * 0.68 + climateVis * 0.12;
    heroUnit.mats.podInnerMat.emissiveIntensity = openGlow * 0.36 + climateVis * 0.08;
    heroUnit.bayLight.intensity = openGlow * 0.42 + climateVis * 0.06;

    state.topLatchPress = Math.max(0, state.topLatchPress - dt * 4.2);
    state.btnOPress = Math.max(0, state.btnOPress - dt * 5.5);
    if (heroUnit.crownBtn && explodeU < 0.01) {
      heroUnit.crownBtn.position.y = -Math.sin(state.topLatchPress * Math.PI) * 0.0016;
    }
    if (heroUnit.btnO && explodeU < 0.01) {
      heroUnit.btnO.position.x = state.btnOPress * 0.0007;
      heroUnit.mats.btnOMat.emissiveIntensity = effectiveSpraying ? 1.22 + 0.32 * Math.sin(elapsed * 7.5) : 0.90;
    }

    heroUnit.spinGroup.rotation.y = act2SpinAngle;

    const floatY = (shadowVis < 0.3 && !inRefillAct && state.handBlend < 0.05) ? Math.sin(elapsed * 1.6) * 0.0020 : 0;

    if (state.sku === "duo" && state.s > 0.87) {
      heroUnit.root.visible = true;
      heroUnit.root.scale.setScalar(1);
      heroUnit.root.position.set(-0.036, py + floatY, -0.024);
      heroUnit.root.rotation.set(0.06, 0.42, -0.22);
      companionUnit.root.visible = true;
      companionUnit.root.position.set(0.038, py - floatY + 0.004, 0.026);
      companionUnit.root.rotation.set(0.04, 2.75, 0.16);
    } else {
      if (companionUnit) companionUnit.root.visible = false;
      heroUnit.root.visible = !inAct3Gallery;
      heroUnit.root.scale.setScalar(1);

      // In Act 3A (0.218..0.282), lock mouse-parallax tilt near zero so the 3D capsule stays sub-pixel centered inside the 1:1 CAD capsule contour!
      const inAct3Capsule = state.s >= 0.218 && state.s < 0.282 ? 0.10 : 1.0;
      const freeHoverMul = (shadowVis > 0.5 ? 0.15 : 1.0) * inAct3Capsule;
      const hoverMul = THREE.MathUtils.lerp(freeHoverMul, 0.14, state.handBlend);
      heroUnit.root.rotation.set(
        rx + shakeRoll + state.smoothMouseY * 0.045 * hoverMul,
        ry + shakeYaw + state.smoothMouseX * 0.085 * hoverMul,
        rz
      );

      // Exact Geometric Midpoint Compensation when centerLock > 0 (keeps tilted device 100% centered!)
      let cxComp = 0, cyComp = 0, czComp = 0;
      if (centerLock > 0.01 && !inRefillAct) {
        _projVec.set(0, 0.0585, 0).applyEuler(heroUnit.root.rotation);
        cxComp = -_projVec.x * centerLock;
        cyComp = -(_projVec.y - 0.0585) * centerLock;
        czComp = -_projVec.z * centerLock;
      }

      heroUnit.root.position.set(
        px + cxComp + handHoverX,
        py + floatY + cyComp + handHoverY + shakeArcY,
        pz + czComp + shakeArcZ
      );
    }

    if (effShadowAlpha > 0.01) {
      heroUnit.spinGroup.updateWorldMatrix(true, false);
      if (shadowMode === "floating") {
        skincareEnv.updateShadowStage(effShadowAlpha, "floating", 0.010, 0.000, 0.0, climateVis, state.climateTemp);
      } else if (shadowMode === "standing") {
        // Standing footprint long axis is local X (-0.028 .. +0.028):
        _projVec.set(-0.028, 0.004, 0).applyMatrix4(heroUnit.spinGroup.matrixWorld);
        const fx = _projVec.x, fz = _projVec.z;
        _projVec.set(0.028, 0.004, 0).applyMatrix4(heroUnit.spinGroup.matrixWorld);
        const bx = _projVec.x, bz = _projVec.z;
        const standYaw = Math.atan2(-(bz - fz), bx - fx);
        skincareEnv.updateShadowStage(effShadowAlpha, "standing", (fx + bx) * 0.5, (fz + bz) * 0.5, standYaw, climateVis, state.climateTemp);
      } else {
        // Lying footprint long axis is local Y spine (0.010 .. 0.107) — eliminates 90° crossways shadow bug 100%!
        _projVec.set(0, 0.010, 0).applyMatrix4(heroUnit.spinGroup.matrixWorld);
        const y0x = _projVec.x, y0z = _projVec.z;
        _projVec.set(0, 0.107, 0).applyMatrix4(heroUnit.spinGroup.matrixWorld);
        const y1x = _projVec.x, y1z = _projVec.z;
        const lyingYaw = Math.atan2(-(y1z - y0z), y1x - y0x);
        skincareEnv.updateShadowStage(effShadowAlpha, "lying", (y0x + y1x) * 0.5, (y0z + y1z) * 0.5, lyingYaw, 0, 0.5);
      }
    } else {
      skincareEnv.updateShadowStage(0, shadowMode, 0, 0, 0, 0, 0.5);
    }

    updateExplodedCallouts(explodeU);
    updateCmfLines();
  }

  updateMistParticles(dt, elapsed, effectiveSpraying, climateVis, state.climateTemp);
  renderer.render(scene, camera);
}
animate();
