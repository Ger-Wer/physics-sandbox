// Tumbleworks — configuration: world size, physics constants, tools, challenges.
// All values are plain numbers; the simulation uses a fixed timestep so a given
// seed and input always reproduces the same scene.
export const WORLD_W = 1280;
export const WORLD_H = 720;
export const GROUND_Y = 620;
export const GRAVITY = 980; // px / s^2
export const DT = 1 / 60; // fixed simulation step
export const CONSTRAINT_ITERATIONS = 10;
export const AIR_DAMPING = 0.999;
export const MAX_PARTICLES = 420;
export const MAX_CONSTRAINTS = 900;

// Canyon gap in the ground: x in [GAP_X0, GAP_X1] has no floor (a pit).
export const GAP_X0 = 560;
export const GAP_X1 = 740;
export const PIT_Y = 900;

export const COLORS = {
  skyTop: '#7ec8f2',
  skyBottom: '#dff3ff',
  ground: '#8a6b46',
  groundTop: '#6fae4e',
  pit: '#3a2c1e',
  wood: '#b07a3e',
  woodDark: '#8a5c2a',
  steel: '#7d8aa0',
  steelDark: '#5a6a80',
  rope: '#d8c08a',
  ball: '#e4572e',
  wheel: '#2e4057',
  crate: '#c98f2d',
  anchor: '#f2c14e',
  bomb: '#22242a',
  ghost: 'rgba(255,255,255,0.45)',
};

export const TOOLS = [
  { id: 'beam', label: 'Beam', key: '1', hint: 'Drag to draw a wooden beam' },
  { id: 'plank', label: 'Plank', key: '2', hint: 'Drag to place a plank' },
  { id: 'ball', label: 'Ball', key: '3', hint: 'Click to drop a heavy ball' },
  { id: 'wheel', label: 'Wheel', key: '4', hint: 'Click to drop a rolling wheel' },
  { id: 'rope', label: 'Rope', key: '5', hint: 'Drag to hang a rope' },
  { id: 'crate', label: 'Crate', key: '6', hint: 'Click to drop a crate' },
  { id: 'anchor', label: 'Anchor', key: '7', hint: 'Click a part to pin it in place' },
  { id: 'bomb', label: 'Bomb', key: '8', hint: 'Click to blast a spot apart' },
  { id: 'grab', label: 'Grab', key: '9', hint: 'Drag parts around with the mouse' },
  { id: 'erase', label: 'Erase', key: '0', hint: 'Click a part to remove it' },
];

export const CHALLENGES = [
  {
    id: 'free',
    label: 'Free Build',
    goal: 'Build anything. No limits, no timer — just play with physics.',
  },
  {
    id: 'bridge',
    label: 'Bridge the Gap',
    goal: 'Span the canyon with beams and planks, then drive the cart across. The cart starts on the left cliff.',
  },
  {
    id: 'tower',
    label: 'Tower Up',
    goal: 'Build the tallest tower you can. It must stand for 10 seconds without collapsing.',
  },
  {
    id: 'demolition',
    label: 'Demolition',
    goal: 'Knock every target crate off its platform. You have 5 bombs and unlimited balls.',
  },
];

export const SCORE = {
  bridgeCross: 500,
  towerPerPx: 2,
  targetCrate: 150,
  ballDrop: 5,
};
