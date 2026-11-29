// Tumbleworks — entry point. Wires the world, the challenges, the input,
// the renderer and the demo mode together, and runs the fixed-step loop.
import { WORLD_W, WORLD_H, TOOLS, CHALLENGES, GROUND_Y } from './config.js';
import { World, resetIds } from './physics.js';
import { drawWorld } from './render.js';
import { InputHandler } from './input.js';
import { ChallengeRunner, buildShowcase } from './challenges.js';
import { SoundBank } from './audio.js';
import { runDemoShot, SHOTS } from './demo.js';
import { makeRng } from './random.js';

const params = new URLSearchParams(window.location.search);
const SHOT = params.get('shot') || (params.get('demo') ? 'play' : null);
const SEED = Number(params.get('seed') || 20261129);

class Game {
  constructor() {
    this.canvas = document.getElementById('game');
    this.ctx = this.canvas.getContext('2d');
    this.canvas.width = WORLD_W;
    this.canvas.height = WORLD_H;
    this.tools = TOOLS;
    this.tool = 'beam';
    this.paused = false;
    this.frozen = false; // demo shots freeze on one frame
    this.ghost = null;
    this.effects = [];
    this.clouds = [];
    const rng = makeRng(SEED);
    for (let i = 0; i < 6; i++) {
      this.clouds.push({ x: rng.range(0, WORLD_W), y: rng.range(40, 200), speed: rng.range(0.05, 0.22) });
    }
    this.sounds = new SoundBank();
    this.world = new World();
    this.challenge = new ChallengeRunner(this.world, 'free');
    this.challengeId = 'free';
    this.score = 0;
    this.gravityLevel = 1;
    this.driveUntilStep = 0;
    this.world.onBreak = () => this.sounds.snap();
    this.world.onImpact = (p, speed) => this.sounds.thud(Math.min(1.5, speed / 14));
    this.input = new InputHandler(this.canvas, this);
    this.buildToolbar();
    this.buildChallengeBar();
    this.bindButtons();
    this.updateHud();
  }

  // ---- UI ----

  buildToolbar() {
    const bar = document.getElementById('toolbar');
    bar.innerHTML = '';
    for (const t of TOOLS) {
      const b = document.createElement('button');
      b.className = 'tool';
      b.dataset.tool = t.id;
      b.textContent = `${t.label} (${t.key})`;
      b.title = t.hint;
      b.addEventListener('click', () => this.setTool(t.id));
      bar.appendChild(b);
    }
    this.refreshToolButtons();
  }

  refreshToolButtons() {
    for (const b of document.querySelectorAll('#toolbar .tool')) {
      b.classList.toggle('active', b.dataset.tool === this.tool);
    }
    const hint = document.getElementById('hint');
    const t = TOOLS.find((x) => x.id === this.tool);
    if (hint && t) hint.textContent = t.hint;
  }

  buildChallengeBar() {
    const bar = document.getElementById('challenges');
    bar.innerHTML = '';
    for (const c of CHALLENGES) {
      const b = document.createElement('button');
      b.className = 'challenge';
      b.dataset.challenge = c.id;
      b.textContent = c.label;
      b.title = c.goal;
      b.addEventListener('click', () => this.setChallenge(c.id));
      bar.appendChild(b);
    }
    this.refreshChallengeButtons();
  }

  refreshChallengeButtons() {
    for (const b of document.querySelectorAll('#challenges .challenge')) {
      b.classList.toggle('active', b.dataset.challenge === this.challengeId);
    }
  }

  bindButtons() {
    const bind = (id, fn) => {
      const el = document.getElementById(id);
      if (el) el.addEventListener('click', fn);
    };
    bind('btn-pause', () => this.togglePause());
    bind('btn-drive', () => this.driveCart(true));
    bind('btn-clear', () => this.clearAll());
    bind('btn-reset', () => this.resetChallenge());
    bind('btn-mute', () => this.toggleMute());
    bind('btn-gravity', () => this.cycleGravity());
    bind('btn-wind', () => this.toggleWind());
    bind('btn-showcase', () => {
      this.world.clear();
      buildShowcase(this.world);
      this.updateHud();
    });
  }

  // ---- Actions ----

  setTool(id) {
    this.tool = id;
    this.refreshToolButtons();
  }

  setChallenge(id) {
    this.challengeId = id;
    this.challenge.reset(id);
    this.score = this.challenge.score;
    this.refreshChallengeButtons();
    this.updateHud();
  }

  resetChallenge() {
    this.setChallenge(this.challengeId);
  }

  clearAll() {
    this.world.clear();
    this.challenge.reset(this.challengeId);
    this.effects = [];
    this.updateHud();
  }

  togglePause() {
    this.paused = !this.paused;
    const b = document.getElementById('btn-pause');
    if (b) b.textContent = this.paused ? '▶ Play' : '⏸ Pause';
  }

  toggleMute() {
    this.sounds.muted = !this.sounds.muted;
    const b = document.getElementById('btn-mute');
    if (b) b.textContent = this.sounds.muted ? '🔇 Muted' : '🔊 Sound';
  }

  cycleGravity() {
    const levels = [1, 0.5, 1.6, 0.25];
    const i = (levels.indexOf(this.gravityLevel) + 1) % levels.length;
    this.gravityLevel = levels[i];
    this.world.gravityScale = this.gravityLevel;
    const b = document.getElementById('btn-gravity');
    if (b) b.textContent = `Gravity ×${this.gravityLevel}`;
  }

  toggleWind() {
    this.world.wind = this.world.wind === 0 ? 320 : 0;
    const b = document.getElementById('btn-wind');
    if (b) b.textContent = this.world.wind ? '💨 Wind on' : '💨 Wind off';
  }

  driveCart() {
    const cart = this.challenge.cart || this.world.demoCart;
    if (cart) {
      cart.motor = true;
      this.driveUntilStep = this.world.stepCount + 600;
      this.sounds.blip(520, 0.1, 'triangle', 0.07);
    }
  }

  detonate(x, y) {
    if (this.challenge.id === 'demolition') {
      if (this.challenge.bombsLeft <= 0) return;
      this.challenge.bombsLeft--;
    }
    this.world.explode(x, y, 190, 900);
    this.effects.push({ kind: 'blast', x, y, radius: 190, life: 24, maxLife: 24 });
    this.sounds.boom();
    this.updateHud();
  }

  addScore(n, x, y, text) {
    this.score += n;
    this.challenge.score = this.score;
    this.effects.push({ kind: 'popup', x, y, text: text || `+${n}`, life: 50, maxLife: 50 });
    this.updateHud();
  }

  updateHud() {
    const banner = document.getElementById('banner');
    if (banner) banner.textContent = this.challenge.message || '';
    const scoreEl = document.getElementById('score');
    if (scoreEl) scoreEl.textContent = `Score ${this.score}`;
    const partsEl = document.getElementById('parts');
    if (partsEl) partsEl.textContent = `${this.world.particles.length} parts · ${this.world.constraints.length} joints`;
    const bombsEl = document.getElementById('bombs');
    if (bombsEl) {
      bombsEl.textContent = this.challenge.id === 'demolition'
        ? `💣 ${this.challenge.bombsLeft} bombs`
        : '';
    }
  }

  // ---- Loop ----

  stepOnce() {
    const cart = this.challenge.cart || this.world.demoCart;
    if (cart && (cart.motor || this.world.stepCount < this.driveUntilStep)) {
      for (const w of cart.wheels) w.ax += 600;
    }
    this.world.step();
    const result = this.challenge.update();
    if (result === 'win') this.sounds.win();
    for (const e of this.effects) e.life--;
    this.effects = this.effects.filter((e) => e.life > 0);
    this.score = this.challenge.score;
    this.updateHud();
  }

  frame() {
    if (!this.paused && !this.frozen) this.stepOnce();
    drawWorld(this.ctx, this.world, {
      clouds: this.clouds,
      effects: this.effects,
      ghost: this.ghost,
      challenge: CHALLENGES.find((c) => c.id === this.challengeId),
      score: this.score,
      message: this.challenge.message,
    });
    requestAnimationFrame(() => this.frame());
  }

  start() {
    if (SHOT && SHOTS[SHOT]) {
      // Demo: build the shot, pre-roll the physics, freeze on the frame.
      const message = runDemoShot(this.world, this.challenge, SHOT);
      this.challenge.message = message;
      this.score = 0;
      this.frozen = true;
      this.updateHud();
      document.getElementById('shot-label').textContent = `Shot: ${SHOT} — frozen demo frame`;
    }
    this.frame();
  }
}

resetIds();
const game = new Game();
window.tumbleworks = game;
game.start();
