import * as THREE from "three";
import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js";

/**
 * Photorealistic Shadow-Catcher Stage for Camera-Matched Blender Cycles Plates:
 * - Zero opaque horizon planes -> mathematically eliminates hard horizon cuts (Fig 1 & Fig 3)!
 * - Casts real-time directional PCF soft shadows + soft elliptical Contact AO onto Y = 0.0028m
 *   for Act 1 (Overhead Vanity), Act 4 (Eye-Level Vanity & Cold/Hot), Act 6 (Podium), and Act 7 (45° Macro Vanity).
 */
export function createSkincareStudioEnvironment(scene) {
  const shadowStageGroup = new THREE.Group();
  scene.add(shadowStageGroup);

  const shadowCatcherMat = new THREE.ShadowMaterial({
    color: 0x241216,
    opacity: 0.30,
    transparent: true,
    depthWrite: false,
  });
  const shadowCatcherMesh = new THREE.Mesh(new THREE.PlaneGeometry(1.2, 1.2), shadowCatcherMat);
  shadowCatcherMesh.rotation.x = -Math.PI * 0.5;
  shadowCatcherMesh.position.set(0, 0.0028, 0);
  shadowCatcherMesh.receiveShadow = true;
  shadowStageGroup.add(shadowCatcherMesh);

  // Soft elliptical Contact AO directly beneath the resting or standing 3D inewme GO
  const aoCan = document.createElement("canvas");
  aoCan.width = 256;
  aoCan.height = 256;
  const aoCtx = aoCan.getContext("2d");
  const aoGrad = aoCtx.createRadialGradient(128, 128, 10, 128, 128, 118);
  aoGrad.addColorStop(0, "rgba(32, 16, 20, 0.56)");
  aoGrad.addColorStop(0.48, "rgba(38, 20, 24, 0.24)");
  aoGrad.addColorStop(1, "rgba(38, 20, 24, 0.0)");
  aoCtx.fillStyle = aoGrad;
  aoCtx.fillRect(0, 0, 256, 256);
  const aoTex = new THREE.CanvasTexture(aoCan);

  const contactAoMat = new THREE.MeshBasicMaterial({
    map: aoTex,
    transparent: true,
    opacity: 0.72,
    depthWrite: false,
  });
  const contactAoMesh = new THREE.Mesh(new THREE.PlaneGeometry(0.115, 0.160), contactAoMat);
  contactAoMesh.rotation.x = -Math.PI * 0.5;
  contactAoMesh.position.set(0.02, 0.0030, 0.01);
  shadowStageGroup.add(contactAoMesh);

  function setShadowCatcherState(alpha, isStanding = false) {
    const vis = alpha > 0.01;
    shadowStageGroup.visible = vis;
    if (!vis) return;
    shadowCatcherMat.opacity = 0.30 * alpha;
    contactAoMat.opacity = (isStanding ? 0.58 : 0.74) * alpha;
    if (isStanding) {
      contactAoMesh.scale.set(0.76, 0.46, 1.0);
    } else {
      contactAoMesh.scale.set(1.0, 1.0, 1.0);
    }
  }

  return {
    shadowStageGroup,
    contactAoMesh,
    setShadowCatcherState,
  };
}

/**
 * Act 2 Real Catmull-Clark 3D Female Hand Rig ("hand_rig_3d.glb")
 * Rises smoothly in 3D space to catch the rotating 3D inewme GO — zero 2D image cut!
 */
export class HandRig3D {
  constructor(deviceSpinGroup) {
    this.root = new THREE.Group();
    this.root.visible = false;
    deviceSpinGroup.add(this.root);

    this.skinMat = new THREE.MeshPhysicalMaterial({
      color: new THREE.Color().setRGB(0.95, 0.66, 0.58, THREE.LinearSRGBColorSpace),
      roughness: 0.36,
      metalness: 0.0,
      ior: 1.42,
      sheen: 0.46,
      sheenRoughness: 0.44,
      sheenColor: new THREE.Color(0xffe0d6),
      clearcoat: 0.06,
      clearcoatRoughness: 0.42,
      emissive: new THREE.Color(0x4c221b),
      emissiveIntensity: 0.30,
      transparent: false,
      depthWrite: true,
    });

    this.nailMat = new THREE.MeshPhysicalMaterial({
      color: new THREE.Color().setRGB(0.96, 0.72, 0.75, THREE.LinearSRGBColorSpace),
      roughness: 0.07,
      metalness: 0.0,
      ior: 1.50,
      clearcoat: 0.94,
      clearcoatRoughness: 0.05,
      emissive: new THREE.Color(0x38161a),
      emissiveIntensity: 0.18,
      transparent: false,
      depthWrite: true,
    });

    this.loaded = false;
  }

  async load() {
    return new Promise((resolve) => {
      new GLTFLoader().load(
        "./assets/hand_rig_3d.glb?v=v2",
        (gltf) => {
          gltf.scene.traverse((o) => {
            if (!o.isMesh) return;
            o.castShadow = true;
            o.receiveShadow = false;
            if (o.name.includes("Nails")) {
              o.material = this.nailMat;
            } else {
              o.material = this.skinMat;
            }
          });
          this.root.add(gltf.scene);
          this.loaded = true;
          resolve(true);
        },
        undefined,
        () => resolve(false)
      );
    });
  }

  /**
   * @param {number} blend [0..1] 0 = hidden below, 1 = fully cradling the 3D device
   */
  update(blend) {
    if (!this.loaded || blend <= 0.01) {
      this.root.visible = false;
      return;
    }
    this.root.visible = true;
    const ease = blend * blend * (3 - 2 * blend);
    // Hand rises smoothly from below the viewport (-0.25m -> 0.0m) completely solid & opaque (zero alpha X-ray!)
    this.root.position.set(
      (1 - ease) * 0.012,
      -(1 - ease) * 0.250,
      -(1 - ease) * 0.024
    );
    this.root.rotation.set(
      (1 - ease) * 0.14,
      -(1 - ease) * 0.10,
      (1 - ease) * 0.08
    );
  }
}

/**
 * Act 5 True 3D Exploded Internal Structure Rig ("internal_modules_3d.glb" + Outer Shell Disassembly)
 * Separates all 14 outer & inner watchmaking hardware modules cleanly along 3D CAD axes!
 */
export class ExplodedHardwareRig {
  constructor(deviceSpinGroup, overlayRecords) {
    this.spinGroup = deviceSpinGroup;
    this.overlayRecords = overlayRecords; // [{ mesh, ov }] so logo/sticker overlays travel 1:1 with covers!
    this.internalGroup = new THREE.Group();
    this.internalGroup.visible = false;
    deviceSpinGroup.add(this.internalGroup);

    this.partEntries = [];
    this.internalParts = [];
    this.internalCoreMesh = null;

    // Map each named mesh in nanohydra_go.glb to a clean 3D explode offset vector [dx, dy, dz] & module group [0..3]!
    const SHELL_OFFSETS = {
      Nozzle_Steel:      { delta: new THREE.Vector3(-0.072,  0.006,  0.000), mod: 0 },
      Nozzle_Cone_Bezel: { delta: new THREE.Vector3(-0.058,  0.004,  0.000), mod: 0 },
      OLED_Screen:       { delta: new THREE.Vector3(-0.050,  0.000,  0.006), mod: 1 },
      Mode_Button_O:     { delta: new THREE.Vector3(-0.062, -0.004,  0.008), mod: 1 },
      Side_Panel_A:      { delta: new THREE.Vector3( 0.000,  0.000,  0.064), mod: 3 },
      Side_Panel_B:      { delta: new THREE.Vector3( 0.000,  0.000, -0.064), mod: 3 },
      Top_Crown_Button:  { delta: new THREE.Vector3(-0.004,  0.048,  0.000), mod: 2 },
      Pod_Group:         { delta: new THREE.Vector3( 0.032,  0.052,  0.000), mod: 2 },
      Bottom_Plate:      { delta: new THREE.Vector3( 0.000, -0.030,  0.000), mod: 3 },
    };

    deviceSpinGroup.traverse((obj) => {
      if (obj.name === "Internal_Core") {
        this.internalCoreMesh = obj;
      }
      if (SHELL_OFFSETS[obj.name]) {
        this.partEntries.push({
          obj,
          basePos: obj.position.clone(),
          delta: SHELL_OFFSETS[obj.name].delta,
          mod: SHELL_OFFSETS[obj.name].mod,
        });
      }
    });

    // Subtle 3D CAD Axial Guide Lines (visible only while exploded!)
    const linePts = [
      // Nozzle & Piezo X-axis rail
      new THREE.Vector3(-0.098, 0.0974, 0), new THREE.Vector3(0.00, 0.0974, 0),
      // Front/Rear Side Cover Z-axis rails
      new THREE.Vector3(0.00, 0.056, -0.078), new THREE.Vector3(0.00, 0.056, 0.078),
      // Top Push-Latch & Serum Pod Y-axis rails
      new THREE.Vector3(-0.0035, 0.090, 0), new THREE.Vector3(-0.0035, 0.164, 0),
      new THREE.Vector3(0.0185, 0.074, 0), new THREE.Vector3(0.050, 0.148, 0),
    ];
    const lineGeo = new THREE.BufferGeometry().setFromPoints(linePts);
    this.guideMat = new THREE.LineDashedMaterial({
      color: 0xf27052,
      dashSize: 0.004,
      gapSize: 0.003,
      transparent: true,
      opacity: 0.0,
    });
    this.guideLines = new THREE.LineSegments(lineGeo, this.guideMat);
    this.guideLines.computeLineDistances();
    this.internalGroup.add(this.guideLines);

    // Anchor 3D landmarks (in spinGroup space when exploded!) for clean outer callouts
    this.calloutAnchors = [
      new THREE.Vector3(-0.064, 0.098, 0.000), // 0: 110kHz 316L Ultrasonic Nozzle & Piezo
      new THREE.Vector3(-0.024, 0.054, 0.024), // 1: Dual-NTC + BLE 5.3 Mainboard & OLED
      new THREE.Vector3( 0.036, 0.142, 0.000), // 2: 1.6mm Helical Spring & Magnetic Serum Pod
      new THREE.Vector3( 0.018, 0.034, -0.026), // 3: Anodized Midframe & High-Density Li-Po
    ];

    this.loaded = false;
  }

  async load() {
    const goldMat = new THREE.MeshStandardMaterial({ color: 0xefc08a, metalness: 0.92, roughness: 0.18 });
    const pcbMat  = new THREE.MeshPhysicalMaterial({ color: 0x16121c, metalness: 0.15, roughness: 0.30, clearcoat: 0.35 });
    const chipMat = new THREE.MeshStandardMaterial({ color: 0xdce2ea, metalness: 0.90, roughness: 0.20 });
    const cellMat = new THREE.MeshStandardMaterial({ color: 0xcbd0d8, metalness: 0.80, roughness: 0.26 });
    const roseSpringMat = new THREE.MeshStandardMaterial({ color: 0xe6948a, metalness: 0.88, roughness: 0.18 });
    const sealMat = new THREE.MeshPhysicalMaterial({ color: 0xf5e8ec, roughness: 0.42 });

    const INTERNAL_OFFSETS = {
      Mod_Piezo_Ring:   { delta: new THREE.Vector3(-0.042, 0.003,  0.000), mod: 0, mat: goldMat },
      Mod_Piezo_Disc:   { delta: new THREE.Vector3(-0.033, 0.002,  0.000), mod: 0, mat: chipMat },
      Mod_Piezo_Seal:   { delta: new THREE.Vector3(-0.024, 0.001,  0.000), mod: 0, mat: sealMat },
      Mod_Mainboard_PCB:{ delta: new THREE.Vector3(-0.018, 0.000,  0.020), mod: 1, mat: pcbMat },
      Mod_BLE_SoC:      { delta: new THREE.Vector3(-0.020, 0.000,  0.021), mod: 1, mat: chipMat },
      Mod_Tactile_Dome: { delta: new THREE.Vector3(-0.022, 0.000,  0.021), mod: 1, mat: goldMat },
      Mod_Latch_Spring: { delta: new THREE.Vector3(-0.002, 0.026,  0.000), mod: 2, mat: roseSpringMat },
      Mod_N52_Magnet_A: { delta: new THREE.Vector3( 0.016, 0.024, -0.004), mod: 2, mat: chipMat },
      Mod_N52_Magnet_B: { delta: new THREE.Vector3( 0.016, 0.024,  0.004), mod: 2, mat: chipMat },
      Mod_Battery_Cell: { delta: new THREE.Vector3( 0.014, -0.004, -0.024), mod: 3, mat: cellMat },
      Mod_Battery_Cap:  { delta: new THREE.Vector3( 0.014, -0.004, -0.024), mod: 3, mat: goldMat },
    };

    return new Promise((resolve) => {
      new GLTFLoader().load(
        "./assets/internal_modules_3d.glb?v=v2",
        (gltf) => {
          const meshes = [];
          gltf.scene.traverse((o) => {
            if (o.isMesh) meshes.push(o);
          });
          for (const m of meshes) {
            const spec = INTERNAL_OFFSETS[m.name] || { delta: new THREE.Vector3(), mod: 1, mat: chipMat };
            m.material = spec.mat.clone();
            m.castShadow = true;
            this.internalGroup.add(m);
            this.internalParts.push({
              obj: m,
              basePos: m.position.clone(),
              delta: spec.delta,
              mod: spec.mod,
            });
          }
          this.loaded = true;
          resolve(true);
        },
        undefined,
        () => resolve(false)
      );
    });
  }

  /**
   * @param {number} explodeU [0..1] 0 = 100% sealed factory assembly, 1 = full architectural 3D exploded view
   * @param {number} focusMod [0..3] highlighted internal module index
   * @param {number} podSpringOffsetM standard pod pop offset when NOT exploded
   */
  update(explodeU, focusMod, podSpringOffsetM = 0) {
    const active = explodeU > 0.005;
    this.internalGroup.visible = active && this.loaded;
    if (this.internalCoreMesh) {
      this.internalCoreMesh.visible = !active;
    }

    const e = explodeU * explodeU * (3 - 2 * explodeU);
    this.guideMat.opacity = e * 0.52;

    for (const item of this.partEntries) {
      const focusBoost = active && item.mod === focusMod ? 1.12 : 1.0;
      if (item.obj.name === "Pod_Group") {
        item.obj.position.set(
          item.basePos.x + item.delta.x * e * focusBoost,
          item.basePos.y + podSpringOffsetM * (1 - e) + item.delta.y * e * focusBoost,
          item.basePos.z + item.delta.z * e * focusBoost
        );
      } else {
        item.obj.position.set(
          item.basePos.x + item.delta.x * e * focusBoost,
          item.basePos.y + item.delta.y * e * focusBoost,
          item.basePos.z + item.delta.z * e * focusBoost
        );
      }
    }

    // Keep logo/sticker overlay meshes locked 1:1 to Side_Panel_A, Side_Panel_B & Pod_Tank!
    for (const rec of this.overlayRecords) {
      rec.ov.position.copy(rec.mesh.position);
      rec.ov.quaternion.copy(rec.mesh.quaternion);
    }

    if (active && this.loaded) {
      for (const ip of this.internalParts) {
        const isFocus = ip.mod === focusMod;
        const mult = isFocus ? 1.14 : 1.0;
        ip.obj.position.set(
          ip.basePos.x + ip.delta.x * e * mult,
          ip.basePos.y + ip.delta.y * e * mult,
          ip.basePos.z + ip.delta.z * e * mult
        );
        if (ip.obj.material.emissive) {
          ip.obj.material.emissive.setHex(isFocus ? 0xe05a47 : 0x000000);
          ip.obj.material.emissiveIntensity = isFocus ? 0.32 * e : 0.0;
        }
      }
    }
  }
}

/**
 * Act 6 Real CAD Serum Pod Pop-Up, Uncap, 100% Pod-Conforming Solvent Drip & Lock Rig
 */
export class RefillSequenceRig {
  constructor(parentGroup, halftoneTex) {
    this.root = new THREE.Group();
    this.root.visible = false;
    parentGroup.add(this.root);

    this.podPivot = new THREE.Group();
    this.root.add(this.podPivot);

    this.reservoirHolder = new THREE.Group();
    this.podPivot.add(this.reservoirHolder);

    this.capHolder = new THREE.Group();
    this.podPivot.add(this.capHolder);

    this.liquidMat = new THREE.MeshPhysicalMaterial({
      color: 0xff8eab,
      roughness: 0.04,
      transmission: 0.80,
      ior: 1.36,
      thickness: 0.020,
      emissive: new THREE.Color(0xff4f7e),
      emissiveIntensity: 0.28,
      transparent: true,
    });

    this.conformingLiquidMesh = null;
    this.origLiquidCoords = null;
    this.liqYMin = -0.0121;
    this.liqYMax = 0.0070;

    this.rippleMat = new THREE.MeshBasicMaterial({
      color: 0xfff2f6,
      transparent: true,
      opacity: 0.0,
      side: THREE.DoubleSide,
      depthWrite: false,
    });
    this.rippleRing = new THREE.Mesh(new THREE.RingGeometry(0.0016, 0.0034, 32), this.rippleMat);
    this.rippleRing.rotation.x = -Math.PI * 0.5;
    this.reservoirHolder.add(this.rippleRing);

    this.pipettePivot = new THREE.Group();
    this.root.add(this.pipettePivot);

    const pipSerumGeo = new THREE.CylinderGeometry(0.0010, 0.00045, 0.030, 16);
    pipSerumGeo.translate(0, 0.017, 0);
    this.pipetteSerumMesh = new THREE.Mesh(pipSerumGeo, this.liquidMat);
    this.pipettePivot.add(this.pipetteSerumMesh);

    this.collarMat = new THREE.MeshPhysicalMaterial({
      color: 0xd98a82,
      metalness: 0.68,
      roughness: 0.26,
    });
    const pipRing = new THREE.Mesh(new THREE.CylinderGeometry(0.0038, 0.0038, 0.0065, 24), this.collarMat);
    pipRing.position.set(0, 0.0375, 0);
    this.pipettePivot.add(pipRing);

    this.dropMat = new THREE.MeshPhysicalMaterial({
      color: 0xffb8cc,
      roughness: 0.02,
      transmission: 0.90,
      ior: 1.35,
      thickness: 0.008,
      emissive: new THREE.Color(0xff5e88),
      emissiveIntensity: 0.38,
      transparent: true,
    });
    const dropGeo = new THREE.SphereGeometry(0.0021, 24, 20);
    const dPos = dropGeo.attributes.position;
    for (let i = 0; i < dPos.count; i++) {
      const y = dPos.getY(i);
      if (y > 0) {
        const t = y / 0.0021;
        dPos.setY(i, y * (1.0 + 0.55 * t));
        dPos.setX(i, dPos.getX(i) * (1.0 - 0.35 * t));
        dPos.setZ(i, dPos.getZ(i) * (1.0 - 0.35 * t));
      }
    }
    dropGeo.computeVertexNormals();

    this.drops = [];
    for (let i = 0; i < 3; i++) {
      const dm = new THREE.Mesh(dropGeo, this.dropMat);
      dm.visible = false;
      this.root.add(dm);
      this.drops.push(dm);
    }

    this.frostedMat = new THREE.MeshPhysicalMaterial({
      color: 0xf6f8fb,
      roughness: 0.21,
      transmission: 0.90,
      ior: 1.49,
      thickness: 0.014,
      transparent: true,
    });
    this.clearNeckMat = new THREE.MeshPhysicalMaterial({
      color: 0xffffff,
      roughness: 0.07,
      transmission: 0.95,
      ior: 1.51,
      thickness: 0.006,
      transparent: true,
    });
    this.glassPipMat = new THREE.MeshPhysicalMaterial({
      color: 0xfff8fa,
      roughness: 0.04,
      transmission: 0.96,
      ior: 1.51,
      thickness: 0.005,
      transparent: true,
    });
    this.bulbMat = new THREE.MeshPhysicalMaterial({
      color: 0xf7efec,
      roughness: 0.38,
      clearcoat: 0.08,
    });
    this.magMat = new THREE.MeshStandardMaterial({
      color: 0xe6eaf0,
      metalness: 0.95,
      roughness: 0.16,
    });
    this.halftoneTex = halftoneTex;
    this.bulbMesh = null;
    this.loaded = false;
  }

  async load(midframeMat) {
    this.capAnodizedMat = midframeMat;
    return new Promise((resolve) => {
      new GLTFLoader().load(
        "./assets/refill_kit.glb?v=v2",
        (gltf) => {
          gltf.scene.traverse((o) => {
            if (!o.isMesh) return;
            o.castShadow = true;
            if (o.name === "Reservoir_Tank") {
              o.material = this.frostedMat;
              o.renderOrder = 3;
            } else if (o.name === "Reservoir_Neck") {
              o.material = this.clearNeckMat;
              o.renderOrder = 3;
            } else if (o.name === "Essence_Conforming_Volume") {
              o.material = this.liquidMat;
              o.castShadow = false;
              o.renderOrder = 2;
              this.conformingLiquidMesh = o;
              const posAttr = o.geometry.attributes.position;
              this.origLiquidCoords = new Float32Array(posAttr.array);
              o.geometry.computeBoundingBox();
              this.liqYMin = o.geometry.boundingBox.min.y;
              this.liqYMax = o.geometry.boundingBox.max.y;
            } else if (o.name === "Cap_Collar") o.material = this.capAnodizedMat;
            else if (o.name === "Cap_Inner_Stem") o.material = this.frostedMat;
            else if (o.name === "Cap_Magnets") o.material = this.magMat;
            else if (o.name === "Pipette_Glass") o.material = this.glassPipMat;
            else if (o.name === "Pipette_Bulb") {
              o.material = this.bulbMat;
              this.bulbMesh = o;
            }
          });
          const resGrp = gltf.scene.getObjectByName("Refill_Reservoir_Group");
          const capGrp = gltf.scene.getObjectByName("Refill_Cap_Group");
          const pipGrp = gltf.scene.getObjectByName("Refill_Pipette_Group");
          if (resGrp) this.reservoirHolder.add(resGrp);
          if (capGrp) this.capHolder.add(capGrp);
          if (pipGrp) this.pipettePivot.add(pipGrp);
          this.loaded = true;
          resolve(true);
        },
        undefined,
        () => resolve(false)
      );
    });
  }

  updateConformingMeniscus(fillRatio, rippleIntensity, elapsed) {
    if (!this.conformingLiquidMesh || !this.origLiquidCoords) return 0;
    const pos = this.conformingLiquidMesh.geometry.attributes.position;
    const arr = pos.array;
    const orig = this.origLiquidCoords;
    const spanY = Math.max(0.002, this.liqYMax - this.liqYMin);
    const meniscusY = this.liqYMin + spanY * THREE.MathUtils.clamp(fillRatio, 0.24, 1.0);
    const domeTaper = THREE.MathUtils.clamp((fillRatio - 0.18) / 0.35, 0.62, 1.0);

    for (let i = 0, n = pos.count; i < n; i++) {
      const ix = i * 3;
      const ox = orig[ix], oy = orig[ix + 1], oz = orig[ix + 2];
      if (oy <= meniscusY) {
        arr[ix] = ox;
        arr[ix + 1] = oy;
        arr[ix + 2] = oz;
      } else {
        const r = Math.hypot(ox, oz);
        const wave = rippleIntensity > 0.01 ? Math.sin(r * 950 - elapsed * 18) * 0.00055 * rippleIntensity : 0;
        arr[ix] = ox * domeTaper;
        arr[ix + 1] = meniscusY + wave;
        arr[ix + 2] = oz * domeTaper;
      }
    }
    pos.needsUpdate = true;
    this.conformingLiquidMesh.geometry.computeVertexNormals();
    return meniscusY;
  }

  update(u, elapsed) {
    const clamp01 = (v) => Math.max(0, Math.min(1, v));
    const smooth = (x, a, b) => {
      const t = clamp01((x - a) / Math.max(0.0001, b - a));
      return t * t * (3 - 2 * t);
    };

    const activeStep =
      u < 0.14 ? 0 :
      u < 0.28 ? 1 :
      u < 0.45 ? 2 :
      u < 0.73 ? 3 :
      u < 0.85 ? 4 : 5;

    const pressUp = smooth(u, 0.27, 0.305);
    const pressDn = 1 - smooth(u, 0.305, 0.35);
    const topKeyPress = pressUp * pressDn;

    const ejectOut = smooth(u, 0.295, 0.365);
    const lockBack = smooth(u, 0.775, 0.845);
    const outFactor = ejectOut * (1 - lockBack);

    const flipOpen = smooth(u, 0.355, 0.435) * (1 - smooth(u, 0.725, 0.785));
    const uncap = smooth(u, 0.405, 0.465) * (1 - smooth(u, 0.700, 0.745));

    const useOpenRig = this.loaded && outFactor > 0.32;
    this.root.visible = useOpenRig;
    const seatedPodMm = outFactor * 24.0;

    if (useOpenRig) {
      const py = THREE.MathUtils.lerp(0.0962 + 0.020, 0.134, flipOpen);
      const px = THREE.MathUtils.lerp(0.0188, 0.021, flipOpen);
      this.podPivot.position.set(px, py, 0);
      this.podPivot.rotation.set(0, 0, (1 - flipOpen) * Math.PI);

      const capArcLift = Math.sin(uncap * Math.PI) * 0.016;
      this.capHolder.position.set(uncap * 0.014, capArcLift - uncap * 0.004, uncap * 0.044);
      this.capHolder.rotation.set(uncap * 0.62, uncap * 0.45, -uncap * 0.28);

      const pipVis = smooth(u, 0.445, 0.485) * (1 - smooth(u, 0.690, 0.725));
      this.pipettePivot.visible = pipVis > 0.02;

      const neckWorldX = px;
      const neckWorldY = py + 0.0196;
      this.pipettePivot.position.set(
        neckWorldX,
        neckWorldY + 0.015 + (1 - pipVis) * 0.020,
        -0.002 * (1 - pipVis)
      );
      this.pipettePivot.rotation.set(0.08, 0, -0.10);

      const dripW = clamp01((u - 0.485) / 0.200);
      const liveCycle = (u >= 0.48 && u <= 0.695) ? ((elapsed * 0.90) % 1.0) : -1;
      const fillRatio = 0.36 + 0.62 * dripW;
      this.pipetteSerumMesh.scale.set(1, 1.0 - 0.45 * dripW, 1);

      let maxRipple = 0;
      for (let i = 0; i < 3; i++) {
        const dm = this.drops[i];
        let localT = clamp01((dripW - i * 0.30) / 0.34);
        if (liveCycle >= 0 && i === 0 && (dripW < 0.05 || dripW > 0.95)) localT = liveCycle;
        if (localT <= 0.01 || localT >= 0.99 || pipVis < 0.5) {
          dm.visible = false;
          continue;
        }
        dm.visible = true;
        const tipY = this.pipettePivot.position.y - 0.001;
        const targetY = py + 0.002;
        if (localT < 0.28) {
          const grow = localT / 0.28;
          dm.position.set(this.pipettePivot.position.x, tipY, 0);
          dm.scale.setScalar(0.35 + 0.65 * grow);
          if (this.bulbMesh) {
            const pinch = 1 - 0.12 * Math.sin(grow * Math.PI);
            this.bulbMesh.scale.set(pinch, 1, pinch);
          }
        } else {
          const fall = (localT - 0.28) / 0.72;
          const accel = fall * fall;
          dm.position.set(
            THREE.MathUtils.lerp(this.pipettePivot.position.x, neckWorldX, fall),
            THREE.MathUtils.lerp(tipY, targetY, accel),
            0
          );
          dm.scale.set(0.92, 1.18, 0.92);
          if (fall > 0.72) maxRipple = Math.max(maxRipple, (fall - 0.72) / 0.28);
        }
      }

      const rippleAmp = maxRipple > 0 ? (1 - maxRipple) : 0;
      const menY = this.updateConformingMeniscus(fillRatio, rippleAmp, elapsed) ?? 0;
      this.rippleRing.position.set(-0.0005, menY + 0.0004, 0.0002);
      if (maxRipple > 0) {
        this.rippleRing.scale.setScalar(0.5 + maxRipple * 2.2);
        this.rippleMat.opacity = (1 - maxRipple) * 0.85;
        this.liquidMat.emissiveIntensity = 0.28 + (1 - maxRipple) * 0.45;
      } else {
        this.rippleMat.opacity = 0;
        this.liquidMat.emissiveIntensity = 0.28;
      }
    } else {
      for (const dm of this.drops) dm.visible = false;
    }

    const shouldSpray = u >= 0.855 && u <= 0.992;
    return { useOpenRig, topKeyPress, seatedPodMm, shouldSpray, activeStep };
  }
}
