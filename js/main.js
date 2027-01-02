import { AudioDirector, loadSettings, saveSettings } from "./audio.js";
import { Input } from "./input.js";
import { UI } from "./ui.js";
import { Game } from "./game.js";
import { CLASSES } from "./data.js";

const settings = loadSettings();
const audio = new AudioDirector(settings);
const canvas = document.getElementById("game");
const input = new Input(canvas);
const ui = new UI({
  audio,
  settings,
  onSettingsChange: (s) => {
    Object.assign(settings, s);
    saveSettings(settings);
    audio.settings = settings;
    audio.applySettings();
  },
});

const game = new Game({ canvas, input, audio, settings, ui });

ui.onPause = () => game.pause();
ui.onResume = () => game.resume();
ui.onQuit = () => game.quitToMenu();
ui.onContinue = () => {
  if (game.loadSave()) return;
  ui.toast("No ascent saved yet.");
};
ui.onStart = (cls) => {
  try { localStorage.removeItem("towerbound.v2.save"); } catch {}
  game.seed = (Math.random() * 1e9) | 0;
  game.player = null;
  game.start(cls, "haven");
};
ui.onRetry = () => {
  const cls = game.selectedClass || ui.selectedClass || CLASSES[0];
  game.player = null;
  game.seed = (Math.random() * 1e9) | 0;
  game.start(cls, "haven");
};

ui.setTouchVisible(input.touchMode);
ui.setContinueEnabled(game.hasSave());

// first gesture unlocks audio everywhere
["pointerdown", "keydown"].forEach((ev) => {
  addEventListener(ev, () => audio.unlock(), { once: false });
});

await ui.boot();
ui.setScreen("title");
audio.playTheme("title");

// expose for debugging
window.TB2 = { game, audio, settings, ui };
window.__ready = 1;
