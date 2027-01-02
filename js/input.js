export class Input {
  constructor(canvas) {
    this.canvas = canvas;
    this.keys = new Set();
    this.mouse = { x: 0, y: 0, down: false, worldX: 0, worldY: 0 };
    this.aim = { x: 1, y: 0 };
    this.stick = { x: 0, y: 0, active: false };
    this.actions = { attack: false, roll: false, burst: false, heal: false, pause: false };
    this._press = new Set();
    this.touchMode = matchMedia("(pointer: coarse)").matches || matchMedia("(max-width: 900px)").matches;

    addEventListener("keydown", (e) => {
      this.keys.add(e.code);
      if (["Space", "ArrowUp", "ArrowDown", "ArrowLeft", "ArrowRight"].includes(e.code)) e.preventDefault();
      if (e.code === "Escape") this.actions.pause = true;
      if (e.code === "KeyQ") this._press.add("burst");
      if (e.code === "KeyE" || e.code === "KeyH") this._press.add("heal");
      if (e.code === "Space") this._press.add("roll");
    });
    addEventListener("keyup", (e) => this.keys.delete(e.code));

    canvas.addEventListener("pointerdown", (e) => {
      if (e.button === 0 && e.target === canvas) {
        this.mouse.down = true;
        this._press.add("attack");
        this._updateMouse(e);
      }
    });
    addEventListener("pointerup", () => { this.mouse.down = false; });
    addEventListener("pointermove", (e) => this._updateMouse(e));
    addEventListener("contextmenu", (e) => e.preventDefault());

    this._bindTouch();
  }

  _updateMouse(e) {
    const r = this.canvas.getBoundingClientRect();
    this.mouse.x = ((e.clientX - r.left) / r.width) * this.canvas.width;
    this.mouse.y = ((e.clientY - r.top) / r.height) * this.canvas.height;
  }

  _bindTouch() {
    const stick = document.getElementById("stick");
    const knob = document.getElementById("stick-knob");
    if (!stick) return;
    let pid = null;
    const setKnob = (x, y) => {
      knob.style.transform = `translate(${x}px, ${y}px)`;
    };
    const onMove = (e) => {
      const t = [...e.changedTouches].find((c) => c.identifier === pid) || e;
      const r = stick.getBoundingClientRect();
      const cx = r.left + r.width / 2;
      const cy = r.top + r.height / 2;
      const clientX = t.clientX ?? t.touches?.[0]?.clientX;
      const clientY = t.clientY ?? t.touches?.[0]?.clientY;
      let dx = clientX - cx;
      let dy = clientY - cy;
      const max = r.width * 0.36;
      const len = Math.hypot(dx, dy) || 1;
      if (len > max) { dx = (dx / len) * max; dy = (dy / len) * max; }
      this.stick.x = dx / max;
      this.stick.y = dy / max;
      this.stick.active = true;
      setKnob(dx, dy);
    };
    const end = () => {
      pid = null;
      this.stick.x = 0;
      this.stick.y = 0;
      this.stick.active = false;
      setKnob(0, 0);
    };
    stick.addEventListener("pointerdown", (e) => {
      pid = e.pointerId;
      stick.setPointerCapture(e.pointerId);
      onMove(e);
    });
    stick.addEventListener("pointermove", (e) => { if (pid !== null) onMove(e); });
    stick.addEventListener("pointerup", end);
    stick.addEventListener("pointercancel", end);

    document.querySelectorAll("#touch [data-act]").forEach((btn) => {
      const act = btn.getAttribute("data-act");
      const fire = (e) => {
        e.preventDefault();
        this._press.add(act);
        if (act === "attack") this.mouse.down = true;
      };
      btn.addEventListener("pointerdown", fire);
      btn.addEventListener("pointerup", () => { if (act === "attack") this.mouse.down = false; });
    });
  }

  moveVector() {
    if (this.stick.active) return { x: this.stick.x, y: this.stick.y };
    let x = 0, y = 0;
    if (this.keys.has("KeyA") || this.keys.has("ArrowLeft")) x -= 1;
    if (this.keys.has("KeyD") || this.keys.has("ArrowRight")) x += 1;
    if (this.keys.has("KeyW") || this.keys.has("ArrowUp")) y -= 1;
    if (this.keys.has("KeyS") || this.keys.has("ArrowDown")) y += 1;
    const len = Math.hypot(x, y) || 1;
    return { x: x / len, y: y / len };
  }

  consume(name) {
    if (this._press.has(name) || this.actions[name]) {
      this._press.delete(name);
      this.actions[name] = false;
      return true;
    }
    return false;
  }

  syncAim(player, camera) {
    if (this.touchMode && this.stick.active) {
      const len = Math.hypot(this.stick.x, this.stick.y);
      if (len > 0.2) {
        this.aim.x = this.stick.x / len;
        this.aim.y = this.stick.y / len;
      }
      return;
    }
    this.mouse.worldX = this.mouse.x / camera.zoom + camera.x;
    this.mouse.worldY = this.mouse.y / camera.zoom + camera.y;
    const dx = this.mouse.worldX - player.x;
    const dy = this.mouse.worldY - player.y;
    const len = Math.hypot(dx, dy) || 1;
    this.aim.x = dx / len;
    this.aim.y = dy / len;
  }
}
