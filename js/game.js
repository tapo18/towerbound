import { CLASSES, SAVE_KEY } from "./data.js";
import { createWorld } from "./world.js";
import { makePlayer, makeEnemy, makeChest, updatePlayer, updateEnemy, updateProjectile } from "./entities.js";
import { FX } from "./fx.js";
import { resizeCanvas, drawWorld, drawEntity, drawNpc, drawProjectile, updateCamera } from "./render.js";
import { dist } from "./util.js";

export class Game {
  constructor({ canvas, input, audio, settings, ui }) {
    this.canvas = canvas;
    this.ctx = canvas.getContext("2d");
    this.input = input;
    this.audio = audio;
    this.settings = settings;
    this.ui = ui;
    this.fx = new FX();
    this.camera = { x: 0, y: 0, zoom: 1 };
    this.running = false;
    this.paused = false;
    this.zoneId = "haven";
    this.world = null;
    this.player = null;
    this.enemies = [];
    this.chests = [];
    this.projectiles = [];
    this.selectedClass = CLASSES[0];
    this.dpr = 1;
    this._last = 0;
    this._talkCd = 0;
    this._nearNpc = null;
    this.seed = 42;

    addEventListener("resize", () => this.resize());
  }

  resize() {
    this.dpr = resizeCanvas(this.canvas);
    // keep world units stable-ish: zoom based on short side
    this.camera.zoom = Math.max(0.9, Math.min(1.35, (Math.min(window.innerWidth, window.innerHeight) / 900) * this.dpr));
  }

  toast(text) { this.ui.toast(text); }

  hasSave() {
    try { return !!localStorage.getItem(SAVE_KEY); } catch { return false; }
  }

  save() {
    if (!this.player || this.player.dead) return;
    const data = {
      classId: this.player.classId,
      zoneId: this.zoneId,
      x: this.player.x,
      y: this.player.y,
      hp: this.player.hp,
      sta: this.player.sta,
      gold: this.player.gold,
      kills: this.player.kills,
      healCharges: this.player.healCharges,
      quest: this.player.quest,
      time: this.player.time,
      damageDealt: this.player.damageDealt,
      seed: this.seed,
    };
    localStorage.setItem(SAVE_KEY, JSON.stringify(data));
  }

  loadSave() {
    const raw = localStorage.getItem(SAVE_KEY);
    if (!raw) return false;
    const data = JSON.parse(raw);
    const cls = CLASSES.find((c) => c.id === data.classId) || CLASSES[0];
    this.selectedClass = cls;
    this.seed = data.seed || 42;
    this.start(cls, data.zoneId || "haven", data);
    return true;
  }

  start(cls = this.selectedClass, zoneId = "haven", save = null) {
    this.selectedClass = cls;
    this.zoneId = zoneId;
    this.fx.clear();
    this.projectiles = [];
    this.loadZone(zoneId, save);
    this.running = true;
    this.paused = false;
    this.ui.showHud(true);
    this.ui.setScreen(null);
    this.audio.playTheme(this.world.music);
    this.resize();
    this._last = performance.now();
    requestAnimationFrame((t) => this.loop(t));
  }

  loadZone(zoneId, save = null) {
    this.zoneId = zoneId;
    this.world = createWorld(zoneId, this.seed);
    this.enemies = [];
    this.chests = [];
    const playerSpawn = this.world.spawns.find((s) => s.kind === "player");
    if (!this.player) {
      this.player = makePlayer(this.selectedClass, playerSpawn.x, playerSpawn.y);
    }

    if (save) {
      this.player.hp = save.hp ?? this.player.hp;
      this.player.sta = save.sta ?? this.player.sta;
      this.player.gold = save.gold ?? this.player.gold;
      this.player.kills = save.kills ?? this.player.kills;
      this.player.healCharges = save.healCharges ?? this.player.healCharges;
      this.player.quest = save.quest || this.player.quest;
      this.player.time = save.time || this.player.time;
      this.player.damageDealt = save.damageDealt || this.player.damageDealt;
      this.player.dead = false;
      if (save.zoneId === zoneId && save.x != null && save.y != null) {
        this.player.x = save.x;
        this.player.y = save.y;
      } else {
        this.player.x = playerSpawn.x;
        this.player.y = playerSpawn.y;
      }
    } else {
      this.player.x = playerSpawn.x;
      this.player.y = playerSpawn.y;
    }

    for (const s of this.world.spawns) {
      if (s.kind === "player") continue;
      if (s.kind === "chest") this.chests.push(makeChest(s.x, s.y));
      else this.enemies.push(makeEnemy(s.kind, s.x, s.y, s.elite));
    }
    this.camera.x = this.player.x - this.canvas.width / (2 * this.camera.zoom);
    this.camera.y = this.player.y - this.canvas.height / (2 * this.camera.zoom);
    this.ui.setObjective(this.objectiveText());
    this.toast(`Entered ${this.world.name}`);
  }

  objectiveText() {
    const q = this.player.quest;
    if (this.zoneId === "haven") {
      return q.hale
        ? "North gate: begin Into the Green."
        : "Speak with Guildmaster Hale — The Lamp and the Ladder.";
    }
    if (this.zoneId === "wilds") {
      if (q.doorOpen) return "The Guardian Doors are open — climb north.";
      const slime = `${q.slimes || 0}/${q.slimeNeed}`;
      const gob = `${q.goblins || 0}/${q.goblinNeed}`;
      const shrine = q.shrine ? "Shrine lit" : "Kindle the Meadow Shrine";
      return `Into the Green · Slimes ${slime} · Goblins ${gob} · ${shrine}`;
    }
    return "Defeat the Thornbound Guardian.";
  }

  questReady(q = this.player?.quest) {
    if (!q) return false;
    return (q.slimes || 0) >= q.slimeNeed
      && (q.goblins || 0) >= q.goblinNeed
      && !!q.shrine;
  }

  refreshQuestGate() {
    const q = this.player.quest;
    if (!q.doorOpen && this.questReady(q)) {
      q.doorOpen = true;
      this.toast("The Meadow remembers light. The Guardian Doors loosen.");
      this.audio.noise("confirm");
    }
    this.ui.setObjective(this.objectiveText());
  }

  pause() {
    if (!this.running || this.player?.dead) return;
    this.paused = true;
    this.save();
    this.ui.setScreen("pause");
  }

  resume() {
    this.paused = false;
    this.ui.setScreen(null);
    this.ui.showHud(true);
    this._last = performance.now();
    requestAnimationFrame((t) => this.loop(t));
  }

  quitToMenu() {
    this.save();
    this.running = false;
    this.paused = false;
    this.ui.showHud(false);
    this.ui.setScreen("menu");
    this.audio.playTheme("title");
  }

  onPlayerDead() {
    this.running = false;
    this.ui.showHud(false);
    this.ui.showResults("dead", this.player);
    try { localStorage.removeItem(SAVE_KEY); } catch {}
  }

  onBossDefeated() {
    this.running = false;
    this.ui.showHud(false);
    this.ui.showResults("win", this.player);
    this.audio.noise("win");
    try { localStorage.removeItem(SAVE_KEY); } catch {}
  }

  loop(ts) {
    if (!this.running || this.paused) return;
    const dt = Math.min(0.033, (ts - this._last) / 1000 || 0.016);
    this._last = ts;
    this.update(dt);
    this.draw(ts / 1000);
    requestAnimationFrame((t) => this.loop(t));
  }

  update(dt) {
    if (this.input.consume("pause")) { this.pause(); return; }
    updatePlayer(this.player, dt, this.input, this.world, this);
    this._talkCd = Math.max(0, this._talkCd - dt);

    // enemies
    for (const e of this.enemies) updateEnemy(e, dt, this.player, this.world, this);
    this.enemies = this.enemies.filter((e) => !e.dead || e.boss); // keep boss corpse briefly? filter dead non-boss
    this.enemies = this.enemies.filter((e) => !e.dead);

    for (const p of this.projectiles) updateProjectile(p, dt, this.player, this);
    this.projectiles = this.projectiles.filter((p) => p.life > 0);

    // chests
    for (const c of this.chests) {
      if (!c.open && dist(c.x, c.y, this.player.x, this.player.y) < 28) {
        c.open = true;
        const gold = 12 + ((Math.random() * 20) | 0);
        this.player.gold += gold;
        this.player.healCharges = Math.min(3, this.player.healCharges + 1);
        this.audio.noise("pickup");
        this.fx.burst(c.x, c.y, "#e6c36a", 16, 120, 0.45);
        this.toast(`Chest: +${gold} gold, salve restored`);
      }
    }

    // shrine heal in haven
    if (this.zoneId === "haven") {
      const shrine = this.world.decor.find((d) => d.kind === "shrine");
      if (shrine && dist(shrine.x, shrine.y, this.player.x, this.player.y) < 40) {
        if (this.player.hp < this.player.maxHp) {
          this.player.hp = Math.min(this.player.maxHp, this.player.hp + 25 * dt);
        }
      }
    }

    // Meadow shrine kindle
    if (this.zoneId === "wilds") {
      const shrine = this.world.decor.find((d) => d.kind === "meadowshrine");
      if (shrine && !shrine.lit && dist(shrine.x, shrine.y, this.player.x, this.player.y) < 36) {
        if (this.input.keys.has("KeyE") || this.input.consume("heal") || this.input.touchMode) {
          if (this._talkCd <= 0) {
            this._talkCd = 1;
            shrine.lit = true;
            this.player.quest.shrine = true;
            this.audio.noise("heal");
            this.fx.burst(shrine.x, shrine.y, "#ffb454", 24, 140, 0.6);
            this.toast("The Meadow Shrine catches. Light climbs the thorns.");
            this.refreshQuestGate();
          }
        }
      }
    }

    // NPC talk
    this._nearNpc = null;
    for (const n of this.world.npcs) {
      if (dist(n.x, n.y, this.player.x, this.player.y) < 42) {
        this._nearNpc = n;
        if (this.input.keys.has("KeyE") && this._talkCd <= 0) {
          this._talkCd = 0.85;
          this.talk(n);
        }
        break;
      }
    }

    // triggers
    for (const t of this.world.triggers) {
      if (this.player.x > t.x && this.player.x < t.x + t.w && this.player.y > t.y && this.player.y < t.y + t.h) {
        if (t.requires === "cleared" && !this.player.quest.doorOpen) {
          if (this._talkCd <= 0) {
            this._talkCd = 1.5;
            this.toast("Thorns bar the way. Finish Into the Green first.");
          }
          continue;
        }
        if (t.to === "boss" && !this.player.quest.doorOpen) continue;
        this.transition(t.to);
        break;
      }
    }

    updateCamera(this.camera, this.player, this.canvas, dt);
    this.fx.update(dt, this.settings);
    this.ui.updateHud(this.player, this.objectiveText());

    // auto save occasionally
    if ((this.player.time | 0) % 8 === 0) this.save();
  }

  talk(npc) {
    this.audio.noise("ui");
    const line = npc.lines[(Math.random() * npc.lines.length) | 0];
    this.toast(`${npc.name}: ${line}`);
    if (npc.id === "hale") {
      this.player.quest.hale = true;
      this.ui.setObjective(this.objectiveText());
    }
  }

  transition(to) {
    this.audio.noise("confirm");
    this.fx.flash = 0.4;
    this.save();
    // preserve player progression
    const save = {
      classId: this.player.classId,
      zoneId: to,
      x: null,
      y: null,
      hp: this.player.hp,
      sta: this.player.sta,
      gold: this.player.gold,
      kills: this.player.kills,
      healCharges: this.player.healCharges,
      quest: this.player.quest,
      time: this.player.time,
      damageDealt: this.player.damageDealt,
      seed: this.seed,
    };
    this.loadZone(to, save);
    this.audio.playTheme(this.world.music);
  }

  draw(time) {
    const ctx = this.ctx;
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.clearRect(0, 0, this.canvas.width, this.canvas.height);

    let sx = 0, sy = 0;
    if (this.settings.shake && this.fx.shake > 0) {
      sx = (Math.random() - 0.5) * this.fx.shake * 18 * this.dpr;
      sy = (Math.random() - 0.5) * this.fx.shake * 18 * this.dpr;
    }
    ctx.save();
    ctx.translate(sx, sy);

    if (this.world) drawWorld(ctx, this.world, this.camera, time);
    for (const n of this.world?.npcs || []) drawNpc(ctx, n, this.camera, time);
    for (const c of this.chests) drawEntity(ctx, c, this.camera, time);
    for (const e of this.enemies) drawEntity(ctx, e, this.camera, time);
    if (this.player) drawEntity(ctx, this.player, this.camera, time);
    for (const p of this.projectiles) drawProjectile(ctx, p, this.camera);
    this.fx.draw(ctx, this.camera);

    // interact prompt
    if (this._nearNpc) {
      ctx.fillStyle = "rgba(8,16,12,0.72)";
      const x = (this._nearNpc.x - this.camera.x) * this.camera.zoom;
      const y = (this._nearNpc.y - this.camera.y) * this.camera.zoom - 48 * this.camera.zoom;
      const label = this.input.touchMode ? "Near — listening…" : "Press E to speak";
      ctx.font = `${Math.round(12 * this.camera.zoom)}px Outfit, sans-serif`;
      const w = ctx.measureText(label).width + 16;
      ctx.fillRect(x - w / 2, y - 14, w, 22);
      ctx.fillStyle = "#f2e9cf";
      ctx.textAlign = "center";
      ctx.fillText(label, x, y + 2);
    }

    // attack aim helper
    if (this.player && !this.input.touchMode) {
      const px = (this.player.x - this.camera.x) * this.camera.zoom;
      const py = (this.player.y - this.camera.y) * this.camera.zoom;
      ctx.strokeStyle = "rgba(230,195,106,0.25)";
      ctx.beginPath();
      ctx.moveTo(px, py);
      ctx.lineTo(px + this.input.aim.x * 40 * this.camera.zoom, py + this.input.aim.y * 40 * this.camera.zoom);
      ctx.stroke();
    }

    ctx.restore();

    const flash = document.getElementById("fx-flash");
    if (flash) flash.classList.toggle("on", this.fx.flash > 0);
  }
}
