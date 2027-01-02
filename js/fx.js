import { rand, clamp } from "./util.js";

export class FX {
  constructor() {
    this.particles = [];
    this.floaters = [];
    this.shake = 0;
    this.flash = 0;
  }

  clear() {
    this.particles.length = 0;
    this.floaters.length = 0;
    this.shake = 0;
    this.flash = 0;
  }

  burst(x, y, color, n = 12, speed = 120, life = 0.5) {
    for (let i = 0; i < n; i++) {
      const a = Math.random() * Math.PI * 2;
      const s = rand(speed * 0.3, speed);
      this.particles.push({
        x, y,
        vx: Math.cos(a) * s,
        vy: Math.sin(a) * s,
        life: rand(life * 0.5, life),
        max: life,
        size: rand(2, 5),
        color,
        drag: 0.9,
        gravity: rand(20, 80),
      });
    }
  }

  ring(x, y, color, r = 40) {
    for (let i = 0; i < 18; i++) {
      const a = (i / 18) * Math.PI * 2;
      this.particles.push({
        x: x + Math.cos(a) * r * 0.2,
        y: y + Math.sin(a) * r * 0.2,
        vx: Math.cos(a) * 160,
        vy: Math.sin(a) * 160,
        life: 0.35,
        max: 0.35,
        size: 3,
        color,
        drag: 0.86,
        gravity: 0,
      });
    }
  }

  text(x, y, text, color = "#fff") {
    this.floaters.push({ x, y, text, color, life: 0.8, max: 0.8, vy: -40 });
  }

  hitStopShake(amount = 0.35) {
    this.shake = Math.max(this.shake, amount);
  }

  update(dt, settings) {
    this.shake = Math.max(0, this.shake - dt * 1.8);
    this.flash = Math.max(0, this.flash - dt * 4);
    const reduce = settings?.reduce;
    for (let i = this.particles.length - 1; i >= 0; i--) {
      const p = this.particles[i];
      p.life -= dt;
      if (p.life <= 0) { this.particles.splice(i, 1); continue; }
      p.vx *= p.drag;
      p.vy = p.vy * p.drag + p.gravity * dt;
      p.x += p.vx * dt;
      p.y += p.vy * dt;
    }
    if (reduce && this.particles.length > 120) this.particles.length = 120;
    for (let i = this.floaters.length - 1; i >= 0; i--) {
      const f = this.floaters[i];
      f.life -= dt;
      f.y += f.vy * dt;
      if (f.life <= 0) this.floaters.splice(i, 1);
    }
  }

  draw(ctx, camera) {
    for (const p of this.particles) {
      const a = clamp(p.life / p.max, 0, 1);
      ctx.globalAlpha = a;
      ctx.fillStyle = p.color;
      ctx.beginPath();
      ctx.arc((p.x - camera.x) * camera.zoom, (p.y - camera.y) * camera.zoom, p.size * camera.zoom * (0.6 + a * 0.4), 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.globalAlpha = 1;
    ctx.font = `${Math.round(14 * camera.zoom)}px Outfit, sans-serif`;
    ctx.textAlign = "center";
    for (const f of this.floaters) {
      const a = clamp(f.life / f.max, 0, 1);
      ctx.globalAlpha = a;
      ctx.fillStyle = f.color;
      ctx.fillText(f.text, (f.x - camera.x) * camera.zoom, (f.y - camera.y) * camera.zoom);
    }
    ctx.globalAlpha = 1;
  }
}

export function softGlow(ctx, x, y, r, rgbaColor) {
  const g = ctx.createRadialGradient(x, y, 0, x, y, r);
  g.addColorStop(0, rgbaColor);
  g.addColorStop(1, "rgba(0,0,0,0)");
  ctx.fillStyle = g;
  ctx.beginPath();
  ctx.arc(x, y, r, 0, Math.PI * 2);
  ctx.fill();
}
