const SETTINGS_KEY = "towerbound.v2.settings";

export function loadSettings() {
  const defaults = {
    sound: true,
    master: 0.8,
    music: 0.55,
    sfx: 0.85,
    shake: true,
    reduce: false,
  };
  try {
    return { ...defaults, ...JSON.parse(localStorage.getItem(SETTINGS_KEY) || "{}") };
  } catch {
    return defaults;
  }
}

export function saveSettings(settings) {
  localStorage.setItem(SETTINGS_KEY, JSON.stringify(settings));
}

export class AudioDirector {
  constructor(settings) {
    this.settings = settings;
    this.ctx = null;
    this.master = null;
    this.musicGain = null;
    this.sfxGain = null;
    this.musicNodes = [];
    this.started = false;
    this.theme = "title";
  }

  async unlock() {
    if (this.started) return;
    const Ctx = window.AudioContext || window.webkitAudioContext;
    if (!Ctx) return;
    this.ctx = new Ctx();
    this.master = this.ctx.createGain();
    this.musicGain = this.ctx.createGain();
    this.sfxGain = this.ctx.createGain();
    this.musicGain.connect(this.master);
    this.sfxGain.connect(this.master);
    this.master.connect(this.ctx.destination);
    this.applySettings();
    if (this.ctx.state === "suspended") await this.ctx.resume();
    this.started = true;
    this.playTheme(this.theme);
  }

  applySettings() {
    if (!this.master) return;
    const on = this.settings.sound ? 1 : 0;
    this.master.gain.value = this.settings.master * on;
    this.musicGain.gain.value = this.settings.music;
    this.sfxGain.gain.value = this.settings.sfx;
  }

  stopMusic() {
    for (const n of this.musicNodes) {
      try { n.stop(); } catch {}
    }
    this.musicNodes = [];
  }

  playTheme(theme = "title") {
    this.theme = theme;
    if (!this.started || !this.ctx) return;
    this.stopMusic();
    const now = this.ctx.currentTime;
    const base = theme === "battle" ? 92 : theme === "boss" ? 78 : 110;
    const pattern = theme === "boss"
      ? [0, 3, 7, 10, 7, 3, 0, -2]
      : theme === "battle"
        ? [0, 5, 7, 12, 7, 5, 3, 0]
        : [0, 4, 7, 11, 7, 4, 2, 0];

    for (let i = 0; i < 8; i++) {
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      const filter = this.ctx.createBiquadFilter();
      osc.type = theme === "title" ? "triangle" : "sawtooth";
      const freq = base * Math.pow(2, pattern[i] / 12);
      osc.frequency.value = freq;
      filter.type = "lowpass";
      filter.frequency.value = theme === "title" ? 900 : 1400;
      const t0 = now + i * 0.42;
      gain.gain.setValueAtTime(0.0001, t0);
      gain.gain.exponentialRampToValueAtTime(theme === "title" ? 0.045 : 0.03, t0 + 0.05);
      gain.gain.exponentialRampToValueAtTime(0.0001, t0 + 0.38);
      osc.connect(filter);
      filter.connect(gain);
      gain.connect(this.musicGain);
      osc.start(t0);
      osc.stop(t0 + 0.4);
      this.musicNodes.push(osc);
    }

    // soft drone
    const drone = this.ctx.createOscillator();
    const dGain = this.ctx.createGain();
    drone.type = "sine";
    drone.frequency.value = base / 2;
    dGain.gain.value = theme === "title" ? 0.03 : 0.018;
    drone.connect(dGain);
    dGain.connect(this.musicGain);
    drone.start(now);
    drone.stop(now + 3.5);
    this.musicNodes.push(drone);

    clearTimeout(this._loop);
    this._loop = setTimeout(() => {
      if (this.theme === theme) this.playTheme(theme);
    }, 3400);
  }

  tone(freq, dur = 0.12, type = "square", vol = 0.08, slide = 0) {
    if (!this.started || !this.settings.sound) return;
    const t = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, t);
    if (slide) osc.frequency.exponentialRampToValueAtTime(Math.max(40, freq + slide), t + dur);
    gain.gain.setValueAtTime(vol, t);
    gain.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    osc.connect(gain);
    gain.connect(this.sfxGain);
    osc.start(t);
    osc.stop(t + dur + 0.02);
  }

  noise(kind) {
    switch (kind) {
      case "ui": this.tone(520, 0.08, "triangle", 0.05); break;
      case "confirm": this.tone(660, 0.1, "triangle", 0.06); this.tone(880, 0.14, "sine", 0.04); break;
      case "hit": this.tone(180, 0.09, "square", 0.07, -80); break;
      case "crit": this.tone(420, 0.08, "sawtooth", 0.06); this.tone(840, 0.12, "triangle", 0.05); break;
      case "roll": this.tone(240, 0.12, "triangle", 0.05, 120); break;
      case "heal": this.tone(520, 0.16, "sine", 0.05); this.tone(780, 0.2, "sine", 0.04); break;
      case "hurt": this.tone(120, 0.16, "sawtooth", 0.07, -60); break;
      case "pickup": this.tone(740, 0.1, "triangle", 0.05); break;
      case "death": this.tone(90, 0.35, "sawtooth", 0.08, -50); break;
      case "win": this.tone(523, 0.18, "triangle", 0.06); setTimeout(() => this.tone(659, 0.2, "triangle", 0.05), 120); setTimeout(() => this.tone(784, 0.28, "sine", 0.05), 240); break;
      case "boss": this.tone(70, 0.4, "sawtooth", 0.09, -20); break;
      default: this.tone(400, 0.08, "triangle", 0.04);
    }
  }
}
