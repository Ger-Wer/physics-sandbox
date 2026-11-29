// Verlet physics engine: point particles joined by breakable distance
// constraints, plus circle-vs-circle and circle-vs-ground collisions.
// Fixed timestep, no wall-clock input inside step(), so replays are exact.
import {
  WORLD_W, WORLD_H, GROUND_Y, GRAVITY, DT, CONSTRAINT_ITERATIONS,
  AIR_DAMPING, GAP_X0, GAP_X1, PIT_Y,
} from './config.js';

let nextParticleId = 1;
let nextConstraintId = 1;

export function resetIds() {
  nextParticleId = 1;
  nextConstraintId = 1;
}

export class Particle {
  constructor(x, y, radius = 4, mass = 1, pinned = false) {
    this.id = nextParticleId++;
    this.x = x;
    this.y = y;
    this.px = x;
    this.py = y;
    this.r = radius;
    this.invMass = pinned ? 0 : 1 / mass;
    this.pinned = pinned;
    this.dead = false;
    // Extra velocity injected by tools (wind, motor, explosion).
    this.ax = 0;
    this.ay = 0;
  }
  velocityX() { return this.x - this.px; }
  velocityY() { return this.y - this.py; }
}

export class Constraint {
  constructor(a, b, kind = 'beam', breakStrain = 0.35, stiffness = 1) {
    this.id = nextConstraintId++;
    this.a = a;
    this.b = b;
    this.kind = kind; // beam | plank | rope | rod | wheel
    this.rest = Math.hypot(b.x - a.x, b.y - a.y);
    this.breakStrain = breakStrain;
    this.stiffness = stiffness;
    this.broken = false;
    this.strain = 0;
  }
  length() {
    return Math.hypot(this.b.x - this.a.x, this.b.y - this.a.y);
  }
}

export function groundHeightAt(x) {
  if (x >= GAP_X0 && x <= GAP_X1) return PIT_Y;
  return GROUND_Y;
}

export class World {
  constructor() {
    this.particles = [];
    this.constraints = [];
    this.stepCount = 0;
    this.gravityScale = 1;
    this.wind = 0; // px/s^2 sideways push, set by the wind control
    this.brokenThisStep = 0;
    this.onBreak = null; // (constraint) => void, for sound/effects
    this.onImpact = null; // (particle, speed) => void
  }

  addParticle(p) {
    this.particles.push(p);
    return p;
  }

  addConstraint(c) {
    this.constraints.push(c);
    return c;
  }

  removeParticle(p) {
    p.dead = true;
    this.constraints = this.constraints.filter((c) => c.a !== p && c.b !== p);
  }

  removeConstraint(c) {
    c.broken = true;
  }

  explode(x, y, radius, power) {
    for (const p of this.particles) {
      if (p.invMass === 0 || p.dead) continue;
      const dx = p.x - x;
      const dy = p.y - y;
      const d = Math.hypot(dx, dy) || 1;
      if (d > radius) continue;
      const fall = 1 - d / radius;
      const kick = power * fall;
      p.px -= (dx / d) * kick * DT * 60 * 0.12;
      p.py -= (dy / d) * kick * DT * 60 * 0.12 - kick * 0.06;
    }
    // Tear nearby joints apart outright: the blast snaps what it touches.
    for (const c of this.constraints) {
      if (c.broken) continue;
      const mx = (c.a.x + c.b.x) / 2;
      const my = (c.a.y + c.b.y) / 2;
      const d = Math.hypot(mx - x, my - y);
      if (d < radius * 0.6) {
        c.broken = true;
        this.brokenThisStep++;
        if (this.onBreak) this.onBreak(c);
      }
    }
    this.constraints = this.constraints.filter((c) => !c.broken);
  }

  step() {
    this.stepCount++;
    this.brokenThisStep = 0;
    const g = GRAVITY * this.gravityScale * DT * DT;
    const w = this.wind * DT * DT;
    for (const p of this.particles) {
      if (p.dead || p.invMass === 0) continue;
      const vx = (p.x - p.px) * AIR_DAMPING;
      const vy = (p.y - p.py) * AIR_DAMPING;
      p.px = p.x;
      p.py = p.y;
      p.x += vx + w + p.ax * DT * DT;
      p.y += vy + g + p.ay * DT * DT;
      p.ax = 0;
      p.ay = 0;
    }
    // Constraint solver: several relaxed passes per step.
    for (let iter = 0; iter < CONSTRAINT_ITERATIONS; iter++) {
      for (const c of this.constraints) {
        if (c.broken) continue;
        const a = c.a;
        const b = c.b;
        if (a.dead || b.dead) { c.broken = true; continue; }
        const dx = b.x - a.x;
        const dy = b.y - a.y;
        const dist = Math.hypot(dx, dy) || 0.0001;
        const diff = (dist - c.rest) / dist;
        const w1 = a.invMass;
        const w2 = b.invMass;
        const sum = w1 + w2;
        if (sum === 0) continue;
        const k = c.stiffness * (iter === 0 ? 1 : 0.9);
        const offX = dx * diff * k;
        const offY = dy * diff * k;
        a.x += offX * (w1 / sum);
        a.y += offY * (w1 / sum);
        b.x -= offX * (w2 / sum);
        b.y -= offY * (w2 / sum);
      }
    }
    // Break overloaded constraints (ropes stretch, beams snap).
    for (const c of this.constraints) {
      if (c.broken) continue;
      const len = c.length();
      // A zero-length rest (a joint tying two points together) cannot strain.
      c.strain = c.rest > 1 ? Math.abs(len - c.rest) / c.rest : 0;
      if (c.strain > c.breakStrain) {
        c.broken = true;
        this.brokenThisStep++;
        if (this.onBreak) this.onBreak(c);
      }
    }
    this.constraints = this.constraints.filter((c) => !c.broken);
    this.collide();
    this.particles = this.particles.filter((p) => !p.dead && p.y < WORLD_H + 400);
  }

  collide() {
    const ps = this.particles;
    // Circle vs circle.
    for (let i = 0; i < ps.length; i++) {
      const a = ps[i];
      if (a.dead || a.r <= 0) continue;
      for (let j = i + 1; j < ps.length; j++) {
        const b = ps[j];
        if (b.dead || b.r <= 0) continue;
        const dx = b.x - a.x;
        const dy = b.y - a.y;
        const min = a.r + b.r;
        const d2 = dx * dx + dy * dy;
        if (d2 >= min * min || d2 === 0) continue;
        const d = Math.sqrt(d2);
        const push = (min - d) / d;
        const w1 = a.invMass;
        const w2 = b.invMass;
        const sum = w1 + w2;
        if (sum === 0) continue;
        const ox = dx * push;
        const oy = dy * push;
        a.x -= ox * (w1 / sum);
        a.y -= oy * (w1 / sum);
        b.x += ox * (w2 / sum);
        b.y += oy * (w2 / sum);
      }
    }
    // Ground, pit walls and side walls.
    for (const p of ps) {
      if (p.dead || p.invMass === 0) continue;
      const floor = groundHeightAt(p.x);
      if (p.y + p.r > floor) {
        const impact = p.y - p.py;
        p.y = floor - p.r;
        // Friction: bleed horizontal motion on hard landings.
        p.px += (p.x - p.px) * 0.12;
        if (impact > 6 && this.onImpact) this.onImpact(p, impact);
      }
      if (p.x - p.r < 0) { p.x = p.r; }
      if (p.x + p.r > WORLD_W) { p.x = WORLD_W - p.r; }
      if (p.y - p.r < 0) { p.y = p.r; }
      // Pit walls: keep particles from phasing through the cliff faces.
      if (p.y > GROUND_Y && p.y < PIT_Y) {
        if (p.x > GAP_X0 - p.r && p.x < GAP_X0 + 8) p.x = GAP_X0 - p.r;
        if (p.x < GAP_X1 + p.r && p.x > GAP_X1 - 8) p.x = GAP_X1 + p.r;
      }
    }
  }

  clear() {
    this.particles = [];
    this.constraints = [];
    this.stepCount = 0;
    this.brokenThisStep = 0;
  }
}
