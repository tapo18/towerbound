import { TILE } from "./data.js";
import { tileColor } from "./world.js";
import { softGlow } from "./fx.js";
import { lerp } from "./util.js";

export function resizeCanvas(canvas) {
  const dpr = Math.min(2, window.devicePixelRatio || 1);
  const w = window.innerWidth;
  const h = window.innerHeight;
  canvas.width = Math.floor(w * dpr);
  canvas.height = Math.floor(h * dpr);
  canvas.style.width = `${w}px`;
  canvas.style.height = `${h}px`;
  return dpr;
}

export function drawWorld(ctx, world, camera, time) {
  const z = camera.zoom;
  const x0 = Math.max(0, (camera.x / TILE) | 0);
  const y0 = Math.max(0, (camera.y / TILE) | 0);
  const x1 = Math.min(world.w, ((camera.x + ctx.canvas.width / z) / TILE | 0) + 2);
  const y1 = Math.min(world.h, ((camera.y + ctx.canvas.height / z) / TILE | 0) + 2);

  // parallax mist backdrop
  ctx.save();
  ctx.fillStyle = world.id === "boss" ? "#140f0c" : "#0a1510";
  ctx.fillRect(0, 0, ctx.canvas.width, ctx.canvas.height);
  for (let i = 0; i < 3; i++) {
    const par = 0.15 + i * 0.08;
    const ox = -camera.x * par * z + Math.sin(time * 0.15 + i) * 20;
    const oy = -camera.y * par * z;
    softGlow(ctx, ctx.canvas.width * 0.3 + ox, ctx.canvas.height * 0.2 + oy, 220 + i * 40, `rgba(40, 90, 60, ${0.08 + i * 0.03})`);
    softGlow(ctx, ctx.canvas.width * 0.7 - ox, ctx.canvas.height * 0.55 + oy, 260, `rgba(80, 120, 70, ${0.05 + i * 0.02})`);
  }

  for (let y = y0; y < y1; y++) {
    for (let x = x0; x < x1; x++) {
      const t = world.tiles[y * world.w + x];
      const px = (x * TILE - camera.x) * z;
      const py = (y * TILE - camera.y) * z;
      ctx.fillStyle = tileColor(t, world.id);
      ctx.fillRect(px, py, TILE * z + 1, TILE * z + 1);
      if (t === 2 || t === 3 || t === 5) {
        ctx.fillStyle = "rgba(255,255,255,0.03)";
        ctx.fillRect(px + 4 * z, py + 4 * z, 6 * z, 3 * z);
      }
      if (t === 4) {
        ctx.strokeStyle = "rgba(120,180,80,0.25)";
        ctx.beginPath();
        ctx.moveTo(px + 8 * z, py + 30 * z);
        ctx.lineTo(px + 24 * z, py + 10 * z);
        ctx.lineTo(px + 40 * z, py + 34 * z);
        ctx.stroke();
      }
    }
  }

  // decor
  for (const d of world.decor) {
    const px = (d.x - camera.x) * z;
    const py = (d.y - camera.y) * z;
    if (px < -80 || py < -100 || px > ctx.canvas.width + 80 || py > ctx.canvas.height + 100) continue;
    drawDecor(ctx, d, px, py, z, time);
  }
  ctx.restore();
}

function drawDecor(ctx, d, x, y, z, time) {
  if (d.kind === "tree") {
    const s = (d.s || 1) * z;
    ctx.fillStyle = "#2a1c14";
    ctx.fillRect(x - 4 * s, y - 2 * s, 8 * s, 18 * s);
    softGlow(ctx, x, y - 18 * s, 34 * s, "rgba(40,120,70,0.25)");
    ctx.fillStyle = "#1f5a38";
    ellipse(ctx, x, y - 22 * s, 22 * s, 18 * s);
    ctx.fillStyle = "#2f7d4d";
    ellipse(ctx, x - 8 * s, y - 16 * s, 14 * s, 12 * s);
    ellipse(ctx, x + 9 * s, y - 18 * s, 13 * s, 11 * s);
  } else if (d.kind === "bush") {
    ctx.fillStyle = "#275c3b";
    ellipse(ctx, x, y, 14 * z, 10 * z);
    ctx.fillStyle = "#3c7d52";
    ellipse(ctx, x - 6 * z, y + 2 * z, 9 * z, 7 * z);
  } else if (d.kind === "lamp") {
    ctx.fillStyle = "#3a2a18";
    ctx.fillRect(x - 2 * z, y - 18 * z, 4 * z, 22 * z);
    softGlow(ctx, x, y - 22 * z, (d.dim ? 40 : 70) * z, `rgba(255,180,80,${0.22 + Math.sin(time * 3 + x) * 0.05})`);
    ctx.fillStyle = "#ffb454";
    ellipse(ctx, x, y - 22 * z, 5 * z, 5 * z);
  } else if (d.kind === "shrine") {
    softGlow(ctx, x, y, 50 * z, "rgba(120,200,255,0.18)");
    ctx.fillStyle = "#cfd9e2";
    ctx.fillRect(x - 10 * z, y - 8 * z, 20 * z, 16 * z);
    ctx.fillStyle = "#7ec8ff";
    ellipse(ctx, x, y - 16 * z, 8 * z, 10 * z);
  } else if (d.kind === "banner") {
    ctx.fillStyle = "#5a3a1c";
    ctx.fillRect(x, y, 3 * z, 36 * z);
    ctx.fillStyle = "#c79235";
    ctx.beginPath();
    ctx.moveTo(x + 3 * z, y + 2 * z);
    ctx.lineTo(x + 22 * z, y + 8 * z);
    ctx.lineTo(x + 3 * z, y + 18 * z);
    ctx.fill();
  } else if (d.kind === "meadowshrine") {
    softGlow(ctx, x, y, (d.lit ? 70 : 36) * z, d.lit ? "rgba(255,180,80,0.35)" : "rgba(120,160,200,0.15)");
    ctx.fillStyle = "#cfd9e2";
    ctx.fillRect(x - 12 * z, y - 6 * z, 24 * z, 14 * z);
    ctx.fillStyle = d.lit ? "#ffb454" : "#7ec8ff";
    ellipse(ctx, x, y - 16 * z, 9 * z, 11 * z);
    if (d.lit) {
      ctx.fillStyle = "rgba(255,220,140,0.85)";
      for (let i = 0; i < 5; i++) {
        const a = time * 2 + i;
        ctx.beginPath();
        ctx.arc(x + Math.cos(a) * 18 * z, y - 16 * z + Math.sin(a * 1.3) * 10 * z, 2 * z, 0, Math.PI * 2);
        ctx.fill();
      }
    }
  } else if (d.kind === "house") {
    ctx.fillStyle = "#2a221c";
    ctx.fillRect(x - 22 * z, y - 10 * z, 44 * z, 28 * z);
    ctx.fillStyle = "#6b3d24";
    ctx.beginPath();
    ctx.moveTo(x - 26 * z, y - 10 * z);
    ctx.lineTo(x, y - 28 * z);
    ctx.lineTo(x + 26 * z, y - 10 * z);
    ctx.fill();
    softGlow(ctx, x - 8 * z, y + 2 * z, 10 * z, "rgba(255,180,80,0.35)");
    ctx.fillStyle = "#ffb454";
    ctx.fillRect(x - 11 * z, y - 2 * z, 8 * z, 8 * z);
  } else if (d.kind === "well") {
    ctx.fillStyle = "#3a4550";
    ellipse(ctx, x, y, 14 * z, 8 * z);
    ctx.strokeStyle = "#8aa0b0";
    ctx.lineWidth = 3 * z;
    ctx.beginPath();
    ctx.arc(x, y, 10 * z, 0, Math.PI * 2);
    ctx.stroke();
  } else if (d.kind === "ruin" || d.kind === "rootgate" || d.kind === "dais" || d.kind === "thorncol") {
    if (d.kind === "rootgate") {
      softGlow(ctx, x, y, 70 * z, "rgba(140,220,100,0.2)");
      ctx.strokeStyle = "#6a8f4a";
      ctx.lineWidth = 5 * z;
      ctx.beginPath();
      ctx.arc(x, y + 10 * z, 34 * z, Math.PI, 0);
      ctx.stroke();
      ctx.fillStyle = "#243528";
      ctx.fillRect(x - 28 * z, y + 8 * z, 56 * z, 10 * z);
    } else if (d.kind === "dais") {
      ctx.fillStyle = "#4a3b2a";
      ellipse(ctx, x, y, 50 * z, 22 * z);
      ctx.fillStyle = "#6a5640";
      ellipse(ctx, x, y - 8 * z, 34 * z, 14 * z);
    } else if (d.kind === "thorncol") {
      ctx.strokeStyle = "#5d7a40";
      ctx.lineWidth = 3 * z;
      for (let i = 0; i < 3; i++) {
        ctx.beginPath();
        ctx.moveTo(x, y);
        ctx.lineTo(x + (i - 1) * 10 * z, y - 28 * z);
        ctx.stroke();
      }
    } else {
      ctx.fillStyle = "#3a342c";
      ctx.fillRect(x - 18 * z, y - 10 * z, 36 * z, 20 * z);
    }
  }
}

function ellipse(ctx, x, y, rx, ry) {
  ctx.beginPath();
  ctx.ellipse(x, y, rx, ry, 0, 0, Math.PI * 2);
  ctx.fill();
}

export function drawEntity(ctx, e, camera, time) {
  const z = camera.zoom;
  const x = (e.x - camera.x) * z;
  const y = (e.y - camera.y) * z;

  // shadow
  ctx.fillStyle = "rgba(0,0,0,0.28)";
  ellipse(ctx, x, y + e.r * 0.55 * z, e.r * 0.9 * z, e.r * 0.35 * z);

  if (e.type === "chest") {
    ctx.fillStyle = e.open ? "#4a3a28" : "#c79235";
    ctx.fillRect(x - 12 * z, y - 10 * z, 24 * z, 18 * z);
    ctx.fillStyle = "#2a1c10";
    ctx.fillRect(x - 12 * z, y - 2 * z, 24 * z, 3 * z);
    if (!e.open) softGlow(ctx, x, y, 28 * z, "rgba(255,200,100,0.25)");
    return;
  }

  if (e.type === "player") {
    softGlow(ctx, x, y, 40 * z, "rgba(255,220,140,0.18)");
    const bob = Math.sin(time * 8) * (e.rollT > 0 ? 0 : 1.5) * z;
    ctx.save();
    ctx.translate(x, y + bob);
    ctx.rotate(e.facing);
    if (e.rollT > 0) ctx.globalAlpha = 0.55;
    // cape
    ctx.fillStyle = "rgba(20,40,30,0.85)";
    ctx.beginPath();
    ctx.moveTo(-4 * z, -2 * z);
    ctx.quadraticCurveTo(-22 * z, 4 * z, -16 * z, 18 * z);
    ctx.quadraticCurveTo(-6 * z, 12 * z, 2 * z, 8 * z);
    ctx.fill();
    // torso
    ctx.fillStyle = e.color;
    ellipse(ctx, 0, 2 * z, 11 * z, 13 * z);
    // shoulders / armor plate
    ctx.fillStyle = "#f0d897";
    ellipse(ctx, -7 * z, -2 * z, 5 * z, 4 * z);
    ellipse(ctx, 7 * z, -2 * z, 5 * z, 4 * z);
    // head
    ctx.fillStyle = "#f2e6d0";
    ellipse(ctx, 0, -12 * z, 7 * z, 7 * z);
    // helm crest
    ctx.fillStyle = e.color;
    ctx.fillRect(-2 * z, -22 * z, 4 * z, 8 * z);
    // weapon
    ctx.strokeStyle = "#fff1c0";
    ctx.lineWidth = 3.5 * z;
    ctx.lineCap = "round";
    ctx.beginPath();
    ctx.moveTo(10 * z, 0);
    ctx.lineTo(34 * z, 0);
    ctx.stroke();
    ctx.fillStyle = "#c79235";
    ctx.beginPath();
    ctx.moveTo(34 * z, 0);
    ctx.lineTo(40 * z, -4 * z);
    ctx.lineTo(40 * z, 4 * z);
    ctx.fill();
    if (e.attackT > 0) {
      softGlow(ctx, 24 * z, 0, 28 * z, "rgba(255,230,150,0.35)");
      ctx.strokeStyle = "rgba(255,240,180,0.75)";
      ctx.lineWidth = 2.5 * z;
      ctx.beginPath();
      ctx.arc(0, 0, 36 * z, -1.0, 1.0);
      ctx.stroke();
    }
    ctx.restore();
    return;
  }

  // enemy / boss
  const flash = e.hitFlash > 0;
  softGlow(ctx, x, y, e.r * 1.6 * z, e.boss ? "rgba(140,220,100,0.2)" : "rgba(255,100,80,0.08)");
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(e.facing || 0);
  ctx.fillStyle = flash ? "#ffffff" : e.color;
  if (e.boss) {
    // antlered guardian
    ellipse(ctx, 0, 0, e.r * z, e.r * 0.78 * z);
    ctx.fillStyle = flash ? "#fff" : "#5f8a45";
    ellipse(ctx, 10 * z, -6 * z, 14 * z, 10 * z);
    ctx.strokeStyle = flash ? "#fff" : "#dfe8c8";
    ctx.lineWidth = 3 * z;
    ctx.beginPath();
    ctx.moveTo(4 * z, -18 * z); ctx.lineTo(-8 * z, -36 * z); ctx.lineTo(2 * z, -30 * z);
    ctx.moveTo(14 * z, -16 * z); ctx.lineTo(28 * z, -34 * z); ctx.lineTo(18 * z, -28 * z);
    ctx.stroke();
    // meadow on back
    ctx.fillStyle = "#3f7a48";
    ellipse(ctx, -8 * z, -4 * z, 16 * z, 10 * z);
  } else if (e.kind === "slime") {
    ellipse(ctx, 0, 0, e.r * z, e.r * 0.75 * z);
    ctx.fillStyle = "rgba(255,255,255,0.35)";
    ellipse(ctx, -4 * z, -4 * z, 4 * z, 3 * z);
  } else if (e.kind === "wolf") {
    ellipse(ctx, 0, 0, e.r * 1.1 * z, e.r * 0.7 * z);
    ellipse(ctx, 12 * z, -2 * z, 8 * z, 6 * z);
    ctx.fillStyle = flash ? "#fff" : "#243038";
    ctx.beginPath();
    ctx.moveTo(4 * z, -8 * z); ctx.lineTo(0, -16 * z); ctx.lineTo(8 * z, -10 * z); ctx.fill();
  } else if (e.kind === "goblin") {
    ellipse(ctx, 0, 2 * z, e.r * 0.9 * z, e.r * 0.85 * z);
    ctx.fillStyle = flash ? "#fff" : "#8fbf5a";
    ellipse(ctx, 8 * z, -6 * z, 8 * z, 7 * z);
    ctx.fillStyle = flash ? "#fff" : "#3a5a28";
    ctx.beginPath();
    ctx.moveTo(2 * z, -12 * z); ctx.lineTo(-2 * z, -20 * z); ctx.lineTo(6 * z, -14 * z); ctx.fill();
    ctx.beginPath();
    ctx.moveTo(12 * z, -12 * z); ctx.lineTo(18 * z, -20 * z); ctx.lineTo(10 * z, -14 * z); ctx.fill();
    ctx.strokeStyle = "#d8c28a";
    ctx.lineWidth = 2.5 * z;
    ctx.beginPath();
    ctx.moveTo(10 * z, 2 * z); ctx.lineTo(24 * z, -6 * z); ctx.stroke();
  } else if (e.kind === "briar") {
    ellipse(ctx, 0, 0, e.r * z, e.r * z);
    ctx.strokeStyle = flash ? "#fff" : "#e7f5a8";
    ctx.lineWidth = 2 * z;
    for (let i = 0; i < 5; i++) {
      const a = (i / 5) * Math.PI * 2 + time * 2;
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.lineTo(Math.cos(a) * e.r * 1.3 * z, Math.sin(a) * e.r * 1.3 * z);
      ctx.stroke();
    }
  } else {
    ellipse(ctx, 0, 0, e.r * 1.15 * z, e.r * 0.8 * z);
    ctx.fillStyle = flash ? "#fff" : "#efe6da";
    ctx.beginPath();
    ctx.moveTo(10 * z, -4 * z); ctx.lineTo(22 * z, -10 * z); ctx.lineTo(16 * z, 2 * z); ctx.fill();
  }
  ctx.restore();

  // hp bar for damaged / boss
  if (e.hp < e.maxHp || e.boss) {
    const bw = (e.boss ? 70 : 28) * z;
    const bh = (e.boss ? 6 : 4) * z;
    const pct = e.hp / e.maxHp;
    ctx.fillStyle = "rgba(0,0,0,0.5)";
    ctx.fillRect(x - bw / 2, y - e.r * z - 12 * z, bw, bh);
    ctx.fillStyle = e.boss ? "#e6c36a" : "#e05a45";
    ctx.fillRect(x - bw / 2, y - e.r * z - 12 * z, bw * pct, bh);
    if (e.boss) {
      ctx.fillStyle = "#f7ebc4";
      ctx.font = `${Math.round(12 * z)}px Outfit, sans-serif`;
      ctx.textAlign = "center";
      ctx.fillText(e.name, x, y - e.r * z - 18 * z);
    }
  }

  // windup telegraph
  if (e.windup > 0 && (e.state === "wind" || e.state === "sweep" || e.state === "slam" || e.state === "charge")) {
    ctx.strokeStyle = "rgba(255,90,70,0.7)";
    ctx.lineWidth = 2 * z;
    ctx.beginPath();
    ctx.arc(x, y, (e.boss ? 70 : 28) * z, 0, Math.PI * 2);
    ctx.stroke();
  }
}

export function drawNpc(ctx, n, camera, time) {
  const z = camera.zoom;
  const x = (n.x - camera.x) * z;
  const y = (n.y - camera.y) * z;
  softGlow(ctx, x, y, 34 * z, "rgba(230,195,106,0.18)");
  ctx.fillStyle = "rgba(0,0,0,0.25)";
  ellipse(ctx, x, y + 10 * z, 12 * z, 5 * z);
  // robes
  ctx.fillStyle = n.color;
  ctx.beginPath();
  ctx.moveTo(x - 12 * z, y + 12 * z);
  ctx.lineTo(x - 9 * z, y - 4 * z);
  ctx.lineTo(x + 9 * z, y - 4 * z);
  ctx.lineTo(x + 12 * z, y + 12 * z);
  ctx.fill();
  ctx.fillStyle = "#f2e6d0";
  ellipse(ctx, x, y - 12 * z, 7 * z, 7 * z);
  ctx.fillStyle = "#e6c36a";
  ctx.fillRect(x - 8 * z, y - 4 * z, 16 * z, 3 * z);
  ctx.fillStyle = "#f7ebc4";
  ctx.font = `${Math.round(11 * z)}px Outfit, sans-serif`;
  ctx.textAlign = "center";
  ctx.fillText(n.name, x, y - 28 * z);
  ctx.fillStyle = "#e6c36a";
  ctx.beginPath();
  ctx.moveTo(x, y - 38 * z + Math.sin(time * 3) * 3 * z);
  ctx.lineTo(x - 5 * z, y - 30 * z);
  ctx.lineTo(x + 5 * z, y - 30 * z);
  ctx.fill();
}

export function drawProjectile(ctx, p, camera) {
  const z = camera.zoom;
  const x = (p.x - camera.x) * z;
  const y = (p.y - camera.y) * z;
  softGlow(ctx, x, y, 14 * z, "rgba(180,255,120,0.35)");
  ctx.fillStyle = p.color;
  ctx.beginPath();
  ctx.arc(x, y, p.r * z, 0, Math.PI * 2);
  ctx.fill();
}

export function updateCamera(camera, target, canvas, dt) {
  const focusX = target.x - canvas.width / (2 * camera.zoom);
  const focusY = target.y - canvas.height / (2 * camera.zoom);
  camera.x = lerp(camera.x, focusX, 1 - Math.exp(-6 * dt));
  camera.y = lerp(camera.y, focusY, 1 - Math.exp(-6 * dt));
}
