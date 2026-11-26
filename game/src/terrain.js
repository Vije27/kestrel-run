// Kestrel Run — the valley itself: patchwork fields, a winding river, the
// town of Alderbrook, scattered trees, a ring of snowy peaks and a few
// clouds. Everything is placed from one seeded RNG, so the world is fixed
// and recognisable from flight to flight. The ground is flat (height 0);
// the mountains stand outside the playable bowl and are pure scenery.

import { BUILDING_PALETTE, FIELD_PALETTE, ROOF_PALETTE, RUNWAY, WORLD } from './config.js';

/** mulberry32: a small deterministic RNG, good enough for scenery. */
export function makeRng(seed) {
  let state = seed >>> 0;
  return function next() {
    state = (state + 0x6d2b79f5) >>> 0;
    let t = state;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** Centre-line x of the river at ground position z; the river winds west. */
export function riverCenterX(z) {
  return -820 + 420 * Math.sin(z * 0.0009) + 160 * Math.sin(z * 0.0027 + 1.7);
}

export const RIVER_WIDTH = 95;
export const TOWN = { x: 1250, z: 750, radius: 330 };

export function createWorld() {
  const rng = makeRng(WORLD.seed);
  const half = WORLD.size / 2;

  // Fields: one entry per grid cell, coloured from the palette.
  const fields = [];
  for (let gx = -half; gx < half; gx += WORLD.cell) {
    for (let gz = -half; gz < half; gz += WORLD.cell) {
      fields.push({
        x: gx,
        z: gz,
        size: WORLD.cell,
        color: FIELD_PALETTE[Math.floor(rng() * FIELD_PALETTE.length)],
      });
    }
  }

  // River: a chain of points from the south edge to the north edge.
  const river = [];
  for (let z = -half; z <= half; z += 100) river.push({ x: riverCenterX(z), z });

  // Alderbrook: a loose grid of houses and small blocks near the town centre.
  const buildings = [];
  for (let bx = -2; bx <= 2; bx += 1) {
    for (let bz = -2; bz <= 2; bz += 1) {
      if (rng() < 0.18) continue; // a gap: a square, a yard, a green
      const w = 26 + rng() * 26;
      const d = 26 + rng() * 26;
      buildings.push({
        x: TOWN.x + bx * 92 + (rng() - 0.5) * 30,
        z: TOWN.z + bz * 92 + (rng() - 0.5) * 30,
        w,
        d,
        h: 13 + rng() * 42,
        color: BUILDING_PALETTE[Math.floor(rng() * BUILDING_PALETTE.length)],
        roof: ROOF_PALETTE[Math.floor(rng() * ROOF_PALETTE.length)],
      });
    }
  }
  // A few farmhouses out in the fields.
  for (let i = 0; i < 7; i += 1) {
    buildings.push({
      x: (rng() - 0.5) * 4200,
      z: (rng() - 0.5) * 4200,
      w: 20 + rng() * 10,
      d: 16 + rng() * 8,
      h: 8 + rng() * 5,
      color: '#c9bda6',
      roof: '#6e4a3a',
    });
  }

  // Trees, kept clear of the runway strip, the river and the town.
  const trees = [];
  let guard = 0;
  while (trees.length < 260 && guard < 4000) {
    guard += 1;
    const x = (rng() - 0.5) * (WORLD.size - 300);
    const z = (rng() - 0.5) * (WORLD.size - 300);
    if (Math.abs(x - RUNWAY.x) < 110 && z > RUNWAY.zNear - 260 && z < RUNWAY.zFar + 260) continue;
    if (Math.abs(x - riverCenterX(z)) < RIVER_WIDTH) continue;
    if (Math.hypot(x - TOWN.x, z - TOWN.z) < TOWN.radius) continue;
    trees.push({ x, z, s: 7 + rng() * 8 });
  }

  // The peaks: a ring of mountains far outside the bowl.
  const peaks = [];
  const peakCount = 30;
  for (let i = 0; i < peakCount; i += 1) {
    const bearing = (i / peakCount) * Math.PI * 2 + (rng() - 0.5) * 0.12;
    peaks.push({
      x: Math.sin(bearing) * 4400,
      z: Math.cos(bearing) * 4400,
      h: 520 + rng() * 460,
      w: 620 + rng() * 420,
    });
  }

  // Slow clouds to give the air some texture.
  const clouds = [];
  for (let i = 0; i < 16; i += 1) {
    clouds.push({
      x: (rng() - 0.5) * 5600,
      z: (rng() - 0.5) * 5600,
      y: 390 + rng() * 260,
      s: 130 + rng() * 150,
    });
  }

  return { fields, river, buildings, trees, peaks, clouds };
}

/** Ground height at a point: the valley floor is flat. */
export function groundHeight() {
  return 0;
}

/** Is this ground point on the runway strip (with a small margin)? */
export function onRunway(x, z) {
  return (
    Math.abs(x - RUNWAY.x) <= RUNWAY.width / 2 + 6 &&
    z >= RUNWAY.zNear - 30 &&
    z <= RUNWAY.zFar + 30
  );
}
