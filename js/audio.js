/**
 * Procedural Web Audio synthesizer for G1111: Coral Manometer.
 * Generates underwater ambience and tactile SFX with zero external assets.
 */
class CoralAudio {
  constructor() {
    this.ctx = null;
    this.muted = false;
    this.ambientGain = null;
    this.ambientOsc = null;
    this.musicTimer = null;
    this.musicStep = 0;
    this.initialized = false;
  }

  unlock() {
    if (this.initialized) {
      if (this.ctx && this.ctx.state === "suspended") {
        this.ctx.resume().catch(() => {});
      }
      return;
    }
    const AudioCtx = window.AudioContext || window.webkitAudioContext;
    if (!AudioCtx) return;
    try {
      this.ctx = new AudioCtx();
      this.initialized = true;
      this.startAmbient();
    } catch {
      // Ignore audio errors on restricted devices
    }
  }

  startAmbient() {
    if (!this.ctx || this.ambientOsc) return;
    const osc = this.ctx.createOscillator();
    const filter = this.ctx.createBiquadFilter();
    const gain = this.ctx.createGain();
    osc.type = "sine";
    osc.frequency.value = 54;
    filter.type = "lowpass";
    filter.frequency.value = 140;
    gain.gain.value = this.muted ? 0 : 0.035;
    osc.connect(filter);
    filter.connect(gain);
    gain.connect(this.ctx.destination);
    osc.start();
    this.ambientOsc = osc;
    this.ambientGain = gain;

    // Gentle procedural underwater arpeggio music loop
    const scale = [196, 220, 261.63, 293.66, 329.63, 392, 440];
    this.musicTimer = setInterval(() => {
      if (this.muted || !this.ctx || this.ctx.state !== "running") return;
      const note = scale[this.musicStep % scale.length];
      this.musicStep = (this.musicStep + (Math.random() < 0.35 ? 2 : 1)) % scale.length;
      this._tone(note, note * 0.995, 1.35, "sine", 0.022);
      if (this.musicStep % 3 === 0) {
        this._tone(note * 0.5, note * 0.5, 1.8, "triangle", 0.016);
      }
    }, 1150);
  }

  toggleMute() {
    this.muted = !this.muted;
    if (this.ambientGain && this.ctx) {
      this.ambientGain.gain.setTargetAtTime(this.muted ? 0 : 0.035, this.ctx.currentTime, 0.08);
    }
    return this.muted;
  }

  _tone(freq, endFreq, duration, type = "sine", volume = 0.08) {
    if (this.muted || !this.ctx) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, now);
    if (endFreq !== freq) {
      osc.frequency.exponentialRampToValueAtTime(Math.max(20, endFreq), now + duration);
    }
    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.linearRampToValueAtTime(volume, now + 0.015);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + duration);
    osc.connect(gain);
    gain.connect(this.ctx.destination);
    osc.start(now);
    osc.stop(now + duration + 0.02);
  }

  jump() {
    this._tone(190, 420, 0.14, "sine", 0.07);
  }

  pump() {
    this._tone(260, 520, 0.11, "triangle", 0.075);
  }

  vent() {
    this._tone(420, 140, 0.16, "sawtooth", 0.045);
  }

  charge() {
    this._tone(520, 780, 0.12, "sine", 0.05);
  }

  balanced() {
    this._tone(440, 440, 0.18, "sine", 0.07);
    setTimeout(() => this._tone(554, 554, 0.18, "sine", 0.07), 90);
    setTimeout(() => this._tone(659, 659, 0.28, "triangle", 0.08), 180);
  }

  hurt() {
    this._tone(160, 68, 0.22, "sawtooth", 0.08);
  }

  warning() {
    this._tone(310, 260, 0.14, "square", 0.03);
  }

  victory() {
    const notes = [392, 494, 587, 784];
    notes.forEach((n, i) => {
      setTimeout(() => this._tone(n, n, 0.26, "triangle", 0.085), i * 110);
    });
  }

  fail() {
    this._tone(220, 82, 0.48, "sawtooth", 0.09);
  }
}

window.CoralAudio = CoralAudio;
