// Kestrel Run — the instruments and the paperwork: HUD readouts (altitude,
// speed, heading always on show, as the brief demands), a lit dashboard of
// round gauges along the bottom, the compass tape, the objective line, the
// warnings, and the title / score / crash panels that bookend a sortie.

import { GAME_NAME, RUNWAY } from './config.js';
import { objectiveText, RINGS } from './missions.js';

const INK = '#eaf4ff';
const DIM = '#9fb6c9';
const ACCENT = '#ffd166';
const WARN = '#ff5252';
const PANEL = 'rgba(8,14,20,0.55)';

export function drawHud(ctx, W, H, a, m, time, paused) {
  if (m.phase === 'title') {
    drawTitle(ctx, W, H);
    return;
  }
  drawCompass(ctx, W, a);
  drawReadouts(ctx, W, a);
  const objective = objectiveText(m, a);
  if (objective) drawObjective(ctx, W, objective);
  drawReticle(ctx, W, H);
  drawWarnings(ctx, W, a, m, time);
  drawDashboard(ctx, W, H, a);
  if (paused) centreText(ctx, W, H, 'PAUSED', 40, INK);
  if (m.phase === 'done') drawDone(ctx, W, H, m);
  if (m.phase === 'crashed') drawCrashed(ctx, W, H, m);
}

function drawCompass(ctx, W, a) {
  const cx = W / 2;
  const headingDeg = ((a.heading * 180) / Math.PI % 360 + 360) % 360;
  ctx.fillStyle = PANEL;
  roundRectPath(ctx, cx - 190, 10, 380, 36, 8);
  ctx.fill();
  ctx.save();
  ctx.beginPath();
  ctx.rect(cx - 186, 12, 372, 32);
  ctx.clip();
  ctx.fillStyle = INK;
  ctx.strokeStyle = DIM;
  ctx.font = '600 13px ui-monospace, Menlo, Consolas, monospace';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  const start = Math.floor((headingDeg - 55) / 5) * 5;
  for (let deg = start; deg <= headingDeg + 55; deg += 5) {
    const norm = ((deg % 360) + 360) % 360;
    const x = cx + (deg - headingDeg) * 3.4;
    if (norm % 15 === 0) {
      ctx.beginPath();
      ctx.moveTo(x, 34);
      ctx.lineTo(x, 40);
      ctx.stroke();
    }
    if (norm % 90 === 0) {
      ctx.fillStyle = ACCENT;
      ctx.fillText(['N', 'E', 'S', 'W'][norm / 90], x, 24);
      ctx.fillStyle = INK;
    } else if (norm % 45 === 0) {
      ctx.fillText(['NE', 'SE', 'SW', 'NW'][(norm - 45) / 90], x, 24);
    } else if (norm % 30 === 0) {
      ctx.fillText(String(norm / 10).padStart(2, '0'), x, 24);
    }
  }
  ctx.restore();
  // Centre caret + digital heading.
  ctx.fillStyle = ACCENT;
  ctx.beginPath();
  ctx.moveTo(cx - 6, 46);
  ctx.lineTo(cx + 6, 46);
  ctx.lineTo(cx, 53);
  ctx.closePath();
  ctx.fill();
  ctx.font = '700 14px ui-monospace, Menlo, Consolas, monospace';
  ctx.fillText(`${String(Math.round(headingDeg)).padStart(3, '0')}°`, cx, 63);
}

function drawReadouts(ctx, W, a) {
  // Altitude, top-left.
  ctx.fillStyle = PANEL;
  roundRectPath(ctx, 14, 10, 176, 62, 8);
  ctx.fill();
  ctx.textAlign = 'left';
  ctx.textBaseline = 'alphabetic';
  ctx.fillStyle = DIM;
  ctx.font = '600 11px ui-monospace, Menlo, Consolas, monospace';
  ctx.fillText('ALTITUDE', 26, 28);
  ctx.fillStyle = INK;
  ctx.font = '700 26px ui-monospace, Menlo, Consolas, monospace';
  ctx.fillText(`${Math.round(a.alt)} m`, 26, 56);
  ctx.fillStyle = DIM;
  ctx.font = '600 12px ui-monospace, Menlo, Consolas, monospace';
  ctx.fillText(`VS ${a.vy >= 0 ? '+' : ''}${a.vy.toFixed(1)}`, 118, 56);
  // Airspeed, top-right.
  ctx.fillStyle = PANEL;
  roundRectPath(ctx, W - 190, 10, 176, 62, 8);
  ctx.fill();
  ctx.fillStyle = DIM;
  ctx.font = '600 11px ui-monospace, Menlo, Consolas, monospace';
  ctx.fillText('AIRSPEED', W - 178, 28);
  ctx.fillStyle = INK;
  ctx.font = '700 26px ui-monospace, Menlo, Consolas, monospace';
  ctx.fillText(`${Math.round(a.speed * 3.6)} km/h`, W - 178, 56);
}

function drawObjective(ctx, W, text) {
  ctx.font = '600 15px ui-monospace, Menlo, Consolas, monospace';
  const width = ctx.measureText(text).width + 30;
  ctx.fillStyle = PANEL;
  roundRectPath(ctx, W / 2 - width / 2, 86, width, 28, 14);
  ctx.fill();
  ctx.fillStyle = ACCENT;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(text, W / 2, 101);
  ctx.textBaseline = 'alphabetic';
}

function drawReticle(ctx, W, H) {
  const cx = W / 2;
  const cy = H * 0.4;
  ctx.strokeStyle = 'rgba(234,244,255,0.65)';
  ctx.lineWidth = 1.6;
  ctx.beginPath();
  ctx.arc(cx, cy, 9, 0, Math.PI * 2);
  ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(cx - 17, cy);
  ctx.lineTo(cx - 12, cy);
  ctx.moveTo(cx + 12, cy);
  ctx.lineTo(cx + 17, cy);
  ctx.stroke();
  ctx.fillStyle = 'rgba(234,244,255,0.85)';
  ctx.fillRect(cx - 1, cy - 1, 2, 2);
}

function drawWarnings(ctx, W, a, m, time) {
  let y = 128;
  ctx.textAlign = 'center';
  ctx.font = '700 22px ui-monospace, Menlo, Consolas, monospace';
  if (a.airborne && a.stalled && Math.floor(time * 2.6) % 2 === 0) {
    ctx.fillStyle = WARN;
    ctx.fillText('STALL', W / 2, y);
    y += 28;
  }
  if (a.fuel <= 20 && m.phase !== 'done') {
    ctx.fillStyle = ACCENT;
    ctx.font = '700 16px ui-monospace, Menlo, Consolas, monospace';
    ctx.fillText('LOW FUEL', W / 2, y);
  }
  ctx.textAlign = 'left';
}

function drawDashboard(ctx, W, H, a) {
  const top = H - 118;
  ctx.fillStyle = '#0c141c';
  ctx.fillRect(0, top, W, 118);
  ctx.fillStyle = 'rgba(140,200,255,0.28)';
  ctx.fillRect(0, top, W, 2);
  // A little placard naming the strip, the way real panels are labelled.
  ctx.fillStyle = DIM;
  ctx.font = '600 10px ui-monospace, Menlo, Consolas, monospace';
  ctx.textAlign = 'left';
  ctx.fillText(`KESTREL FIELD · ELEV 0 · STRIP ${Math.abs(RUNWAY.zFar - RUNWAY.zNear)} M`, 16, top + 16);

  drawAttitude(ctx, 120, H - 52, 44, a);
  drawSpeedDial(ctx, 330, H - 52, 44, a);
  drawAltimeter(ctx, 540, H - 52, 44, a);

  // Lever and tank bars on the right of the panel.
  const bx = 660;
  const bw = W - bx - 150;
  bar(ctx, bx, top + 26, bw, 'THR', a.effThrottle, '#ffb52e', `${Math.round(a.throttle * 100)}%`);
  const fuelFrac = a.fuel / 100;
  bar(ctx, bx, top + 54, bw, 'FUEL', fuelFrac, a.fuel > 25 ? '#58d977' : '#ff5252', `${Math.round(a.fuel)}`);
  bar(ctx, bx, top + 82, bw, 'HULL', a.damage / 100, '#ff7a59', `${Math.round(a.damage)}% dmg`);
}

function bar(ctx, x, y, w, label, frac, color, value) {
  ctx.fillStyle = DIM;
  ctx.font = '600 11px ui-monospace, Menlo, Consolas, monospace';
  ctx.textAlign = 'left';
  ctx.fillText(label, x, y + 11);
  ctx.fillStyle = 'rgba(255,255,255,0.12)';
  roundRectPath(ctx, x + 44, y, w, 13, 4);
  ctx.fill();
  ctx.fillStyle = color;
  if (frac > 0.005) {
    roundRectPath(ctx, x + 44, y, Math.max(6, w * Math.min(1, frac)), 13, 4);
    ctx.fill();
  }
  ctx.fillStyle = INK;
  ctx.fillText(value, x + 52 + w, y + 11);
}

function dialFace(ctx, cx, cy, r) {
  ctx.beginPath();
  ctx.arc(cx, cy, r, 0, Math.PI * 2);
  ctx.fillStyle = '#101c26';
  ctx.fill();
  ctx.strokeStyle = '#8fb4cc';
  ctx.lineWidth = 2;
  ctx.stroke();
}

function dialLabel(ctx, cx, cy, r, label) {
  ctx.fillStyle = DIM;
  ctx.font = '600 9px ui-monospace, Menlo, Consolas, monospace';
  ctx.textAlign = 'center';
  ctx.fillText(label, cx, cy + r - 6);
}

function drawAttitude(ctx, cx, cy, r, a) {
  dialFace(ctx, cx, cy, r);
  ctx.save();
  ctx.beginPath();
  ctx.arc(cx, cy, r - 3, 0, Math.PI * 2);
  ctx.clip();
  ctx.translate(cx, cy);
  ctx.rotate(-a.roll);
  ctx.translate(0, Math.max(-26, Math.min(26, a.pitch * 52)));
  ctx.fillStyle = '#4a90c2';
  ctx.fillRect(-r, -r * 2, r * 2, r * 2);
  ctx.fillStyle = '#7a5c38';
  ctx.fillRect(-r, 0, r * 2, r * 2);
  ctx.strokeStyle = 'rgba(255,255,255,0.85)';
  ctx.lineWidth = 1.4;
  for (const off of [-20, -10, 10, 20]) {
    const w = off % 20 === 0 ? 15 : 10;
    ctx.beginPath();
    ctx.moveTo(-w, off);
    ctx.lineTo(w, off);
    ctx.stroke();
  }
  ctx.strokeStyle = '#ffffff';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(-r, 0);
  ctx.lineTo(r, 0);
  ctx.stroke();
  ctx.restore();
  // Fixed symbol: the little aeroplane that rides the gauge.
  ctx.strokeStyle = ACCENT;
  ctx.lineWidth = 2.4;
  ctx.beginPath();
  ctx.moveTo(cx - 17, cy);
  ctx.lineTo(cx - 5, cy);
  ctx.lineTo(cx, cy + 5);
  ctx.lineTo(cx + 5, cy);
  ctx.lineTo(cx + 17, cy);
  ctx.stroke();
  dialLabel(ctx, cx, cy, r, 'ATT');
}

function drawSpeedDial(ctx, cx, cy, r, a) {
  dialFace(ctx, cx, cy, r);
  dialTicks(ctx, cx, cy, r, 320, 40, a.speed * 3.6, '#ff5252', 285);
  ctx.fillStyle = INK;
  ctx.font = '700 16px ui-monospace, Menlo, Consolas, monospace';
  ctx.textAlign = 'center';
  ctx.fillText(`${Math.round(a.speed * 3.6)}`, cx, cy + 20);
  dialLabel(ctx, cx, cy, r, 'KM/H');
}

function drawAltimeter(ctx, cx, cy, r, a) {
  dialFace(ctx, cx, cy, r);
  dialTicks(ctx, cx, cy, r, 1000, 100, Math.min(a.alt, 1000), null, 0);
  ctx.fillStyle = INK;
  ctx.font = '700 16px ui-monospace, Menlo, Consolas, monospace';
  ctx.textAlign = 'center';
  ctx.fillText(`${Math.round(a.alt)}`, cx, cy + 20);
  dialLabel(ctx, cx, cy, r, 'ALT · M');
}

/** A 270° sweep dial: ticks every `step` up to `max`, needle at `value`. */
function dialTicks(ctx, cx, cy, r, max, step, value, redFrom, redStart) {
  const sweep = Math.PI * 1.5;
  const start = Math.PI * 0.75;
  ctx.strokeStyle = DIM;
  ctx.lineWidth = 1.6;
  ctx.fillStyle = DIM;
  ctx.font = '600 9px ui-monospace, Menlo, Consolas, monospace';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  for (let v = 0; v <= max; v += step) {
    const ang = start + (v / max) * sweep;
    const x1 = cx + Math.cos(ang) * (r - 9);
    const y1 = cy + Math.sin(ang) * (r - 9);
    const x2 = cx + Math.cos(ang) * (r - 4);
    const y2 = cy + Math.sin(ang) * (r - 4);
    ctx.beginPath();
    ctx.moveTo(x1, y1);
    ctx.lineTo(x2, y2);
    ctx.stroke();
    if (v % (step * 2) === 0) {
      ctx.fillText(String(max >= 1000 ? v / 100 : v), cx + Math.cos(ang) * (r - 16), cy + Math.sin(ang) * (r - 16));
    }
  }
  if (redFrom !== null) {
    ctx.strokeStyle = redFrom;
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.arc(cx, cy, r - 6, start + (redStart / max) * sweep, start + sweep);
    ctx.stroke();
  }
  const ang = start + (Math.min(value, max) / max) * sweep;
  ctx.strokeStyle = ACCENT;
  ctx.lineWidth = 2.6;
  ctx.beginPath();
  ctx.moveTo(cx, cy);
  ctx.lineTo(cx + Math.cos(ang) * (r - 12), cy + Math.sin(ang) * (r - 12));
  ctx.stroke();
  ctx.fillStyle = ACCENT;
  ctx.beginPath();
  ctx.arc(cx, cy, 3, 0, Math.PI * 2);
  ctx.fill();
  ctx.textBaseline = 'alphabetic';
}

function drawTitle(ctx, W, H) {
  ctx.fillStyle = 'rgba(5,10,18,0.55)';
  ctx.fillRect(0, 0, W, H);
  ctx.textAlign = 'center';
  ctx.fillStyle = '#f6f1e3';
  ctx.font = '700 74px Georgia, "Times New Roman", serif';
  ctx.fillText(GAME_NAME.toUpperCase(), W / 2, 168);
  ctx.fillStyle = ACCENT;
  ctx.font = 'italic 21px Georgia, "Times New Roman", serif';
  ctx.fillText('a valley flight in a small red aeroplane', W / 2, 204);
  ctx.fillStyle = INK;
  ctx.font = '400 16px ui-monospace, Menlo, Consolas, monospace';
  const lines = [
    'Take off from Kestrel Field, thread all 8 hoops down the river',
    'and over Alderbrook, then come home and land on the strip.',
    '',
    '↑ / W nose up · ↓ / S nose down · ← → / A D bank and turn',
    'Shift / R throttle up · F throttle down · mouse steers too',
    'P pause · M sound on/off',
    '',
    'Mind your speed: too slow and she stalls, too fast and the',
    'landing will cost you. The tank is big enough — barely.',
  ];
  lines.forEach((line, i) => ctx.fillText(line, W / 2, 262 + i * 25));
  ctx.fillStyle = ACCENT;
  ctx.font = '700 20px ui-monospace, Menlo, Consolas, monospace';
  ctx.fillText('CLICK OR PRESS ENTER TO FLY', W / 2, 262 + lines.length * 25 + 22);
  ctx.textAlign = 'left';
}

function drawDone(ctx, W, H, m) {
  const s = m.score;
  const passed = m.results.filter((r) => r.passed).length;
  panelBox(ctx, W, H, 520, 330);
  ctx.textAlign = 'center';
  ctx.fillStyle = m.success ? '#58d977' : ACCENT;
  ctx.font = '700 34px Georgia, "Times New Roman", serif';
  ctx.fillText(m.success ? 'HOME AGAIN' : 'DOWN IN THE FIELDS', W / 2, H / 2 - 118);
  ctx.fillStyle = INK;
  ctx.font = '400 15px ui-monospace, Menlo, Consolas, monospace';
  const lines = [
    m.success ? 'Wheels down at Kestrel Field. The kettle is on.' : 'Down in one piece, but in a field. A long walk home.',
    '',
    `Hoops threaded   ${passed} of ${RINGS.length}      ${s.rings} pts`,
    `Landing          ${s.landing} pts`,
    `Time bonus       ${s.time} pts`,
    `Fuel bonus       ${s.fuel} pts`,
    `Damage           −${s.damage} pts`,
  ];
  lines.forEach((line, i) => ctx.fillText(line, W / 2, H / 2 - 76 + i * 24));
  ctx.fillStyle = ACCENT;
  ctx.font = '700 30px ui-monospace, Menlo, Consolas, monospace';
  ctx.fillText(`TOTAL  ${s.total}`, W / 2, H / 2 + 108);
  ctx.fillStyle = DIM;
  ctx.font = '400 14px ui-monospace, Menlo, Consolas, monospace';
  ctx.fillText('Press Enter to fly again', W / 2, H / 2 + 140);
  ctx.textAlign = 'left';
}

function drawCrashed(ctx, W, H, m) {
  panelBox(ctx, W, H, 560, 280);
  ctx.textAlign = 'center';
  ctx.fillStyle = WARN;
  ctx.font = '700 34px Georgia, "Times New Roman", serif';
  ctx.fillText("SHE'S DOWN", W / 2, H / 2 - 88);
  ctx.fillStyle = INK;
  ctx.font = '400 15px ui-monospace, Menlo, Consolas, monospace';
  wrapText(ctx, m.crashReason, W / 2, H / 2 - 48, 480, 22);
  const passed = m.results.filter((r) => r.passed).length;
  ctx.fillText(`Hoops threaded before the end: ${passed} of ${RINGS.length}`, W / 2, H / 2 + 42);
  ctx.fillStyle = ACCENT;
  ctx.font = '700 24px ui-monospace, Menlo, Consolas, monospace';
  ctx.fillText(`TOTAL  ${m.score ? m.score.total : 0}`, W / 2, H / 2 + 78);
  ctx.fillStyle = DIM;
  ctx.font = '400 14px ui-monospace, Menlo, Consolas, monospace';
  ctx.fillText('Press Enter to try again', W / 2, H / 2 + 108);
  ctx.textAlign = 'left';
}

function panelBox(ctx, W, H, w, h) {
  ctx.fillStyle = 'rgba(7,12,19,0.82)';
  roundRectPath(ctx, W / 2 - w / 2, H / 2 - h / 2, w, h, 14);
  ctx.fill();
  ctx.strokeStyle = 'rgba(140,200,255,0.35)';
  ctx.lineWidth = 1.5;
  roundRectPath(ctx, W / 2 - w / 2, H / 2 - h / 2, w, h, 14);
  ctx.stroke();
}

function centreText(ctx, W, H, text, size, color) {
  ctx.fillStyle = color;
  ctx.font = `700 ${size}px ui-monospace, Menlo, Consolas, monospace`;
  ctx.textAlign = 'center';
  ctx.fillText(text, W / 2, H / 2);
  ctx.textAlign = 'left';
}

function wrapText(ctx, text, cx, y, maxWidth, lineHeight) {
  const words = text.split(' ');
  let line = '';
  let yy = y;
  for (const word of words) {
    const trial = line ? `${line} ${word}` : word;
    if (ctx.measureText(trial).width > maxWidth && line) {
      ctx.fillText(line, cx, yy);
      line = word;
      yy += lineHeight;
    } else {
      line = trial;
    }
  }
  if (line) ctx.fillText(line, cx, yy);
}

function roundRectPath(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}
