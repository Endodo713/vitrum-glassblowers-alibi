// audio.js — VITRUM: The Glassblower's Alibi
// Procedural WebAudio engine. Zero audio files, zero network.
// All sounds are synthesized oscillators / filtered noise.
// AudioContext is created lazily on the first user gesture (autoplay policy).

class AudioEngine {
  constructor() {
    this.ctx = null;
    this.muted = false;
    this.ambientNodes = null;
    this._stepHigh = false;
  }

  // Create/resume the context. Safe to call on every gesture.
  ensure() {
    try {
      if (!this.ctx) {
        const AC = window.AudioContext || window.webkitAudioContext;
        if (!AC) return false;
        this.ctx = new AC();
      }
      if (this.ctx.state === 'suspended') void this.ctx.resume();
      return true;
    } catch (e) {
      return false;
    }
  }

  toggleMute() {
    this.muted = !this.muted;
    if (this.ambientNodes) this.ambientNodes.gain.gain.value = this.muted ? 0 : 0.018;
    return this.muted;
  }

  isMuted() {
    return this.muted === true;
  }

  // Short oscillator blip with exponential decay.
  _tone(freq, dur, type, peak, delay) {
    if (!this.ctx || this.muted) return;
    const t0 = this.ctx.currentTime + (delay || 0);
    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    osc.type = type || 'sine';
    osc.frequency.setValueAtTime(freq, t0);
    g.gain.setValueAtTime(0.0001, t0);
    g.gain.exponentialRampToValueAtTime(peak || 0.12, t0 + 0.012);
    g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
    osc.connect(g);
    g.connect(this.ctx.destination);
    osc.start(t0);
    osc.stop(t0 + dur + 0.05);
  }

  // Metallic UI click: two detuned square blips.
  playClickSfx() {
    this.ensure();
    this._tone(1180, 0.07, 'square', 0.05);
    this._tone(1760, 0.05, 'square', 0.03, 0.015);
  }

  // Discovery chime: warm major arpeggio (glass harmonics).
  playDiscoveryChime() {
    this.ensure();
    this._tone(659.25, 0.5, 'sine', 0.12);
    this._tone(830.61, 0.5, 'sine', 0.10, 0.09);
    this._tone(987.77, 0.7, 'sine', 0.10, 0.18);
    this._tone(1318.5, 0.9, 'sine', 0.07, 0.27);
  }

  // Footstep: short filtered-noise tap. Pitch alternates deterministically
  // (no Math.random) so left/right steps sound different but repeatable.
  playFootstep() {
    if (!this.ctx || this.muted) return;
    this._stepHigh = !this._stepHigh;
    try {
      const dur = 0.09;
      const t0 = this.ctx.currentTime;
      const len = Math.floor(this.ctx.sampleRate * dur);
      const buf = this.ctx.createBuffer(1, len, this.ctx.sampleRate);
      const data = buf.getChannelData(0);
      // Deterministic pseudo-noise from a fixed seed sequence.
      let s = this._stepHigh ? 22229 : 44441;
      for (let i = 0; i < len; i++) {
        s = (s * 1103515245 + 12345) & 0x7fffffff;
        data[i] = (s / 0x7fffffff - 0.5) * (1 - i / len);
      }
      const src = this.ctx.createBufferSource();
      src.buffer = buf;
      const filt = this.ctx.createBiquadFilter();
      filt.type = 'lowpass';
      filt.frequency.value = this._stepHigh ? 700 : 420;
      const g = this.ctx.createGain();
      g.gain.value = 0.10;
      src.connect(filt); filt.connect(g); g.connect(this.ctx.destination);
      src.start(t0);
    } catch (e) { /* audio is best-effort */ }
  }

  // Very low room hum (furnace drone + faint fifth). Started once, after
  // the first gesture. Best-effort: never throws.
  startAmbient() {
    if (!this.ctx || this.ambientNodes) return;
    try {
      const g = this.ctx.createGain();
      g.gain.value = this.muted ? 0 : 0.018;
      g.connect(this.ctx.destination);
      const o1 = this.ctx.createOscillator();
      o1.type = 'sine'; o1.frequency.value = 55;
      const o2 = this.ctx.createOscillator();
      o2.type = 'sine'; o2.frequency.value = 82.5;
      o1.connect(g); o2.connect(g);
      o1.start(); o2.start();
      this.ambientNodes = { gain: g, osc: [o1, o2] };
    } catch (e) { /* audio is best-effort */ }
  }
}

export const audio = new AudioEngine();
