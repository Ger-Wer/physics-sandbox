// Part builders: turn a mouse gesture into particles + constraints.
// Every part is plain verlet: beams and planks are stiff sticks, ropes are
// slack chains, wheels are heavy circles with an axle, crates are boxes.
import { Particle, Constraint } from './physics.js';
import { COLORS } from './config.js';

function node(world, x, y, r = 4, mass = 1, pinned = false) {
  const p = new Particle(x, y, r, mass, pinned);
  world.addParticle(p);
  return p;
}

function link(world, a, b, kind, breakStrain, stiffness = 1) {
  const c = new Constraint(a, b, kind, breakStrain, stiffness);
  world.addConstraint(c);
  return c;
}

// A wooden beam: two end nodes joined by a stiff, snappable stick.
export function makeBeam(world, x1, y1, x2, y2) {
  const a = node(world, x1, y1, 5, 1.2);
  const b = node(world, x2, y2, 5, 1.2);
  link(world, a, b, 'beam', 0.22, 1);
  return { nodes: [a, b], kind: 'beam' };
}

// A plank: a stiff rectangle (4 nodes, edges + both diagonals).
export function makePlank(world, x1, y1, x2, y2) {
  const len = Math.hypot(x2 - x1, y2 - y1);
  if (len < 24) return null;
  const thick = 9;
  const nx = (-(y2 - y1) / len) * thick;
  const ny = ((x2 - x1) / len) * thick;
  const a = node(world, x1 + nx, y1 + ny, 5, 1);
  const b = node(world, x2 + nx, y2 + ny, 5, 1);
  const c = node(world, x2 - nx, y2 - ny, 5, 1);
  const d = node(world, x1 - nx, y1 - ny, 5, 1);
  for (const [p, q] of [[a, b], [b, c], [c, d], [d, a], [a, c], [b, d]]) {
    link(world, p, q, 'plank', 0.18, 1);
  }
  return { nodes: [a, b, c, d], kind: 'plank' };
}

// A heavy ball: one big circle that smashes structures.
export function makeBall(world, x, y, r = 22) {
  const p = node(world, x, y, r, 6);
  p.kind = 'ball';
  return { nodes: [p], kind: 'ball' };
}

// A wheel: heavy circle + axle node, so it can carry a cart chassis.
export function makeWheel(world, x, y, r = 18) {
  const p = node(world, x, y, r, 3.5);
  p.kind = 'wheel';
  const axle = node(world, x, y, 3, 0.5);
  link(world, p, axle, 'rod', 0.5, 1);
  return { nodes: [p, axle], kind: 'wheel', wheel: p, axle };
}

// A rope: a chain of small nodes with slack (rest length longer than span).
export function makeRope(world, x1, y1, x2, y2, segments = 8) {
  const nodes = [];
  for (let i = 0; i <= segments; i++) {
    const t = i / segments;
    const sag = Math.sin(t * Math.PI) * 26;
    const p = node(world, x1 + (x2 - x1) * t, y1 + (y2 - y1) * t + sag, 3, 0.4);
    p.kind = 'rope';
    nodes.push(p);
  }
  for (let i = 0; i < segments; i++) {
    const c = link(world, nodes[i], nodes[i + 1], 'rope', 0.6, 0.9);
    c.rest *= 1.12; // slack: the rope hangs before it pulls taut
  }
  return { nodes, kind: 'rope' };
}

// A crate: a box that counts as a demolition target.
export function makeCrate(world, x, y, size = 34) {
  const h = size / 2;
  const a = node(world, x - h, y - h, 5, 1.4);
  const b = node(world, x + h, y - h, 5, 1.4);
  const c = node(world, x + h, y + h, 5, 1.4);
  const d = node(world, x - h, y + h, 5, 1.4);
  for (const [p, q] of [[a, b], [b, c], [c, d], [d, a], [a, c], [b, d]]) {
    link(world, p, q, 'plank', 0.3, 1);
  }
  const part = { nodes: [a, b, c, d], kind: 'crate', cx: x, cy: y };
  for (const p of [a, b, c, d]) p.part = part;
  return part;
}

// A little motor cart: chassis + two driven wheels. Drive it with the
// motor flag — wheels get a sideways push every step while it is on.
export function makeCart(world, x, y) {
  const w1 = makeWheel(world, x - 26, y, 16);
  const w2 = makeWheel(world, x + 26, y, 16);
  const chassisA = node(world, x - 30, y - 22, 4, 1);
  const chassisB = node(world, x + 30, y - 22, 4, 1);
  link(world, w1.axle, chassisA, 'rod', 0.8, 1);
  link(world, w2.axle, chassisB, 'rod', 0.8, 1);
  link(world, chassisA, chassisB, 'rod', 0.8, 1);
  link(world, w1.axle, chassisB, 'rod', 0.8, 0.9);
  link(world, w2.axle, chassisA, 'rod', 0.8, 0.9);
  return {
    kind: 'cart',
    nodes: [w1.wheel, w2.wheel, w1.axle, w2.axle, chassisA, chassisB],
    wheels: [w1.wheel, w2.wheel],
    motor: false,
    crossed: false,
  };
}

// A pre-built tower of stacked planks and beams (demo / quick start).
// All floors share nodes: each level's corners are single particles, so the
// tower is one connected truss that stands until it is hit or overloaded.
export function makeTower(world, baseX, baseY, floors, rng) {
  const parts = [];
  const levels = [];
  for (let f = 0; f <= floors; f++) {
    const w = 150 - f * 12;
    const jitter = rng ? rng.range(-3, 3) : 0;
    const y = baseY - f * 46;
    const left = node(world, baseX - w / 2 + jitter, y, 5, 1);
    const right = node(world, baseX + w / 2 + jitter, y, 5, 1);
    levels.push({ left, right, y });
  }
  for (let f = 0; f < floors; f++) {
    const lo = levels[f];
    const hi = levels[f + 1];
    // Posts, floor beam, and one diagonal — a truss that can stand and fail.
    link(world, lo.left, hi.left, 'beam', 0.22, 1);
    link(world, lo.right, hi.right, 'beam', 0.22, 1);
    link(world, hi.left, hi.right, 'plank', 0.18, 1);
    if (f % 2 === 0) link(world, lo.left, hi.right, 'beam', 0.22, 1);
    else link(world, lo.right, hi.left, 'beam', 0.22, 1);
    parts.push({ nodes: [lo.left, lo.right, hi.left, hi.right], kind: 'tower' });
  }
  // Ground anchors: the base corners are pinned to the floor so the tower
  // starts standing instead of sliding.
  levels[0].left.pinned = true;
  levels[0].left.invMass = 0;
  levels[0].right.pinned = true;
  levels[0].right.invMass = 0;
  return parts;
}

// A rope bridge across the canyon: a rope whose own end nodes are pinned
// to the cliffs, plus a plank deck hung under it.
export function makeRopeBridge(world, x0, x1, y) {
  const rope = makeRope(world, x0, y, x1, y, 10);
  // Pin the rope's own end nodes — they ARE the anchors.
  for (const end of [rope.nodes[0], rope.nodes[rope.nodes.length - 1]]) {
    end.pinned = true;
    end.invMass = 0;
    end.kind = 'anchor';
  }
  // Deck planks hung under the rope.
  const deck = [];
  for (let i = 1; i < 10; i++) {
    const t = i / 10;
    const px = x0 + (x1 - x0) * t;
    const py = y + Math.sin(t * Math.PI) * 26 + 16;
    const plank = makePlank(world, px - 14, py, px + 14, py);
    if (plank) {
      // Hang the plank by both top corners so it stays level.
      link(world, rope.nodes[i], plank.nodes[0], 'rope', 0.5, 0.9);
      link(world, rope.nodes[i], plank.nodes[1], 'rope', 0.5, 0.9);
      deck.push(plank);
    }
  }
  return { anchors: [rope.nodes[0], rope.nodes[rope.nodes.length - 1]], rope, deck };
}

// A beam bridge across the canyon: a deck of shared nodes linked in a
// chain, pinned to both cliffs, with truss diagonals — a cart can drive it.
export function makeBeamBridge(world, x0, x1, y) {
  // Deck nodes close together (20px) so cart wheels (r=16) cannot slip
  // through the gaps between them.
  const n = 12;
  const nodes = [];
  for (let i = 0; i <= n; i++) {
    const t = i / n;
    const p = node(world, x0 + (x1 - x0) * t, y, 6, 1, i === 0 || i === n);
    if (i === 0 || i === n) p.kind = 'anchor';
    nodes.push(p);
  }
  for (let i = 0; i < n; i++) link(world, nodes[i], nodes[i + 1], 'beam', 0.2, 1);
  // Truss diagonals so the deck sags instead of snapping at once.
  link(world, nodes[0], nodes[3], 'beam', 0.25, 0.9);
  link(world, nodes[n], nodes[3], 'beam', 0.25, 0.9);
  link(world, nodes[1], nodes[4], 'beam', 0.25, 0.9);
  link(world, nodes[n - 1], nodes[n - 4], 'beam', 0.25, 0.9);
  return { nodes, kind: 'beam-bridge' };
}

export { COLORS };
