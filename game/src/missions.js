// Kestrel Run — the sortie: take off from Kestrel Field, fly the ring
// course down the river and over Alderbrook in order, then come home and
// land on the strip. This module owns the phase machine, the ring judging
// and the score; the aircraft module owns the flying.

import { RING_RADIUS, RUNWAY } from './config.js';

// The course, in order: { x, alt, z } for each hoop. Normals (the direction
// of travel through the hoop) are derived from the course line itself.
const RING_POINTS = [
  { x: 0, alt: 55, z: -700 }, // straight ahead off the runway, an easy first
  { x: -430, alt: 105, z: 250 }, // drifting west toward the river
  { x: -640, alt: 150, z: 1050 }, // right over the water
  { x: -330, alt: 195, z: 1900 }, // up the valley, climbing
  { x: 350, alt: 235, z: 2350 }, // across the high north fields
  { x: 1150, alt: 175, z: 1500 }, // turning for home over the farms
  { x: 1280, alt: 125, z: 620 }, // over the rooftops of Alderbrook
  { x: 520, alt: 85, z: -450 }, // last hoop, lined up for the descent
];

function buildRings() {
  const line = [{ x: RUNWAY.x, z: RUNWAY.zNear + 150 }, ...RING_POINTS, { x: RUNWAY.x, z: -1700 }];
  return RING_POINTS.map((point, i) => {
    const prev = line[i];
    const next = line[i + 2];
    const dx = next.x - prev.x;
    const dz = next.z - prev.z;
    const len = Math.hypot(dx, dz) || 1;
    return { ...point, r: RING_RADIUS, nx: dx / len, nz: dz / len };
  });
}

export const RINGS = buildRings();

export function createMission() {
  return {
    phase: 'title', // title | takeoff | rings | return | done | crashed
    ringIndex: 0,
    results: [], // one { passed, accuracy } per hoop, in order
    elapsed: 0,
    prevSide: null, // which side of the current hoop's plane we were on
    justPassed: false, // set for one frame so the sound can chime
    touchdown: null, // the landing that ended the sortie, if any
    success: false, // landed back on the home strip
    crashReason: '',
    score: null,
  };
}

export function startSortie(m) {
  m.phase = 'takeoff';
  m.ringIndex = 0;
  m.results = [];
  m.elapsed = 0;
  m.prevSide = null;
  m.justPassed = false;
  m.touchdown = null;
  m.success = false;
  m.crashReason = '';
  m.score = null;
}

/** Advance the sortie by one frame, given the aircraft and its events. */
export function stepMission(m, a, events, dt) {
  m.justPassed = false;
  if (m.phase === 'takeoff' || m.phase === 'rings' || m.phase === 'return') m.elapsed += dt;

  if (events.crashed) {
    m.phase = 'crashed';
    m.crashReason = events.crashed;
    m.score = scoreMission(m, a);
    return;
  }
  if (events.tookOff && m.phase === 'takeoff') {
    m.phase = 'rings';
    m.prevSide = null;
  }

  if (m.phase === 'rings') {
    const ring = RINGS[m.ringIndex];
    const side = (a.x - ring.x) * ring.nx + (a.z - ring.z) * ring.nz;
    if (m.prevSide === null) {
      m.prevSide = side;
    } else {
      if (m.prevSide < 0 && side >= 0 && a.airborne) {
        const dist = Math.hypot(a.x - ring.x, a.alt - ring.alt, a.z - ring.z);
        if (dist <= ring.r) {
          m.results.push({ passed: true, accuracy: 1 - dist / ring.r });
          m.justPassed = true;
        } else {
          m.results.push({ passed: false, accuracy: 0 });
        }
        m.ringIndex += 1;
        m.prevSide = null;
        if (m.ringIndex >= RINGS.length) m.phase = 'return';
      } else {
        m.prevSide = side;
      }
    }
  }

  if (events.touchdown && (m.phase === 'rings' || m.phase === 'return')) {
    m.touchdown = events.touchdown;
    m.success = events.touchdown.onRunway;
    m.phase = 'done';
    m.score = scoreMission(m, a);
  }
}

/** The score, in named parts so the end panel can show its working. */
export function scoreMission(m, a) {
  let rings = 0;
  for (const result of m.results) {
    if (result.passed) rings += 100 + Math.round(120 * result.accuracy);
  }
  let landing = 0;
  if (m.touchdown) {
    if (m.touchdown.onRunway) {
      const sinkPenalty = Math.max(0, -m.touchdown.vs - 1.2) * 90;
      const speedPenalty = Math.max(0, m.touchdown.speed - 48) * 6;
      landing = Math.max(0, Math.round(300 - sinkPenalty - speedPenalty));
    } else {
      landing = 40; // down in one piece, but in a field
    }
  }
  const time = Math.round(Math.max(0, 420 - m.elapsed) * 0.5);
  const fuel = Math.round(a.fuel * 1.5);
  const damage = Math.round(a.damage * 2);
  const total = Math.max(0, rings + landing + time + fuel - damage);
  return { rings, landing, time, fuel, damage, total };
}

/** The one-line objective shown at the top of the HUD. */
export function objectiveText(m, a) {
  if (m.phase === 'takeoff') return 'Throttle up — Shift to open her up, rotate at 36 m/s';
  if (m.phase === 'rings') {
    const ring = RINGS[m.ringIndex];
    const dist = Math.round(Math.hypot(a.x - ring.x, a.alt - ring.alt, a.z - ring.z));
    return `Hoop ${m.ringIndex + 1} of ${RINGS.length} — ${dist} m`;
  }
  if (m.phase === 'return') {
    const dist = Math.round(Math.hypot(a.x - RUNWAY.x, a.z - (RUNWAY.zNear + RUNWAY.zFar) / 2));
    return `Course flown — bring her home to Kestrel Field, ${dist} m`;
  }
  return '';
}
