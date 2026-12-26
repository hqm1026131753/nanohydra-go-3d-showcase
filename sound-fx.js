// Pure WebAudio Tactile Hardware Synthesizer (Zero external audio dependencies)
export class TactileSoundEngine {
  constructor() {
    this.ctx = null;
    this.enabled = true;
    this.mistNode = null;
    this.mistGain = null;
  }

  _ensure() {
    if (!this.enabled) return null;
    if (!this.ctx) {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (AC) this.ctx = new AC();
    }
    if (this.ctx && this.ctx.state === "suspended") this.ctx.resume();
    return this.ctx;
  }

  toggle() {
    this.enabled = !this.enabled;
    if (!this.enabled) this.stopMist();
    else this.playClick(920);
    return this.enabled;
  }

  playClick(freq = 900, dur = 0.032, vol = 0.08) {
    const ctx = this._ensure();
    if (!ctx) return;
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = "triangle";
    osc.frequency.setValueAtTime(freq, now);
    osc.frequency.exponentialRampToValueAtTime(freq * 0.42, now + dur);
    gain.gain.setValueAtTime(vol, now);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + dur);
    osc.connect(gain).connect(ctx.destination);
    osc.start(now);
    osc.stop(now + dur + 0.005);
  }

  // Step 1: Select OLED Spray Mode
  playModeSelect(index = 0) {
    const freqs = [880, 1046, 1174];
    this.playClick(freqs[index % 3] || 960, 0.045, 0.075);
  }

  // Built-in G-Sensor Wrist Shake -> Soft Motion Whoosh + Crisp Haptic Detent Chime
  playShakeSwitch(index = 0) {
    const ctx = this._ensure();
    if (!ctx) return;
    const now = ctx.currentTime;

    // 1. Soft physical wrist-tilt air whoosh (filtered short noise)
    const len = Math.floor(ctx.sampleRate * 0.11);
    const buf = ctx.createBuffer(1, len, ctx.sampleRate);
    const data = buf.getChannelData(0);
    for (let i = 0; i < len; i++) data[i] = (Math.random() * 2 - 1) * Math.sin((i / len) * Math.PI);
    const src = ctx.createBufferSource();
    src.buffer = buf;
    const bp = ctx.createBiquadFilter();
    bp.type = "bandpass";
    bp.frequency.setValueAtTime(380, now);
    bp.frequency.exponentialRampToValueAtTime(1150, now + 0.09);
    bp.Q.value = 1.6;
    const wg = ctx.createGain();
    wg.gain.setValueAtTime(0.036, now);
    wg.gain.exponentialRampToValueAtTime(0.0001, now + 0.105);
    src.connect(bp).connect(wg).connect(ctx.destination);
    src.start(now);

    // 2. Crisp IMU sensor detent + crystalline mode confirmation note at +52ms
    const freqs = [880, 1046.5, 1318.5];
    const f = freqs[((index % 3) + 3) % 3] || 988;
    const t2 = now + 0.052;
    const o1 = ctx.createOscillator();
    const g1 = ctx.createGain();
    o1.type = "sine";
    o1.frequency.setValueAtTime(f * 0.75, t2);
    o1.frequency.exponentialRampToValueAtTime(f, t2 + 0.065);
    g1.gain.setValueAtTime(0.065, t2);
    g1.gain.exponentialRampToValueAtTime(0.0001, t2 + 0.09);
    o1.connect(g1).connect(ctx.destination);
    o1.start(t2);
    o1.stop(t2 + 0.095);
  }

  // Step 2: Click Front Concave Circular [ O ] Button to Toggle Mist
  playOButtonToggle(active) {
    const ctx = this._ensure();
    if (!ctx) return;
    const now = ctx.currentTime;
    // Crisp tactile dome switch click
    this.playClick(active ? 1120 : 720, 0.028, 0.095);
    // Subtle secondary confirmation tone
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = "sine";
    osc.frequency.setValueAtTime(active ? 660 : 520, now + 0.02);
    osc.frequency.exponentialRampToValueAtTime(active ? 1320 : 360, now + 0.09);
    gain.gain.setValueAtTime(0.04, now + 0.02);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.095);
    osc.connect(gain).connect(ctx.destination);
    osc.start(now + 0.02);
    osc.stop(now + 0.1);
  }

  // Top Button Push-Down -> Mechanical Spring Release -> Rear Pod Pops Up
  playTopLatchEject() {
    const ctx = this._ensure();
    if (!ctx) return;
    const now = ctx.currentTime;

    // Stage 1 (t = 0ms): Anodized top metal button bottom-out click
    const o1 = ctx.createOscillator();
    const g1 = ctx.createGain();
    o1.type = "triangle";
    o1.frequency.setValueAtTime(1280, now);
    o1.frequency.exponentialRampToValueAtTime(340, now + 0.03);
    g1.gain.setValueAtTime(0.11, now);
    g1.gain.exponentialRampToValueAtTime(0.0001, now + 0.032);
    o1.connect(g1).connect(ctx.destination);
    o1.start(now);
    o1.stop(now + 0.035);

    // Stage 2 (t = +105ms): Spring latch release + airy cartridge pop-up
    const t2 = now + 0.105;
    const o2 = ctx.createOscillator();
    const g2 = ctx.createGain();
    o2.type = "sine";
    o2.frequency.setValueAtTime(290, t2);
    o2.frequency.exponentialRampToValueAtTime(760, t2 + 0.11);
    g2.gain.setValueAtTime(0.09, t2);
    g2.gain.exponentialRampToValueAtTime(0.0001, t2 + 0.12);
    o2.connect(g2).connect(ctx.destination);
    o2.start(t2);
    o2.stop(t2 + 0.13);
  }

  // Push Popped Serum Pod Back Down -> Solid Click-Lock
  playPodSnapLock() {
    const ctx = this._ensure();
    if (!ctx) return;
    const now = ctx.currentTime;
    const o1 = ctx.createOscillator();
    const g1 = ctx.createGain();
    o1.type = "triangle";
    o1.frequency.setValueAtTime(520, now);
    o1.frequency.exponentialRampToValueAtTime(175, now + 0.055);
    g1.gain.setValueAtTime(0.12, now);
    g1.gain.exponentialRampToValueAtTime(0.0001, now + 0.06);
    o1.connect(g1).connect(ctx.destination);
    o1.start(now);
    o1.stop(now + 0.065);
  }

  startMist() {
    const ctx = this._ensure();
    if (!ctx || this.mistNode) return;
    const len = ctx.sampleRate * 1.5;
    const buf = ctx.createBuffer(1, len, ctx.sampleRate);
    const data = buf.getChannelData(0);
    for (let i = 0; i < len; i++) data[i] = Math.random() * 2 - 1;

    const src = ctx.createBufferSource();
    src.buffer = buf;
    src.loop = true;

    const bp = ctx.createBiquadFilter();
    bp.type = "bandpass";
    bp.frequency.value = 3900;
    bp.Q.value = 1.4;

    const gain = ctx.createGain();
    gain.gain.setValueAtTime(0.0001, ctx.currentTime);
    gain.gain.linearRampToValueAtTime(0.032, ctx.currentTime + 0.12);

    src.connect(bp).connect(gain).connect(ctx.destination);
    src.start();
    this.mistNode = src;
    this.mistGain = gain;
  }

  stopMist() {
    if (!this.mistNode || !this.ctx) return;
    const now = this.ctx.currentTime;
    try {
      this.mistGain.gain.cancelScheduledValues(now);
      this.mistGain.gain.setValueAtTime(this.mistGain.gain.value, now);
      this.mistGain.gain.exponentialRampToValueAtTime(0.0001, now + 0.1);
      const n = this.mistNode;
      setTimeout(() => { try { n.stop(); n.disconnect(); } catch {} }, 120);
    } catch {}
    this.mistNode = null;
    this.mistGain = null;
  }
}
