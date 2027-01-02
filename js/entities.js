import { clamp, dist, ang, rand } from "./util.js";
import { resolveMove } from "./world.js";

export function makePlayer(cls, x, y) {
  return {
    type: "player",
    classId: cls.id,
    name: cls.name.replace(/^The /, ""),
    className: cls.name,
    color: cls.color,
    x, y,
    r: 14,
    vx: 0, vy: 0,
    hp: cls.stats.hp,
    maxHp: cls.stats.hp,
    sta: cls.stats.sta,
    maxSta: cls.stats.sta,
    atk: cls.stats.atk,
    def: cls.stats.def,
    spd: cls.stats.spd,
    facing: 0,
    invuln: 0,
    rollT: 0,
    attackT: 0,
    attackCd: 0,
    burstCd: 0,
    healCd: 0,
    healCharges: 2,
    combo: 0,
    dead: false,
    kills: 0,
    gold: 0,
    damageDealt: 0,
    time: 0,
    quest: {
      hale: false,
      slimes: 0,
      goblins: 0,
      slimeNeed: 8,
      goblinNeed: 3,
      shrine: false,
      doorOpen: false,
      bossDead: false,
    },
  };
}

export function makeEnemy(kind, x, y, elite = false) {
  const defs = {
    slime: { name: "Moss Slime", hp: 36, atk: 8, spd: 55, r: 16, color: "#6ad18a", xp: 1, gold: [2, 6] },
    goblin: { name: "Goblin Skirmisher", hp: 44, atk: 11, spd: 105, r: 14, color: "#6f9a4a", xp: 2, gold: [4, 9] },
    wolf: { name: "Briar Wolf", hp: 48, atk: 12, spd: 110, r: 15, color: "#8a9aa8", xp: 2, gold: [4, 10] },
    briar: { name: "Thorn Sprite", hp: 30, atk: 10, spd: 95, r: 13, color: "#c6e07a", xp: 2, gold: [3, 8] },
    boar: { name: "Tusk Boar", hp: 70, atk: 14, spd: 85, r: 18, color: "#b08968", xp: 3, gold: [6, 14] },
    guardian: { name: "Thornbound Guardian", hp: 920, atk: 18, spd: 70, r: 34, color: "#7bbf5a", xp: 50, gold: [80, 120], boss: true },
  };
  const d = defs[kind] || defs.slime;
  const mul = elite ? 1.55 : 1;
  return {
    type: "enemy",
    kind,
    name: (elite ? "Rare " : "") + d.name,
    x, y,
    r: d.r * (elite ? 1.15 : 1),
    hp: d.hp * mul,
    maxHp: d.hp * mul,
    atk: d.atk * mul,
    spd: d.spd,
    color: d.color,
    elite,
    boss: !!d.boss,
    gold: d.gold,
    facing: 0,
    state: "idle",
    timer: rand(0.2, 1.2),
    windup: 0,
    dead: false,
    hitFlash: 0,
    phase: 0,
  };
}

export function makeChest(x, y) {
  return { type: "chest", x, y, r: 16, open: false };
}

export function updatePlayer(p, dt, input, world, game) {
  if (p.dead) return;
  p.time += dt;
  p.invuln = Math.max(0, p.invuln - dt);
  p.attackCd = Math.max(0, p.attackCd - dt);
  p.burstCd = Math.max(0, p.burstCd - dt);
  p.healCd = Math.max(0, p.healCd - dt);
  p.rollT = Math.max(0, p.rollT - dt);
  p.attackT = Math.max(0, p.attackT - dt);
  p.sta = clamp(p.sta + dt * 18, 0, p.maxSta);

  input.syncAim(p, game.camera);
  p.facing = Math.atan2(input.aim.y, input.aim.x);

  const move = input.moveVector();
  let spd = p.spd * world.slowAt(p.x, p.y);
  if (p.rollT > 0) spd *= 2.1;
  if (p.attackT > 0) spd *= 0.45;

  const dx = move.x * spd * dt;
  const dy = move.y * spd * dt;
  resolveMove(world, p, dx, dy);

  if (input.consume("roll") && p.rollT <= 0 && p.sta >= 22) {
    p.sta -= 22;
    p.rollT = p.classId === "cutpurse" ? 0.34 : 0.26;
    p.invuln = Math.max(p.invuln, p.rollT);
    game.audio.noise("roll");
    game.fx.burst(p.x, p.y, "rgba(220,240,230,0.8)", 8, 140, 0.3);
  }

  if (input.consume("heal") && p.healCd <= 0 && p.healCharges > 0 && p.hp < p.maxHp) {
    p.healCharges -= 1;
    p.healCd = 1.2;
    const heal = Math.round(p.maxHp * 0.35);
    p.hp = clamp(p.hp + heal, 0, p.maxHp);
    game.audio.noise("heal");
    game.fx.text(p.x, p.y - 24, `+${heal}`, "#7dffb0");
    game.fx.burst(p.x, p.y, "rgba(120,255,170,0.9)", 14, 90, 0.45);
  }

  if (input.consume("burst") && p.burstCd <= 0 && p.sta >= 30) {
    p.sta -= 30;
    p.burstCd = 5.5;
    doBurst(p, game);
  }

  const wantAttack = input.mouse.down || input.consume("attack");
  if (wantAttack && p.attackCd <= 0 && p.rollT <= 0) {
    doAttack(p, game);
  }
}

function doAttack(p, game) {
  const speed = p.classId === "hunter" ? 0.2 : 0.26;
  p.attackCd = speed;
  p.attackT = 0.18;
  p.combo = (p.combo + 1) % 3;
  game.audio.noise("hit");
  const reach = p.classId === "hunter" ? 86 : 62;
  const arc = p.classId === "hunter" ? 0.85 : 1.25;
  const dmg = Math.round(p.atk * (1 + p.combo * 0.14) * (Math.random() < (p.classId === "hunter" ? 0.2 : 0.1) ? 1.75 : 1));
  const crit = dmg > p.atk * 1.4;
  // Prefer the nearest foe in the swing cone; if none, allow a close omni hit.
  const candidates = [];
  for (const e of game.enemies) {
    if (e.dead) continue;
    const d = dist(p.x, p.y, e.x, e.y);
    if (d > reach + e.r) continue;
    const a = ang(p.x, p.y, e.x, e.y);
    const diff = Math.abs(Math.atan2(Math.sin(a - p.facing), Math.cos(a - p.facing)));
    candidates.push({ e, d, diff });
  }
  candidates.sort((a, b) => a.d - b.d);
  let hit = 0;
  for (const c of candidates) {
    const inCone = c.diff <= arc || c.d < p.r + c.e.r + 10;
    if (!inCone) continue;
    hurtEnemy(c.e, dmg, p, game, crit);
    hit++;
    if (p.classId === "hunter") {
      if (hit >= 3) break;
    } else if (hit >= (p.combo === 2 ? 2 : 1)) break;
  }
  if (p.classId === "cutpurse" && hit) {
    game.fx.burst(p.x + Math.cos(p.facing) * 30, p.y + Math.sin(p.facing) * 30, "#ff7a7a", 6, 80, 0.3);
  }
  game.fx.ring(p.x + Math.cos(p.facing) * 22, p.y + Math.sin(p.facing) * 22, "rgba(255,230,160,0.75)", 22);
}

function doBurst(p, game) {
  game.audio.noise("crit");
  game.fx.ring(p.x, p.y, "rgba(255,210,120,0.85)", 50);
  if (game.settings.shake) game.fx.hitStopShake(0.55);
  const radius = p.classId === "guard" ? 110 : 85;
  for (const e of game.enemies) {
    if (e.dead) continue;
    if (dist(p.x, p.y, e.x, e.y) > radius + e.r) continue;
    const dmg = Math.round(p.atk * (p.classId === "guard" ? 2.1 : 1.7));
    hurtEnemy(e, dmg, p, game, true);
    const a = ang(p.x, p.y, e.x, e.y);
    e.x += Math.cos(a) * (p.classId === "guard" ? 28 : 14);
    e.y += Math.sin(a) * (p.classId === "guard" ? 28 : 14);
  }
  if (p.classId === "cutpurse") {
    p.rollT = 0.2;
    p.invuln = 0.2;
  }
}

export function hurtEnemy(e, dmg, src, game, crit = false) {
  if (e.dead) return;
  e.hp -= dmg;
  e.hitFlash = 0.12;
  src.damageDealt += dmg;
  game.fx.text(e.x, e.y - e.r, `${dmg}${crit ? "!" : ""}`, crit ? "#ffe28a" : "#fff");
  game.fx.burst(e.x, e.y, e.color, crit ? 16 : 8, crit ? 180 : 110, 0.4);
  if (crit && game.settings.shake) game.fx.hitStopShake(0.25);
  if (e.hp <= 0) killEnemy(e, src, game);
}

function killEnemy(e, src, game) {
  e.dead = true;
  e.hp = 0;
  src.kills += 1;
  if (e.kind === "slime") src.quest.slimes = Math.min(src.quest.slimeNeed, (src.quest.slimes || 0) + 1);
  if (e.kind === "goblin") src.quest.goblins = Math.min(src.quest.goblinNeed, (src.quest.goblins || 0) + 1);
  const gold = ((Math.random() * (e.gold[1] - e.gold[0])) + e.gold[0]) | 0;
  src.gold += gold;
  game.audio.noise(e.boss ? "win" : "pickup");
  game.fx.burst(e.x, e.y, e.color, e.boss ? 40 : 20, 220, 0.7);
  if (game.settings.shake) game.fx.hitStopShake(e.boss ? 0.9 : 0.35);
  game.fx.flash = e.boss ? 0.5 : 0.15;
  if (e.boss) {
    src.quest.bossDead = true;
    game.onBossDefeated();
  }
  game.refreshQuestGate();
}

export function hurtPlayer(p, dmg, game) {
  if (p.dead || p.invuln > 0 || p.rollT > 0) return;
  const taken = Math.max(1, Math.round(dmg - p.def * 0.35));
  p.hp -= taken;
  p.invuln = 0.55;
  game.audio.noise("hurt");
  game.fx.text(p.x, p.y - 20, `-${taken}`, "#ff8d7a");
  game.fx.burst(p.x, p.y, "#ff6a55", 10, 140, 0.35);
  if (game.settings.shake) game.fx.hitStopShake(0.4);
  game.fx.flash = 0.2;
  if (p.hp <= 0) {
    p.hp = 0;
    p.dead = true;
    game.audio.noise("death");
    game.onPlayerDead();
  }
}

export function updateEnemy(e, dt, player, world, game) {
  if (e.dead) return;
  e.hitFlash = Math.max(0, e.hitFlash - dt);
  e.timer -= dt;
  const d = dist(e.x, e.y, player.x, player.y);

  if (e.boss) return updateGuardian(e, dt, player, world, game, d);

  if (d < 280) {
    const a = ang(e.x, e.y, player.x, player.y);
    e.facing = a;
    if (e.kind === "wolf" || e.kind === "boar" || e.kind === "goblin") {
      if (e.state === "idle" && e.timer <= 0) {
        e.state = "chase";
        e.timer = rand(0.8, 1.4);
      }
      if (e.state === "chase") {
        resolveMove(world, e, Math.cos(a) * e.spd * dt, Math.sin(a) * e.spd * dt);
        if (d < e.r + player.r + 8) {
          e.state = "wind";
          e.windup = 0.28;
          e.timer = 0.28;
        }
      }
      if (e.state === "wind") {
        e.windup -= dt;
        if (e.windup <= 0) {
          e.state = "idle";
          e.timer = rand(0.4, 0.8);
          if (dist(e.x, e.y, player.x, player.y) < e.r + player.r + 18) hurtPlayer(player, e.atk, game);
          game.fx.ring(e.x, e.y, "rgba(255,120,80,0.4)", 20);
        }
      }
    } else if (e.kind === "briar") {
      resolveMove(world, e, Math.cos(a) * e.spd * 0.7 * dt, Math.sin(a) * e.spd * 0.7 * dt);
      if (e.timer <= 0 && d < 190) {
        e.timer = 1.4;
        // thorn shot
        game.projectiles.push({
          x: e.x, y: e.y,
          vx: Math.cos(a) * 220,
          vy: Math.sin(a) * 220,
          life: 1.2,
          r: 5,
          dmg: e.atk,
          from: "enemy",
          color: "#c6e07a",
        });
      }
      if (d < e.r + player.r) hurtPlayer(player, e.atk * 0.6, game);
    } else {
      // slime
      if (e.timer <= 0) {
        e.timer = rand(0.6, 1.1);
        const hop = ang(e.x, e.y, player.x, player.y) + rand(-0.4, 0.4);
        e._hopX = Math.cos(hop) * e.spd * 1.5;
        e._hopY = Math.sin(hop) * e.spd * 1.5;
        e._hopT = 0.35;
      }
      if (e._hopT > 0) {
        e._hopT -= dt;
        resolveMove(world, e, e._hopX * dt, e._hopY * dt);
      }
      if (d < e.r + player.r) hurtPlayer(player, e.atk * 0.7, game);
    }
  } else if (e.timer <= 0) {
    e.timer = rand(1, 2);
    const a = rand(0, Math.PI * 2);
    resolveMove(world, e, Math.cos(a) * 20, Math.sin(a) * 20);
  }
}

function updateGuardian(e, dt, player, world, game, d) {
  e.facing = ang(e.x, e.y, player.x, player.y);
  if (e.hp < e.maxHp * 0.5) e.phase = 1;
  if (e.state === "idle") {
    if (e.timer <= 0) {
      e.state = e.phase && Math.random() < 0.4 ? "slam" : (Math.random() < 0.5 ? "sweep" : "charge");
      e.windup = e.state === "slam" ? 0.7 : 0.45;
      e.timer = e.windup;
      if (e.state === "charge") game.toast("Antlers lower — roll the rush!");
      if (e.state === "slam") game.audio.noise("boss");
    } else {
      // slow orbit
      const a = e.facing + Math.PI / 2;
      resolveMove(world, e, Math.cos(a) * e.spd * 0.35 * dt, Math.sin(a) * e.spd * 0.35 * dt);
    }
  } else if (e.state === "sweep" || e.state === "slam" || e.state === "charge") {
    e.windup -= dt;
    if (e.windup <= 0) {
      if (e.state === "sweep") {
        game.fx.ring(e.x, e.y, "rgba(160,255,120,0.55)", 70);
        if (d < 95) hurtPlayer(player, e.atk, game);
      } else if (e.state === "slam") {
        game.fx.ring(e.x, e.y, "rgba(255,200,100,0.6)", 110);
        if (game.settings.shake) game.fx.hitStopShake(0.7);
        if (d < 120) hurtPlayer(player, e.atk * 1.35, game);
        // spawn briars
        for (let i = 0; i < 3; i++) {
          const a = rand(0, Math.PI * 2);
          game.enemies.push(makeEnemy("briar", e.x + Math.cos(a) * 60, e.y + Math.sin(a) * 60));
        }
      } else if (e.state === "charge") {
        e._charge = 0.45;
        e._ca = e.facing;
      }
      if (e.state !== "charge") {
        e.state = "idle";
        e.timer = e.phase ? 0.55 : 0.9;
      } else {
        e.state = "charging";
      }
    }
  } else if (e.state === "charging") {
    e._charge -= dt;
    resolveMove(world, e, Math.cos(e._ca) * 280 * dt, Math.sin(e._ca) * 280 * dt);
    if (dist(e.x, e.y, player.x, player.y) < e.r + player.r + 6) hurtPlayer(player, e.atk * 1.2, game);
    if (e._charge <= 0) {
      e.state = "idle";
      e.timer = 0.8;
    }
  }
}

export function updateProjectile(p, dt, player, game) {
  p.life -= dt;
  p.x += p.vx * dt;
  p.y += p.vy * dt;
  if (p.from === "enemy" && dist(p.x, p.y, player.x, player.y) < player.r + p.r) {
    hurtPlayer(player, p.dmg, game);
    p.life = 0;
    game.fx.burst(p.x, p.y, p.color, 6, 90, 0.25);
  }
}
