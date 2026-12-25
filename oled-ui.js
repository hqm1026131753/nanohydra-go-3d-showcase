import * as THREE from "three";

const EMBEDDED_UI_MODES = {
  hydrate: {
    label: "Hydrate",
    subtitle: "01 // MICRO-MIST",
    indicatorIndex: 0,
    dots: [
      { x: 0.5, y: 0.26, r: 0.023 }, { x: 0.5, y: 0.31, r: 0.023 },
      { x: 0.432, y: 0.36, r: 0.023 }, { x: 0.5, y: 0.36, r: 0.023 }, { x: 0.568, y: 0.36, r: 0.023 },
      { x: 0.364, y: 0.41, r: 0.023 }, { x: 0.432, y: 0.41, r: 0.023 }, { x: 0.5, y: 0.41, r: 0.023 }, { x: 0.568, y: 0.41, r: 0.023 }, { x: 0.636, y: 0.41, r: 0.023 },
      { x: 0.364, y: 0.46, r: 0.023 }, { x: 0.432, y: 0.46, r: 0.023 }, { x: 0.5, y: 0.46, r: 0.023 }, { x: 0.568, y: 0.46, r: 0.023 }, { x: 0.636, y: 0.46, r: 0.023 },
      { x: 0.364, y: 0.51, r: 0.023 }, { x: 0.432, y: 0.51, r: 0.023 }, { x: 0.5, y: 0.51, r: 0.023 }, { x: 0.568, y: 0.51, r: 0.023 }, { x: 0.636, y: 0.51, r: 0.023 },
      { x: 0.432, y: 0.56, r: 0.023 }, { x: 0.5, y: 0.56, r: 0.023 }, { x: 0.568, y: 0.56, r: 0.023 },
    ],
  },
  infuse: {
    label: "Infuse",
    subtitle: "02 // DEEP SURGE",
    indicatorIndex: 1,
    dots: [
      { x: 0.432, y: 0.24, r: 0.023 }, { x: 0.5, y: 0.24, r: 0.023 }, { x: 0.568, y: 0.24, r: 0.023 },
      { x: 0.364, y: 0.29, r: 0.023 }, { x: 0.432, y: 0.29, r: 0.023 }, { x: 0.5, y: 0.29, r: 0.023 }, { x: 0.568, y: 0.29, r: 0.023 }, { x: 0.636, y: 0.29, r: 0.023 },
      { x: 0.364, y: 0.34, r: 0.023 }, { x: 0.432, y: 0.34, r: 0.023 }, { x: 0.5, y: 0.34, r: 0.023 }, { x: 0.568, y: 0.34, r: 0.023 }, { x: 0.636, y: 0.34, r: 0.023 },
      { x: 0.296, y: 0.39, r: 0.023 }, { x: 0.364, y: 0.39, r: 0.023 }, { x: 0.432, y: 0.39, r: 0.023 }, { x: 0.5, y: 0.39, r: 0.023 }, { x: 0.568, y: 0.39, r: 0.023 }, { x: 0.636, y: 0.39, r: 0.023 }, { x: 0.704, y: 0.39, r: 0.023 },
      { x: 0.296, y: 0.44, r: 0.023 }, { x: 0.364, y: 0.44, r: 0.023 }, { x: 0.432, y: 0.44, r: 0.023 }, { x: 0.5, y: 0.44, r: 0.023 }, { x: 0.568, y: 0.44, r: 0.023 }, { x: 0.636, y: 0.44, r: 0.023 }, { x: 0.704, y: 0.44, r: 0.023 },
      { x: 0.364, y: 0.49, r: 0.023 }, { x: 0.432, y: 0.49, r: 0.023 }, { x: 0.5, y: 0.49, r: 0.023 }, { x: 0.568, y: 0.49, r: 0.023 }, { x: 0.636, y: 0.49, r: 0.023 },
      { x: 0.364, y: 0.54, r: 0.023 }, { x: 0.432, y: 0.54, r: 0.023 }, { x: 0.5, y: 0.54, r: 0.023 }, { x: 0.568, y: 0.54, r: 0.023 }, { x: 0.636, y: 0.54, r: 0.023 },
      { x: 0.432, y: 0.59, r: 0.023 }, { x: 0.5, y: 0.59, r: 0.023 }, { x: 0.568, y: 0.59, r: 0.023 },
    ],
  },
  clean: {
    label: "Clean",
    subtitle: "03 // PORE PURIFY",
    indicatorIndex: 2,
    dots: [
      { x: 0.432, y: 0.27, r: 0.023 }, { x: 0.5, y: 0.27, r: 0.023 }, { x: 0.568, y: 0.27, r: 0.023 },
      { x: 0.364, y: 0.33, r: 0.023 }, { x: 0.432, y: 0.33, r: 0.023 }, { x: 0.5, y: 0.33, r: 0.023 }, { x: 0.568, y: 0.33, r: 0.023 }, { x: 0.636, y: 0.33, r: 0.023 },
      { x: 0.432, y: 0.39, r: 0.023 }, { x: 0.5, y: 0.39, r: 0.023 }, { x: 0.568, y: 0.39, r: 0.023 },
      { x: 0.364, y: 0.45, r: 0.023 }, { x: 0.432, y: 0.45, r: 0.023 }, { x: 0.5, y: 0.45, r: 0.023 }, { x: 0.568, y: 0.45, r: 0.023 }, { x: 0.636, y: 0.45, r: 0.023 },
      { x: 0.432, y: 0.51, r: 0.023 }, { x: 0.5, y: 0.51, r: 0.023 }, { x: 0.568, y: 0.51, r: 0.023 },
      { x: 0.5, y: 0.57, r: 0.023 },
    ],
  },
};

export class OledDisplayController {
  constructor() {
    this.canvas = document.createElement("canvas");
    this.canvas.width = 512;
    this.canvas.height = 1024;
    this.ctx = this.canvas.getContext("2d");

    this.texture = new THREE.CanvasTexture(this.canvas);
    this.texture.flipY = false;
    this.texture.colorSpace = THREE.SRGBColorSpace;
    this.texture.wrapS = THREE.ClampToEdgeWrapping;
    this.texture.wrapT = THREE.ClampToEdgeWrapping;
    this.texture.anisotropy = 8;

    this.modes = EMBEDDED_UI_MODES;
    this.currentMode = "hydrate";
    this.modeSwitchTime = 0;
    this.elapsed = 0;
  }

  async loadModes() {
    this.modes = EMBEDDED_UI_MODES;
    this.setMode("hydrate");
    return this.modes;
  }

  setMode(modeKey) {
    if (!this.modes || !this.modes[modeKey]) return;
    this.currentMode = modeKey;
    this.modeSwitchTime = this.elapsed;
  }

  cycleMode() {
    const order = ["hydrate", "infuse", "clean"];
    const next = order[(order.indexOf(this.currentMode) + 1) % order.length];
    this.setMode(next);
    return next;
  }

  update(dt, isSpraying = false) {
    this.elapsed += dt;
    if (!this.modes) return;
    const ctx = this.ctx, W = 512, H = 1024;
    ctx.fillStyle = "#000000";
    ctx.fillRect(0, 0, W, H);

    const tSince = this.elapsed - this.modeSwitchTime;
    const fadeAlpha = Math.min(1, tSince / 0.28);

    // Top status bar: Bluetooth + Battery
    ctx.save();
    ctx.globalAlpha = 0.88;
    ctx.strokeStyle = "#eef2f8";
    ctx.fillStyle = "#eef2f8";
    ctx.lineWidth = 4.5;
    ctx.lineCap = "round";
    ctx.lineJoin = "round";
    const bx = 58, by = 56, bh = 22;
    ctx.beginPath();
    ctx.moveTo(bx, by - bh); ctx.lineTo(bx + 13, by - bh * 0.5); ctx.lineTo(bx - 11, by + bh * 0.5);
    ctx.moveTo(bx, by - bh); ctx.lineTo(bx, by + bh); ctx.lineTo(bx + 13, by + bh * 0.5); ctx.lineTo(bx - 11, by - bh * 0.5);
    ctx.stroke();

    ctx.lineWidth = 4;
    ctx.strokeRect(386, 39, 80, 34);
    ctx.fillRect(377, 48, 5, 16);
    ctx.fillRect(395, 47, 62, 18);
    ctx.restore();

    const modeData = this.modes[this.currentMode];
    if (modeData && modeData.dots) {
      for (const d of modeData.dots) {
        const delay = Math.max(0, (0.65 - d.y) * 0.32);
        const lt = Math.max(0, (tSince - delay) / 0.32);
        const bloom = lt >= 1 ? 1 : 1 - Math.pow(1 - lt, 3);

        let pulse = 0.94 + 0.06 * Math.sin(this.elapsed * 2.4 - d.y * 5.0);
        let yOffset = (1 - bloom) * 15;
        let radScale = 0.25 + 0.75 * bloom;

        if (isSpraying) {
          const wave = Math.sin(this.elapsed * 13.5 - d.y * 16.0) * 0.5 + 0.5;
          pulse = 0.65 + 0.45 * wave;
          yOffset -= wave * 6.5;
          radScale *= 0.92 + 0.22 * wave;
        }

        if (bloom > 0.02) {
          ctx.beginPath();
          ctx.arc(d.x * W, d.y * H + yOffset, Math.max(1.2, d.r * W * radScale), 0, Math.PI * 2);
          ctx.fillStyle = `rgba(255,255,255,${Math.min(1, bloom * pulse).toFixed(3)})`;
          ctx.fill();
        }
      }
    }

    // Mode Label in Gilroy + Active Spraying Subtitle
    ctx.save();
    ctx.globalAlpha = fadeAlpha;
    ctx.fillStyle = "#ffffff";
    ctx.font = "600 76px 'Gilroy', -apple-system, BlinkMacSystemFont, sans-serif";
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillText(modeData.label, W * 0.5, H * 0.765 + (1 - fadeAlpha) * 10);

    if (isSpraying) {
      const blink = 0.65 + 0.35 * Math.sin(this.elapsed * 9.0);
      ctx.globalAlpha = fadeAlpha * blink;
      ctx.font = "600 28px 'Gilroy', sans-serif";
      ctx.fillStyle = "#dce8ff";
      ctx.fillText("● MISTING 3.8μm", W * 0.5, H * 0.852);
    }
    ctx.restore();

    const activeIdx = modeData.indicatorIndex ?? 0;
    for (let k = 0; k < 3; k++) {
      ctx.beginPath();
      ctx.arc(W * 0.5 + (k - 1) * 64, H * 0.935, k === activeIdx ? 12 : 9.5, 0, Math.PI * 2);
      ctx.fillStyle = k === activeIdx ? "rgba(255,255,255,0.96)" : "rgba(255,255,255,0.24)";
      ctx.fill();
    }

    ctx.fillStyle = "#000000";
    ctx.fillRect(0, 0, W, 8); ctx.fillRect(0, H - 8, W, 8);
    ctx.fillRect(0, 0, 8, H); ctx.fillRect(W - 8, 0, 8, H);
    this.texture.needsUpdate = true;
  }
}
