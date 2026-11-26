// Kestrel Run — shared constants: the world, the runway and the flight
// model's tuning. Every other module imports from here so the numbers the
// physics, the world builder and the renderer agree on live in one place.

export const GAME_NAME = 'Kestrel Run';

export const WORLD = {
  size: 6400, // the valley is a square this many metres across, centred on 0,0
  cell: 250, // field grid cell size, metres
  viewDistance: 2800, // terrain is drawn out to this range, metres
  seed: 20261126, // fixed seed: the valley is the same on every visit
};

// The home strip at Kestrel Field: a grass-and-asphalt runway pointing north
// (toward +z), south end first. Take off and land toward +z.
export const RUNWAY = {
  x: 0,
  zNear: -2250, // south threshold
  zFar: -1350, // north threshold
  width: 46,
};

export const FLIGHT = {
  maxSpeed: 94, // m/s at full throttle, level
  stallSpeed: 26, // below this the wing stops holding you up
  rotateSpeed: 36, // ground speed where a gentle pull lifts the nose
  maxPitch: 0.55, // radians of nose up/down authority
  pitchRate: 1.25, // how fast pitch answers the stick, rad/s
  rollRate: 2.1, // how fast roll answers the stick, rad/s
  maxRoll: 1.05, // steepest bank, radians
  fuelCapacity: 100, // tank units; a full sortie sips most of it
};

export const RING_RADIUS = 26; // metres; fly through the hoop, closer = better

// Patchwork field colours, weighted toward greens with ripe wheat and
// fallow earth between. Picked per cell from the seeded RNG.
export const FIELD_PALETTE = [
  '#6f8f3f', '#6f8f3f', '#7fa04a', '#7fa04a', '#8aa653',
  '#5f8439', '#a9a05e', '#b39b5e', '#97894f', '#86a860',
];

export const BUILDING_PALETTE = ['#9a8f7d', '#b0a58f', '#8d99a6', '#c0b49a', '#a67c68', '#7d8a99'];
export const ROOF_PALETTE = ['#6e4a3a', '#59524a', '#4f5a66', '#77644e'];
