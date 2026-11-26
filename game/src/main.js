// Kestrel Run — boot and the game loop. Wires the modules together: the
// world, the aeroplane, the sortie, the pilot's input, the renderer, the
// instruments and the sound. With ?shot=<scene> in the URL it stages one
// deterministic frame for the maker's screenshots instead of playing.

import { createWorld } from './terrain.js';
import { createAircraft, resetAircraft, stepAircraft } from './aircraft.js';
import { createMission, startSortie, stepMission } from './missions.js';
import { createInput } from './input.js';
import { createRenderer } from './render.js';
import { drawHud } from './hud.js';
import { createAudio } from './audio.js';
import { stageShot } from './shots.js';

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
const world = createWorld();
const aircraft = createAircraft();
const mission = createMission();
const input = createInput(canvas);
const renderer = createRenderer(canvas);
const audio = createAudio();

const shotName = new URLSearchParams(window.location.search).get('shot');

function startFlight() {
  resetAircraft(aircraft);
  startSortie(mission);
  audio.start();
}

if (shotName) {
  // One staged frame, drawn once; window.__shotReady tells the screenshot
  // tool the render is on the canvas.
  stageShot(shotName, { world, aircraft, mission });
  renderer.draw(world, aircraft, mission, 1.35);
  drawHud(ctx, canvas.width, canvas.height, aircraft, mission, 1.35, false);
  window.__shotReady = true;
} else {
  let last = performance.now();
  let clock = 0;
  let paused = false;

  canvas.addEventListener('mousedown', () => {
    if (mission.phase === 'title' || mission.phase === 'done' || mission.phase === 'crashed') startFlight();
  });
  window.addEventListener('keydown', (event) => {
    if (event.code === 'Enter' && (mission.phase === 'title' || mission.phase === 'done' || mission.phase === 'crashed')) {
      startFlight();
    } else if (event.code === 'KeyP') {
      paused = !paused;
    } else if (event.code === 'KeyM') {
      audio.start();
      audio.toggleMute();
    }
  });

  function frame(now) {
    const dt = Math.min(0.033, Math.max(0.001, (now - last) / 1000));
    last = now;
    const flying = mission.phase === 'takeoff' || mission.phase === 'rings' || mission.phase === 'return';
    if (flying && !paused) {
      clock += dt;
      const wasPhase = mission.phase;
      const events = stepAircraft(aircraft, input.sample(now), dt);
      stepMission(mission, aircraft, events, dt);
      if (mission.justPassed) audio.chime();
      if (events.touchdown) audio.thud();
      if (wasPhase !== 'done' && mission.phase === 'done' && mission.success) audio.jingle();
      audio.update(aircraft, dt);
    }
    renderer.draw(world, aircraft, mission, clock);
    drawHud(ctx, canvas.width, canvas.height, aircraft, mission, clock, paused && flying);
    requestAnimationFrame(frame);
  }
  requestAnimationFrame(frame);
}
