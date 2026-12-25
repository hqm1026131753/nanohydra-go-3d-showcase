import * as THREE from "three";
import { OrbitControls } from "three/addons/controls/OrbitControls.js";
import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js";
import { OledDisplayController } from "./oled-ui.js";
import { TactileSoundEngine } from "./sound-fx.js";
import {
  createSkincareStudioEnvironment,
  HandRig3D,
  ExplodedHardwareRig,
  RefillSequenceRig,
} from "./scene-skincare.js";

if (window.__INSTALL_VFS_HOOK__) {
  window.__INSTALL_VFS_HOOK__(THREE, GLTFLoader);
}

// ============================================================================
// 0. MOBILE SHELL GEOMETRY & CAD PRELOADER
// ============================================================================
const mShell = document.getElementById("m-shell");
const preloaderEl = document.getElementById("preloader");
const preloaderCanvas = document.getElementById("preloader-canvas");
const preloaderPctEl = document.getElementById("preloader-pct");
const pctx = preloaderCanvas.getContext("2d");
let loadRatio = 0;
let preloaderDone = false;

function getShellBounds() {
  const r = mShell.getBoundingClientRect();
  return {
    left: r.left,
    top: r.top,
    width: Math.max(280, r.width || window.innerWidth),
    height: Math.max(480, r.height || window.innerHeight),
  };
}

function drawPreloader(progress, t) {
  if (preloaderDone) return;
  const W = 240, H = 240, cx = 120, cy = 120;
  pctx.clearRect(0, 0, W, H);
  pctx.strokeStyle = "rgba(250, 241, 236, 0.14)";
  pctx.lineWidth = 1;
  pctx.setLineDash([3, 5]);
  for (const r of [50, 78, 104]) {
    pctx.beginPath(); pctx.arc(cx, cy, r, 0, Math.PI * 2); pctx.stroke();
  }
  pctx.setLineDash([]);
  pctx.strokeStyle = "#e05a74";
  pctx.lineWidth = 2;
  pctx.beginPath();
  pctx.arc(cx, cy, 78, -Math.PI * 0.5, -Math.PI * 0.5 + progress * Math.PI * 2);
  pctx.stroke();

  pctx.strokeStyle = "rgba(224, 90, 116, 0.72)";
  pctx.fillStyle = "#1b1216";
  for (let k = 0; k < 4; k++) {
    const a = k * Math.PI * 0.5 + t * 0.3;
    const ax = cx + Math.cos(a) * 78, ay = cy + Math.sin(a) * 78;
    pctx.fillRect(ax - 3, ay - 3, 6, 6);
    pctx.strokeRect(ax - 3, ay - 3, 6, 6);
  }
}

// ============================================================================
// 1. THREE.JS PORTRAIT RENDERER, LIGHTING & ENVIRONMENT
// ============================================================================
const canvas = document.getElementById("webgl-canvas");
const toastEl = document.getElementById("telemetry-toast");

const initRect = getShellBounds();
const renderer = new THREE.WebGLRenderer({
  canvas,
  antialias: true,
  alpha: true,
  preserveDrawingBuffer: false,
  powerPreference: "default",
});
renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.75));
renderer.setSize(initRect.width, initRect.height);
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.05;
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFShadowMap;

const scene = new THREE.Scene();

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
  envScene.add(new THREE.Mesh(domeGeo, new THREE.MeshBasicMaterial({ vertexColors: true, side: THREE.BackSide })));

  const keyOrb = new THREE.Mesh(
    new THREE.SphereGeometry(4.2, 28, 20),
    new THREE.MeshBasicMaterial({ color: new THREE.Color(2.4, 2.25, 2.18) })
  );
  keyOrb.position.set(-4.5, 8.5, 4.5);
  envScene.add(keyOrb);

  const rimOrb = new THREE.Mesh(
    new THREE.SphereGeometry(3.6, 28, 20),
    new THREE.MeshBasicMaterial({ color: new THREE.Color(2.1, 1.85, 1.92) })
  );
  rimOrb.position.set(5.5, 4.0, -5.5);
  envScene.add(rimOrb);
  return envScene;
}

const pmrem = new THREE.PMREMGenerator(renderer);
scene.environment = pmrem.fromScene(createSoftCosmeticStudioEnv(), 0.06).texture;
scene.environmentIntensity = 0.54;

const camera = new THREE.PerspectiveCamera(28, initRect.width / initRect.height, 0.01, 8);
camera.position.set(0.0, 1.020, 0.125);

const controls = new OrbitControls(camera, canvas);
controls.enableDamping = true;
controls.dampingFactor = 0.08;
controls.target.set(0, 0.058, 0);
controls.minDistance = 0.24;
controls.maxDistance = 1.25;
controls.enablePan = false;
controls.enabled = false;
// CRITICAL FOR REAL TOUCH PHONES: OrbitControls constructor sets canvas.style.touchAction = 'none', blocking vertical page scroll!
controls.disconnect();
canvas.style.touchAction = "pan-y";

const hemiLight = new THREE.HemisphereLight(0xfffaf8, 0xd8c4bc, 0.72);
scene.add(hemiLight);

const sunKeyLight = new THREE.DirectionalLight(0xfff4ea, 2.15);
sunKeyLight.position.set(0.264, 0.463, 0.846);
sunKeyLight.castShadow = true;
sunKeyLight.shadow.mapSize.set(1024, 1024);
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

function syncShellViewport() {
  const b = getShellBounds();
  camera.aspect = b.width / b.height;
  camera.updateProjectionMatrix();
  renderer.setSize(b.width, b.height);
}
window.addEventListener("resize", syncShellViewport);
if (window.ResizeObserver) {
  new ResizeObserver(() => syncShellViewport()).observe(mShell);
}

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
  climateTemp: 1.00,
  userTouchedClimate: false,
  bpFocusModule: -1,
  refillManualU: null,
  refillAutoPlaying: false,
  freeOrbitLab: false,
  userSwipedPosters: false,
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
  toastTimer = setTimeout(() => toastEl.classList.remove("show"), 2100);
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
  },
  white: {
    label: "Ivory Oatmeal",
    anodizedColor: linColor(0.745, 0.678, 0.570),
    satinColor: linColor(0.740, 0.670, 0.560),
    sheenColor: linColor(0.96, 0.92, 0.84),
    crownColor: linColor(0.5382, 0.2738, 0.0946),
    stickerColor: linColor(0.92, 0.89, 0.83),
    chamberGlow: new THREE.Color(0xffeed6),
  },
};

// ============================================================================
// 3. SOP V3.2 MATERIALS, GLB LOADER & VOLUMETRIC MIST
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
const sandNormTex = loadGlbTex("./assets/m/sandblast_nrm_m.png?v=m5", { srgb: false, repeat: true });
const nozNormTex = loadGlbTex("./assets/m/nozzle_nrm_m.png?v=m5", { srgb: false });

const btnOCanvas = document.createElement("canvas");
btnOCanvas.width = 256; btnOCanvas.height = 256;
const bctx = btnOCanvas.getContext("2d");
bctx.fillStyle = "#000000"; bctx.fillRect(0, 0, 256, 256);
bctx.strokeStyle = "#eef3fa"; bctx.lineWidth = 7.5;
bctx.beginPath(); bctx.arc(128, 128, 54, 0, Math.PI * 2); bctx.stroke();
const btnOTex = new THREE.CanvasTexture(btnOCanvas);
btnOTex.flipY = false; btnOTex.colorSpace = THREE.SRGBColorSpace;

function createSopV32Materials(palKey) {
  const spec = SKU_SPECS[palKey];
  const midframeMat = new THREE.MeshPhysicalMaterial({
    color: spec.anodizedColor.clone(),
    metalness: 0.48,
    roughness: 0.385,
    ior: 1.46,
    specularIntensity: 0.42,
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
    color: 0xf2f6fb,
    roughness: 0.18,
    clearcoat: 0.65,
    transparent: true,
    opacity: 0.44,
    depthWrite: false,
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

  return {
    midframeMat, sideSatinMat, logoMat, crownMat, tankMat,
    stickerMat, chamberMat, podInnerMat, oledMat, btnOMat, steelMat, bezelMat, internalMat,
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
  const refs = { root, spinGroup, mats, bayLight, overlayRecords, podGroup: null, crownBtn: null, btnO: null };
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
    } else if (nm === "Side_Panel_A" || nm === "Side_Panel_B") {
      obj.material = mats.sideSatinMat;
      toOverlay.push({ mesh: obj, mat: mats.logoMat });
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
const MIST_COUNT = 650;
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
  size: 0.025,
  map: new THREE.CanvasTexture(spCan),
  transparent: true,
  opacity: 0.88,
  depthWrite: false,
  color: 0xf4f9fc,
});
const mistPoints = new THREE.Points(mistGeo, mistMat);
mistPoints.renderOrder = 20;
mistPoints.frustumCulled = false;
scene.add(mistPoints);

let spawnCursor = 0;
const _nozWorld = new THREE.Vector3();
const _nozDir = new THREE.Vector3();
const _projVec = new THREE.Vector3();

function updateMistParticles(dt, elapsed, active) {
  if (!heroUnit) return;
  heroUnit.spinGroup.updateWorldMatrix(true, false);
  _nozWorld.set(-0.0315, 0.0974, 0).applyMatrix4(heroUnit.spinGroup.matrixWorld);
  _nozDir.set(-1, 0, 0).transformDirection(heroUnit.spinGroup.matrixWorld).normalize();

  mistMat.opacity = state.handBlend > 0.25 ? 0.92 : 0.88;
  mistMat.size = state.handBlend > 0.25 ? 0.028 : 0.025;

  const mode = oled.currentMode;
  const pulseGate = mode === "clean" ? (Math.sin(elapsed * 14) > -0.25 ? 1 : 0.15) : 1;
  const jetSpeed = mode === "infuse" ? 0.34 : 0.26;
  const spread = mode === "infuse" ? 0.052 : 0.068;

  if (active) {
    const rate = Math.min(20, Math.ceil(dt * 460 * pulseGate));
    for (let k = 0; k < rate; k++) {
      const i = spawnCursor % MIST_COUNT;
      spawnCursor++;
      mistLife[i] = 0.001;
      mistPos[i * 3] = _nozWorld.x + (Math.random() - 0.5) * 0.003;
      mistPos[i * 3 + 1] = _nozWorld.y + (Math.random() - 0.5) * 0.003;
      mistPos[i * 3 + 2] = _nozWorld.z + (Math.random() - 0.5) * 0.003;
      const spd = jetSpeed + Math.random() * 0.16;
      mistVel[i * 3] = _nozDir.x * spd + (Math.random() - 0.5) * spread;
      mistVel[i * 3 + 1] = _nozDir.y * spd + (Math.random() - 0.38) * spread;
      mistVel[i * 3 + 2] = _nozDir.z * spd + (Math.random() - 0.5) * spread;
    }
  }

  let anyAlive = false;
  for (let i = 0; i < MIST_COUNT; i++) {
    if (mistLife[i] < 0) continue;
    mistLife[i] += dt;
    if (mistLife[i] > 0.92) {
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
// 4. LOAD GLB & AUXILIARY RIGS
// ============================================================================
function dismissPreloader() {
  if (preloaderEl && !preloaderEl.classList.contains("hidden")) {
    preloaderEl.classList.add("hidden");
    setTimeout(() => { preloaderDone = true; }, 550);
  }
}

// Failsafe watchdog so mobile WebViews never get trapped on preloader
setTimeout(dismissPreloader, 5500);

Promise.all([
  oled.loadModes().catch(() => null),
  new Promise((resolve, reject) => {
    new GLTFLoader().load(
      "./assets/m/nanohydra_go_m.glb?v=m8",
      resolve,
      (ev) => {
        if (ev && ev.total) {
          loadRatio = Math.min(1, ev.loaded / ev.total);
          if (preloaderPctEl) preloaderPctEl.textContent = `${String(Math.round(loadRatio * 100)).padStart(3, "0")}%`;
        }
      },
      reject
    );
  }),
]).then(([_, gltf]) => {
  loadRatio = 1;
  if (preloaderPctEl) preloaderPctEl.textContent = "100%";

  gltf.scene.traverse((obj) => {
    if (obj.isMesh && obj.name === "Mode_Button_O") {
      obj.geometry.computeBoundingBox();
      const bb = obj.geometry.boundingBox;
      const cy = (bb.min.y + bb.max.y) * 0.5, cz = (bb.min.z + bb.max.z) * 0.5;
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

  handRig = new HandRig3D(stageGroup, { mobileLite: true });
  explodedRig = new ExplodedHardwareRig(heroUnit.spinGroup, heroUnit.overlayRecords, heroUnit.mats.sideSatinMat, { mobileLite: true });
  refillRig = new RefillSequenceRig(heroUnit.spinGroup, halftoneTex, { mobileLite: true });

  syncHardwareLabels();
  syncShellViewport();

  setTimeout(() => {
    dismissPreloader();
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
    }, 1500);
  }, 100);
}).catch(() => {
  dismissPreloader();
});

// ============================================================================
// 5. HARDWARE INTERACTIONS, NAVIGATION DRAWER & SUB-WIDGETS
// ============================================================================
function selectUiMode(mode, silent = false) {
  oled.setMode(mode);
  const idx = ["hydrate", "infuse", "clean"].indexOf(mode);
  if (!silent) sfx.playModeSelect(idx);
  document.querySelectorAll("[data-ui-mode]").forEach((b) => b.classList.toggle("active", b.dataset.uiMode === mode));
  if (!silent) showTelemetry(`MODE: ${mode.toUpperCase()} · TAP [ O ] TO MIST`);
}

function setMistActive(nextActive, fromUser = true) {
  if (nextActive && state.targetPodMm > 1.5) {
    state.useSpringPod = true;
    state.podVel = -45;
    state.targetPodMm = 0;
    sfx.playPodSnapLock();
    showTelemetry("POD LOCKED -> SUPERSONIC MIST ON");
  } else if (fromUser) {
    showTelemetry(nextActive ? `MIST ON · ${oled.currentMode.toUpperCase()} 3.8μm` : "MIST STANDBY");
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
    showTelemetry("TOP KEY PRESSED -> POD POPPED +20MM");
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
    showTelemetry("SERUM POD SEATED & LOCKED");
    syncHardwareLabels();
  }
}

function syncHardwareLabels() {
  const popped = state.targetPodMm >= 2.0;
  document.querySelectorAll(".js-mist-toggle").forEach((b) => b.classList.toggle("active", state.spraying));
  document.querySelectorAll(".js-mist-text").forEach((el) => {
    el.textContent = state.spraying ? "● MISTING — TAP [ O ] TO STOP" : "TAP [ O ] TO START MIST";
  });
  document.querySelectorAll(".js-mist-short").forEach((el) => {
    el.textContent = state.spraying ? "● STOP" : "[ O ] MIST";
  });
  document.querySelectorAll(".js-latch-short").forEach((el) => {
    el.textContent = popped ? "[ ↑ ] LOCK" : "[ ↓ ] POP";
  });
}

function applySkuMode(sku) {
  state.sku = sku;
  const activeKey = sku === "white" ? "white" : "pink";
  document.body.dataset.sku = activeKey;
  document.querySelectorAll("[data-sku-btn]").forEach((b) => b.classList.toggle("active", b.dataset.skuBtn === sku));

  if (heroUnit && companionUnit) {
    const spec = SKU_SPECS[activeKey];
    heroUnit.mats.midframeMat.color.copy(spec.anodizedColor);
    heroUnit.mats.sideSatinMat.color.copy(spec.satinColor);
    heroUnit.mats.sideSatinMat.sheenColor.copy(spec.sheenColor);
    heroUnit.mats.crownMat.color.copy(spec.crownColor);
    heroUnit.mats.stickerMat.color.copy(spec.stickerColor);
    heroUnit.mats.chamberMat.emissive.copy(spec.chamberGlow);
    heroUnit.mats.podInnerMat.emissive.copy(spec.chamberGlow);
    heroUnit.bayLight.color.copy(spec.chamberGlow);
    companionUnit.root.visible = sku === "duo";
  }
  sfx.playClick(880);
}

// Navigation Drawer, Real-Phone Inertial Touch Scroll & Desktop Scroll Sync
// (Fixes iOS Safari & WeChat WKWebView ignoring vertical touch drag on position:fixed #m-shell!)
const navSheet = document.getElementById("m-nav-sheet");
function setNavOpen(open) {
  navSheet?.classList.toggle("open", open);
}
document.getElementById("btn-m-menu")?.addEventListener("click", () => setNavOpen(true));
document.getElementById("btn-m-menu-close")?.addEventListener("click", () => setNavOpen(false));
navSheet?.addEventListener("click", (e) => {
  if (e.target === navSheet) setNavOpen(false);
});

let isTouchDriving = false;
let syncingWindowScroll = false;
let touchActive = false;
let touchGesture = null;
let touchStartX = 0;
let touchStartY = 0;
let touchLastY = 0;
let touchLastT = 0;
let inertiaVelS = 0;

function getVirtualScrollSpanPx() {
  return Math.max(7200, getShellBounds().height * 14.5);
}

window.addEventListener("scroll", () => {
  if (isTouchDriving || syncingWindowScroll) return;
  const maxScroll = Math.max(1, document.documentElement.scrollHeight - window.innerHeight);
  state.targetS = THREE.MathUtils.clamp(window.scrollY / maxScroll, 0, 1);
}, { passive: true });

window.addEventListener("wheel", () => {
  if (isTouchDriving) {
    const maxScroll = Math.max(1, document.documentElement.scrollHeight - window.innerHeight);
    syncingWindowScroll = true;
    window.scrollTo(0, state.targetS * maxScroll);
    isTouchDriving = false;
    inertiaVelS = 0;
    requestAnimationFrame(() => { syncingWindowScroll = false; });
  }
}, { passive: true });

mShell.addEventListener("touchstart", (e) => {
  if (e.touches.length !== 1) {
    touchGesture = "ignore";
    return;
  }
  const tgt = e.target;
  if (
    document.body.classList.contains("video-open") ||
    navSheet?.classList.contains("open") ||
    tgt?.closest?.("input, select, textarea, video, .m-nav-sheet") ||
    (state.freeOrbitLab && tgt?.closest?.("#webgl-wrap"))
  ) {
    touchGesture = "ignore";
    return;
  }
  const t = e.touches[0];
  touchActive = true;
  touchGesture = null;
  touchStartX = t.clientX;
  touchStartY = t.clientY;
  touchLastY = t.clientY;
  touchLastT = performance.now();
  inertiaVelS = 0;
}, { passive: true });

mShell.addEventListener("touchmove", (e) => {
  if (!touchActive || touchGesture === "ignore" || e.touches.length !== 1) return;
  const t = e.touches[0];
  const dx = t.clientX - touchStartX;
  const dy = t.clientY - touchStartY;

  if (!touchGesture) {
    if (Math.abs(dx) < 6 && Math.abs(dy) < 6) return;
    if (
      Math.abs(dx) > Math.abs(dy) * 1.15 &&
      e.target?.closest?.("#m-posters-carousel, .m-finale-controls, .refill-timeline-bar, .m-cad-bar")
    ) {
      touchGesture = "ignore";
      return;
    }
    touchGesture = "v";
    isTouchDriving = true;
  }

  if (touchGesture === "v") {
    if (e.cancelable) e.preventDefault();
    const now = performance.now();
    const dtMs = Math.max(4, now - touchLastT);
    const stepPx = touchLastY - t.clientY;
    const inRefillZone = state.targetS >= 0.572 && state.targetS <= 0.748;
    const dS = (stepPx / getVirtualScrollSpanPx()) * (inRefillZone ? 0.58 : 1.0);
    state.targetS = THREE.MathUtils.clamp(state.targetS + dS, 0, 1);
    const instVelS = dS / (dtMs * 0.001);
    inertiaVelS = THREE.MathUtils.lerp(inertiaVelS, instVelS, 0.45);
    touchLastY = t.clientY;
    touchLastT = now;
  }
}, { passive: false });

function endTouchScroll() {
  if (!touchActive) return;
  touchActive = false;
  if (performance.now() - touchLastT > 90) inertiaVelS = 0;
  touchGesture = null;
}
mShell.addEventListener("touchend", endTouchScroll, { passive: true });
mShell.addEventListener("touchcancel", endTouchScroll, { passive: true });

function jumpToS(sGoal) {
  setNavOpen(false);
  state.refillAutoPlaying = false;
  state.refillManualU = null;
  inertiaVelS = 0;
  const clamped = THREE.MathUtils.clamp(sGoal, 0, 1);
  if (isTouchDriving || ("ontouchstart" in window && window.innerWidth <= 560)) {
    isTouchDriving = true;
    state.targetS = clamped;
  } else {
    const maxScroll = Math.max(1, document.documentElement.scrollHeight - window.innerHeight);
    window.scrollTo({ top: clamped * maxScroll, behavior: "smooth" });
  }
}

document.querySelectorAll("[data-jump-s]").forEach((el) => {
  el.addEventListener("click", (e) => {
    e.preventDefault();
    jumpToS(parseFloat(el.dataset.jumpS));
  });
});

document.querySelectorAll("[data-sku-btn]").forEach((b) => b.addEventListener("click", () => applySkuMode(b.dataset.skuBtn)));
document.querySelectorAll("[data-ui-mode]").forEach((b) => b.addEventListener("click", () => selectUiMode(b.dataset.uiMode)));
document.querySelectorAll(".js-mist-toggle").forEach((b) => b.addEventListener("click", () => toggleMist()));
document.querySelectorAll(".js-top-latch-btn").forEach((b) => b.addEventListener("click", () => triggerTopLatchEject()));

document.getElementById("btn-m-sfx")?.addEventListener("click", (e) => {
  const on = sfx.toggle();
  e.currentTarget.textContent = on ? "♪ SFX ON" : "✕ SFX MUTE";
});

// Video Modal
const mainCinemaVideo = document.getElementById("main-cinema-video");
function setVideoOverlay(open) {
  setNavOpen(false);
  document.body.classList.toggle("video-open", open);
  if (mainCinemaVideo) {
    if (open) mainCinemaVideo.play().catch(() => {});
    else mainCinemaVideo.pause();
  }
  sfx.playClick(open ? 960 : 720);
}
document.getElementById("hero-video-wrapper")?.addEventListener("click", () => setVideoOverlay(true));
document.getElementById("btn-m-film")?.addEventListener("click", () => setVideoOverlay(true));
document.getElementById("btn-open-reel-bottom")?.addEventListener("click", () => setVideoOverlay(true));
document.getElementById("btn-video-close")?.addEventListener("click", () => setVideoOverlay(false));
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

// Act 4 Climate Curve & Slider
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
  if (spectralDepthVal) spectralDepthVal.textContent = "3.8μm · 99.4% ACTIVE";
}

function drawClimateStabilityCurve(tempNorm, time) {
  if (!curveCtx) return;
  const W = 320, H = 46;
  curveCtx.clearRect(0, 0, W, H);

  curveCtx.strokeStyle = "rgba(255,255,255,0.14)";
  curveCtx.setLineDash([2, 4]);
  curveCtx.beginPath();
  curveCtx.moveTo(0, H * 0.42); curveCtx.lineTo(W, H * 0.42);
  curveCtx.stroke();
  curveCtx.setLineDash([]);

  curveCtx.strokeStyle = "rgba(255,255,255,0.20)";
  curveCtx.lineWidth = 1.2;
  curveCtx.beginPath();
  for (let x = 0; x <= W; x += 6) {
    const u = x / W;
    const y = H * 0.40 + Math.pow(Math.abs(u - 0.5) * 1.85, 2.2) * 26;
    if (x === 0) curveCtx.moveTo(x, y); else curveCtx.lineTo(x, y);
  }
  curveCtx.stroke();

  const grad = curveCtx.createLinearGradient(0, 0, W, 0);
  grad.addColorStop(0, "#4ce6ff");
  grad.addColorStop(0.5, "#f5efe8");
  grad.addColorStop(1, "#ff7e42");
  curveCtx.strokeStyle = grad;
  curveCtx.lineWidth = 2.4;
  curveCtx.beginPath();
  for (let x = 0; x <= W; x += 4) {
    const u = x / W;
    const y = H * 0.36 + Math.sin(u * 12 - time * 3.0) * 1.1;
    if (x === 0) curveCtx.moveTo(x, y); else curveCtx.lineTo(x, y);
  }
  curveCtx.stroke();

  const mx = 10 + tempNorm * (W - 20);
  const my = H * 0.36 + Math.sin(tempNorm * 12 - time * 3.0) * 1.1;
  curveCtx.fillStyle = tempNorm > 0.6 ? "#ff8246" : tempNorm < 0.35 ? "#4ce6ff" : "#ffffff";
  curveCtx.beginPath(); curveCtx.arc(mx, my, 4.5, 0, Math.PI * 2); curveCtx.fill();
}

spectralSlider?.addEventListener("input", (e) => {
  state.userTouchedClimate = true;
  const v = parseFloat(e.target.value) / 100;
  state.climateTemp = v;
  syncClimateReadouts(v);
});

// Act 5 CAD Layer Focus Pills
document.querySelectorAll("[data-bp-focus]").forEach((btn) => {
  btn.addEventListener("click", () => {
    const v = parseInt(btn.dataset.bpFocus, 10);
    state.bpFocusModule = Number.isNaN(v) ? -1 : v;
    document.querySelectorAll("[data-bp-focus]").forEach((b) => {
      b.classList.toggle("active", parseInt(b.dataset.bpFocus, 10) === state.bpFocusModule);
    });
    sfx.playClick(920);
  });
});

// Act 6 Refill Stepper & Replay
const REFILL_STEP_CAPTIONS = [
  "01 · Front View: Flush 2.5D optical-black OLED display, concave [ O ] mist switch & 316L nozzle.",
  "02 · Rear View: Smoothly rotates to reveal the top metal push-latch and translucent serum pod.",
  "03 · Pod Pop-Up: Press top key (-1.6mm) — the serum pod springs out (+20mm) and uncaps.",
  "04 · Add Solvent: Drip pure hyaluronic essence or hydrosol cleanly along the curved pod wall.",
  "05 · Golden 3/4 Mist: Snap pod flush into the body and spray an ultra-fine 3.8μm veil.",
  "05 · Golden 3/4 Mist: Snap pod flush into the body and spray an ultra-fine 3.8μm veil.",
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
  showTelemetry("REPLAYING: POP POD -> DRIP SOLVENT -> MIST");
});

// Act 8 Poster Carousel Tabs & Touch Sync
const postersCarousel = document.getElementById("m-posters-carousel");
const posterTabBtns = Array.from(document.querySelectorAll("[data-poster-idx]"));

function scrollPosterTo(idx) {
  if (!postersCarousel) return;
  const card = postersCarousel.children[idx];
  if (card) {
    postersCarousel.scrollTo({ left: card.offsetLeft - 16, behavior: "smooth" });
  }
  posterTabBtns.forEach((b, k) => b.classList.toggle("active", k === idx));
}

posterTabBtns.forEach((btn) => {
  btn.addEventListener("click", () => {
    state.userSwipedPosters = true;
    scrollPosterTo(parseInt(btn.dataset.posterIdx, 10));
    sfx.playClick(900);
  });
});

postersCarousel?.addEventListener("touchstart", () => { state.userSwipedPosters = true; }, { passive: true });
postersCarousel?.addEventListener("scroll", () => {
  if (!postersCarousel) return;
  const w = Math.max(1, postersCarousel.clientWidth);
  const idx = Math.min(2, Math.max(0, Math.round(postersCarousel.scrollLeft / w)));
  posterTabBtns.forEach((b, k) => b.classList.toggle("active", k === idx));
}, { passive: true });

// Act 9 Free 360° Orbit Toggle
document.getElementById("btn-toggle-orbit")?.addEventListener("click", (e) => {
  state.freeOrbitLab = !state.freeOrbitLab;
  e.currentTarget.classList.toggle("active", state.freeOrbitLab);
  if (state.freeOrbitLab) {
    controls.connect(canvas);
    controls.enabled = true;
    canvas.style.touchAction = "none";
    showTelemetry("360° ORBIT UNLOCKED · DRAG MODEL");
  } else {
    controls.enabled = false;
    controls.disconnect();
    canvas.style.touchAction = "pan-y";
  }
});

// Container-Relative Raycasting (Tap OLED / [O] Key / Top Key directly on 3D Model!)
const raycaster = new THREE.Raycaster();
const pointer = new THREE.Vector2(-9, -9);
let downPos = { x: 0, y: 0 };

function updatePointerFromEvent(clientX, clientY) {
  const b = getShellBounds();
  const nx = (clientX - b.left) / b.width;
  const ny = (clientY - b.top) / b.height;
  if (nx >= 0 && nx <= 1 && ny >= 0 && ny <= 1) {
    state.mouseX = nx * 2 - 1;
    state.mouseY = ny * 2 - 1;
    pointer.set(state.mouseX, -state.mouseY);
    return true;
  }
  return false;
}

window.addEventListener("pointermove", (e) => {
  updatePointerFromEvent(e.clientX, e.clientY);
}, { passive: true });

canvas.addEventListener("pointerdown", (e) => {
  downPos = { x: e.clientX, y: e.clientY };
  updatePointerFromEvent(e.clientX, e.clientY);
});

canvas.addEventListener("pointerup", (e) => {
  if (Math.hypot(e.clientX - downPos.x, e.clientY - downPos.y) > 8) return;
  if (!updatePointerFromEvent(e.clientX, e.clientY)) return;
  if (state.s >= 0.808 && state.s < 0.888) return;

  raycaster.setFromCamera(pointer, camera);
  const hits = raycaster.intersectObjects(clickableMeshes, false);
  if (hits.length > 0) {
    const act = hits[0].object.userData.action;
    if (act === "select-mode") selectUiMode(oled.cycleMode());
    else if (act === "toggle-mist") toggleMist();
    else if (act === "top-latch" || act === "pod") triggerTopLatchEject();
  }
});

// ============================================================================
// 6. NINE-ACT PORTRAIT TIMELINE KEYFRAMES & STAGE CHOREOGRAPHY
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

// Portrait-Calibrated Keyframes (Matched 1:1 to Native 9:19.5 Cycles Renders & Oryzo Mobile Proportions!):
// [s, fov, camX, camY, camZ, tgtX, tgtY, tgtZ, posX, posY, posZ, rotX, rotY, rotZ, shadowVis, centerLock, climateVis]
const MOBILE_TIMELINE_KEYS = [
  // ACT 01 [0.000..0.072]: Pulled-Back 1.02m Portrait Luxury Makeup Vanity (~22.5% Product Scale, All Cosmetics Visible!)
  [0.000, 28.0,  0.000, 1.020, 0.125,  0.000, 0.010, 0.008,   0.0020, 0.0152, 0.010,  -1.36, 0.58, -0.28,  1.0, 0.0, 0.0],
  [0.055, 31.0,  0.000, 0.580, 0.240,  0.000, 0.032, 0.004,   0.0010, 0.0120, 0.005,  -0.68, 1.65, -0.32,  0.0, 0.5, 0.0],

  // ACT 02 [0.092..0.212]: Solo Spotlight -> 360° Spin -> Natural Telephoto 30.5° Portrait Hand Framing (Zero Wrist Stretch, 100% Pinhole Lock at cam=(0, 0.044, 0.50)!)
  [0.096, 31.5,  0.000, 0.0585, 0.48,  0.000, 0.0620, 0.000,  0.0000, 0.0020, 0.000,   0.07411, 2.72651, -0.36424,  0.0, 1.0, 0.0],
  [0.148, 30.5,  0.000, 0.0440, 0.50,  0.005, 0.0760, 0.000, -0.0040, 0.0020, 0.000,   0.07411, 2.72651, -0.36424,  0.0, 1.0, 0.0],
  [0.204, 30.5,  0.000, 0.0440, 0.50,  0.005, 0.0760, 0.000, -0.0040, 0.0020, 0.000,   0.07411, 2.72651, -0.36424,  0.0, 1.0, 0.0],

  // ACT 03 [0.226..0.376]: Compact Pocket-Scale Inside Reticle (Zero Text Occlusion!) -> Expands Full-Screen into Act 4 Vanity!
  [0.226, 34.0, -0.660, 0.0740, 0.22,  0.000, 0.0460, 0.000,  0.0000, 0.0120, 0.000,   0.18, 0.44, -0.36,  0.0, 1.0, 0.0],
  [0.264, 34.0, -0.620, 0.0720, 0.28,  0.000, 0.0460, 0.000,  0.0000, 0.0120, 0.000,   0.14, 0.52, -0.28,  0.0, 1.0, 0.0],
  [0.374, 32.0, -0.460, 0.1550, 0.79,  0.000, 0.0560, 0.000,  0.0000, 0.0030, 0.008,   0.01, 0.28,  0.00,  1.0, 0.0, 0.0],

  // ACT 04 [0.380..0.490]: Wide Portrait Vanity Room (~21% Product Scale -> Full Mirror, Cosmetics, Winter Ice & Summer Sunbeams!)
  [0.382, 32.0, -0.460, 0.1550, 0.79,  0.000, 0.0560, 0.000,  0.0000, 0.0030, 0.008,   0.01, 0.28,  0.00,  1.0, 0.0, 0.0],
  [0.408, 32.0, -0.460, 0.1550, 0.79,  0.000, 0.0560, 0.000,  0.0000, 0.0030, 0.008,   0.01, 0.28,  0.00,  1.0, 0.0, 0.0],
  [0.436, 32.0, -0.460, 0.1550, 0.79,  0.000, 0.0560, 0.000,  0.0000, 0.0030, 0.008,   0.01, 0.28,  0.00,  1.0, 0.0, 1.0],
  [0.484, 32.0, -0.460, 0.1550, 0.79,  0.000, 0.0560, 0.000,  0.0000, 0.0030, 0.008,   0.01, 0.28,  0.00,  1.0, 0.0, 1.0],

  // ACT 05 [0.496..0.572]: Upright Desktop-Style Parts + Steep 49° Elevated Isometric Camera -> Pure Coaxial Top-Left to Bottom-Right Portrait Explosion!
  [0.504, 32.0,  0.000, 1.2360, 1.024,  0.000, 0.0585, 0.000, -0.0080, 0.0100, 0.000,   0.00000, 0.45400,  0.00000,  0.0, 1.0, 0.0],
  [0.566, 32.0,  0.000, 1.2360, 1.024,  0.000, 0.0585, 0.000, -0.0080, 0.0100, 0.000,   0.00000, 0.48200,  0.00000,  0.0, 1.0, 0.0],

  // ACT 06 [0.580..0.742]: Expanded Unhurried Skincare Formulation Atelier + Top Pop + Conforming Drip + Golden 3/4 Mist
  [0.584, 29.0, -0.440, 0.0900, 0.26,  0.000, 0.0720, 0.000,  0.0040, 0.0140, 0.000,   0.02, 0.18,  0.00,  0.8, 0.0, 0.0],
  [0.740, 29.0, -0.440, 0.0900, 0.26,  0.000, 0.0720, 0.000,  0.0040, 0.0140, 0.000,   0.02, 0.18,  0.00,  0.8, 0.0, 0.0],

  // ACT 07 [0.752..0.804]: 45° Skincare Vanity Return (Matched 1:1 to Native 9:19.5 Portrait Render!)
  [0.758, 28.0, -0.140, 0.6400, 0.54,  0.000, 0.0120, 0.008,  0.0020, 0.0152, 0.010,  -1.36, 0.62, -0.28,  1.0, 0.0, 0.0],
  [0.800, 28.0, -0.140, 0.6400, 0.54,  0.000, 0.0120, 0.008,  0.0020, 0.0152, 0.010,  -1.36, 0.65, -0.28,  1.0, 0.0, 0.0],

  // ACT 08 [0.816..0.884]: Three Bespoke Campaign Posters
  [0.822, 34.0,  0.000, 0.0585, 0.58,  0.000, 0.0585, 0.000,  0.0000, 0.0000, 0.000,   0.08, 0.42, -0.24,  0.0, 1.0, 0.0],

  // ACT 09 [0.890..1.000]: Pinned 3D Interactive Lab -> Rises Cleanly as Reviews, Editions & Spec Bento Scroll Up!
  [0.896, 35.0,  0.000, 0.0585, 0.56,  0.000, 0.0480, 0.000,  0.0000, 0.0120, 0.000,   0.14, 0.46, -0.32,  0.0, 1.0, 0.0],
  [0.950, 35.0,  0.000, 0.0585, 0.56,  0.000, 0.0480, 0.000,  0.0000, 0.0160, 0.000,   0.14, 1.18, -0.28,  0.0, 1.0, 0.0],
  [0.972, 35.0,  0.000, 0.0585, 0.56,  0.000, 0.0480, 0.000,  0.0000, 0.3400, 0.000,   0.14, 1.32, -0.26,  0.0, 1.0, 0.0],
  [1.000, 35.0,  0.000, 0.0585, 0.56,  0.000, 0.0480, 0.000,  0.0000, 0.3800, 0.000,   0.14, 1.38, -0.26,  0.0, 1.0, 0.0],
];

function sampleTimeline(s) {
  if (s <= MOBILE_TIMELINE_KEYS[0][0]) return MOBILE_TIMELINE_KEYS[0].slice(1);
  const last = MOBILE_TIMELINE_KEYS[MOBILE_TIMELINE_KEYS.length - 1];
  if (s >= last[0]) return last.slice(1);
  for (let i = 0; i < MOBILE_TIMELINE_KEYS.length - 1; i++) {
    const k0 = MOBILE_TIMELINE_KEYS[i], k1 = MOBILE_TIMELINE_KEYS[i + 1];
    if (s >= k0[0] && s <= k1[0]) {
      const u = smoothStepRange(s, k0[0], k1[0]);
      const out = [];
      for (let c = 1; c < k0.length; c++) out.push(THREE.MathUtils.lerp(k0[c], k1[c], u));
      return out;
    }
  }
  return last.slice(1);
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
  const px = (state.smoothMouseX * -6).toFixed(1);
  const py = (state.smoothMouseY * -5).toFixed(1);

  const a1 = 1 - smoothStepRange(s, 0.018, 0.084);
  if (ENV_PLATES.act1) {
    ENV_PLATES.act1.style.opacity = `${a1}`;
    if (a1 > 0.005) {
      const sc = 1.01 + (1 - a1) * 0.07;
      ENV_PLATES.act1.style.transform = `translate3d(${px}px, ${py}px, 0) scale(${sc.toFixed(3)})`;
      ENV_PLATES.act1.style.filter = `blur(${((1 - a1) * 8).toFixed(1)}px)`;
    }
  }

  const a4Base = smoothStepRange(s, 0.356, 0.374) * (1 - smoothStepRange(s, 0.484, 0.498));
  const a4Day = a4Base * (1 - climateVis);
  const a4Hot = a4Base * climateVis * tempNorm;
  const a4Cold = a4Base * climateVis * (1 - tempNorm);

  if (ENV_PLATES.act4Day) {
    ENV_PLATES.act4Day.style.opacity = `${a4Day}`;
    if (a4Base > 0.005) ENV_PLATES.act4Day.style.transform = `translate3d(${px}px, ${py}px, 0) scale(1.02)`;
  }
  if (ENV_PLATES.act4Hot) {
    ENV_PLATES.act4Hot.style.opacity = `${a4Hot}`;
    if (a4Hot > 0.005) ENV_PLATES.act4Hot.style.transform = `translate3d(${px}px, ${py}px, 0) scale(1.02)`;
  }
  if (ENV_PLATES.act4Cold) {
    ENV_PLATES.act4Cold.style.opacity = `${a4Cold}`;
    if (a4Cold > 0.005) ENV_PLATES.act4Cold.style.transform = `translate3d(${px}px, ${py}px, 0) scale(1.02)`;
  }

  const a6 = smoothStepRange(s, 0.572, 0.586) * (1 - smoothStepRange(s, 0.740, 0.754));
  if (ENV_PLATES.act6) {
    ENV_PLATES.act6.style.opacity = `${a6}`;
    if (a6 > 0.005) ENV_PLATES.act6.style.transform = `translate3d(${px}px, ${py}px, 0) scale(1.02)`;
  }

  const a7 = smoothStepRange(s, 0.748, 0.760) * (1 - smoothStepRange(s, 0.800, 0.814));
  if (ENV_PLATES.act7) {
    ENV_PLATES.act7.style.opacity = `${a7}`;
    if (a7 > 0.005) ENV_PLATES.act7.style.transform = `translate3d(${px}px, ${py}px, 0) scale(1.02)`;
  }
}

const featSlides = Array.from(document.querySelectorAll("[data-f-slide]"));

function updateFeaturesChoreography(s, elapsed) {
  const sheet = document.getElementById("features-sheet");
  const enterU = smoothStepRange(s, 0.366, 0.384);
  const exitU = 1 - smoothStepRange(s, 0.482, 0.496);
  const vis = enterU * exitU;
  if (sheet) {
    sheet.style.opacity = `${vis}`;
    sheet.style.transform = `translateY(${(1 - vis) * 28}px)`;
  }

  const fPos = smoothStepRange(s, 0.418, 0.446);
  const fTopPill = document.getElementById("features-top-pill");
  const fPillIcon = document.getElementById("features-pill-icon");
  const fPillText = document.getElementById("features-pill-text");
  if (fTopPill) fTopPill.style.opacity = `${vis}`;
  if (fPillIcon && fPillText) {
    if (fPos < 0.5) {
      fPillIcon.textContent = "◎";
      fPillText.textContent = "ZERO-DROPLET 3.8μm ATOMIZATION";
    } else {
      fPillIcon.textContent = state.climateTemp >= 0.5 ? "☀" : "❄";
      fPillText.textContent = "−10°C WINTER TO +45°C SUMMER LOCK";
    }
  }
  for (let k = 0; k < 2; k++) {
    const delta = k - fPos;
    const absD = Math.abs(delta);
    const alpha = Math.max(0, 1 - absD * 1.45);
    const sl = featSlides[k];
    if (sl) {
      sl.style.opacity = `${alpha}`;
      sl.style.transform = `translateY(${delta * 20}px)`;
      sl.style.pointerEvents = absD < 0.4 ? "auto" : "none";
    }
  }

  if (!state.userTouchedClimate) {
    const sweep = smoothStepRange(s, 0.436, 0.482);
    state.climateTemp = THREE.MathUtils.lerp(1.00, 0.00, sweep);
    if (spectralSlider) spectralSlider.value = String(Math.round(state.climateTemp * 100));
    syncClimateReadouts(state.climateTemp);
  }
  if (fPos > 0.12) {
    drawClimateStabilityCurve(state.climateTemp, elapsed);
  }
}

function updateStageDom(s, elapsed) {
  document.body.classList.toggle("past-hero", s > 0.055);
  const fill = document.getElementById("m-scroll-fill");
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

  // Disable free orbit automatically if user scrolls out of Act 9
  if (activeKey !== "finale" && state.freeOrbitLab) {
    state.freeOrbitLab = false;
    controls.enabled = false;
    controls.disconnect();
    canvas.style.touchAction = "pan-y";
    document.getElementById("btn-toggle-orbit")?.classList.remove("active");
  }

  let theme = "dark";
  if (activeKey === "hero" || activeKey === "vanityReturn") theme = "vanity";
  else if (activeKey === "ai") theme = "void";
  else if (activeKey === "blueprint") theme = "cadwhite";
  else if (activeKey === "refill") theme = "refill";
  else if (activeKey === "posters" && s >= 0.812) theme = "pearl";
  document.body.dataset.theme = theme;
  document.body.classList.toggle("in-finale-stage", activeKey === "finale");

  // Act 1 Exit
  if (activeKey === "hero") {
    const hw = document.getElementById("hero-wordmark-wrap");
    const u = smoothStepRange(s, 0.016, 0.072);
    if (hw) {
      hw.style.opacity = `${1 - u}`;
      hw.style.transform = `translateY(${-u * 24}px)`;
    }
  }

  // Act 2 Hand Composite Blend
  const handIn = smoothStepRange(s, 0.128, 0.156);
  const handOut = 1 - smoothStepRange(s, 0.196, 0.214);
  state.handBlend = activeKey === "ai" ? handIn * handOut : 0;

  const isAiB = activeKey === "ai" && s >= 0.142;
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

  // Act 3 Oryzo-Style Zero-Occlusion Portrait Stack -> Expands Full-Screen into Act 4!
  if (activeKey === "portable") {
    const sb = getShellBounds();
    const zoomIn = smoothStepRange(s, 0.226, 0.264);
    const galEnter = smoothStepRange(s, 0.266, 0.282);
    const portalExpand = smoothStepRange(s, 0.344, 0.372);
    const portalFadeOut = 1 - smoothStepRange(s, 0.364, 0.384);

    const dBox = document.getElementById("portable-dashed-box");
    const ret = document.getElementById("portable-reticle");
    const innerClip = document.getElementById("magnifier-inner-clip");
    const zoomTrack = document.getElementById("filmstrip-zoom-track");
    const bridgeBanner = document.getElementById("bridge-card-banner");
    const pCopy = document.getElementById("portable-copy");
    const pBottomStory = document.getElementById("portable-bottom-story");
    const pZoomWord = document.getElementById("portable-sub-zoom");
    const pPrompt = document.getElementById("portable-scroll-prompt");
    const dot = document.getElementById("cad-orbit-dot");

    const basePortalW = Math.min(340, sb.width * 0.84);
    const basePortalH = Math.min(480, sb.height * 0.54);
    const curW = THREE.MathUtils.lerp(THREE.MathUtils.lerp(256, basePortalW, galEnter), sb.width, portalExpand);
    const curH = THREE.MathUtils.lerp(THREE.MathUtils.lerp(256, basePortalH, galEnter), sb.height, portalExpand);
    const curPad = THREE.MathUtils.lerp(5, 0, portalExpand);
    const curRad = THREE.MathUtils.lerp(16, 0, portalExpand);
    const curTopPct = THREE.MathUtils.lerp(THREE.MathUtils.lerp(45.5, 49.0, galEnter), 50.0, portalExpand);

    if (dBox) {
      dBox.style.width = `${curW.toFixed(1)}px`;
      dBox.style.height = `${curH.toFixed(1)}px`;
      dBox.style.padding = `${curPad.toFixed(1)}px`;
      dBox.style.borderRadius = `${curRad.toFixed(1)}px`;
      dBox.style.top = `${curTopPct.toFixed(2)}%`;
      dBox.style.borderColor = `rgba(250, 241, 236, ${(0.52 * (1 - portalExpand)).toFixed(2)})`;
      dBox.style.opacity = `${portalFadeOut}`;
    }
    if (ret) ret.style.opacity = `${1 - galEnter}`;
    if (dot) dot.style.transform = `rotate(${elapsed * 42}deg)`;
    if (innerClip) {
      innerClip.style.opacity = `${galEnter}`;
      innerClip.style.borderRadius = `${Math.max(0, curRad - 4).toFixed(1)}px`;
    }
    if (pCopy) pCopy.style.opacity = `${1 - portalExpand}`;
    if (pBottomStory) {
      const storyAlpha = 1 - galEnter;
      pBottomStory.style.opacity = `${storyAlpha}`;
      pBottomStory.style.transform = `translateY(${(galEnter * 18).toFixed(1)}px)`;
    }
    if (pZoomWord) {
      const wScale = 0.90 + zoomIn * 0.10;
      pZoomWord.style.transform = `scale(${wScale.toFixed(3)})`;
    }
    if (pPrompt) pPrompt.style.opacity = `${0.85 * (1 - portalExpand)}`;
    if (bridgeBanner) bridgeBanner.style.opacity = `${Math.max(0, 1 - portalExpand * 1.6)}`;

    if (galEnter > 0.02 && zoomTrack) {
      const cardW = Math.max(240, curW - curPad * 2);
      const cards = zoomTrack.children;
      for (let i = 0; i < cards.length; i++) {
        cards[i].style.width = `${cardW.toFixed(1)}px`;
      }
      const stripU = smoothStepRange(s, 0.280, 0.344);
      const steps = cards.length - 1;
      zoomTrack.style.transform = `translateX(${(-stripU * steps * cardW).toFixed(1)}px)`;
    }
  }

  // Act 4 Features
  if (activeKey === "features") {
    updateFeaturesChoreography(s, elapsed);
  }

  // Act 8 Scroll-Synced Poster Progression (unless user manually swiped)
  if (activeKey === "posters") {
    if (!state.userSwipedPosters && postersCarousel) {
      const pU = smoothStepRange(s, 0.818, 0.878);
      const targetIdx = pU < 0.34 ? 0 : pU < 0.68 ? 1 : 2;
      const curCard = postersCarousel.children[targetIdx];
      if (curCard) {
        const goalLeft = curCard.offsetLeft - 16;
        if (Math.abs(postersCarousel.scrollLeft - goalLeft) > 24) {
          postersCarousel.scrollTo({ left: goalLeft, behavior: "smooth" });
        }
      }
    }
  } else {
    state.userSwipedPosters = false;
  }

  // Act 9 Finale Sheet Scroll
  if (activeKey === "finale") {
    const flow = document.getElementById("finale-flow");
    const pinCtrl = document.getElementById("finale-pinned-controls");
    const sb = getShellBounds();
    if (flow) {
      const sheetU = smoothStepRange(s, 0.906, 0.998);
      const maxSheet = Math.max(0, flow.scrollHeight - sb.height);
      flow.style.transform = `translateY(${-sheetU * maxSheet}px)`;
    }
    if (pinCtrl) {
      pinCtrl.classList.toggle("is-hidden", s > 0.954);
    }
  }
}

// ============================================================================
// 7. MAIN 60–120 FPS RENDER LOOP
// ============================================================================
const clock = new THREE.Clock();
let refillAutoMistActive = false;

function animate() {
  requestAnimationFrame(animate);
  const dt = Math.min(0.05, clock.getDelta());
  const elapsed = clock.elapsedTime;

  drawPreloader(loadRatio, elapsed);

  state.smoothMouseX = THREE.MathUtils.lerp(state.smoothMouseX, state.mouseX, Math.min(1, dt * 7.0));
  state.smoothMouseY = THREE.MathUtils.lerp(state.smoothMouseY, state.mouseY, Math.min(1, dt * 7.0));

  if (isTouchDriving) {
    if (!touchActive && Math.abs(inertiaVelS) > 0.0004) {
      state.targetS = THREE.MathUtils.clamp(state.targetS + inertiaVelS * dt, 0, 1);
      inertiaVelS *= Math.exp(-4.2 * dt);
      if (state.targetS <= 0.0001 || state.targetS >= 0.9999) inertiaVelS = 0;
    } else if (!touchActive) {
      inertiaVelS = 0;
    }
  } else {
    const maxScroll = Math.max(1, document.documentElement.scrollHeight - window.innerHeight);
    state.targetS = THREE.MathUtils.clamp(window.scrollY / maxScroll, 0, 1);
  }
  const sDamp = (state.s >= 0.570 && state.s <= 0.750) ? 4.4 : 8.5;
  state.s = THREE.MathUtils.lerp(state.s, state.targetS, Math.min(1, dt * sDamp));

  updateStageDom(state.s, elapsed);

  let [fov, cx, cy, cz, tx, ty, tz, px, py, pz, rx, ry, rz, shadowVis, centerLock, climateVis] = sampleTimeline(state.s);

  updateCyclesBackdropPlates(state.s, climateVis, state.climateTemp);

  // Act 2 360° Spin & Real Hand PNG Composite
  let act2SpinAngle = 0;
  if (state.s >= 0.112 && state.s < 0.215) {
    const spinU = smoothStepRange(state.s, 0.114, 0.144);
    act2SpinAngle = spinU * Math.PI * 2.0;
  }
  const handHoverX = state.handBlend * state.smoothMouseX * 0.0055;
  const handHoverY = state.handBlend * (-state.smoothMouseY * 0.0045);
  if (handRig) {
    handRig.update(state.handBlend, handHoverX, handHoverY);
  }

  // Act 5 CAD Explosion + Zoom-on-Module Focus
  const explodeU = smoothStepRange(state.s, 0.494, 0.514) * (1 - smoothStepRange(state.s, 0.560, 0.576));
  if (explodeU > 0.01 && state.bpFocusModule >= 0) {
    cy = THREE.MathUtils.lerp(cy, 0.96, explodeU);
    cz = THREE.MathUtils.lerp(cz, 0.80, explodeU);
  }

  // Act 6 Refill Choreography (Unhurried, Damped Pacing for Portrait Center Window!)
  const inRefillAct = state.s >= 0.575 && state.s < 0.748;
  let refillOverrideSpray = false;

  if (inRefillAct && refillRig) {
    const targetRefillU = THREE.MathUtils.clamp((state.s - 0.580) / 0.158, 0, 1);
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

    const toRear = smoothStepRange(refillU, 0.10, 0.22);
    const backToGolden3Q = smoothStepRange(refillU, 0.80, 0.90);
    const rearWeight = toRear * (1 - backToGolden3Q);

    const frontOrGoldenRy = THREE.MathUtils.lerp(0.16, 0.18, backToGolden3Q);
    ry = THREE.MathUtils.lerp(frontOrGoldenRy, 2.74, rearWeight);
    rx = THREE.MathUtils.lerp(THREE.MathUtils.lerp(0.02, -0.14, backToGolden3Q), 0.06, rearWeight);
    rz = THREE.MathUtils.lerp(0.0, -0.34, backToGolden3Q * (1 - rearWeight));

    const focusPod = smoothStepRange(refillU, 0.21, 0.34) * (1 - smoothStepRange(refillU, 0.78, 0.86));
    fov = THREE.MathUtils.lerp(31.0, 32.0, focusPod);
    cy = THREE.MathUtils.lerp(THREE.MathUtils.lerp(0.090, 0.082, backToGolden3Q), 0.128, focusPod);
    ty = THREE.MathUtils.lerp(THREE.MathUtils.lerp(0.068, 0.056, backToGolden3Q), 0.114, focusPod);
    tx = THREE.MathUtils.lerp(0.004, 0.000, backToGolden3Q);
    cx = THREE.MathUtils.lerp(THREE.MathUtils.lerp(-0.44, -0.28, backToGolden3Q), -0.62, focusPod);
    cz = THREE.MathUtils.lerp(THREE.MathUtils.lerp(0.28, 0.50, backToGolden3Q), 0.40, focusPod);
    px = 0.004;
    py = THREE.MathUtils.lerp(THREE.MathUtils.lerp(0.014, 0.004, backToGolden3Q), 0.002, focusPod);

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

  scene.environmentIntensity = THREE.MathUtils.lerp(
    THREE.MathUtils.lerp(0.54, 0.42, state.handBlend),
    0.22,
    climateVis
  );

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

  const keyX = THREE.MathUtils.lerp(THREE.MathUtils.lerp(0.264, -0.22, state.handBlend), -0.42, climateVis);
  const keyY = THREE.MathUtils.lerp(0.463, 0.38, climateVis);
  const keyZ = THREE.MathUtils.lerp(0.846, 0.52, climateVis);
  sunKeyLight.position.set(keyX, keyY, keyZ);

  chamferFillLight.position.set(
    THREE.MathUtils.lerp(-0.38, -0.52, climateVis),
    THREE.MathUtils.lerp(0.32, 0.28, climateVis),
    THREE.MathUtils.lerp(0.42, -0.10, climateVis)
  );
  rimGlowLight.position.set(
    THREE.MathUtils.lerp(0.24, -0.55, climateVis),
    THREE.MathUtils.lerp(0.30, 0.42, climateVis),
    THREE.MathUtils.lerp(-0.52, -0.22, climateVis)
  );

  const clmKeyR = THREE.MathUtils.lerp(0.56, 1.00, state.climateTemp);
  const clmKeyG = THREE.MathUtils.lerp(0.84, 0.62, state.climateTemp);
  const clmKeyB = THREE.MathUtils.lerp(1.00, 0.28, state.climateTemp);
  sunKeyLight.color.setRGB(
    THREE.MathUtils.lerp(1.00, clmKeyR, climateVis),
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

  if (Math.abs(camera.fov - fov) > 0.02) {
    camera.fov = fov;
    camera.updateProjectionMatrix();
  }

  if (!state.freeOrbitLab) {
    const parScale = shadowVis > 0.5 ? 0.003 : 0.008;
    camera.position.set(cx + state.smoothMouseX * parScale, cy - state.smoothMouseY * (parScale * 0.7), cz);
    controls.target.set(tx, ty, tz);
    camera.lookAt(controls.target);
  } else {
    controls.update();
  }

  if (heroUnit) {
    const inAct3Gallery = state.s >= 0.274 && state.s < 0.364;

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

    if (state.sku === "duo" && state.s > 0.888) {
      heroUnit.root.visible = true;
      heroUnit.root.scale.setScalar(1);
      heroUnit.root.position.set(-0.028, py + floatY, -0.020);
      heroUnit.root.rotation.set(0.06, 0.42, -0.18);
      companionUnit.root.visible = true;
      companionUnit.root.position.set(0.030, py - floatY + 0.004, 0.022);
      companionUnit.root.rotation.set(0.04, 2.75, 0.14);
    } else {
      if (companionUnit) companionUnit.root.visible = false;
      heroUnit.root.visible = !inAct3Gallery;
      heroUnit.root.scale.setScalar(1);

      const freeHoverMul = shadowVis > 0.5 ? 0.12 : 0.8;
      const hoverMul = THREE.MathUtils.lerp(freeHoverMul, 0.12, state.handBlend);
      heroUnit.root.rotation.set(
        rx + state.smoothMouseY * 0.035 * hoverMul,
        ry + state.smoothMouseX * 0.065 * hoverMul,
        rz
      );

      let cxComp = 0, cyComp = 0, czComp = 0;
      if (centerLock > 0.01 && !inRefillAct) {
        _projVec.set(0, 0.0585, 0).applyEuler(heroUnit.root.rotation);
        cxComp = -_projVec.x * centerLock;
        cyComp = -(_projVec.y - 0.0585) * centerLock;
        czComp = -_projVec.z * centerLock;
      }

      heroUnit.root.position.set(px + cxComp + handHoverX, py + floatY + cyComp + handHoverY, pz + czComp);
    }

    if (effShadowAlpha > 0.01) {
      heroUnit.spinGroup.updateWorldMatrix(true, false);
      if (shadowMode === "floating") {
        skincareEnv.updateShadowStage(effShadowAlpha, "floating", 0.004, 0.000, 0.0, climateVis, state.climateTemp);
      } else if (shadowMode === "standing") {
        _projVec.set(-0.028, 0.004, 0).applyMatrix4(heroUnit.spinGroup.matrixWorld);
        const fx = _projVec.x, fz = _projVec.z;
        _projVec.set(0.028, 0.004, 0).applyMatrix4(heroUnit.spinGroup.matrixWorld);
        const bx = _projVec.x, bz = _projVec.z;
        const standYaw = Math.atan2(-(bz - fz), bx - fx);
        skincareEnv.updateShadowStage(effShadowAlpha, "standing", (fx + bx) * 0.5, (fz + bz) * 0.5, standYaw, climateVis, state.climateTemp);
      } else {
        _projVec.set(0, 0.010, 0).applyMatrix4(heroUnit.spinGroup.matrixWorld);
        const y0x = _projVec.x, y0z = _projVec.z;
        _projVec.set(0, 0.107, 0).applyMatrix4(heroUnit.spinGroup.matrixWorld);
        const y1x = _projVec.x, y1z = _projVec.z;
        const lyingYaw = Math.atan2(-(y1z - y0z), y1x - y0x);
        skincareEnv.updateShadowStage(effShadowAlpha, "lying", (y0x + y1x) * 0.5, (y0z + y1z) * 0.5, lyingYaw, climateVis, state.climateTemp);
      }
    } else {
      skincareEnv.updateShadowStage(0, shadowMode, 0, 0, 0, 0, 0.5);
    }
  }

  updateMistParticles(dt, elapsed, effectiveSpraying);
  renderer.render(scene, camera);
}

animate();
