import { CLASSES } from "./data.js";

export class UI {
  constructor({ audio, settings, onSettingsChange }) {
    this.audio = audio;
    this.settings = settings;
    this.onSettingsChange = onSettingsChange;
    this.current = "boot";
    this.settingsReturn = "menu";
    this.selectedClass = null;
    this.titleRaf = 0;

    this.els = {
      hud: document.getElementById("hud"),
      touch: document.getElementById("touch"),
      toast: document.getElementById("toast"),
      classGrid: document.getElementById("class-grid"),
      btnStart: document.getElementById("btn-start"),
      btnContinue: document.getElementById("btn-continue"),
      bootFill: document.getElementById("boot-fill"),
      bootText: document.getElementById("boot-text"),
    };

    this.bindNav();
    this.bindSettings();
    this.renderClasses();
  }

  bindNav() {
    document.querySelectorAll("[data-nav]").forEach((btn) => {
      btn.addEventListener("click", async () => {
        await this.audio.unlock();
        this.audio.noise("ui");
        const nav = btn.getAttribute("data-nav");
        this.handleNav(nav);
      });
    });
    document.getElementById("btn-pause")?.addEventListener("click", () => {
      this.audio.noise("ui");
      this.onPause?.();
    });
  }

  handleNav(nav) {
    if (nav === "menu") this.setScreen("menu");
    if (nav === "title") this.setScreen("title");
    if (nav === "class") this.setScreen("class");
    if (nav === "settings") {
      this.settingsReturn = this.current || "menu";
      this.setScreen("settings");
    }
    if (nav === "back-settings") this.setScreen(this.settingsReturn === "pause" ? "pause" : this.settingsReturn || "menu");
    if (nav === "legacy") location.href = "legacy/";
    if (nav === "resume") this.onResume?.();
    if (nav === "menu-quit") this.onQuit?.();
    if (nav === "continue") this.onContinue?.();
    if (nav === "retry") this.onRetry?.();
  }

  bindSettings() {
    const map = [
      ["set-sound", "sound", "checked"],
      ["set-master", "master", "value"],
      ["set-music", "music", "value"],
      ["set-sfx", "sfx", "value"],
      ["set-shake", "shake", "checked"],
      ["set-reduce", "reduce", "checked"],
    ];
    for (const [id, key, prop] of map) {
      const el = document.getElementById(id);
      if (!el) continue;
      if (prop === "checked") el.checked = !!this.settings[key];
      else el.value = this.settings[key];
      el.addEventListener("input", () => {
        this.settings[key] = prop === "checked" ? el.checked : parseFloat(el.value);
        this.onSettingsChange?.(this.settings);
        this.audio.applySettings();
      });
    }
  }

  renderClasses() {
    const grid = this.els.classGrid;
    grid.innerHTML = "";
    for (const c of CLASSES) {
      const btn = document.createElement("button");
      btn.type = "button";
      btn.className = "class-card";
      btn.innerHTML = `<h3>${c.name}</h3><p>${c.blurb}</p><div class="stats">${c.tags.map((t) => `<span>${t}</span>`).join("")}</div>`;
      btn.addEventListener("click", () => {
        this.audio.noise("ui");
        this.selectedClass = c;
        grid.querySelectorAll(".class-card").forEach((n) => n.classList.remove("selected"));
        btn.classList.add("selected");
        this.els.btnStart.disabled = false;
      });
      grid.appendChild(btn);
    }
    this.els.btnStart.addEventListener("click", () => {
      if (!this.selectedClass) return;
      this.audio.noise("confirm");
      this.onStart?.(this.selectedClass);
    });
  }

  setContinueEnabled(on) {
    this.els.btnContinue.disabled = !on;
  }

  setScreen(name) {
    this.current = name;
    document.querySelectorAll(".screen").forEach((s) => s.classList.remove("active"));
    if (!name) {
      cancelAnimationFrame(this.titleRaf);
      return;
    }
    const el = document.getElementById(`screen-${name}`);
    el?.classList.add("active");
    if (name === "title") this.startTitleAnim();
    else cancelAnimationFrame(this.titleRaf);
  }

  showHud(on) {
    this.els.hud.classList.toggle("hidden", !on);
    const touch = this.inputTouch;
    if (touch) this.els.touch.classList.toggle("hidden", !on);
  }

  setTouchVisible(on) {
    this.inputTouch = on;
    this.els.touch.classList.toggle("hidden", !on || this.els.hud.classList.contains("hidden"));
  }

  setObjective(text) {
    const el = document.getElementById("hud-objective");
    if (el) el.textContent = text;
  }

  updateHud(player, objective) {
    if (!player) return;
    document.getElementById("hud-name").textContent = player.name;
    document.getElementById("hud-class").textContent = player.className;
    document.getElementById("hud-objective").textContent = objective;
    document.getElementById("hud-gold").textContent = `◈ ${player.gold}`;
    document.getElementById("hud-kills").textContent = `⚔ ${player.kills}`;
    const hpPct = player.hp / player.maxHp;
    const staPct = player.sta / player.maxSta;
    document.getElementById("bar-hp").style.transform = `scaleX(${Math.max(0, hpPct)})`;
    document.getElementById("bar-sta").style.transform = `scaleX(${Math.max(0, staPct)})`;
    document.getElementById("txt-hp").textContent = `${Math.ceil(player.hp)} / ${player.maxHp}`;
    document.getElementById("txt-sta").textContent = `${Math.ceil(player.sta)} / ${player.maxSta}`;

    const setSkill = (name, cd, max = 1) => {
      const el = document.querySelector(`.skill[data-skill="${name}"]`);
      if (!el) return;
      el.classList.toggle("cooling", cd > 0);
    };
    setSkill("burst", player.burstCd);
    setSkill("heal", player.healCd || player.healCharges <= 0);
    setSkill("roll", player.rollT > 0 ? 0.01 : 0);
  }

  showResults(kind, player) {
    this.setScreen(kind);
    const root = document.getElementById(kind === "dead" ? "dead-stats" : "win-stats");
    const summary = document.getElementById("dead-summary");
    if (summary && kind === "dead") summary.textContent = `Slain after ${formatTime(player.time)} in the climb. Gold carried: ${player.gold}.`;
    root.innerHTML = `
      <div><b>${player.kills}</b><span>Kills</span></div>
      <div><b>${player.gold}</b><span>Gold</span></div>
      <div><b>${formatTime(player.time)}</b><span>Time</span></div>
    `;
  }

  toast(text) {
    const el = this.els.toast;
    el.textContent = text;
    el.classList.add("show");
    clearTimeout(this._toastT);
    this._toastT = setTimeout(() => el.classList.remove("show"), 2800);
  }

  async boot() {
    this.setScreen("boot");
    for (let i = 0; i <= 100; i += 4) {
      this.els.bootFill.style.width = `${i}%`;
      this.els.bootText.textContent = i < 40 ? "Kindling the climb…" : i < 75 ? "Drawing Havenreach…" : "Opening the first gate…";
      await wait(16);
    }
  }

  startTitleAnim() {
    const canvas = document.getElementById("title-bg");
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    const resize = () => {
      const dpr = Math.min(2, devicePixelRatio || 1);
      canvas.width = innerWidth * dpr;
      canvas.height = innerHeight * dpr;
    };
    resize();
    addEventListener("resize", resize);
    const trees = Array.from({ length: 28 }, (_, i) => ({
      x: Math.random(),
      y: 0.45 + Math.random() * 0.5,
      s: 0.6 + Math.random() * 1.4,
      layer: (i % 3) + 1,
    }));
    const fireflies = Array.from({ length: 40 }, () => ({
      x: Math.random(),
      y: Math.random(),
      r: 1 + Math.random() * 2,
      p: Math.random() * Math.PI * 2,
    }));
    const tick = (t) => {
      if (this.current !== "title") return;
      const w = canvas.width;
      const h = canvas.height;
      const g = ctx.createLinearGradient(0, 0, 0, h);
      g.addColorStop(0, "#10261b");
      g.addColorStop(0.45, "#0a1711");
      g.addColorStop(1, "#050a07");
      ctx.fillStyle = g;
      ctx.fillRect(0, 0, w, h);

      // tower silhouette
      const tx = w * 0.72;
      const base = h * 0.78;
      softTower(ctx, tx, base, h * 0.55, t / 1000);

      // forest layers
      for (const tr of trees) {
        const par = tr.layer * 8;
        const x = ((tr.x * w + Math.sin(t * 0.0002 * tr.layer) * par) % w + w) % w;
        const y = tr.y * h;
        drawTitleTree(ctx, x, y, tr.s * (h * 0.08), tr.layer);
      }

      // lantern glow wash
      const lg = ctx.createRadialGradient(w * 0.28, h * 0.55, 0, w * 0.28, h * 0.55, w * 0.4);
      lg.addColorStop(0, "rgba(255,180,80,0.12)");
      lg.addColorStop(1, "rgba(0,0,0,0)");
      ctx.fillStyle = lg;
      ctx.fillRect(0, 0, w, h);

      for (const f of fireflies) {
        const x = (f.x + Math.sin(t * 0.0007 + f.p) * 0.02) * w;
        const y = (f.y + Math.cos(t * 0.0009 + f.p) * 0.02) * h;
        const a = 0.35 + Math.sin(t * 0.005 + f.p) * 0.25;
        ctx.fillStyle = `rgba(190,255,170,${a})`;
        ctx.beginPath();
        ctx.arc(x, y, f.r * (devicePixelRatio || 1), 0, Math.PI * 2);
        ctx.fill();
      }
      this.titleRaf = requestAnimationFrame(tick);
    };
    this.titleRaf = requestAnimationFrame(tick);
  }
}

function wait(ms) { return new Promise((r) => setTimeout(r, ms)); }
function formatTime(s) {
  const m = Math.floor(s / 60);
  const r = Math.floor(s % 60);
  return `${m}:${String(r).padStart(2, "0")}`;
}
function drawTitleTree(ctx, x, y, s, layer) {
  ctx.fillStyle = layer === 1 ? "#143224" : layer === 2 ? "#1b4030" : "#24523c";
  ctx.beginPath();
  ctx.moveTo(x, y - s * 2.2);
  ctx.lineTo(x - s, y);
  ctx.lineTo(x + s, y);
  ctx.fill();
  ctx.fillStyle = "#2a1c14";
  ctx.fillRect(x - s * 0.1, y, s * 0.2, s * 0.35);
}
function softTower(ctx, x, base, height, time) {
  ctx.fillStyle = "#0d1a14";
  ctx.beginPath();
  ctx.moveTo(x - 50, base);
  ctx.lineTo(x - 40, base - height);
  ctx.lineTo(x + 40, base - height);
  ctx.lineTo(x + 55, base);
  ctx.fill();
  // windows
  for (let i = 0; i < 6; i++) {
    const yy = base - height * (0.2 + i * 0.12);
    const flicker = 0.45 + Math.sin(time * 3 + i) * 0.15;
    ctx.fillStyle = `rgba(255,180,80,${flicker})`;
    ctx.fillRect(x - 8, yy, 7, 10);
    ctx.fillRect(x + 6, yy, 7, 10);
  }
  // spire
  ctx.fillStyle = "#12261c";
  ctx.beginPath();
  ctx.moveTo(x, base - height - 70);
  ctx.lineTo(x - 28, base - height);
  ctx.lineTo(x + 28, base - height);
  ctx.fill();
}
