// Demo mode (?demo=1 or ?shot=<name>): builds a scene by itself, runs the
// physics a fixed number of steps, and freezes — so a screenshot tool that
// cannot press keys still captures the game mid-action, at a deterministic
// frame. Each shot shows a different required element of the game.
import { GROUND_Y, GAP_X0, GAP_X1 } from './config.js';
import { Constraint } from './physics.js';
import { makeRng } from './random.js';
import {
  makeBeam, makePlank, makeBall, makeWheel, makeRope, makeCrate,
  makeCart, makeTower, makeRopeBridge, makeBeamBridge,
} from './parts.js';
import { buildShowcase } from './challenges.js';

// shot -> { build(world, challenge), steps, message }
export const SHOTS = {
  // Cover: a full scene at rest — tower, rope bridge, cart, crates, toolbar.
  start: {
    steps: 90,
    message: 'Tumbleworks — build, break, rebuild. Pick a tool and drag!',
    build(world) {
      const rng = makeRng(7);
      makeTower(world, 300, GROUND_Y, 5, rng);
      makeRopeBridge(world, GAP_X0 - 40, GAP_X1 + 40, GROUND_Y - 120);
      makeCart(world, 430, GROUND_Y - 30);
      makeBall(world, 1180, 200, 22);
      makeCrate(world, 980, GROUND_Y - 18);
      makeCrate(world, 1024, GROUND_Y - 18);
      makeCrate(world, 1002, GROUND_Y - 52);
    },
  },
  // A structure mid-collapse: tower hit by a wrecking ball + a bomb blast.
  collapse: {
    steps: 150,
    message: 'The tower is coming down! Beams snap, crates fly.',
    build(world) {
      const rng = makeRng(11);
      makeTower(world, 420, GROUND_Y, 6, rng);
      makeCrate(world, 700, GROUND_Y - 18);
      makeCrate(world, 744, GROUND_Y - 18);
      makeCrate(world, 722, GROUND_Y - 52);
      // Wrecking ball on a rope, released swinging into the tower. The ball
      // hangs a little below the rope's last node so their joint has length.
      const ball = makeBall(world, 700, 178, 26);
      const rope = makeRope(world, 700, 60, 700, 150, 4);
      world.addConstraint(new Constraint(rope.nodes[4], ball.nodes[0], 'rope', 0.6, 0.9));
      rope.nodes[0].pinned = true;
      rope.nodes[0].invMass = 0;
      rope.nodes[0].kind = 'anchor';
      // Give the ball a sideways shove so it smashes the tower mid-flight.
      ball.nodes[0].px = ball.nodes[0].x + 3;
      // A bomb blast at the tower base, halfway through the pre-roll.
      world.demoBlastAt = { step: 70, x: 420, y: GROUND_Y - 40, radius: 190, power: 900 };
    },
  },
  // A cart driving across a player-built beam bridge, mid-span, sagging.
  // The cart starts on the left cliff and drives on, so the shot catches
  // it halfway across.
  bridge: {
    steps: 62,
    message: 'Bridge the Gap — the cart is crossing your bridge!',
    build(world) {
      makeBeamBridge(world, GAP_X0 - 30, GAP_X1 + 30, GROUND_Y - 8);
      const cart = makeCart(world, GAP_X0 - 60, GROUND_Y - 40);
      cart.motor = true;
      world.demoCart = cart;
      makeTower(world, 220, GROUND_Y, 3, makeRng(3));
    },
  },
  // Free play in motion: balls rolling, bridge loaded, cart driving.
  play: {
    steps: 170,
    message: 'Free Build — balls rolling, bridge swaying, cart on the move!',
    build(world) {
      const built = buildShowcase(world);
      world.demoCart = built.cart;
      makeBall(world, 620, 90, 20);
      makeWheel(world, 880, 150, 18);
    },
  },
};

export function runDemoShot(world, challenge, shotName) {
  const shot = SHOTS[shotName] || SHOTS.play;
  // Build the scene on a clean world.
  world.clear();
  challenge.reset('free');
  // buildShowcase / shot builders expect an empty world; rebuild fresh.
  world.clear();
  shot.build(world);
  // Drive any demo cart for the whole pre-roll.
  const cart = world.demoCart;
  for (let i = 0; i < shot.steps; i++) {
    if (cart) {
      for (const w of cart.wheels) w.ax += 600;
    }
    const blast = world.demoBlastAt;
    if (blast && i === blast.step) world.explode(blast.x, blast.y, blast.radius, blast.power);
    world.step();
  }
  world.demoBlastAt = null;
  return shot.message;
}
