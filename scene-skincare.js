import * as THREE from "three";
import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js";

/**
 * Physically Matched Multi-Layer Contact-Occlusion & Soft Penumbra Stage:
 * - Zero opaque horizon planes -> mathematically eliminates hard horizon cuts.
 * - Matches Cycles MorningSun (+0.264, +0.463, +0.846) -> casts soft warm shadows toward (-0.264, 0, -0.846).
 * - Supports 3 distinct optical modes:
 *     "standing" (Act 4): snug 68x38mm base contact AO + soft directional penumbra + subtle blurred PCF shadow
 *     "lying"    (Act 1 & Act 7): 124x68mm stadium contact AO under resting body + soft directional penumbra
 *     "floating" (Act 6 Podium): wide diffused ambient shadow ONLY on podium (NO sharp floating dropper cutout!)
 */
export function createSkincareStudioEnvironment(scene) {
  const shadowStageGroup = new THREE.Group();
  scene.add(shadowStageGroup);

  const shadowCatcherMat = new THREE.ShadowMaterial({
    color: 0x3b2024,
    opacity: 0.14,
    transparent: true,
    depthWrite: false,
  });
  const shadowCatcherMesh = new THREE.Mesh(new THREE.PlaneGeometry(0.9, 0.9), shadowCatcherMat);
  shadowCatcherMesh.rotation.x = -Math.PI * 0.5;
  shadowCatcherMesh.position.set(0, 0.0028, 0);
  shadowCatcherMesh.receiveShadow = true;
  shadowStageGroup.add(shadowCatcherMesh);

  // High-res soft stadium Contact AO texture (snug around base/chassis perimeter)
  const aoCan = document.createElement("canvas");
  aoCan.width = 512;
  aoCan.height = 512;
  const aoCtx = aoCan.getContext("2d");
  const aoGrad = aoCtx.createRadialGradient(256, 256, 18, 256, 256, 236);
  aoGrad.addColorStop(0.00, "rgba(42, 20, 24, 0.62)");
  aoGrad.addColorStop(0.38, "rgba(46, 22, 26, 0.34)");
  aoGrad.addColorStop(0.72, "rgba(52, 26, 30, 0.10)");
  aoGrad.addColorStop(1.00, "rgba(52, 26, 30, 0.00)");
  aoCtx.fillStyle = aoGrad;
  aoCtx.fillRect(0, 0, 512, 512);
  const aoTex = new THREE.CanvasTexture(aoCan);

  const contactAoMat = new THREE.MeshBasicMaterial({
    map: aoTex,
    transparent: true,
    opacity: 0.55,
    depthWrite: false,
  });
  const contactAoMesh = new THREE.Mesh(new THREE.PlaneGeometry(0.124, 0.072), contactAoMat);
  contactAoMesh.rotation.x = -Math.PI * 0.5;
  contactAoMesh.position.set(0, 0.0030, 0);
  shadowStageGroup.add(contactAoMesh);

  // Wide Gaussian directional penumbra drifting gently toward (-0.264, 0, -0.846) matching MorningSun!
  const penCan = document.createElement("canvas");
  penCan.width = 512;
  penCan.height = 512;
  const penCtx = penCan.getContext("2d");
  const penGrad = penCtx.createRadialGradient(256, 256, 8, 256, 256, 248);
  penGrad.addColorStop(0.00, "rgba(50, 26, 30, 0.32)");
  penGrad.addColorStop(0.45, "rgba(54, 28, 32, 0.15)");
  penGrad.addColorStop(0.80, "rgba(58, 30, 34, 0.04)");
  penGrad.addColorStop(1.00, "rgba(58, 30, 34, 0.00)");
  penCtx.fillStyle = penGrad;
  penCtx.fillRect(0, 0, 512, 512);
  const penTex = new THREE.CanvasTexture(penCan);

  const penumbraMat = new THREE.MeshBasicMaterial({
    map: penTex,
    transparent: true,
    opacity: 0.32,
    depthWrite: false,
  });
  const penumbraMesh = new THREE.Mesh(new THREE.PlaneGeometry(0.165, 0.110), penumbraMat);
  penumbraMesh.rotation.x = -Math.PI * 0.5;
  penumbraMesh.position.set(0, 0.0029, 0);
  shadowStageGroup.add(penumbraMesh);

  /**
   * @param {number} alpha [0..1]
   * @param {"standing"|"lying"|"floating"} mode
   * @param {number} anchorX world X of product center
   * @param {number} anchorZ world Z of product center
   * @param {number} yawRad ground-plane yaw orientation
   */
  function updateShadowStage(alpha, mode = "lying", anchorX = 0, anchorZ = 0, yawRad = 0) {
    const vis = alpha > 0.01;
    shadowStageGroup.visible = vis;
    if (!vis) return;

    if (mode === "floating") {
      // Act 6 Floating Podium: ZERO sharp directional cutout shadow, only ultra-soft diffused ambient glow under podium center!
      shadowCatcherMesh.visible = false;
      contactAoMesh.position.set(anchorX, 0.0030, anchorZ);
      contactAoMesh.rotation.set(-Math.PI * 0.5, 0, 0);
      contactAoMesh.scale.set(1.38, 1.55, 1.0);
      contactAoMat.opacity = 0.22 * alpha;

      penumbraMesh.position.set(anchorX - 0.010, 0.0029, anchorZ - 0.016);
      penumbraMesh.rotation.set(-Math.PI * 0.5, 0, 0);
      penumbraMesh.scale.set(1.45, 1.45, 1.0);
      penumbraMat.opacity = 0.14 * alpha;
    } else if (mode === "standing") {
      // Act 4 Standing on Leather Tray: snug 68x38mm base AO + feathered back-left sun penumbra!
      shadowCatcherMesh.visible = true;
      shadowCatcherMat.opacity = 0.12 * alpha;

      contactAoMesh.position.set(anchorX, 0.0030, anchorZ);
      contactAoMesh.rotation.set(-Math.PI * 0.5, 0, yawRad);
      contactAoMesh.scale.set(0.62, 0.62, 1.0);
      contactAoMat.opacity = 0.52 * alpha;

      penumbraMesh.position.set(anchorX - 0.020, 0.0029, anchorZ - 0.034);
      penumbraMesh.rotation.set(-Math.PI * 0.5, 0, yawRad - 0.25);
      penumbraMesh.scale.set(0.92, 1.05, 1.0);
      penumbraMat.opacity = 0.30 * alpha;
    } else {
      // Act 1 & Act 7 Lying on Blush Calfskin Tray: snug 124x72mm chassis contact AO + warm back-left penumbra!
      shadowCatcherMesh.visible = true;
      shadowCatcherMat.opacity = 0.13 * alpha;

      contactAoMesh.position.set(anchorX, 0.0030, anchorZ);
      contactAoMesh.rotation.set(-Math.PI * 0.5, 0, yawRad);
      contactAoMesh.scale.set(1.06, 1.04, 1.0);
      contactAoMat.opacity = 0.54 * alpha;

      penumbraMesh.position.set(anchorX - 0.012, 0.0029, anchorZ - 0.022);
      penumbraMesh.rotation.set(-Math.PI * 0.5, 0, yawRad);
      penumbraMesh.scale.set(1.05, 1.02, 1.0);
      penumbraMat.opacity = 0.28 * alpha;
    }
  }

  return {
    shadowStageGroup,
    contactAoMesh,
    updateShadowStage,
  };
}

/**
 * Act 2 Official Blender Studio CC0 Sculpted Realistic Female Hand ("hand_rig_3d.glb?v=v4")
 * Ready-made anatomical human hand asset posed around NanoHydra Go — zero procedural modeling!
 */
export class HandRig3D {
  constructor(deviceRootGroup) {
    this.root = new THREE.Group();
    this.root.visible = false;
    deviceRootGroup.add(this.root);

    this.skinMat = new THREE.MeshPhysicalMaterial({
      color: new THREE.Color().setRGB(0.90, 0.62, 0.54, THREE.LinearSRGBColorSpace),
      roughness: 0.39,
      metalness: 0.0,
      ior: 1.42,
      sheen: 0.36,
      sheenRoughness: 0.48,
      sheenColor: new THREE.Color(0xffddd3),
      clearcoat: 0.04,
      clearcoatRoughness: 0.48,
      emissive: new THREE.Color(0x3e1b15),
      emissiveIntensity: 0.22,
      transparent: false,
      depthWrite: true,
    });

    this.nailMat = new THREE.MeshPhysicalMaterial({
      color: new THREE.Color().setRGB(0.95, 0.71, 0.74, THREE.LinearSRGBColorSpace),
      roughness: 0.08,
      metalness: 0.0,
      ior: 1.50,
      clearcoat: 0.92,
      clearcoatRoughness: 0.06,
      emissive: new THREE.Color(0x321418),
      emissiveIntensity: 0.16,
      transparent: false,
      depthWrite: true,
    });

    this.loaded = false;
  }

  async load() {
    return new Promise((resolve) => {
      new GLTFLoader().load(
        "./assets/hand_rig_3d.glb?v=v5",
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

  update(blend) {
    if (!this.loaded || blend <= 0.01) {
      this.root.visible = false;
      return;
    }
    this.root.visible = true;
    const ease = blend * blend * (3 - 2 * blend);
    this.root.position.set(
      (1 - ease) * 0.010,
      -(1 - ease) * 0.240,
      -(1 - ease) * 0.020
    );
    this.root.rotation.set(
      (1 - ease) * 0.12,
      -(1 - ease) * 0.08,
      (1 - ease) * 0.06
    );
  }
}

/**
 * Act 5 Real Engineering CAD 7-Column Horizontal Exploded Structure ("internal_modules_3d.glb?v=v4")
 * Extracted directly from `go版补水棒_原始模型.fbx` and laid out 1:1 to Screenshot 3 (`media_1798127043394_03250418.png`):
 *   Col -3: CAD_Cover_Left (with inner molded snap-fit clips)
 *   Col -2: CAD_Bracket_Clear_L (clear polycarbonate internal structural carrier)
 *   Col -1: CAD_Motor_L (3-tier brushed steel pump + laminated iron rotor + copper coils)
 *   Col  0: Midframe + CAD_Center_Upper_Block + CAD_Center_Clear_Manifold + popped Nozzle/Stem, Button O/Spacer, Clear Pod, Bottom Snap Plate, Electrode Tab
 *   Col +1: CAD_Motor_R (3-tier brushed steel pump + laminated iron rotor + copper coils)
 *   Col +2: CAD_Bracket_Clear_R (clear polycarbonate internal structural carrier)
 *   Col +3: Side_Panel_A (+ crisp `inewme` logo overlay)
 */
export class ExplodedHardwareRig {
  constructor(deviceSpinGroup, overlayRecords, sharedSatinMat) {
    this.spinGroup = deviceSpinGroup;
    this.overlayRecords = overlayRecords;
    this.sharedSatinMat = sharedSatinMat;
    this.internalGroup = new THREE.Group();
    this.internalGroup.visible = false;
    deviceSpinGroup.add(this.internalGroup);

    this.partEntries = [];
    this.internalParts = [];
    this.hiddenWhenExploded = [];

    // Outer shell parts from nanohydra_go.glb that participate in Fig-3 horizontal explosion:
    // Note: Side_Panel_B, Pod_Group, Bottom_Plate, and Internal_Core hide when exploded so their high-detail real CAD counterparts show!
    const SHELL_OFFSETS = {
      Nozzle_Steel:      { delta: new THREE.Vector3(-0.040,  0.010,  0.000), mod: 3 },
      Nozzle_Cone_Bezel: { delta: new THREE.Vector3(-0.030,  0.008,  0.000), mod: 3 },
      Mode_Button_O:     { delta: new THREE.Vector3(-0.034,  0.000,  0.000), mod: 3 },
      Side_Panel_A:      { delta: new THREE.Vector3( 0.000,  0.002,  0.146), mod: 0 },
    };

    const HIDE_NAMES = new Set(["Internal_Core", "Side_Panel_B", "Pod_Group", "Bottom_Plate"]);

    deviceSpinGroup.traverse((obj) => {
      if (HIDE_NAMES.has(obj.name)) {
        this.hiddenWhenExploded.push(obj);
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

    // Soft studio floor drop-shadows directly beneath each of the 7 horizontal CAD columns (1:1 Fig 3!)
    const shCan = document.createElement("canvas");
    shCan.width = 256;
    shCan.height = 256;
    const shCtx = shCan.getContext("2d");
    const shGrad = shCtx.createRadialGradient(128, 128, 6, 128, 128, 120);
    shGrad.addColorStop(0.0, "rgba(30, 24, 28, 0.20)");
    shGrad.addColorStop(0.5, "rgba(30, 24, 28, 0.07)");
    shGrad.addColorStop(1.0, "rgba(30, 24, 28, 0.00)");
    shCtx.fillStyle = shGrad;
    shCtx.fillRect(0, 0, 256, 256);
    const shTex = new THREE.CanvasTexture(shCan);

    this.floorShadowGroup = new THREE.Group();
    this.internalGroup.add(this.floorShadowGroup);
    this.floorShadowMats = [];

    const colZ = [-0.146, -0.100, -0.055, 0.000, 0.055, 0.100, 0.146];
    const colScale = [0.75, 0.85, 0.65, 1.15, 0.65, 0.85, 0.75];
    colZ.forEach((zOff, idx) => {
      const sm = new THREE.MeshBasicMaterial({ map: shTex, transparent: true, opacity: 0, depthWrite: false });
      const sp = new THREE.Mesh(new THREE.PlaneGeometry(0.068 * colScale[idx], 0.036 * colScale[idx]), sm);
      sp.rotation.x = -Math.PI * 0.5;
      sp.position.set(0, -0.034, zOff);
      sp.userData.targetZ = zOff;
      this.floorShadowGroup.add(sp);
      this.floorShadowMats.push({ mesh: sp, mat: sm });
    });

    this.calloutAnchors = [
      new THREE.Vector3( 0.000, 0.056, -0.124),
      new THREE.Vector3( 0.004, 0.042, -0.068),
      new THREE.Vector3(-0.036, 0.098,  0.000),
      new THREE.Vector3( 0.004, 0.138,  0.000),
    ];

    this.loaded = false;
  }

  async load() {
    // Authentic industrial CAD materials matching Screenshot 3 (`media_1798127043394_03250418.png`)!
    const clearPcMat = new THREE.MeshPhysicalMaterial({
      color: 0xf4f8fc,
      metalness: 0.0,
      roughness: 0.07,
      transmission: 0.90,
      ior: 1.58,
      thickness: 0.014,
      attenuationColor: new THREE.Color(0xe6eef6),
      attenuationDistance: 0.08,
      clearcoat: 0.90,
      clearcoatRoughness: 0.06,
      specularIntensity: 1.0,
      transparent: true,
    });
    const brushedSteelMat = new THREE.MeshStandardMaterial({
      color: 0xdce1e8,
      metalness: 0.90,
      roughness: 0.23,
    });
    const rotorIronMat = new THREE.MeshStandardMaterial({
      color: 0x43464e,
      metalness: 0.84,
      roughness: 0.34,
    });
    const copperCoilMat = new THREE.MeshStandardMaterial({
      color: 0xd67c4e,
      metalness: 0.92,
      roughness: 0.20,
    });
    const whiteTabMat = new THREE.MeshPhysicalMaterial({
      color: 0xf2f3f6,
      roughness: 0.34,
      metalness: 0.02,
    });

    const CAD_OFFSETS = {
      CAD_Cover_Left:            { delta: new THREE.Vector3( 0.000, -0.004, -0.146), rotX: 0.00, mod: 0, useSatin: true },
      CAD_Bracket_Clear_L:       { delta: new THREE.Vector3( 0.000, -0.002, -0.100), rotX: 0.00, mod: 2, mat: clearPcMat },
      CAD_Motor_L_Steel:         { delta: new THREE.Vector3( 0.004,  0.004, -0.055), rotX: 0.00, mod: 1, mat: brushedSteelMat },
      CAD_Motor_L_Rotor:         { delta: new THREE.Vector3( 0.004,  0.004, -0.055), rotX: 0.00, mod: 1, mat: rotorIronMat },
      CAD_Motor_L_Copper:        { delta: new THREE.Vector3( 0.004,  0.004, -0.055), rotX: 0.00, mod: 1, mat: copperCoilMat },

      CAD_Center_Upper_Block:    { delta: new THREE.Vector3( 0.000,  0.000,  0.000), rotX: 0.00, mod: 3, mat: brushedSteelMat },
      CAD_Center_Clear_Manifold: { delta: new THREE.Vector3( 0.000,  0.000,  0.000), rotX: 0.00, mod: 2, mat: clearPcMat },
      CAD_Nozzle_Stem:           { delta: new THREE.Vector3(-0.019,  0.004,  0.000), rotX: 0.00, mod: 3, mat: brushedSteelMat },
      CAD_Button_Spacer:         { delta: new THREE.Vector3(-0.018,  0.000,  0.000), rotX: 0.00, mod: 3, mat: brushedSteelMat },
      CAD_Clear_Pod:             { delta: new THREE.Vector3( 0.004,  0.042,  0.000), rotX: 0.00, mod: 2, mat: clearPcMat },
      CAD_Bottom_Snap_Plate:     { delta: new THREE.Vector3( 0.000, -0.022,  0.000), rotX: 0.22, mod: 0, useSatin: true },
      CAD_Electrode_Tab:         { delta: new THREE.Vector3( 0.008, -0.004,  0.026), rotX: 0.00, mod: 1, mat: whiteTabMat },

      CAD_Motor_R_Steel:         { delta: new THREE.Vector3(-0.010,  0.008,  0.055), rotX: 0.00, mod: 1, mat: brushedSteelMat },
      CAD_Motor_R_Rotor:         { delta: new THREE.Vector3(-0.010,  0.008,  0.055), rotX: 0.00, mod: 1, mat: rotorIronMat },
      CAD_Motor_R_Copper:        { delta: new THREE.Vector3(-0.010,  0.008,  0.055), rotX: 0.00, mod: 1, mat: copperCoilMat },
      CAD_Bracket_Clear_R:       { delta: new THREE.Vector3( 0.000,  0.002,  0.100), rotX: 0.00, mod: 2, mat: clearPcMat },
    };

    return new Promise((resolve) => {
      new GLTFLoader().load(
        "./assets/internal_modules_3d.glb?v=v4",
        (gltf) => {
          const meshes = [];
          gltf.scene.traverse((o) => {
            if (o.isMesh) meshes.push(o);
          });
          for (const m of meshes) {
            const spec = CAD_OFFSETS[m.name] || { delta: new THREE.Vector3(), rotX: 0, mod: 1, mat: brushedSteelMat };
            m.material = spec.useSatin && this.sharedSatinMat ? this.sharedSatinMat : spec.mat;
            m.castShadow = false;
            m.receiveShadow = false;
            this.internalGroup.add(m);
            this.internalParts.push({
              obj: m,
              basePos: m.position.clone(),
              baseRotX: m.rotation.x,
              delta: spec.delta,
              rotX: spec.rotX || 0,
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

  update(explodeU, focusMod, podSpringOffsetM = 0) {
    const active = explodeU > 0.008 && this.loaded;
    this.internalGroup.visible = active;

    for (const hObj of this.hiddenWhenExploded) {
      if (hObj.name === "Pod_Group") {
        // Note: RefillSequenceRig may also hide Pod_Group in Act 6; only restore here when NOT in Act 6
        if (active) hObj.visible = false;
        else hObj.position.y = podSpringOffsetM;
      } else {
        hObj.visible = !active;
      }
    }

    const e = explodeU * explodeU * (3 - 2 * explodeU);

    for (const item of this.partEntries) {
      const focusBoost = active && focusMod >= 0 && item.mod === focusMod ? 1.07 : 1.0;
      item.obj.position.set(
        item.basePos.x + item.delta.x * e * focusBoost,
        item.basePos.y + item.delta.y * e * focusBoost,
        item.basePos.z + item.delta.z * e * focusBoost
      );
    }

    // Keep logo/sticker overlay meshes locked 1:1 to covers & hide Side_Panel_B's outer logo when Side_Panel_B is replaced by inner-clip CAD_Cover_Left!
    for (const rec of this.overlayRecords) {
      rec.ov.position.copy(rec.mesh.position);
      rec.ov.quaternion.copy(rec.mesh.quaternion);
      if (rec.mesh.name === "Side_Panel_B" || rec.mesh.name === "Pod_Tank") {
        rec.ov.visible = !active;
      }
    }

    if (active) {
      for (const ip of this.internalParts) {
        const boost = focusMod >= 0 && ip.mod === focusMod ? 1.08 : 1.0;
        ip.obj.position.set(
          ip.basePos.x + ip.delta.x * e * boost,
          ip.basePos.y + ip.delta.y * e * boost,
          ip.basePos.z + ip.delta.z * e * boost
        );
        ip.obj.rotation.x = ip.baseRotX + ip.rotX * e;
      }
      for (const fs of this.floorShadowMats) {
        fs.mesh.position.z = fs.mesh.userData.targetZ * e;
        fs.mat.opacity = e * 0.85;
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
            o.castShadow = false;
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
