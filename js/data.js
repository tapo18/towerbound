export const CLASSES = [
  {
    id: "guard",
    name: "The Guard",
    blurb: "Steady blade and iron breath. High health, strong melee, a shield-burst that knocks thorns aside.",
    color: "#7ec8ff",
    stats: { hp: 140, sta: 100, atk: 16, def: 8, spd: 145 },
    tags: ["Durable", "Melee", "Burst knockback"],
  },
  {
    id: "hunter",
    name: "The Hunter",
    blurb: "Long reach and sharp timing. Faster strikes, a piercing shot that cuts through the Wilds.",
    color: "#7dffb0",
    stats: { hp: 110, sta: 110, atk: 14, def: 4, spd: 165 },
    tags: ["Agile", "Pierce", "Crit window"],
  },
  {
    id: "cutpurse",
    name: "The Cutpurse",
    blurb: "Soft steps and harder edges. Highest speed, bleed on hit, a dash-strike that vanishes the recovery.",
    color: "#ffd27a",
    stats: { hp: 95, sta: 120, atk: 13, def: 3, spd: 190 },
    tags: ["Swift", "Bleed", "Ghost roll"],
  },
];

export const SAVE_KEY = "towerbound.v2.save";

export const TILE = 48;

export const ZONES = {
  haven: {
    id: "haven",
    name: "Havenreach",
    w: 42,
    h: 28,
    music: "title",
    objective: "Speak with Guildmaster Hale, then take the north gate.",
  },
  wilds: {
    id: "wilds",
    name: "Emerald Wilds",
    w: 64,
    h: 48,
    music: "battle",
    objective: "Into the Green — clear the meadow hunt and kindle the shrine.",
  },
  boss: {
    id: "boss",
    name: "Guardian Chamber",
    w: 28,
    h: 22,
    music: "boss",
    objective: "Defeat the Thornbound Guardian.",
  },
};
