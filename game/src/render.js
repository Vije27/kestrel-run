// Kestrel Run — the chase-view renderer. A small perspective projector
// turns the flat valley into a world you fly over: patchwork fields, the
// river, the runway, Alderbrook's rooftops, all of it sorted far-to-near
// and drawn on a 2D canvas. The camera rides behind the aeroplane and the
// whole world tilts a little against its bank, the way a real chase view
// does; the aeroplane itself is drawn in frame, banking against the
// horizon it has just tilted.

import { RUNWAY, WORLD } from './config.js';
import { RINGS } from './missions.js';

const FOV = 1.12; // radians, vertical

export function createRenderer(canvas) {
  const ctx = canvas.getContext('2d');
  const W = canvas.width;
  const H = canvas.height;

  function draw(world, a, m, time) {
    const C = makeCamera(a);
    drawSky(C);
    // The world lives in a frame that counter-tilts against the bank.
    ctx.save();
    ctx.translate(W / 2, H / 2);
    ctx.rotate(-a.roll * 0.55);
    ctx.translate(-W / 2, -H / 2);
    drawGroundAndMountains(C, world);
    drawFields(C, world);
    drawRiver(C, world);
    drawRunway(C);
    drawObjects(C, world);
    drawClouds(C, world);
    drawHaze(C);
    drawRings(C, m, time);
    drawShadow(C, a);
    drawAircraft(C, a);
    ctx.restore();
  }

  /** Camera basis + projector for this frame, from the aircraft's pose. */
  function makeCamera(a) {
    const camPitch = a.pitch * 0.62 - 0.03;
    const fx = Math.sin(a.heading);
    const fz = Math.cos(a.heading);
    const cam = { x: a.x - fx * 21.5, y: a.alt + 6.1, z: a.z - fz * 21.5 };
    const vf = { x: fx * Math.cos(camPitch), y: Math.sin(camPitch), z: fz * Math.cos(camPitch) };
    let rx = vf.z;
    let rz = -vf.x;
    const rl = Math.hypot(rx, rz) || 1;
    rx /= rl;
    rz /= rl;
    const r = { x: rx, y: 0, z: rz };
    const u = {
      x: vf.y * r.z - vf.z * r.y,
      y: vf.z * r.x - vf.x * r.z,
      z: vf.x * r.y - vf.y * r.x,
    };
    const focal = H / 2 / Math.tan(FOV / 2);
    const project = (px, py, pz) => {
      const dx = px - cam.x;
      const dy = py - cam.y;
      const dz = pz - cam.z;
      return {
        rx: dx * r.x + dy * r.y + dz * r.z,
        uy: dx * u.x + dy * u.y + dz * u.z,
        z: dx * vf.x + dy * vf.y + dz * vf.z,
      };
    };
    const screen = (p) => {
      const z = Math.max(p.z, 1.2);
      return { x: W / 2 + (p.rx / z) * focal, y: H / 2 - (p.uy / z) * focal, z: p.z };
    };
    return { cam, vf, focal, project, screen };
  }

  function quad(C, points, fill) {
    const parts = points.map(([x, y, z]) => C.project(x, y, z));
    if (parts.every((p) => p.z < 1)) return;
    ctx.beginPath();
    parts.forEach((p, i) => {
      const s = C.screen(p);
      if (i === 0) ctx.moveTo(s.x, s.y);
      else ctx.lineTo(s.x, s.y);
    });
    ctx.closePath();
    ctx.fillStyle = fill;
    ctx.fill();
  }

  function drawSky(C) {
    const sky = ctx.createLinearGradient(0, 0, 0, H * 0.8);
    sky.addColorStop(0, '#5b93c9');
    sky.addColorStop(0.65, '#a9c7e1');
    sky.addColorStop(1, '#e6ecdf');
    ctx.fillStyle = sky;
    ctx.fillRect(0, 0, W, H);
    // Sun: a soft glow toward the north-west, high up.
    const sunDir = { x: -0.38, y: 0.58, z: 0.72 };
    const sp = C.screen(C.project(C.cam.x + sunDir.x * 8000, C.cam.y + sunDir.y * 8000, C.cam.z + sunDir.z * 8000));
    if (sp.z > 0) {
      const glow = ctx.createRadialGradient(sp.x, sp.y, 8, sp.x, sp.y, 190);
      glow.addColorStop(0, 'rgba(255,246,214,0.85)');
      glow.addColorStop(0.25, 'rgba(255,240,200,0.35)');
      glow.addColorStop(1, 'rgba(255,240,200,0)');
      ctx.fillStyle = glow;
      ctx.fillRect(sp.x - 200, sp.y - 200, 400, 400);
    }
  }

  function horizonY(C) {
    const far = C.project(C.cam.x + C.vf.x * 9000, 0, C.cam.z + C.vf.z * 9000);
    return C.screen(far).y;
  }

  function drawGroundAndMountains(C, world) {
    const hy = horizonY(C);
    ctx.fillStyle = '#687a41';
    ctx.fillRect(-W, hy, W * 3, H * 1.8);
    for (const peak of world.peaks) {
      const dx = peak.x - C.cam.x;
      const dz = peak.z - C.cam.z;
      const len = Math.hypot(dx, dz) || 1;
      const px = -dz / len;
      const pz = dx / len;
      const baseL = [peak.x + px * peak.w * 0.5, 0, peak.z + pz * peak.w * 0.5];
      const baseR = [peak.x - px * peak.w * 0.5, 0, peak.z - pz * peak.w * 0.5];
      const apex = [peak.x, peak.h, peak.z];
      const parts = [baseL, apex, baseR].map(([x, y, z]) => C.project(x, y, z));
      if (parts.every((p) => p.z < 5)) continue;
      const [sl, sa, sr] = parts.map((p) => C.screen(p));
      ctx.beginPath();
      ctx.moveTo(sl.x, sl.y);
      ctx.lineTo(sa.x, sa.y);
      ctx.lineTo(sr.x, sr.y);
      ctx.closePath();
      ctx.fillStyle = '#71879e';
      ctx.fill();
      // Snow cap: the top sliver of the same triangle.
      const mix = (p, q, t) => ({ x: p.x + (q.x - p.x) * t, y: p.y + (q.y - p.y) * t });
      const capL = mix(sa, sl, 0.36);
      const capR = mix(sa, sr, 0.36);
      ctx.beginPath();
      ctx.moveTo(sa.x, sa.y);
      ctx.lineTo(capL.x, capL.y);
      ctx.lineTo(capR.x, capR.y);
      ctx.closePath();
      ctx.fillStyle = '#eef3f7';
      ctx.fill();
    }
  }

  function drawFields(C, world) {
    const cells = [];
    for (const cell of world.fields) {
      const cx = cell.x + cell.size / 2;
      const cz = cell.z + cell.size / 2;
      const dist = Math.hypot(cx - C.cam.x, cz - C.cam.z);
      if (dist > WORLD.viewDistance + 200) continue;
      cells.push({ cell, dist });
    }
    cells.sort((p, q) => q.dist - p.dist);
    for (const { cell } of cells) {
      const s = cell.size;
      quad(
        C,
        [
          [cell.x, 0, cell.z],
          [cell.x + s, 0, cell.z],
          [cell.x + s, 0, cell.z + s],
          [cell.x, 0, cell.z + s],
        ],
        cell.color,
      );
    }
  }

  function drawRiver(C, world) {
    const pts = world.river;
    const segments = [];
    for (let i = 0; i < pts.length - 1; i += 1) {
      const dist = Math.hypot(pts[i].x - C.cam.x, pts[i].z - C.cam.z);
      if (dist > WORLD.viewDistance + 300) continue;
      segments.push({ i, dist });
    }
    segments.sort((p, q) => q.dist - p.dist);
    for (const { i } of segments) {
      const p = pts[i];
      const q = pts[i + 1];
      const w = 47;
      quad(C, [[p.x - w, 0, p.z], [p.x + w, 0, p.z], [q.x + w, 0, q.z], [q.x - w, 0, q.z]], '#3a7ca5');
      const iw = 24;
      quad(C, [[p.x - iw, 0, p.z], [p.x + iw, 0, p.z], [q.x + iw, 0, q.z], [q.x - iw, 0, q.z]], '#57a7c9');
    }
  }

  function drawRunway(C) {
    const halfW = RUNWAY.width / 2;
    const step = 45;
    const segments = [];
    for (let z = RUNWAY.zNear; z < RUNWAY.zFar; z += step) segments.push(z);
    segments.sort((p, q) => Math.abs(q - C.cam.z) - Math.abs(p - C.cam.z));
    let index = 0;
    for (const z of segments) {
      const z1 = Math.min(z + step, RUNWAY.zFar);
      // Mowed apron first, then the asphalt on top of it.
      quad(C, [[RUNWAY.x - halfW - 16, 0, z], [RUNWAY.x + halfW + 16, 0, z], [RUNWAY.x + halfW + 16, 0, z1], [RUNWAY.x - halfW - 16, 0, z1]], '#59743a');
      quad(C, [[RUNWAY.x - halfW, 0, z], [RUNWAY.x + halfW, 0, z], [RUNWAY.x + halfW, 0, z1], [RUNWAY.x - halfW, 0, z1]], '#3c4147');
      // Edge lines.
      quad(C, [[RUNWAY.x - halfW + 1.2, 0, z], [RUNWAY.x - halfW + 2.2, 0, z], [RUNWAY.x - halfW + 2.2, 0, z1], [RUNWAY.x - halfW + 1.2, 0, z1]], '#d8d8d2');
      quad(C, [[RUNWAY.x + halfW - 2.2, 0, z], [RUNWAY.x + halfW - 1.2, 0, z], [RUNWAY.x + halfW - 1.2, 0, z1], [RUNWAY.x + halfW - 2.2, 0, z1]], '#d8d8d2');
      // Centreline dashes on alternate segments.
      if (index % 2 === 0) {
        quad(C, [[RUNWAY.x - 0.7, 0, z + 6], [RUNWAY.x + 0.7, 0, z + 6], [RUNWAY.x + 0.7, 0, z1 - 6], [RUNWAY.x - 0.7, 0, z1 - 6]], '#e8e8e2');
      }
      index += 1;
    }
    // Threshold bars at both ends.
    for (const zEnd of [RUNWAY.zNear, RUNWAY.zFar]) {
      const dir = zEnd === RUNWAY.zNear ? 1 : -1;
      for (let b = -3; b <= 3; b += 1) {
        if (b === 0) continue;
        const bx = RUNWAY.x + b * 6.4;
        quad(C, [[bx - 1.6, 0, zEnd], [bx + 1.6, 0, zEnd], [bx + 1.6, 0, zEnd + dir * 14], [bx - 1.6, 0, zEnd + dir * 14]], '#e8e8e2');
      }
    }
  }

  function drawObjects(C, world) {
    const items = [];
    for (const b of world.buildings) {
      const dist = Math.hypot(b.x - C.cam.x, b.z - C.cam.z);
      if (dist < 2500) items.push({ kind: 'building', item: b, dist });
    }
    for (const t of world.trees) {
      const dist = Math.hypot(t.x - C.cam.x, t.z - C.cam.z);
      if (dist < 1900) items.push({ kind: 'tree', item: t, dist });
    }
    items.sort((p, q) => q.dist - p.dist);
    for (const { kind, item } of items) {
      if (kind === 'building') drawBuilding(C, item);
      else drawTree(C, item);
    }
  }

  function drawBuilding(C, b) {
    const hw = b.w / 2;
    const hd = b.d / 2;
    const corners = [
      [b.x - hw, 0, b.z - hd],
      [b.x + hw, 0, b.z - hd],
      [b.x + hw, 0, b.z + hd],
      [b.x - hw, 0, b.z + hd],
    ];
    const tops = corners.map(([x, , z]) => [x, b.h, z]);
    // The two walls that face the camera, then the roof.
    const east = C.cam.x > b.x;
    const north = C.cam.z > b.z;
    const wallX = east ? [corners[1], corners[2], tops[2], tops[1]] : [corners[3], corners[0], tops[0], tops[3]];
    const wallZ = north ? [corners[2], corners[3], tops[3], tops[2]] : [corners[0], corners[1], tops[1], tops[0]];
    quad(C, wallX, shade(b.color, 0.8));
    quad(C, wallZ, shade(b.color, 0.93));
    quad(C, [tops[0], tops[1], tops[2], tops[3]], b.roof);
  }

  function drawTree(C, t) {
    const p = C.project(t.x, 0, t.z);
    if (p.z < 3) return;
    const s = C.screen(p);
    const px = C.focal / p.z; // pixels per metre at the tree
    const h = t.s * px;
    ctx.strokeStyle = '#5a4632';
    ctx.lineWidth = Math.max(1, px * 0.35);
    ctx.beginPath();
    ctx.moveTo(s.x, s.y);
    ctx.lineTo(s.x, s.y - h * 0.4);
    ctx.stroke();
    ctx.fillStyle = '#3e6b2f';
    ctx.beginPath();
    ctx.arc(s.x, s.y - h * 0.62, h * 0.34, 0, Math.PI * 2);
    ctx.arc(s.x - h * 0.2, s.y - h * 0.45, h * 0.24, 0, Math.PI * 2);
    ctx.arc(s.x + h * 0.2, s.y - h * 0.45, h * 0.24, 0, Math.PI * 2);
    ctx.fill();
  }

  function drawClouds(C, world) {
    const sorted = [...world.clouds].sort(
      (p, q) => Math.hypot(q.x - C.cam.x, q.z - C.cam.z) - Math.hypot(p.x - C.cam.x, p.z - C.cam.z),
    );
    for (const cloud of sorted) {
      if (Math.hypot(cloud.x - C.cam.x, cloud.z - C.cam.z) < 420) continue; // never inside one
      const p = C.project(cloud.x, cloud.y, cloud.z);
      if (p.z < 60) continue;
      const s = C.screen(p);
      const r = Math.min(230, (cloud.s / p.z) * C.focal);
      ctx.fillStyle = 'rgba(255,255,255,0.55)';
      for (const [ox, oy, orr] of [[0, 0, 1], [-0.55, 0.1, 0.66], [0.55, 0.08, 0.72], [0.1, -0.16, 0.6]]) {
        ctx.beginPath();
        ctx.ellipse(s.x + ox * r, s.y + oy * r * 0.4, r * orr, r * orr * 0.3, 0, 0, Math.PI * 2);
        ctx.fill();
      }
    }
  }

  function drawHaze(C) {
    const hy = horizonY(C);
    const grad = ctx.createLinearGradient(0, hy - 26, 0, hy + 210);
    grad.addColorStop(0, 'rgba(198,219,238,0.30)');
    grad.addColorStop(1, 'rgba(198,219,238,0)');
    ctx.fillStyle = grad;
    ctx.fillRect(-W, hy - 26, W * 3, 240);
  }

  function drawRings(C, m, time) {
    for (let i = RINGS.length - 1; i >= 0; i -= 1) {
      const ring = RINGS[i];
      const isNext = m.phase === 'rings' && i === m.ringIndex;
      const isPassed = i < m.results.length && m.results[i].passed;
      const isMissed = i < m.results.length && !m.results[i].passed;
      // The hoop's own frame: right and up in its plane.
      const right = { x: ring.nz, z: -ring.nx };
      const pts = [];
      let visible = true;
      for (let k = 0; k <= 20; k += 1) {
        const ang = (k / 20) * Math.PI * 2;
        const px = ring.x + right.x * Math.cos(ang) * ring.r;
        const pz = ring.z + right.z * Math.cos(ang) * ring.r;
        const py = ring.alt + Math.sin(ang) * ring.r;
        const p = C.project(px, py, pz);
        if (p.z < 2) {
          visible = false;
          break;
        }
        pts.push(C.screen(p));
      }
      if (!visible) continue;
      ctx.beginPath();
      pts.forEach((s, k) => (k === 0 ? ctx.moveTo(s.x, s.y) : ctx.lineTo(s.x, s.y)));
      ctx.closePath();
      const centre = C.project(ring.x, ring.alt, ring.z);
      const lineWidth = Math.max(1.6, Math.min(11, (C.focal / Math.max(centre.z, 8)) * 1.1));
      ctx.lineWidth = lineWidth;
      if (isNext) {
        const pulse = 0.82 + 0.18 * Math.sin(time * 4);
        ctx.strokeStyle = `rgba(255,181,46,${pulse})`;
        ctx.shadowColor = 'rgba(255,181,46,0.9)';
        ctx.shadowBlur = 16;
        // A faint beacon pillar so the next hoop can be found from afar.
        const base = C.screen(C.project(ring.x, 0, ring.z));
        const top = C.screen(centre);
        ctx.save();
        ctx.shadowBlur = 0;
        ctx.strokeStyle = 'rgba(255,181,46,0.20)';
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.moveTo(base.x, base.y);
        ctx.lineTo(top.x, top.y);
        ctx.stroke();
        ctx.restore();
        ctx.beginPath();
        pts.forEach((s, k) => (k === 0 ? ctx.moveTo(s.x, s.y) : ctx.lineTo(s.x, s.y)));
        ctx.closePath();
        ctx.strokeStyle = `rgba(255,181,46,${pulse})`;
        ctx.shadowColor = 'rgba(255,181,46,0.9)';
        ctx.shadowBlur = 16;
        ctx.stroke();
        ctx.shadowBlur = 0;
      } else if (isPassed) {
        ctx.strokeStyle = 'rgba(88,217,119,0.45)';
        ctx.stroke();
      } else if (isMissed) {
        ctx.strokeStyle = 'rgba(140,140,140,0.4)';
        ctx.stroke();
      } else {
        ctx.strokeStyle = 'rgba(57,194,215,0.85)';
        ctx.stroke();
      }
    }
  }

  function drawShadow(C, a) {
    if (a.alt > 700) return;
    const p = C.project(a.x, 0, a.z);
    if (p.z < 2) return;
    const s = C.screen(p);
    const rx = (5.5 / p.z) * C.focal * 0.6;
    const alpha = Math.max(0.05, 0.3 - a.alt / 1600);
    ctx.fillStyle = `rgba(20,26,16,${alpha})`;
    ctx.beginPath();
    ctx.ellipse(s.x, s.y, rx, rx * 0.3, 0, 0, Math.PI * 2);
    ctx.fill();
  }

  function drawAircraft(C, a) {
    const p = C.project(a.x, a.alt, a.z);
    const s = C.screen(p);
    const px = C.focal / Math.max(p.z, 6); // pixels per metre at the aeroplane
    ctx.save();
    ctx.translate(s.x, s.y);
    ctx.rotate(a.roll);
    ctx.scale(px, px);
    // Main wing first (the fuselage sits over its middle): tapered, with a
    // touch of dihedral, darker at the tips.
    ctx.fillStyle = '#c8433c';
    ctx.beginPath();
    ctx.moveTo(-0.3, -0.62);
    ctx.lineTo(-5.5, -1.02);
    ctx.lineTo(-5.5, -0.02);
    ctx.lineTo(-0.3, 0.84);
    ctx.closePath();
    ctx.moveTo(0.3, -0.62);
    ctx.lineTo(5.5, -1.02);
    ctx.lineTo(5.5, -0.02);
    ctx.lineTo(0.3, 0.84);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = '#a33327';
    ctx.beginPath();
    ctx.moveTo(-5.5, -1.02);
    ctx.lineTo(-4.35, -0.9);
    ctx.lineTo(-4.35, 0.04);
    ctx.lineTo(-5.5, -0.02);
    ctx.closePath();
    ctx.moveTo(5.5, -1.02);
    ctx.lineTo(4.35, -0.9);
    ctx.lineTo(4.35, 0.04);
    ctx.lineTo(5.5, -0.02);
    ctx.closePath();
    ctx.fill();
    // Tailplane.
    ctx.fillStyle = '#c8433c';
    roundRect(-2.0, 2.5, 4.0, 0.66, 0.22);
    ctx.fill();
    // Fuselage: a plump teardrop, nose up-screen (away from the camera),
    // widest at the wing and tapering to the tail.
    const body = ctx.createLinearGradient(-1, 0, 1, 0);
    body.addColorStop(0, '#ddd5c2');
    body.addColorStop(0.5, '#f6f1e3');
    body.addColorStop(1, '#ddd5c2');
    ctx.fillStyle = body;
    ctx.beginPath();
    ctx.moveTo(0, -3.35);
    ctx.bezierCurveTo(0.9, -2.0, 1.06, 0.2, 0.72, 2.2);
    ctx.quadraticCurveTo(0.5, 3.15, 0, 3.3);
    ctx.quadraticCurveTo(-0.5, 3.15, -0.72, 2.2);
    ctx.bezierCurveTo(-1.06, 0.2, -0.9, -2.0, 0, -3.35);
    ctx.fill();
    ctx.strokeStyle = 'rgba(30,30,30,0.28)';
    ctx.lineWidth = 0.05;
    ctx.stroke();
    // Fin, seen edge-on from behind: a slim wedge over the tail.
    ctx.fillStyle = '#c8433c';
    ctx.beginPath();
    ctx.moveTo(-0.24, 3.12);
    ctx.lineTo(0.24, 3.12);
    ctx.lineTo(0, 1.92);
    ctx.closePath();
    ctx.fill();
    // Canopy with a sun glint.
    const glass = ctx.createLinearGradient(0, -2.4, 0, 0.3);
    glass.addColorStop(0, '#a8dcf5');
    glass.addColorStop(1, '#3f7fa8');
    ctx.fillStyle = glass;
    ctx.beginPath();
    ctx.ellipse(0, -1.05, 0.64, 1.28, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = 'rgba(255,255,255,0.75)';
    ctx.beginPath();
    ctx.ellipse(-0.22, -1.6, 0.17, 0.38, -0.4, 0, Math.PI * 2);
    ctx.fill();
    // Propeller: a blurred disc edge-on at the nose, busier with throttle.
    ctx.fillStyle = `rgba(25,25,25,${0.16 + a.effThrottle * 0.22})`;
    ctx.beginPath();
    ctx.ellipse(0, -3.4, 1.55, 0.32, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#24303c';
    ctx.beginPath();
    ctx.arc(0, -3.4, 0.17, 0, Math.PI * 2);
    ctx.fill();
    // Navigation lights: port red, starboard green.
    ctx.fillStyle = '#ff4444';
    ctx.beginPath();
    ctx.arc(-5.42, -0.5, 0.15, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#3dff7a';
    ctx.beginPath();
    ctx.arc(5.42, -0.5, 0.15, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  function roundRect(x, y, w, h, r) {
    ctx.beginPath();
    ctx.moveTo(x + r, y);
    ctx.arcTo(x + w, y, x + w, y + h, r);
    ctx.arcTo(x + w, y + h, x, y + h, r);
    ctx.arcTo(x, y + h, x, y, r);
    ctx.arcTo(x, y, x + w, y, r);
    ctx.closePath();
  }

  return { draw };
}

/** Multiply a #rrggbb colour's brightness by f (for wall shading). */
function shade(hex, f) {
  const n = parseInt(hex.slice(1), 16);
  const r = Math.min(255, Math.round(((n >> 16) & 255) * f));
  const g = Math.min(255, Math.round(((n >> 8) & 255) * f));
  const b = Math.min(255, Math.round((n & 255) * f));
  return `rgb(${r},${g},${b})`;
}
