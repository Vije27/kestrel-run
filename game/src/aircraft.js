// Kestrel Run — the aeroplane: a forgiving but honest flight model.
// Throttle makes speed, speed makes lift, bank makes turning. Fly slowly
// and the wing stalls and lets you sink; climb steeply and the climb bleeds
// your speed away. The ground is patient until you arrive at it badly.

import { FLIGHT, RUNWAY } from './config.js';
import { groundHeight, onRunway } from './terrain.js';

export function createAircraft() {
  const a = {
    x: 0,
    z: 0,
    alt: 0,
    heading: 0, // radians, 0 = north (+z), clockwise toward east
    pitch: 0,
    roll: 0,
    speed: 0, // m/s along the flight path
    vy: 0, // vertical speed, m/s, for the HUD and the landing judge
    throttle: 0,
    effThrottle: 0, // what the engine actually delivers (0 on an empty tank)
    fuel: FLIGHT.fuelCapacity,
    damage: 0, // 0 = factory fresh, 100 = wrecked
    airborne: false,
    stalled: false,
  };
  resetAircraft(a);
  return a;
}

/** Back to the south threshold of the home runway, engine idling. */
export function resetAircraft(a) {
  a.x = RUNWAY.x;
  a.z = RUNWAY.zNear + 60;
  a.alt = 0;
  a.heading = 0;
  a.pitch = 0;
  a.roll = 0;
  a.speed = 0;
  a.vy = 0;
  a.throttle = 0;
  a.effThrottle = 0;
  a.fuel = FLIGHT.fuelCapacity;
  a.damage = 0;
  a.airborne = false;
  a.stalled = false;
}

/**
 * Advance the aeroplane by dt seconds under the sampled input.
 * Returns an events object: { tookOff, touchdown, crashed } — touchdown is
 * { vs, speed, onRunway } on the frame the wheels meet the ground, crashed
 * is a human-readable reason string on the frame the flight ends badly.
 */
export function stepAircraft(a, input, dt) {
  const events = { tookOff: false, touchdown: null, crashed: null };

  // Throttle lever, then what the engine can actually give.
  if (input.throttleUp) a.throttle = Math.min(1, a.throttle + 0.55 * dt);
  if (input.throttleDown) a.throttle = Math.max(0, a.throttle - 0.55 * dt);
  a.effThrottle = a.fuel > 0 ? a.throttle : 0;
  a.fuel = Math.max(0, a.fuel - dt * (0.1 + a.effThrottle * 0.4));

  // Speed: the engine pulls toward its setting, drag and gravity argue back.
  const spool = a.airborne ? 0.4 : 0.75;
  a.speed += (a.effThrottle * FLIGHT.maxSpeed - a.speed) * Math.min(1, spool * dt);
  if (a.airborne) a.speed -= Math.sin(a.pitch) * 8.0 * dt;
  if (!a.airborne && a.effThrottle < 0.05) a.speed = Math.max(0, a.speed - 7 * dt); // rolling friction + brakes
  a.speed = Math.max(0, Math.min(FLIGHT.maxSpeed * 1.12, a.speed));

  // Roll and pitch answer the stick; authority grows with airspeed.
  const authority = a.airborne
    ? Math.min(1, Math.max(0.3, a.speed / 38))
    : a.speed >= FLIGHT.rotateSpeed
      ? 0.8
      : 0.12;
  const targetRoll = a.airborne ? input.roll * FLIGHT.maxRoll : 0;
  a.roll = moveToward(a.roll, targetRoll, FLIGHT.rollRate * dt);
  const targetPitch = input.pitch * FLIGHT.maxPitch * authority;
  a.pitch = moveToward(a.pitch, targetPitch, FLIGHT.pitchRate * authority * dt + 0.001);

  // Heading: a banked wing turns the aeroplane; on the ground the nosewheel
  // does it, gently, and only while rolling.
  if (a.airborne) {
    const turnRate = (9.8 * Math.tan(a.roll)) / Math.max(a.speed, 22);
    a.heading += turnRate * 1.5 * dt;
  } else {
    a.heading += input.roll * 0.3 * dt * Math.min(1, a.speed / 25);
    a.pitch = moveToward(a.pitch, a.speed >= FLIGHT.rotateSpeed ? a.pitch : 0, 1.2 * dt);
  }

  // Vertical: the wing lifts along the pitch, unless it has stalled; and a
  // throttled-back aeroplane settles, which is what makes an approach a
  // matter of throttle discipline rather than pointing the nose at the
  // ground.
  if (a.airborne) {
    let climb = a.speed * Math.sin(a.pitch);
    a.stalled = a.speed < FLIGHT.stallSpeed;
    if (a.stalled) climb -= (FLIGHT.stallSpeed - a.speed) * 0.6;
    climb -= (1 - a.effThrottle) * 1.15;
    a.vy = climb;
    a.alt += climb * dt;
  } else {
    a.vy = 0;
  }

  // Travel over the ground.
  const groundSpeed = a.speed * Math.cos(a.pitch);
  a.x += Math.sin(a.heading) * groundSpeed * dt;
  a.z += Math.cos(a.heading) * groundSpeed * dt;

  // Meeting the ground, one way or another.
  const ground = groundHeight();
  if (!a.airborne) {
    a.alt = ground;
    if (a.speed >= FLIGHT.rotateSpeed && a.pitch > 0.1) {
      a.airborne = true;
      a.alt = ground + 0.4;
      events.tookOff = true;
    }
  } else if (a.alt <= ground) {
    const vs = a.vy;
    const strip = onRunway(a.x, a.z);
    events.touchdown = { vs, speed: a.speed, onRunway: strip };
    if (vs < -9.5) {
      events.crashed = 'You came down far too hard — the ground always wins that argument.';
    } else if (!strip && vs < -5.5) {
      events.crashed = 'Down in the fields, much too fast. The valley floor is not a runway.';
    } else {
      const hardness = Math.max(0, -vs - 3.0) * 8 + (strip ? 0 : Math.max(0, -vs - 2.0) * 4);
      a.damage = Math.min(100, a.damage + hardness);
      if (a.damage >= 100) {
        events.crashed = 'One hard arrival too many — the airframe gave up.';
      } else {
        a.airborne = false;
        a.alt = ground;
        a.vy = 0;
        a.pitch = 0;
      }
    }
    if (events.crashed) {
      a.alt = ground;
      a.vy = 0;
    }
  }
  return events;
}

function moveToward(value, target, maxStep) {
  if (value < target) return Math.min(target, value + maxStep);
  if (value > target) return Math.max(target, value - maxStep);
  return value;
}
