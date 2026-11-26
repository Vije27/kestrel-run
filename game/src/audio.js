// Kestrel Run — sound, all of it synthesised with WebAudio at run time:
// a puttering engine that follows the throttle, wind that follows the
// speed, a chime for a hoop threaded, a thud for the wheels meeting the
// ground and a small jingle for getting home. No audio files exist.

export function createAudio() {
  let ac = null;
  let engine = null;
  let engineFilter = null;
  let engineGain = null;
  let windGain = null;
  let master = null;
  let muted = false;
  let beepTimer = 0;

  function ensure() {
    if (ac) return true;
    try {
      const AC = window.AudioContext || window.webkitAudioContext;
      ac = new AC();
      master = ac.createGain();
      master.gain.value = muted ? 0 : 0.9;
      master.connect(ac.destination);

      engine = ac.createOscillator();
      engine.type = 'sawtooth';
      engine.frequency.value = 52;
      engineFilter = ac.createBiquadFilter();
      engineFilter.type = 'lowpass';
      engineFilter.frequency.value = 420;
      engineGain = ac.createGain();
      engineGain.gain.value = 0;
      engine.connect(engineFilter).connect(engineGain).connect(master);
      engine.start();

      const noise = ac.createBufferSource();
      noise.buffer = noiseBuffer(ac);
      noise.loop = true;
      const band = ac.createBiquadFilter();
      band.type = 'bandpass';
      band.frequency.value = 640;
      band.Q.value = 0.55;
      windGain = ac.createGain();
      windGain.gain.value = 0;
      noise.connect(band).connect(windGain).connect(master);
      noise.start();
      return true;
    } catch {
      ac = null;
      return false;
    }
  }

  function tone(freq, at, dur, gain, type = 'sine') {
    if (!ac) return;
    const osc = ac.createOscillator();
    const g = ac.createGain();
    osc.type = type;
    osc.frequency.value = freq;
    g.gain.setValueAtTime(gain, at);
    g.gain.exponentialRampToValueAtTime(0.0001, at + dur);
    osc.connect(g).connect(master);
    osc.start(at);
    osc.stop(at + dur + 0.02);
  }

  return {
    /** Call from a user gesture: creates/resumes the context. */
    start() {
      if (ensure() && ac.state === 'suspended') ac.resume();
    },
    update(a, dt) {
      if (!ac) return;
      const t = ac.currentTime;
      engine.frequency.setTargetAtTime(48 + a.effThrottle * 96 + a.speed * 0.12, t, 0.09);
      engineFilter.frequency.setTargetAtTime(320 + a.effThrottle * 980, t, 0.09);
      const running = a.airborne || a.speed > 0.5 ? 0.028 + a.effThrottle * 0.05 : 0.016;
      engineGain.gain.setTargetAtTime(running, t, 0.12);
      windGain.gain.setTargetAtTime(Math.pow(a.speed / 94, 2) * 0.15, t, 0.15);
      if (a.stalled && a.airborne) {
        beepTimer -= dt;
        if (beepTimer <= 0) {
          tone(1180, t, 0.09, 0.06, 'square');
          beepTimer = 0.42;
        }
      }
    },
    chime() {
      if (!ac) return;
      const t = ac.currentTime;
      tone(987, t, 0.16, 0.12);
      tone(1318, t + 0.07, 0.22, 0.12);
    },
    thud() {
      if (!ac) return;
      const t = ac.currentTime;
      const src = ac.createBufferSource();
      src.buffer = noiseBuffer(ac);
      const low = ac.createBiquadFilter();
      low.type = 'lowpass';
      low.frequency.value = 150;
      const g = ac.createGain();
      g.gain.setValueAtTime(0.3, t);
      g.gain.exponentialRampToValueAtTime(0.0001, t + 0.2);
      src.connect(low).connect(g).connect(master);
      src.start(t);
      src.stop(t + 0.22);
    },
    jingle() {
      if (!ac) return;
      const t = ac.currentTime;
      [523, 659, 784, 1046].forEach((freq, i) => tone(freq, t + i * 0.1, 0.3, 0.1, 'triangle'));
    },
    toggleMute() {
      muted = !muted;
      if (master) master.gain.value = muted ? 0 : 0.9;
      return muted;
    },
  };
}

let cachedNoise = null;
function noiseBuffer(ac) {
  if (cachedNoise) return cachedNoise;
  const buffer = ac.createBuffer(1, ac.sampleRate * 2, ac.sampleRate);
  const data = buffer.getChannelData(0);
  for (let i = 0; i < data.length; i += 1) data[i] = Math.random() * 2 - 1;
  cachedNoise = buffer;
  return buffer;
}
