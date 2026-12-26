import * as THREE from "three";

// 100% Pixel-Calibrated Official Dot-Matrix Modes from E:\Kiming\补水棒go\补水棒UI_A02
// Source master canvas: 320 x 640 (rendered here at exact 2x superscale: 640 x 1280)
const EMBEDDED_UI_MODES = {
  hydrate: {
    label: "Hydrate",
    zhLabel: "移动保湿",
    subtitle: "01 // DAILY MICRO-MIST",
    indicatorIndex: 0,
    dots: [
      { x: 0.4984, y: 0.2305, r: 0.0373 },
      { x: 0.4984, y: 0.2867, r: 0.0373 },
      { x: 0.3859, y: 0.3430, r: 0.0373 }, { x: 0.4984, y: 0.3430, r: 0.0373 }, { x: 0.6109, y: 0.3430, r: 0.0373 },
      { x: 0.2734, y: 0.3992, r: 0.0373 }, { x: 0.3859, y: 0.3992, r: 0.0373 }, { x: 0.4984, y: 0.3992, r: 0.0373 }, { x: 0.6109, y: 0.3992, r: 0.0373 }, { x: 0.7234, y: 0.3992, r: 0.0373 },
      { x: 0.2734, y: 0.4555, r: 0.0373 }, { x: 0.3859, y: 0.4555, r: 0.0373 }, { x: 0.4984, y: 0.4555, r: 0.0373 }, { x: 0.6109, y: 0.4555, r: 0.0373 }, { x: 0.7234, y: 0.4555, r: 0.0373 },
      { x: 0.2734, y: 0.5117, r: 0.0373 }, { x: 0.3859, y: 0.5117, r: 0.0373 }, { x: 0.4984, y: 0.5117, r: 0.0373 }, { x: 0.6109, y: 0.5117, r: 0.0373 }, { x: 0.7234, y: 0.5117, r: 0.0373 },
      { x: 0.3859, y: 0.5680, r: 0.0373 }, { x: 0.4984, y: 0.5680, r: 0.0373 }, { x: 0.6109, y: 0.5680, r: 0.0373 },
    ],
  },
  infuse: {
    label: "Infuse",
    zhLabel: "强效导入",
    subtitle: "02 // DEEP ESSENCE SURGE",
    indicatorIndex: 1,
    dots: [
      { x: 0.4984, y: 0.2367, r: 0.0373 }, { x: 0.6109, y: 0.2367, r: 0.0373 }, { x: 0.7234, y: 0.2367, r: 0.0373 },
      { x: 0.3859, y: 0.2930, r: 0.0373 }, { x: 0.4984, y: 0.2930, r: 0.0373 }, { x: 0.6109, y: 0.2930, r: 0.0373 },
      { x: 0.2734, y: 0.3492, r: 0.0373 }, { x: 0.3859, y: 0.3492, r: 0.0373 }, { x: 0.4984, y: 0.3492, r: 0.0373 },
      { x: 0.2734, y: 0.4055, r: 0.0373 }, { x: 0.3859, y: 0.4055, r: 0.0373 }, { x: 0.4984, y: 0.4055, r: 0.0373 }, { x: 0.6109, y: 0.4055, r: 0.0373 }, { x: 0.7234, y: 0.4055, r: 0.0373 },
      { x: 0.4984, y: 0.4617, r: 0.0373 }, { x: 0.6109, y: 0.4617, r: 0.0373 }, { x: 0.7234, y: 0.4617, r: 0.0373 },
      { x: 0.3859, y: 0.5180, r: 0.0373 }, { x: 0.4984, y: 0.5180, r: 0.0373 }, { x: 0.6109, y: 0.5180, r: 0.0373 },
      { x: 0.2734, y: 0.5742, r: 0.0373 }, { x: 0.3859, y: 0.5742, r: 0.0373 }, { x: 0.4984, y: 0.5742, r: 0.0373 },
    ],
  },
  clean: {
    label: "Clean",
    zhLabel: "自清洁",
    subtitle: "03 // NOZZLE SELF-CLEAN",
    indicatorIndex: 2,
    dots: [
      { x: 0.7234, y: 0.2367, r: 0.0373 },
      { x: 0.6109, y: 0.2930, r: 0.0373 }, { x: 0.7234, y: 0.2930, r: 0.0373 }, { x: 0.8359, y: 0.2930, r: 0.0373 },
      { x: 0.3859, y: 0.3492, r: 0.0373 }, { x: 0.7234, y: 0.3492, r: 0.0373 },
      { x: 0.2734, y: 0.4055, r: 0.0373 }, { x: 0.3859, y: 0.4055, r: 0.0373 }, { x: 0.4984, y: 0.4055, r: 0.0373 },
      { x: 0.1609, y: 0.4617, r: 0.0373 }, { x: 0.2734, y: 0.4617, r: 0.0373 }, { x: 0.3859, y: 0.4617, r: 0.0373 }, { x: 0.4984, y: 0.4617, r: 0.0373 }, { x: 0.6109, y: 0.4617, r: 0.0373 },
      { x: 0.2734, y: 0.5180, r: 0.0373 }, { x: 0.3859, y: 0.5180, r: 0.0373 }, { x: 0.4984, y: 0.5180, r: 0.0373 },
      { x: 0.3859, y: 0.5742, r: 0.0373 },
    ],
  },
};

// Active misting 5x5 graduated vapor matrix matching official 喷雾中 UI
const MISTING_DOTS = [];
for (let rIdx = 0; rIdx < 5; rIdx++) {
  const y = 0.2930 + rIdx * 0.05625;
  const rowBaseAlpha = [0.20, 0.44, 0.82, 0.96, 0.98][rIdx];
  for (let cIdx = -2; cIdx <= 2; cIdx++) {
    const edgeSoft = Math.abs(cIdx) === 2 && rIdx < 2 ? 0.65 : 1.0;
    MISTING_DOTS.push({
      x: 0.4984 + cIdx * 0.1125,
      y,
      r: 0.0355,
      baseAlpha: rowBaseAlpha * edgeSoft,
      row: rIdx,
      col: cIdx,
    });
  }
}

function drawRoundedRect(ctx, x, y, w, h, rad) {
  const r = Math.min(rad, w * 0.5, h * 0.5);
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.lineTo(x + w - r, y);
  ctx.quadraticCurveTo(x + w, y, x + w, y + r);
  ctx.lineTo(x + w, y + h - r);
  ctx.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
  ctx.lineTo(x + r, y + h);
  ctx.quadraticCurveTo(x, y + h, x, y + h - r);
  ctx.lineTo(x, y + r);
  ctx.quadraticCurveTo(x, y, x + r, y);
  ctx.closePath();
}

export class OledDisplayController {
  constructor() {
    this.canvas = document.createElement("canvas");
    this.canvas.width = 640;
    this.canvas.height = 1280;
    this.ctx = this.canvas.getContext("2d");

    this.texture = new THREE.CanvasTexture(this.canvas);
    this.texture.flipY = false;
    this.texture.colorSpace = THREE.SRGBColorSpace;
    this.texture.wrapS = THREE.ClampToEdgeWrapping;
    this.texture.wrapT = THREE.ClampToEdgeWrapping;
    this.texture.anisotropy = 8;

    this.modes = EMBEDDED_UI_MODES;
    this.currentMode = "hydrate";
    this.modeSwitchTime = -10;
    this.slideDir = 0;
    this.elapsed = 0;
  }

  async loadModes() {
    this.modes = EMBEDDED_UI_MODES;
    this.setMode("hydrate", 0);
    this.modeSwitchTime = -10;
    return this.modes;
  }

  setMode(modeKey, slideDir = 0) {
    if (!this.modes || !this.modes[modeKey]) return;
    if (this.currentMode !== modeKey || slideDir !== 0) {
      this.currentMode = modeKey;
      this.slideDir = slideDir;
      this.modeSwitchTime = this.elapsed;
    }
  }

  cycleMode(slideDir = 1) {
    const order = ["hydrate", "infuse", "clean"];
    const idx = order.indexOf(this.currentMode);
    const step = slideDir < 0 ? -1 : 1;
    const next = order[(idx + step + order.length) % order.length];
    this.setMode(next, slideDir);
    return next;
  }

  update(dt, isSpraying = false) {
    this.elapsed += dt;
    if (!this.modes) return;
    const ctx = this.ctx, W = 640, H = 1280;
    ctx.fillStyle = "#000000";
    ctx.fillRect(0, 0, W, H);

    const tSince = Math.max(0, this.elapsed - this.modeSwitchTime);
    const switchU = Math.min(1, tSince / 0.26);
    const switchEase = 1 - Math.pow(1 - switchU, 3);
    const slideOffsetX = (1 - switchEase) * 52 * this.slideDir;

    // 1. Top Status Bar: 1:1 Official Bluetooth Rune (left) + Left-Nub Rounded Battery (right)
    ctx.save();
    const statusColor = "#c4c8cf";
    ctx.strokeStyle = statusColor;
    ctx.fillStyle = statusColor;
    ctx.lineWidth = 8.5;
    ctx.lineCap = "round";
    ctx.lineJoin = "round";

    // Bluetooth icon (cx = 62, cy = 62, total height = 84)
    const bx = 62, by = 62, bh = 42;
    ctx.beginPath();
    ctx.moveTo(bx, by - bh);
    ctx.lineTo(bx + 27, by - bh * 0.5);
    ctx.lineTo(bx - 25, by + bh * 0.5);
    ctx.moveTo(bx, by - bh);
    ctx.lineTo(bx, by + bh);
    ctx.lineTo(bx + 27, by + bh * 0.5);
    ctx.lineTo(bx - 25, by - bh * 0.5);
    ctx.stroke();

    // Battery icon with authentic LEFT terminal nub + rounded outer body + right-aligned charge block
    drawRoundedRect(ctx, 463, 49, 13, 26, 5);
    ctx.fill();
    ctx.lineWidth = 8.5;
    drawRoundedRect(ctx, 478, 25, 130, 74, 15);
    ctx.stroke();
    drawRoundedRect(ctx, 512, 41, 80, 42, 4);
    ctx.fill();
    ctx.restore();

    // 2. Subtle Unlit Physical Micro-LED Matrix Lattice (7x7 faint hardware dots)
    ctx.fillStyle = "rgba(255, 255, 255, 0.024)";
    for (let r = 0; r < 7; r++) {
      const gy = (0.2367 + r * 0.05625) * H;
      for (let c = -3; c <= 3; c++) {
        const gx = (0.4984 + c * 0.1125) * W;
        ctx.beginPath();
        ctx.arc(gx, gy, 0.036 * W, 0, Math.PI * 2);
        ctx.fill();
      }
    }

    const modeData = this.modes[this.currentMode];

    // 3. Active Dot-Matrix Icon (or Authentic 5x5 Rising Vapor Matrix when Spraying)
    if (isSpraying) {
      for (const md of MISTING_DOTS) {
        const wave = Math.sin(this.elapsed * 9.5 + md.row * 1.15 + Math.abs(md.col) * 0.45) * 0.5 + 0.5;
        const driftY = -((this.elapsed * 2.2) % 1.0) * 10.0 * (1 - md.row * 0.15);
        const alpha = Math.min(1, md.baseAlpha * (0.72 + 0.36 * wave));
        const rad = md.r * W * (0.90 + 0.14 * wave);
        ctx.beginPath();
        ctx.arc(md.x * W, md.y * H + driftY, rad, 0, Math.PI * 2);
        ctx.fillStyle = `rgba(255, 255, 255, ${alpha.toFixed(3)})`;
        ctx.fill();
      }
    } else if (modeData && modeData.dots) {
      for (const d of modeData.dots) {
        const distFromCenter = Math.hypot(d.x - 0.5, (d.y - 0.405) * 1.4);
        const delay = Math.min(0.12, distFromCenter * 0.18);
        const lt = Math.max(0, Math.min(1, (tSince - delay) / 0.22));
        const bloom = 1 - Math.pow(1 - lt, 3);
        const breathe = 0.96 + 0.04 * Math.sin(this.elapsed * 2.4 - d.y * 5.0);
        const rad = Math.max(1.5, d.r * W * (0.35 + 0.65 * bloom));

        if (bloom > 0.02) {
          ctx.beginPath();
          ctx.arc(d.x * W + slideOffsetX, d.y * H + (1 - bloom) * 10, rad, 0, Math.PI * 2);
          ctx.fillStyle = `rgba(255, 255, 255, ${Math.min(1, bloom * breathe).toFixed(3)})`;
          ctx.fill();
        }
      }
    }

    // 4. Crisp Gilroy Medium Mode Label (1:1 matching 保湿英文.png baseline y = 0.788 * H)
    ctx.save();
    ctx.globalAlpha = switchEase;
    ctx.fillStyle = "#ffffff";
    ctx.font = "500 122px 'Gilroy', -apple-system, BlinkMacSystemFont, sans-serif";
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    const displayLabel = isSpraying ? "Misting" : modeData.label;
    ctx.fillText(displayLabel, W * 0.5 + slideOffsetX * 0.75, H * 0.788 + (1 - switchEase) * 8, 548);
    ctx.restore();

    // 5. Three Equal-Radius Pagination Dots (1:1 matching 保湿英文.png / 强效.png / 清洁.png at y = 0.9492 * H)
    const activeIdx = modeData.indicatorIndex ?? 0;
    const pageXs = [0.3734 * W, 0.4984 * W, 0.6234 * W];
    const pageY = 0.9492 * H;
    const pageR = 0.0250 * W;
    for (let k = 0; k < 3; k++) {
      ctx.beginPath();
      ctx.arc(pageXs[k], pageY, pageR, 0, Math.PI * 2);
      ctx.fillStyle = k === activeIdx ? "rgba(214, 218, 224, 0.92)" : "rgba(255, 255, 255, 0.20)";
      ctx.fill();
    }

    // Clamp-to-edge black safety border (4px) so UV outside [0..1] stays pure optical black
    ctx.fillStyle = "#000000";
    ctx.fillRect(0, 0, W, 4);
    ctx.fillRect(0, H - 4, W, 4);
    ctx.fillRect(0, 0, 4, H);
    ctx.fillRect(W - 4, 0, 4, H);

    this.texture.needsUpdate = true;
  }
}
