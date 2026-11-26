// Kestrel Run — the screenshot scenes behind ?shot=takeoff|rings|approach|
// landing. Each one puts the real game into a real state by hand (a moment
// from an actual sortie: the takeoff roll, lining up a hoop over the river,
// final approach, and the score panel after a good landing) and lets the
// normal renderer and HUD draw it. Nothing is faked: same world, same
// aeroplane state the physics would hold, same instruments.

import { RUNWAY } from './config.js';
import { resetAircraft } from './aircraft.js';
import { RINGS, scoreMission, startSortie } from './missions.js';

const FLOWN_CLEAN = [
  { passed: true, accuracy: 0.82 },
  { passed: true, accuracy: 0.64 },
  { passed: true, accuracy: 0.91 },
  { passed: true, accuracy: 0.55 },
  { passed: true, accuracy: 0.73 },
  { passed: true, accuracy: 0.6 },
  { passed: true, accuracy: 0.86 },
  { passed: true, accuracy: 0.7 },
];

export function stageShot(name, game) {
  const a = game.aircraft;
  const m = game.mission;
  resetAircraft(a);
  startSortie(m);

  if (name === 'rings') {
    // Airborne over the river valley, banked toward hoop 3, two already flown.
    m.phase = 'rings';
    m.ringIndex = 2;
    m.results = FLOWN_CLEAN.slice(0, 2);
    const target = RINGS[2];
    a.x = -560;
    a.z = 780;
    a.alt = 158;
    a.heading = Math.atan2(target.x - a.x, target.z - a.z);
    a.pitch = 0.02;
    a.roll = -0.3;
    a.speed = 57;
    a.throttle = 0.62;
    a.effThrottle = 0.62;
    a.fuel = 74;
    a.airborne = true;
  } else if (name === 'approach') {
    // The course is flown; on final, lined up with the strip, sinking gently.
    m.phase = 'return';
    m.ringIndex = RINGS.length;
    m.results = [...FLOWN_CLEAN];
    a.x = 42;
    a.z = -3080;
    a.alt = 84;
    a.heading = Math.atan2(RUNWAY.x - a.x, -1800 - a.z);
    a.pitch = -0.05;
    a.roll = 0.06;
    a.speed = 43;
    a.vy = -2.6;
    a.throttle = 0.3;
    a.effThrottle = 0.3;
    a.fuel = 38;
    a.damage = 4;
    a.airborne = true;
  } else if (name === 'landing') {
    // Just home: rolling out on the strip with the score panel up.
    m.phase = 'done';
    m.results = [...FLOWN_CLEAN];
    m.elapsed = 212;
    m.touchdown = { vs: -1.4, speed: 41, onRunway: true };
    m.success = true;
    a.x = RUNWAY.x;
    a.z = -1720;
    a.alt = 0;
    a.speed = 16;
    a.throttle = 0;
    a.effThrottle = 0;
    a.fuel = 31;
    a.damage = 6;
    a.airborne = false;
    m.score = scoreMission(m, a);
  } else {
    // takeoff (and the default): full throttle, rolling, runway ahead.
    a.z = RUNWAY.zNear + 90;
    a.speed = 31;
    a.throttle = 1;
    a.effThrottle = 1;
    a.pitch = 0.02;
  }
}
