// Mouse + keyboard input: tools, dragging, grab, erase, bomb, shortcuts.
// Coordinates are converted from screen pixels to world pixels (the canvas
// is scaled to fit the window; the world is always 1280x720).
import { WORLD_W, WORLD_H } from './config.js';
import { makeBeam, makePlank, makeBall, makeWheel, makeRope, makeCrate } from './parts.js';

function nearestParticle(world, x, y, maxDist) {
  let best = null;
  let bestD = maxDist;
  for (const p of world.particles) {
    if (p.dead) continue;
    const d = Math.hypot(p.x - x, p.y - y);
    if (d < bestD) { bestD = d; best = p; }
  }
  return best;
}

export class InputHandler {
  constructor(canvas, game) {
    this.canvas = canvas;
    this.game = game;
    this.dragging = false;
    this.startX = 0;
    this.startY = 0;
    this.curX = 0;
    this.curY = 0;
    this.grabbed = null;
    this.spaceDown = false;
    canvas.addEventListener('mousedown', (e) => this.onDown(e));
    canvas.addEventListener('mousemove', (e) => this.onMove(e));
    window.addEventListener('mouseup', (e) => this.onUp(e));
    canvas.addEventListener('contextmenu', (e) => e.preventDefault());
    window.addEventListener('keydown', (e) => this.onKey(e, true));
    window.addEventListener('keyup', (e) => this.onKey(e, false));
  }

  toWorld(e) {
    const rect = this.canvas.getBoundingClientRect();
    return {
      x: ((e.clientX - rect.left) / rect.width) * WORLD_W,
      y: ((e.clientY - rect.top) / rect.height) * WORLD_H,
    };
  }

  onDown(e) {
    const { game } = this;
    game.sounds.ensure();
    const { x, y } = this.toWorld(e);
    this.dragging = true;
    this.startX = x;
    this.startY = y;
    this.curX = x;
    this.curY = y;
    const tool = game.tool;
    const world = game.world;
    if (tool === 'grab') {
      this.grabbed = nearestParticle(world, x, y, 60);
      if (this.grabbed) {
        this.grabbed.px = this.grabbed.x;
        this.grabbed.py = this.grabbed.y;
      }
    } else if (tool === 'ball') {
      makeBall(world, x, y, 22);
      game.addScore(5, x, y, '+5');
      game.sounds.thud(0.6);
    } else if (tool === 'wheel') {
      makeWheel(world, x, y, 18);
      game.sounds.thud(0.5);
    } else if (tool === 'crate') {
      makeCrate(world, x, y, 34);
      game.sounds.thud(0.5);
    } else if (tool === 'anchor') {
      const p = nearestParticle(world, x, y, 40);
      if (p) {
        if (!p.pinned) {
          p.savedInvMass = p.invMass;
          p.pinned = true;
          p.invMass = 0;
          p.kind = 'anchor';
        } else {
          p.pinned = false;
          p.invMass = p.savedInvMass ?? 1;
          p.kind = undefined;
        }
        game.sounds.blip(660, 0.08, 'sine', 0.06);
      }
    } else if (tool === 'bomb') {
      game.detonate(x, y);
    } else if (tool === 'erase') {
      const p = nearestParticle(world, x, y, 46);
      if (p) world.removeParticle(p);
    }
  }

  onMove(e) {
    const { x, y } = this.toWorld(e);
    this.curX = x;
    this.curY = y;
    const { game } = this;
    if (this.grabbed) {
      // Drag the grabbed node toward the cursor (soft spring via velocity).
      this.grabbed.px = this.grabbed.x - (x - this.grabbed.x) * 0.35;
      this.grabbed.py = this.grabbed.y - (y - this.grabbed.y) * 0.35;
      this.grabbed.x = x;
      this.grabbed.y = y;
    }
    const dragTool = ['beam', 'plank', 'rope'].includes(game.tool);
    game.ghost = this.dragging && dragTool
      ? { kind: game.tool, x1: this.startX, y1: this.startY, x2: x, y2: y }
      : null;
  }

  onUp(e) {
    const { game } = this;
    const { x, y } = this.toWorld(e);
    const tool = game.tool;
    const world = game.world;
    if (this.dragging && ['beam', 'plank', 'rope'].includes(tool)) {
      const len = Math.hypot(x - this.startX, y - this.startY);
      if (len > 20) {
        if (tool === 'beam') makeBeam(world, this.startX, this.startY, x, y);
        else if (tool === 'plank') makePlank(world, this.startX, this.startY, x, y);
        else makeRope(world, this.startX, this.startY, x, y, Math.max(4, Math.floor(len / 26)));
        game.sounds.blip(440, 0.06, 'triangle', 0.05);
      }
    }
    this.dragging = false;
    this.grabbed = null;
    game.ghost = null;
    void WORLD_H;
  }

  onKey(e, down) {
    const { game } = this;
    if (e.repeat) return;
    const k = e.key.toLowerCase();
    if (k === ' ') {
      this.spaceDown = down;
      if (down) game.togglePause();
      e.preventDefault();
      return;
    }
    if (!down) return;
    if (k === 'd') { game.driveCart(true); return; }
    if (k === 'c') { game.clearAll(); return; }
    if (k === 'r') { game.resetChallenge(); return; }
    if (k === 'm') { game.toggleMute(); return; }
    if (k === 'g') { game.cycleGravity(); return; }
    const toolIndex = ['1', '2', '3', '4', '5', '6', '7', '8', '9', '0'].indexOf(k);
    if (toolIndex >= 0) game.setTool(game.tools[toolIndex].id);
  }
}
