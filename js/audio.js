export class SoundEngine {
  constructor() {
    this.ctx = null;
    this.master = null;
    this.distCurve = null;
    this.muted = false;
    this.bpm = 124;
    this.stepAccum = 0;
    this.stepIndex = 0;
    this.beatPhase = 0; // 0..1 within quarter-note beat
    this.eqLevels = new Array(16).fill(0.18);
  }

  init() {
    if (this.ctx) {
      if (this.ctx.state === "suspended") {
        this.ctx.resume().catch(() => {});
      }
      return;
    }
    try {
      const AudioCtx = window.AudioContext || window.webkitAudioContext;
      if (!AudioCtx) return;
      this.ctx = new AudioCtx();
      this.master = this.ctx.createGain();
      this.master.gain.value = this.muted ? 0 : 0.34;
      this.master.connect(this.ctx.destination);
      this.distCurve = this.makeDistortionCurve(78);
    } catch (_) {
      this.ctx = null;
    }
  }

  setMuted(muted) {
    this.muted = muted;
    try {
      if (this.master && this.ctx) {
        this.master.gain.setTargetAtTime(muted ? 0 : 0.34, this.ctx.currentTime, 0.02);
      }
    } catch (_) {}
  }

  setBpm(bpm) {
    this.bpm = bpm || 124;
  }

  vibrate(pattern) {
    try {
      if (typeof navigator !== "undefined" && navigator.vibrate) {
        navigator.vibrate(pattern);
      }
    } catch (_) {}
  }

  makeDistortionCurve(amount) {
    const n = 44100;
    const curve = new Float32Array(n);
    const deg = Math.PI / 180;
    for (let i = 0; i < n; i++) {
      const x = (i * 2) / n - 1;
      curve[i] = ((3 + amount) * x * 20 * deg) / (Math.PI + amount * Math.abs(x));
    }
    return curve;
  }

  getBeatPhase() {
    return this.beatPhase;
  }

  // Returns 'perfect' | 'good' | 'normal' relative to beat center (0.0 / 1.0 or 0.5)
  getBeatAccuracy() {
    // Beat hits on phase near 0 (or 1) -> map to centered distance around 0
    const dist = Math.min(this.beatPhase, 1 - this.beatPhase);
    if (dist <= 0.16) return "perfect";
    if (dist <= 0.29) return "good";
    return "normal";
  }

  playGuitarNote(freq, startOffset, duration, volume = 0.2, bendTo = null) {
    if (!this.ctx || !this.master || this.muted) return;
    try {
      const now = this.ctx.currentTime + startOffset;
      const osc = this.ctx.createOscillator();
      const osc2 = this.ctx.createOscillator();
      const shaper = this.ctx.createWaveShaper();
      const filter = this.ctx.createBiquadFilter();
      const gain = this.ctx.createGain();

      osc.type = "sawtooth";
      osc2.type = "square";
      osc.frequency.setValueAtTime(freq, now);
      osc2.frequency.setValueAtTime(freq * 1.005, now);

      if (bendTo) {
        osc.frequency.exponentialRampToValueAtTime(bendTo, now + duration * 0.7);
        osc2.frequency.exponentialRampToValueAtTime(bendTo * 1.005, now + duration * 0.7);
      }

      shaper.curve = this.distCurve;
      shaper.oversample = "2x";

      filter.type = "lowpass";
      filter.frequency.setValueAtTime(2900, now);
      filter.frequency.exponentialRampToValueAtTime(860, now + duration);

      gain.gain.setValueAtTime(0.001, now);
      gain.gain.linearRampToValueAtTime(volume, now + 0.012);
      gain.gain.exponentialRampToValueAtTime(0.001, now + duration);

      osc.connect(shaper);
      osc2.connect(shaper);
      shaper.connect(filter);
      filter.connect(gain);
      gain.connect(this.master);

      osc.start(now);
      osc2.start(now);
      osc.stop(now + duration + 0.02);
      osc2.stop(now + duration + 0.02);
    } catch (_) {}
  }

  playRiffWave(accuracy = "normal") {
    this.init();
    const scale = [164.81, 196.0, 220.0, 246.94, 293.66];
    const root = scale[Math.floor(Math.random() * scale.length)];
    if (accuracy === "perfect") {
      this.playGuitarNote(root, 0, 0.18, 0.22, root * 1.15);
      this.playGuitarNote(root * 1.5, 0.03, 0.2, 0.18);
      this.playGuitarNote(root * 2, 0.06, 0.22, 0.16);
      this.vibrate(18);
    } else {
      this.playGuitarNote(root, 0, 0.14, 0.18, root * 1.12);
      this.playGuitarNote(root * 1.5, 0.04, 0.15, 0.13);
      this.vibrate(10);
    }
  }

  playCatch(combo) {
    this.init();
    const base = 220 * Math.pow(1.045, Math.min(combo, 10));
    this.playGuitarNote(base, 0, 0.16, 0.19);
    this.playGuitarNote(base * 1.25, 0.05, 0.17, 0.17);
    this.playGuitarNote(base * 1.5, 0.1, 0.22, 0.19);
    this.playGuitarNote(base * 2, 0.15, 0.24, 0.15);
    this.vibrate([12, 20, 14]);
  }

  playDash() {
    this.init();
    if (!this.ctx || !this.master || this.muted) return;
    try {
      const now = this.ctx.currentTime;
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      osc.type = "triangle";
      osc.frequency.setValueAtTime(520, now);
      osc.frequency.exponentialRampToValueAtTime(140, now + 0.18);
      gain.gain.setValueAtTime(0.18, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.19);
      osc.connect(gain);
      gain.connect(this.master);
      osc.start(now);
      osc.stop(now + 0.2);
    } catch (_) {}
    this.vibrate(14);
  }

  playPowerup() {
    this.init();
    [329.63, 440, 523.25, 659.25].forEach((n, idx) =>
      this.playGuitarNote(n, idx * 0.055, 0.16, 0.16)
    );
    this.vibrate(20);
  }

  playBump() {
    this.init();
    this.playGuitarNote(98, 0, 0.22, 0.26, 62);
    this.playGuitarNote(104, 0.02, 0.22, 0.2, 68);
    this.vibrate([45, 25, 45]);
  }

  playBossSpawn() {
    this.init();
    [146.83, 138.59, 130.81, 110.0].forEach((n, idx) =>
      this.playGuitarNote(n, idx * 0.11, 0.26, 0.24)
    );
    this.vibrate([40, 30, 60]);
  }

  playBossHit() {
    this.init();
    this.playGuitarNote(220, 0, 0.12, 0.22, 330);
    this.playGuitarNote(440, 0.04, 0.14, 0.18);
    this.vibrate(24);
  }

  playBossDefeat() {
    this.init();
    [293.66, 369.99, 440, 587.33, 739.99].forEach((n, idx) =>
      this.playGuitarNote(n, idx * 0.075, 0.3, 0.22)
    );
    this.vibrate([30, 30, 50, 30, 80]);
  }

  playStageClear() {
    this.init();
    [329.63, 392.0, 493.88, 659.25, 783.99].forEach((n, idx) =>
      this.playGuitarNote(n, idx * 0.09, 0.34, 0.22)
    );
    this.vibrate([25, 30, 55]);
  }

  playSoloStart() {
    this.init();
    [329.63, 392, 440, 493.88, 587.33, 659.25, 783.99].forEach((n, idx) =>
      this.playGuitarNote(n, idx * 0.045, 0.2, 0.19)
    );
    this.vibrate([20, 20, 45]);
  }

  playGameOver() {
    this.init();
    [329.63, 293.66, 246.94, 164.81].forEach((n, idx) =>
      this.playGuitarNote(n, idx * 0.12, 0.34, 0.2)
    );
    this.vibrate([60, 40, 80]);
  }

  playUiClick() {
    this.init();
    this.playGuitarNote(523.25, 0, 0.07, 0.11);
  }

  playKick() {
    if (!this.ctx || !this.master || this.muted) return;
    try {
      const now = this.ctx.currentTime;
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      osc.type = "sine";
      osc.frequency.setValueAtTime(135, now);
      osc.frequency.exponentialRampToValueAtTime(42, now + 0.11);
      gain.gain.setValueAtTime(0.24, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.13);
      osc.connect(gain);
      gain.connect(this.master);
      osc.start(now);
      osc.stop(now + 0.14);
    } catch (_) {}
  }

  playSnare() {
    if (!this.ctx || !this.master || this.muted) return;
    try {
      const now = this.ctx.currentTime;
      const bufferSize = Math.floor(this.ctx.sampleRate * 0.09);
      const buffer = this.ctx.createBuffer(1, bufferSize, this.ctx.sampleRate);
      const data = buffer.getChannelData(0);
      for (let i = 0; i < bufferSize; i++) {
        data[i] = (Math.random() * 2 - 1) * Math.exp(-i / (bufferSize * 0.35));
      }
      const src = this.ctx.createBufferSource();
      src.buffer = buffer;
      const filter = this.ctx.createBiquadFilter();
      filter.type = "highpass";
      filter.frequency.value = 950;
      const gain = this.ctx.createGain();
      gain.gain.setValueAtTime(0.11, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.09);
      src.connect(filter);
      filter.connect(gain);
      gain.connect(this.master);
      src.start(now);
    } catch (_) {}
  }

  playBass(freq) {
    if (!this.ctx || !this.master || this.muted) return;
    try {
      const now = this.ctx.currentTime;
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      osc.type = "sawtooth";
      osc.frequency.setValueAtTime(freq, now);
      const filter = this.ctx.createBiquadFilter();
      filter.type = "lowpass";
      filter.frequency.value = 420;
      gain.gain.setValueAtTime(0.08, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.14);
      osc.connect(filter);
      filter.connect(gain);
      gain.connect(this.master);
      osc.start(now);
      osc.stop(now + 0.15);
    } catch (_) {}
  }

  updateBeat(dt, soloMode, level) {
    for (let i = 0; i < this.eqLevels.length; i++) {
      this.eqLevels[i] = Math.max(0.14, this.eqLevels[i] - dt * 2.5);
    }
    const effectiveBpm = Math.min(176, this.bpm + (level - 1) * 3 + (soloMode ? 14 : 0));
    const beatDur = 60 / effectiveBpm;
    const eighthDur = beatDur / 2;

    this.beatPhase = (this.beatPhase + dt / beatDur) % 1;
    this.stepAccum += dt;

    if (this.stepAccum >= eighthDur) {
      this.stepAccum -= eighthDur;
      const step = this.stepIndex % 8;
      this.stepIndex++;

      if (step === 0 || step === 3 || step === 4) {
        this.playKick();
        this.eqLevels[0] = 0.96;
        this.eqLevels[1] = 0.84;
        this.eqLevels[14] = 0.84;
        this.eqLevels[15] = 0.96;
      }
      if (step === 2 || step === 6) {
        this.playSnare();
        for (let k = 5; k <= 10; k++) {
          this.eqLevels[k] = 0.65 + Math.random() * 0.25;
        }
      }

      const bassNotes = [82.41, 82.41, 98.0, 82.41, 110.0, 98.0, 82.41, 73.42];
      this.playBass(bassNotes[step]);
      const barIdx = 2 + (step % 12);
      this.eqLevels[barIdx] = Math.max(this.eqLevels[barIdx], 0.78);
    }
  }
}
