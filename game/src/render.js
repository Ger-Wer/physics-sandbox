// Canvas rendering: sky, terrain, parts, effects. Everything is drawn with
// plain canvas shapes — no images, no external assets, so the game loads
// offline and the dossier stays small.
import { WORLD_W, WORLD_H, GROUND_Y, GAP_X0, GAP_X1, PIT_Y, COLORS } from './config.js';
import { groundHeightAt } from './physics.js';

function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

export function drawWorld(ctx, world, view) {
  const { clouds, effects, ghost, challenge, score, message } = view;
  // Sky.
  const sky = ctx.createLinearGradient(0, 0, 0, WORLD_H);
  sky.addColorStop(0, COLORS.skyTop);
  sky.addColorStop(1, COLORS.skyBottom);
  ctx.fillStyle = sky;
  ctx.fillRect(0, 0, WORLD_W, WORLD_H);
  // Sun.
  ctx.fillStyle = '#ffd94d';
  ctx.beginPath();
  ctx.arc(1120, 90, 42, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = 'rgba(255,217,77,0.35)';
  ctx.beginPath();
  ctx.arc(1120, 90, 62, 0, Math.PI * 2);
  ctx.fill();
  // Clouds (drift slowly with the step counter — deterministic).
  ctx.fillStyle = 'rgba(255,255,255,0.9)';
  for (const c of clouds) {
    const cx = ((c.x + world.stepCount * c.speed) % (WORLD_W + 240)) - 120;
    ctx.beginPath();
    ctx.ellipse(cx, c.y, 52, 18, 0, 0, Math.PI * 2);
    ctx.ellipse(cx + 34, c.y + 6, 38, 14, 0, 0, Math.PI * 2);
    ctx.ellipse(cx - 36, c.y + 8, 32, 12, 0, 0, Math.PI * 2);
    ctx.fill();
  }
  // Distant hills.
  ctx.fillStyle = '#9dc98a';
  ctx.beginPath();
  ctx.moveTo(0, GROUND_Y);
  ctx.quadraticCurveTo(200, 520, 420, GROUND_Y);
  ctx.quadraticCurveTo(640, 540, 880, GROUND_Y);
  ctx.quadraticCurveTo(1080, 530, WORLD_W, GROUND_Y);
  ctx.lineTo(WORLD_W, WORLD_H);
  ctx.lineTo(0, WORLD_H);
  ctx.closePath();
  ctx.fill();
  // Ground: two cliffs and the pit between them.
  ctx.fillStyle = COLORS.ground;
  ctx.fillRect(0, GROUND_Y, GAP_X0, WORLD_H - GROUND_Y);
  ctx.fillRect(GAP_X1, GROUND_Y, WORLD_W - GAP_X1, WORLD_H - GROUND_Y);
  ctx.fillStyle = COLORS.pit;
  ctx.fillRect(GAP_X0, GROUND_Y, GAP_X1 - GAP_X0, PIT_Y - GROUND_Y);
  // Grass tops.
  ctx.fillStyle = COLORS.groundTop;
  ctx.fillRect(0, GROUND_Y - 6, GAP_X0, 10);
  ctx.fillRect(GAP_X1, GROUND_Y - 6, WORLD_W - GAP_X1, 10);
  // Canyon warning stripes on the cliff edges.
  ctx.fillStyle = '#e8b13c';
  for (const x of [GAP_X0 - 26, GAP_X1 + 6]) {
    ctx.fillRect(x, GROUND_Y - 6, 20, 6);
  }
  // (No canvas text here: this headless renderer has no usable fonts, and
  // the DOM header, toolbar and banner carry all the words instead.)

  drawConstraints(ctx, world);
  drawParticles(ctx, world);

  // Ghost preview while dragging a tool.
  if (ghost) drawGhost(ctx, ghost);

  // Blast rings and floating score popups.
  for (const e of effects) {
    if (e.kind === 'blast') {
      const t = 1 - e.life / e.maxLife;
      ctx.strokeStyle = `rgba(255,120,40,${0.9 * (1 - t)})`;
      ctx.lineWidth = 6 * (1 - t) + 2;
      ctx.beginPath();
      ctx.arc(e.x, e.y, 12 + t * e.radius, 0, Math.PI * 2);
      ctx.stroke();
    } else if (e.kind === 'popup') {
      // Score popups are shown in the DOM score chip only; canvas text
      // renders as blocks in this headless renderer, so nothing is drawn.
    }
  }

  // Challenge banner and score live in the DOM (see main.js #banner and
  // #score) — canvas text renders as blocks in this headless renderer, so
  // nothing textual is drawn here. Unused params kept for the call shape.
  void message;
  void challenge;
  void score;
}

function drawConstraints(ctx, world) {
  for (const c of world.constraints) {
    const a = c.a;
    const b = c.b;
    if (a.dead || b.dead) continue;
    if (c.kind === 'beam' || c.kind === 'plank') {
      ctx.strokeStyle = c.kind === 'beam' ? COLORS.wood : COLORS.woodDark;
      ctx.lineWidth = c.kind === 'beam' ? 7 : 10;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(a.x, a.y);
      ctx.lineTo(b.x, b.y);
      ctx.stroke();
      // Strain tint: a beam close to snapping glows red.
      if (c.strain > 0.12) {
        ctx.strokeStyle = `rgba(229,87,46,${Math.min(0.85, c.strain)})`;
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.moveTo(a.x, a.y);
        ctx.lineTo(b.x, b.y);
        ctx.stroke();
      }
    } else if (c.kind === 'rope') {
      ctx.strokeStyle = COLORS.rope;
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.moveTo(a.x, a.y);
      ctx.lineTo(b.x, b.y);
      ctx.stroke();
    } else {
      ctx.strokeStyle = COLORS.steel;
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.moveTo(a.x, a.y);
      ctx.lineTo(b.x, b.y);
      ctx.stroke();
    }
    // Joint dots on rigid parts only — rope nodes already read as beads.
    if (c.kind !== 'rope') {
      ctx.fillStyle = '#5a4632';
      ctx.beginPath();
      ctx.arc(a.x, a.y, 3, 0, Math.PI * 2);
      ctx.arc(b.x, b.y, 3, 0, Math.PI * 2);
      ctx.fill();
    }
  }
}

function drawParticles(ctx, world) {
  for (const p of world.particles) {
    if (p.dead) continue;
    if (p.kind === 'ball') {
      ctx.fillStyle = COLORS.ball;
      ctx.beginPath();
      ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = 'rgba(255,255,255,0.35)';
      ctx.beginPath();
      ctx.arc(p.x - p.r * 0.3, p.y - p.r * 0.35, p.r * 0.35, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = '#8f2f14';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2);
      ctx.stroke();
    } else if (p.kind === 'wheel') {
      ctx.fillStyle = COLORS.wheel;
      ctx.beginPath();
      ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = '#9fb2c8';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.arc(p.x, p.y, p.r * 0.55, 0, Math.PI * 2);
      ctx.stroke();
      // Spokes rotate with the wheel's travel.
      const ang = (p.x / p.r) % (Math.PI * 2);
      ctx.strokeStyle = '#cfe0f2';
      ctx.lineWidth = 2;
      for (let s = 0; s < 3; s++) {
        const a = ang + (s * Math.PI) / 3;
        ctx.beginPath();
        ctx.moveTo(p.x, p.y);
        ctx.lineTo(p.x + Math.cos(a) * p.r * 0.9, p.y + Math.sin(a) * p.r * 0.9);
        ctx.stroke();
      }
    } else if (p.kind === 'rope') {
      ctx.fillStyle = COLORS.rope;
      ctx.beginPath();
      ctx.arc(p.x, p.y, 3, 0, Math.PI * 2);
      ctx.fill();
    } else if (p.pinned) {
      ctx.fillStyle = COLORS.anchor;
      ctx.beginPath();
      ctx.arc(p.x, p.y, 7, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = '#8a6d1f';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(p.x, p.y, 7, 0, Math.PI * 2);
      ctx.stroke();
    } else if (p.part && p.part.kind === 'crate') {
      // Crates are drawn once, from their first node, in drawCrates below.
    } else if (p.r >= 5) {
      ctx.fillStyle = COLORS.steel;
      ctx.beginPath();
      ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2);
      ctx.fill();
    }
  }
  drawCrates(ctx, world);
}

function drawCrates(ctx, world) {
  const seen = new Set();
  for (const p of world.particles) {
    if (!p.part || p.part.kind !== 'crate' || seen.has(p.part)) continue;
    seen.add(p.part);
    const ns = p.part.nodes;
    if (ns.some((n) => n.dead)) continue;
    ctx.beginPath();
    ctx.moveTo(ns[0].x, ns[0].y);
    for (let i = 1; i < 4; i++) ctx.lineTo(ns[i].x, ns[i].y);
    ctx.closePath();
    ctx.fillStyle = COLORS.crate;
    ctx.fill();
    ctx.strokeStyle = '#7a5514';
    ctx.lineWidth = 2;
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(ns[0].x, ns[0].y);
    ctx.lineTo(ns[2].x, ns[2].y);
    ctx.moveTo(ns[1].x, ns[1].y);
    ctx.lineTo(ns[3].x, ns[3].y);
    ctx.stroke();
  }
}

function drawGhost(ctx, ghost) {
  ctx.save();
  ctx.setLineDash([6, 5]);
  if (ghost.kind === 'beam' || ghost.kind === 'plank') {
    ctx.strokeStyle = COLORS.ghost;
    ctx.lineWidth = ghost.kind === 'plank' ? 10 : 7;
    ctx.beginPath();
    ctx.moveTo(ghost.x1, ghost.y1);
    ctx.lineTo(ghost.x2, ghost.y2);
    ctx.stroke();
  } else if (ghost.kind === 'rope') {
    ctx.strokeStyle = COLORS.ghost;
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(ghost.x1, ghost.y1);
    ctx.lineTo(ghost.x2, ghost.y2);
    ctx.stroke();
  } else {
    ctx.fillStyle = COLORS.ghost;
    ctx.beginPath();
    ctx.arc(ghost.x2, ghost.y2, ghost.kind === 'ball' ? 22 : 18, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
}

export function groundAt(x) {
  return groundHeightAt(x);
}
