// Challenges: goals, scoring and win conditions. The game always runs the
// same physics; a challenge only adds a goal, a cart or targets, and score.
import { GROUND_Y, GAP_X0, GAP_X1, SCORE } from './config.js';
import { makeCart, makeCrate, makeTower, makeRopeBridge, makeBall } from './parts.js';
import { makeRng } from './random.js';

export class ChallengeRunner {
  constructor(world, challengeId) {
    this.world = world;
    this.id = challengeId;
    this.score = 0;
    this.bombsLeft = challengeId === 'demolition' ? 5 : 99;
    this.cart = null;
    this.targets = [];
    this.bestTowerHeight = 0;
    this.towerHoldSteps = 0;
    this.won = false;
    this.message = '';
    this.rng = makeRng(20261129);
    this.setup();
  }

  setup() {
    const w = this.world;
    if (this.id === 'bridge') {
      this.cart = makeCart(w, 430, GROUND_Y - 30);
      this.message = 'Bridge the Gap — build across the canyon, then press Drive!';
    } else if (this.id === 'tower') {
      this.message = 'Tower Up — build tall and hold it for 10 seconds!';
    } else if (this.id === 'demolition') {
      // A platform of target crates on the right cliff.
      const px = 980;
      for (let i = 0; i < 3; i++) {
        this.targets.push(makeCrate(w, px + i * 44 - 44, GROUND_Y - 18));
      }
      for (let i = 0; i < 2; i++) {
        this.targets.push(makeCrate(w, px + i * 44 - 22, GROUND_Y - 52));
      }
      // A starter tower on the left to smash into them — or bomb them.
      makeTower(w, 300, GROUND_Y, 3, this.rng);
      this.message = 'Demolition — knock every crate off the platform!';
    } else {
      this.message = 'Free Build — drag tools from the left, build anything!';
    }
  }

  // Called once per rendered frame after the physics step.
  update() {
    const w = this.world;
    if (this.won) return;
    if (this.id === 'bridge' && this.cart) {
      const cx = (this.cart.nodes[0].x + this.cart.nodes[1].x) / 2;
      if (!this.cart.crossed && cx > GAP_X1 + 30) {
        this.cart.crossed = true;
        this.score += SCORE.bridgeCross;
        this.won = true;
        this.message = 'Bridge crossed! +500 — the cart made it over the Gap!';
        return 'win';
      }
      if (this.cart.nodes.some((n) => n.y > GROUND_Y + 120)) {
        this.message = 'The cart fell into the Gap — rebuild the bridge and try again!';
      }
    }
    if (this.id === 'tower') {
      let top = GROUND_Y;
      for (const p of w.particles) {
        if (!p.dead && p.y < top) top = p.y;
      }
      const height = Math.max(0, GROUND_Y - top);
      if (height > this.bestTowerHeight) {
        this.bestTowerHeight = height;
        this.score = Math.round(height * SCORE.towerPerPx);
      }
      if (height > 220) {
        this.towerHoldSteps++;
        if (this.towerHoldSteps >= 600) {
          this.won = true;
          this.score += 300;
          this.message = `Tower held at ${Math.round(height)}px for 10s! +300 bonus!`;
          return 'win';
        }
        this.message = `Tower at ${Math.round(height)}px — hold it! ${Math.ceil((600 - this.towerHoldSteps) / 60)}s left`;
      } else {
        this.towerHoldSteps = 0;
        this.message = `Tower Up — tallest so far ${Math.round(this.bestTowerHeight)}px. Build above 220px and hold!`;
      }
    }
    if (this.id === 'demolition') {
      let knocked = 0;
      for (const t of this.targets) {
        const cx = (t.nodes[0].x + t.nodes[2].x) / 2;
        const cy = (t.nodes[0].y + t.nodes[2].y) / 2;
        const fallen = cy > GROUND_Y + 40 || Math.abs(cx - t.cx) > 120;
        if (fallen && !t.counted) {
          t.counted = true;
          this.score += SCORE.targetCrate;
        }
        if (t.counted) knocked++;
      }
      if (knocked === this.targets.length) {
        this.won = true;
        this.message = 'Demolition complete — every target down!';
        return 'win';
      }
      this.message = `Demolition — ${knocked}/${this.targets.length} targets down, ${this.bombsLeft} bombs left.`;
    }
    return null;
  }

  reset(challengeId) {
    this.world.clear();
    this.id = challengeId;
    this.score = 0;
    this.bombsLeft = challengeId === 'demolition' ? 5 : 99;
    this.cart = null;
    this.targets = [];
    this.bestTowerHeight = 0;
    this.towerHoldSteps = 0;
    this.won = false;
    this.setup();
  }
}

// Quick-start presets for the Free Build mode and the demo screenshots.
export function buildShowcase(world) {
  const rng = makeRng(7);
  makeTower(world, 300, GROUND_Y, 5, rng);
  makeRopeBridge(world, GAP_X0 - 40, GAP_X1 + 40, GROUND_Y - 120);
  const cart = makeCart(world, 430, GROUND_Y - 30);
  cart.motor = true;
  makeBall(world, 1050, 200, 22);
  makeBall(world, 1100, 120, 16);
  makeCrate(world, 980, GROUND_Y - 18);
  makeCrate(world, 1024, GROUND_Y - 18);
  makeCrate(world, 1002, GROUND_Y - 52);
  return { cart };
}
