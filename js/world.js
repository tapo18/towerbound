import { RNG } from "./util.js";
import { TILE, ZONES } from "./data.js";

export function createWorld(zoneId, seed = 42) {
  const def = ZONES[zoneId];
  const rng = new RNG(seed + zoneId.length * 97);
  const w = def.w;
  const h = def.h;
  const tiles = new Uint8Array(w * h);
  const decor = [];
  const spawns = [];
  const npcs = [];
  const triggers = [];
  const solids = [];

  const set = (x, y, v) => {
    if (x < 0 || y < 0 || x >= w || y >= h) return;
    tiles[y * w + x] = v;
  };
  const get = (x, y) => {
    if (x < 0 || y < 0 || x >= w || y >= h) return 1;
    return tiles[y * w + x];
  };
  const fill = (v) => tiles.fill(v);

  if (zoneId === "haven") {
    fill(2); // grass
    // plaza
    for (let y = 8; y < 20; y++) for (let x = 12; x < 30; x++) set(x, y, 3);
    // roads
    for (let y = 0; y < h; y++) set(20, y, 3);
    for (let x = 0; x < w; x++) set(x, 14, 3);
    // buildings / walls around edges of plaza
    for (let x = 12; x < 30; x++) { set(x, 8, 1); set(x, 19, 1); }
    for (let y = 8; y < 20; y++) { set(12, y, 1); set(29, y, 1); }
    // gate openings
    set(20, 8, 3); set(21, 8, 3); set(19, 8, 3);
    set(20, 19, 3); set(21, 19, 3);
    // lantern posts
    for (const [x, y] of [[15, 11], [25, 11], [15, 17], [25, 17], [20, 5], [20, 22]]) {
      decor.push({ kind: "lamp", x: x * TILE + 24, y: y * TILE + 24 });
    }
    decor.push({ kind: "shrine", x: 20 * TILE + 24, y: 14 * TILE + 10 });
    decor.push({ kind: "banner", x: 17 * TILE, y: 9 * TILE });
    decor.push({ kind: "banner", x: 24 * TILE, y: 9 * TILE });
    decor.push({ kind: "house", x: 14 * TILE, y: 10 * TILE + 8 });
    decor.push({ kind: "house", x: 26 * TILE, y: 10 * TILE + 8 });
    decor.push({ kind: "house", x: 14 * TILE, y: 17 * TILE });
    decor.push({ kind: "house", x: 26 * TILE, y: 17 * TILE });
    decor.push({ kind: "well", x: 20 * TILE + 24, y: 16 * TILE + 20 });
    // trees outside plaza
    for (let i = 0; i < 40; i++) {
      const x = rng.int(1, w - 2);
      const y = rng.int(1, h - 2);
      if (get(x, y) !== 2) continue;
      if (rng.chance(0.65)) decor.push({ kind: "tree", x: x * TILE + 24, y: y * TILE + 24, s: rng.range(0.8, 1.3) });
      else decor.push({ kind: "bush", x: x * TILE + 24, y: y * TILE + 24 });
    }
    npcs.push(
      { id: "hale", name: "Guildmaster Hale", x: 20 * TILE + 24, y: 11 * TILE + 24, color: "#e6c36a", lines: [
        "The Lamp and the Ladder begins here. Havenreach is safe. The north gate is not.",
        "Into the Green: thin the Moss Slimes, break Goblin Skirmishers, and kindle the Meadow Shrine.",
        "When the meadow remembers light again, the Guardian Doors will loosen.",
      ]},
      { id: "ottoline", name: "Dame Ottoline", x: 15 * TILE + 24, y: 14 * TILE + 24, color: "#ff9a6a", lines: [
        "Armor for climbers, priced for climbers who come back. Roll the bite, then answer it.",
        "Your first steel is enough for the Starting Meadow. Bring me better stories later.",
      ]},
      { id: "archivist", name: "The Archivist", x: 25 * TILE + 24, y: 14 * TILE + 24, color: "#9fd0ff", lines: [
        "Seventeen floors are open in the ledger. Your page begins with Havenreach.",
        "I keep names. The Wilds keep teeth. Prefer my shelves.",
      ]},
    );
    triggers.push({ id: "gate", x: 19.2 * TILE, y: 0.2 * TILE, w: 2.6 * TILE, h: 2.2 * TILE, to: "wilds" });
    spawns.push({ kind: "player", x: 20 * TILE + 24, y: 16 * TILE });
  }

  if (zoneId === "wilds") {
    fill(2);
    // dense forest noise
    for (let y = 0; y < h; y++) {
      for (let x = 0; x < w; x++) {
        const n = Math.sin(x * 0.37 + seed) * Math.cos(y * 0.29) + rng.range(-0.35, 0.35);
        if (n > 0.55) set(x, y, 1); // rock/tree trunk block
        else if (n < -0.55) set(x, y, 4); // thorn patch (slow)
      }
    }
    // clear paths
    const carve = (x0, y0, x1, y1, rad = 1) => {
      const steps = Math.ceil(distTiles(x0, y0, x1, y1));
      for (let i = 0; i <= steps; i++) {
        const t = i / Math.max(1, steps);
        const x = Math.round(x0 + (x1 - x0) * t);
        const y = Math.round(y0 + (y1 - y0) * t);
        for (let dy = -rad; dy <= rad; dy++) for (let dx = -rad; dx <= rad; dx++) set(x + dx, y + dy, 2);
      }
    };
    carve(32, 46, 32, 8, 2);
    carve(32, 30, 12, 22, 2);
    carve(32, 26, 52, 18, 2);
    carve(32, 14, 32, 4, 2);
    carve(20, 20, 44, 12, 1);
    // clearing for events
    for (let y = 18; y < 26; y++) for (let x = 28; x < 37; x++) set(x, y, 2);
    for (let y = 4; y < 10; y++) for (let x = 28; x < 37; x++) set(x, y, 3);

    for (let i = 0; i < 120; i++) {
      const x = rng.int(2, w - 3);
      const y = rng.int(2, h - 3);
      if (get(x, y) === 1) continue;
      decor.push({ kind: rng.chance(0.7) ? "tree" : "bush", x: x * TILE + rng.range(10, 38), y: y * TILE + rng.range(10, 38), s: rng.range(0.85, 1.45) });
    }
    for (let i = 0; i < 18; i++) {
      decor.push({ kind: "lamp", x: rng.int(4, w - 4) * TILE + 24, y: rng.int(4, h - 4) * TILE + 24, dim: true });
    }
    decor.push({ kind: "ruin", x: 32 * TILE + 24, y: 7 * TILE + 24 });
    decor.push({ kind: "rootgate", x: 32 * TILE + 24, y: 5 * TILE + 10 });
    decor.push({ kind: "meadowshrine", x: 32 * TILE + 24, y: 22 * TILE + 24, lit: false });

    // Starting Meadow packs — match the original Floor 1 hunt
    for (let i = 0; i < 14; i++) {
      let x, y, ok = false;
      for (let t = 0; t < 40; t++) {
        x = rng.range(8, w - 8) * TILE;
        y = rng.range(24, h - 6) * TILE;
        if (!blockedWorld(tiles, w, h, x, y, 14)) { ok = true; break; }
      }
      if (ok) spawns.push({ kind: "slime", x, y, elite: rng.chance(0.08) });
    }
    for (let i = 0; i < 8; i++) {
      let x, y, ok = false;
      for (let t = 0; t < 40; t++) {
        x = rng.range(6, w - 6) * TILE;
        y = rng.range(10, 28) * TILE;
        if (!blockedWorld(tiles, w, h, x, y, 14)) { ok = true; break; }
      }
      if (ok) spawns.push({ kind: "goblin", x, y, elite: rng.chance(0.1) });
    }
    for (let i = 0; i < 10; i++) {
      let x, y, ok = false;
      for (let t = 0; t < 40; t++) {
        x = rng.range(3, w - 3) * TILE;
        y = rng.range(3, h - 8) * TILE;
        if (!blockedWorld(tiles, w, h, x, y, 14)) { ok = true; break; }
      }
      if (!ok) continue;
      spawns.push({ kind: rng.pick(["wolf", "briar", "boar"]), x, y, elite: rng.chance(0.12) });
    }
    // a couple chests
    for (let i = 0; i < 4; i++) {
      spawns.push({ kind: "chest", x: rng.range(6, w - 6) * TILE, y: rng.range(6, h - 10) * TILE });
    }

    triggers.push({ id: "return", x: 30 * TILE, y: 45 * TILE, w: 4 * TILE, h: 2.5 * TILE, to: "haven" });
    triggers.push({ id: "bossdoor", x: 29.5 * TILE, y: 3.5 * TILE, w: 5 * TILE, h: 3 * TILE, to: "boss", requires: "cleared" });
    spawns.push({ kind: "player", x: 32 * TILE + 24, y: 44 * TILE });
  }

  if (zoneId === "boss") {
    fill(1);
    for (let y = 3; y < h - 3; y++) for (let x = 4; x < w - 4; x++) set(x, y, 3);
    for (let y = 8; y < 16; y++) for (let x = 8; x < 20; x++) set(x, y, 5); // moss arena
    for (let i = 0; i < 20; i++) {
      decor.push({ kind: "thorncol", x: rng.range(5, w - 5) * TILE, y: rng.range(4, h - 4) * TILE });
    }
    decor.push({ kind: "dais", x: 14 * TILE, y: 7 * TILE });
    for (const [x, y] of [[7, 7], [21, 7], [7, 16], [21, 16]]) {
      decor.push({ kind: "lamp", x: x * TILE, y: y * TILE });
    }
    spawns.push({ kind: "guardian", x: 14 * TILE, y: 10 * TILE });
    spawns.push({ kind: "player", x: 14 * TILE, y: 17 * TILE });
  }

  // border walls
  for (let x = 0; x < w; x++) { set(x, 0, 1); set(x, h - 1, 1); }
  for (let y = 0; y < h; y++) { set(0, y, 1); set(w - 1, y, 1); }

  for (const d of decor) {
    if (d.kind === "house") solids.push({ x: d.x, y: d.y + 4, r: 20 });
    if (d.kind === "well") solids.push({ x: d.x, y: d.y, r: 12 });
    if (d.kind === "shrine") solids.push({ x: d.x, y: d.y, r: 14 });
    if (d.kind === "dais") solids.push({ x: d.x, y: d.y, r: 26 });
  }

  return {
    ...def,
    tiles,
    decor,
    spawns,
    npcs,
    triggers,
    solids,
    tileAt(tx, ty) { return get(tx, ty); },
    blocked(px, py, r = 12) {
      if (blockedWorld(tiles, w, h, px, py, r)) return true;
      for (const s of solids) {
        if (Math.hypot(px - s.x, py - s.y) < r + s.r) return true;
      }
      return false;
    },
    slowAt(px, py) {
      const t = get((px / TILE) | 0, (py / TILE) | 0);
      return t === 4 ? 0.55 : 1;
    },
  };
}

function distTiles(x0, y0, x1, y1) {
  return Math.hypot(x1 - x0, y1 - y0);
}

export function blockedWorld(tiles, w, h, px, py, r) {
  const samples = [
    [0, 0], [r, 0], [-r, 0], [0, r], [0, -r], [r * 0.7, r * 0.7], [-r * 0.7, r * 0.7],
  ];
  for (const [ox, oy] of samples) {
    const tx = ((px + ox) / TILE) | 0;
    const ty = ((py + oy) / TILE) | 0;
    if (tx < 0 || ty < 0 || tx >= w || ty >= h) return true;
    const t = tiles[ty * w + tx];
    if (t === 1) return true;
  }
  return false;
}

export function resolveMove(world, ent, dx, dy) {
  const nx = ent.x + dx;
  const ny = ent.y + dy;
  if (!world.blocked(nx, ny, ent.r)) {
    ent.x = nx; ent.y = ny; return;
  }
  if (!world.blocked(nx, ent.y, ent.r)) { ent.x = nx; return; }
  if (!world.blocked(ent.x, ny, ent.r)) { ent.y = ny; }
}

export function tileColor(t, zone) {
  if (t === 1) return zone === "boss" ? "#2a221c" : "#1b2a20";
  if (t === 3) return zone === "boss" ? "#3a3328" : "#3d4a36";
  if (t === 4) return "#254029";
  if (t === 5) return "#35583d";
  return zone === "haven" ? "#2f4a36" : "#243a2c";
}
