// The Home page's one continuous flight (js/app.js renderHome): a single canvas fixed behind the page, drawn from
// the scroll position u (0 = the hero, 1 = the first discipline, …). As u grows the sky darkens from dawn to space,
// the runway falls away, the Earth's limb rises and the stars come out, and each discipline's own scene (flow over a
// wing, a firing nozzle, a beam bending, a rocket climbing, drifting equations, an orbit) passes by in its turn.
// Everything stops when Home is left; with reduced motion the scene is redrawn only when the page scrolls.
//
//   const stop = runFlight(homeEl, canvas, () => u);
import { cssVar } from './ui.js';

// the scene for each stop of the flight, in scroll order
const STOPS = [runway, aero, prop, struct, climb, ref, flight];

export function runFlight(root, cv, getU) {
  const still = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const g = cv.getContext('2d'), layer = document.createElement('canvas'), lg = layer.getContext('2d');
  const S = STOPS.map(() => ({})), sky = {};
  let W = 0, H = 0, dpr = 1;
  const size = () => {
    dpr = Math.min(devicePixelRatio || 1, 2); W = cv.clientWidth; H = cv.clientHeight;
    for (const c of [cv, layer]) { c.width = Math.max(1, Math.round(W * dpr)); c.height = Math.max(1, Math.round(H * dpr)); }
    g.setTransform(dpr, 0, 0, dpr, 0, 0); lg.setTransform(dpr, 0, 0, dpr, 0, 0);
    paint(still ? 4 : performance.now() / 1000);
  };
  const colors = () => ({ accent: cssVar('--accent'), hl: cssVar('--hl'), warn: cssVar('--warn'), good: cssVar('--good'), t2: cssVar('--text-2'), t3: cssVar('--text-3'), line: cssVar('--border-strong'), bg: cssVar('--stage'), font: cssVar('--font'), mono: cssVar('--mono') });
  let C = colors();
  function paint(t) {
    if (!W || !H) return;
    const u = getU();
    g.clearRect(0, 0, W, H);
    atmosphere(g, W, H, t, u, C, sky);
    // each stop fades in as it nears the middle of the screen, sliding up past the viewer as the page scrolls on
    STOPS.forEach((draw, k) => {
      const d = u - k, w = smooth(1 - Math.abs(d) / 0.8);
      if (w <= 0.003 || k === 0) return;
      lg.clearRect(0, 0, W, H);
      lg.save(); lg.translate(0, -d * H * 0.42); draw(lg, W, H, t, C, S[k], u); lg.restore();
      g.globalAlpha = w; g.drawImage(layer, 0, 0, W, H); g.globalAlpha = 1;
    });
    // the runway is part of the ground: it sinks with the horizon instead
    if (u < 1.4) runway(g, W, H, t, C, S[0], u);
    // a dark wash down the left side keeps the big type readable over the scenes
    const v = g.createLinearGradient(0, 0, W * 0.62, 0);
    v.addColorStop(0, 'rgba(2,4,8,0.78)'); v.addColorStop(0.55, 'rgba(2,4,8,0.35)'); v.addColorStop(1, 'rgba(2,4,8,0)');
    g.fillStyle = v; g.fillRect(0, 0, W, H);
  }
  const ro = new ResizeObserver(size); ro.observe(cv);
  const onTheme = () => { C = colors(); if (still) paint(4); };
  const onScroll = () => { if (still) paint(4); };
  addEventListener('themechange', onTheme); root.addEventListener('scroll', onScroll, { passive: true });
  let raf = 0;
  const stop = () => { cancelAnimationFrame(raf); ro.disconnect(); removeEventListener('themechange', onTheme); root.removeEventListener('scroll', onScroll); };
  if (!still) {
    const loop = now => {
      if (!root.isConnected) { stop(); return; }
      if (!document.hidden) paint(now / 1000);
      raf = requestAnimationFrame(loop);
    };
    raf = requestAnimationFrame(loop);
  }
  return stop;
}

const clamp01 = x => Math.max(0, Math.min(1, x));
const smooth = x => { x = clamp01(x); return x * x * (3 - 2 * x); };
const ramp = (a, b, x) => smooth((x - a) / (b - a));
const mix = (p, q, k) => p.map((v, i) => Math.round(v + (q[i] - v) * k));
const rgb = c => `rgb(${c[0]},${c[1]},${c[2]})`;
// where the horizon sits: low on the screen at the runway, then gone below the bottom edge as the vehicle climbs
const horizonY = (H, u) => H * (0.8 + 0.6 * ramp(0.2, 2.2, u));

// ---- the sky: dawn at the runway, blue then black with altitude; the Earth's limb rises and the stars come out ----
function atmosphere(g, W, H, t, u, C, S) {
  const space = ramp(1.5, 4.2, u), dawn = 1 - ramp(0, 2, u);
  const top = mix(mix([12, 22, 40], [10, 24, 52], ramp(0.5, 2, u)), [1, 2, 5], space);
  const low = mix(mix([62, 44, 52], [26, 58, 104], ramp(0.3, 2, u)), [2, 4, 9], space);
  const sky = g.createLinearGradient(0, 0, 0, H);
  sky.addColorStop(0, rgb(top)); sky.addColorStop(1, rgb(low));
  g.fillStyle = sky; g.fillRect(0, 0, W, H);
  // stars, drifting down a little as the climb goes on
  if (!S.st) { const r = rng(9); S.st = Array.from({ length: 260 }, () => [r(), r(), r()]); }
  const sa = ramp(2.4, 4.4, u);
  if (sa > 0.01) {
    g.fillStyle = C.t2;
    for (const [x, y, z] of S.st) {
      const tw = 0.75 + 0.25 * Math.sin(t * (1 + z * 2) + x * 40);
      g.globalAlpha = sa * (0.12 + 0.6 * z * z) * tw;
      const yy = ((y + u * 0.03 * z) % 1) * H;
      g.fillRect(x * W, yy, 0.8 + z, 0.8 + z);
    }
    g.globalAlpha = 1;
  }
  // the horizon glow at dawn
  const hy = horizonY(H, u);
  if (dawn > 0.01 && hy < H + 40) {
    const gl = g.createRadialGradient(W * 0.64, hy, 0, W * 0.64, hy, W * 0.7);
    gl.addColorStop(0, `rgba(255,150,110,${0.38 * dawn})`); gl.addColorStop(0.4, `rgba(255,120,100,${0.12 * dawn})`); gl.addColorStop(1, 'rgba(255,120,100,0)');
    g.fillStyle = gl; g.fillRect(0, 0, W, H);
    g.fillStyle = 'rgb(3,5,9)'; g.fillRect(0, hy, W, H - hy + 1);
    g.strokeStyle = `rgba(255,170,130,${0.55 * dawn})`; g.lineWidth = 1; g.beginPath(); g.moveTo(0, hy); g.lineTo(W, hy); g.stroke();
  }
  // the Earth's limb, rising from below once the sky goes dark, sinking away again before the orbit
  const lr = ramp(3.0, 4.6, u) * (1 - ramp(5.3, 5.9, u));
  if (lr > 0.01) {
    const R = W * 1.15, cx = W * 0.6, cy = H + R - H * 0.2 * lr;
    const body = g.createRadialGradient(cx, cy - R, R * 0.02, cx, cy, R);
    body.addColorStop(0, 'rgba(30,70,120,1)'); body.addColorStop(0.08, 'rgba(10,26,48,1)'); body.addColorStop(1, 'rgba(4,8,14,1)');
    g.globalAlpha = lr;
    g.fillStyle = body; g.beginPath(); g.arc(cx, cy, R, 0, 2 * Math.PI); g.fill();
    // the thin blue line of the atmosphere
    for (const [w, a] of [[14, 0.08], [6, 0.18], [2, 0.7]]) { g.strokeStyle = C.accent; g.globalAlpha = lr * a; g.lineWidth = w; g.beginPath(); g.arc(cx, cy, R + w / 2, Math.PI * 1.1, Math.PI * 1.9); g.stroke(); }
    g.globalAlpha = 1;
  }
}

// ---- the runway at dawn: edge lights and centre-line dashes rushing toward the viewer ----
function runway(g, W, H, t, C, S, u) {
  const hy = horizonY(H, u), fade = 1 - ramp(0.4, 1.3, u);
  if (fade <= 0.01 || hy > H) return;
  const vx = W * 0.64, depth = H - hy, roll = (t * 0.9) % 1;
  g.globalAlpha = fade;
  // edges, converging on the horizon
  g.strokeStyle = 'rgba(160,180,210,0.25)'; g.lineWidth = 1;
  for (const s of [-1, 1]) { g.beginPath(); g.moveTo(vx + s * 6, hy); g.lineTo(vx + s * W * 0.42, H); g.stroke(); }
  // perspective: a mark at depth z (0 far … 1 near) sits at y = hy + depth·z², spread by z²
  for (let k = 0; k < 18; k++) {
    const z = (k + roll) / 18, zz = z * z, y = hy + depth * zz, spread = 6 + (W * 0.42 - 6) * zz;
    g.fillStyle = C.warn; g.globalAlpha = fade * (0.2 + 0.8 * z);
    for (const s of [-1, 1]) { g.beginPath(); g.arc(vx + s * spread, y, 0.6 + 2.6 * zz, 0, 2 * Math.PI); g.fill(); }
    if (k % 2 === 0) {
      const z2 = Math.min(1, z + 0.025), y2 = hy + depth * z2 * z2;
      g.strokeStyle = 'rgba(230,236,244,0.7)'; g.lineWidth = 0.5 + 3 * zz; g.beginPath(); g.moveTo(vx, y); g.lineTo(vx, y2); g.stroke();
    }
  }
  g.globalAlpha = 1;
}

// ---- climbing: a rocket holding still on screen while the layers of the atmosphere slide down past it ----
const LAYERS = [[11, 'TROPOPAUSE · 11 KM'], [50, 'STRATOPAUSE · 50 KM'], [85, 'MESOPAUSE · 85 KM'], [100, 'KÁRMÁN LINE · 100 KM']];
function climb(g, W, H, t, C, S, u) {
  // altitude on screen: 100 km of air passes by over one screen of scrolling
  const alt = 55 + (u - 4) * 60, px = H / 45;
  g.font = `500 ${12}px ${C.mono}`; g.textBaseline = 'bottom';
  for (const [a, label] of LAYERS) {
    const y = H * 0.5 + (alt - a) * px;
    if (y < -20 || y > H + 20) continue;
    const kar = a === 100;
    g.strokeStyle = kar ? C.accent : C.line; g.globalAlpha = kar ? 0.9 : 0.6; g.lineWidth = 1; g.setLineDash(kar ? [] : [6, 6]);
    g.beginPath(); g.moveTo(W * 0.55, y); g.lineTo(W, y); g.stroke(); g.setLineDash([]);
    g.fillStyle = kar ? C.accent : C.t2; g.fillText(label, W * 0.55 + 8, y - 6);
  }
  g.globalAlpha = 1;
  // the vehicle
  const x = W * 0.72, y = H * 0.44, L = Math.min(H * 0.32, 260), R = L * 0.055, flick = 1 + 0.08 * Math.sin(t * 37) + 0.05 * Math.sin(t * 23);
  const plume = g.createLinearGradient(0, y + L / 2, 0, y + L / 2 + L * 0.9 * flick);
  plume.addColorStop(0, 'rgba(255,236,220,0.95)'); plume.addColorStop(0.15, C.hl); plume.addColorStop(1, 'rgba(255,120,90,0)');
  g.fillStyle = plume; g.beginPath(); g.moveTo(x - R * 0.9, y + L / 2); g.quadraticCurveTo(x - R * 2.6 * flick, y + L * 0.9, x, y + L / 2 + L * 0.95 * flick); g.quadraticCurveTo(x + R * 2.6 * flick, y + L * 0.9, x + R * 0.9, y + L / 2); g.closePath(); g.fill();
  g.fillStyle = 'rgb(226,232,240)'; g.strokeStyle = C.line; g.lineWidth = 1;
  g.beginPath(); g.moveTo(x - R, y + L / 2); g.lineTo(x - R, y - L / 2 + R * 2.4); g.quadraticCurveTo(x - R, y - L / 2, x, y - L / 2 - R * 0.6); g.quadraticCurveTo(x + R, y - L / 2, x + R, y - L / 2 + R * 2.4); g.lineTo(x + R, y + L / 2); g.closePath(); g.fill();
  // interstage band and grid fins
  g.fillStyle = 'rgb(30,36,46)'; g.fillRect(x - R, y - L * 0.08, 2 * R, L * 0.035);
  g.fillRect(x - R * 1.9, y - L * 0.04, R * 0.9, R * 0.5); g.fillRect(x + R, y - L * 0.04, R * 0.9, R * 0.5);
  // speed streaks
  if (!S.sk) { const r = rng(4); S.sk = Array.from({ length: 40 }, () => [r(), r(), 0.4 + r() * 0.6]); }
  g.strokeStyle = C.t3; g.lineWidth = 1;
  for (const [sx, sy, z] of S.sk) {
    const yy = ((sy + t * 0.9 * z) % 1) * H, xx = W * 0.45 + sx * W * 0.55;
    g.globalAlpha = 0.25 * z; g.beginPath(); g.moveTo(xx, yy); g.lineTo(xx, yy + 30 * z); g.stroke();
  }
  g.globalAlpha = 1;
}

// a seeded random, so a scene looks the same each visit
const rng = (s = 11) => () => (s = (s * 16807) % 2147483647) / 2147483647;

// ---- Aerodynamics: streaks of air bending around a pitched airfoil, faster over the top ----
function aero(g, W, H, t, C, S) {
  const cx = W * 0.68, cy = H * 0.48, ch = Math.min(W * 0.36, 560), a = 7 * Math.PI / 180;
  if (!S.p) { const r = rng(3); S.p = Array.from({ length: 340 }, () => ({ x: r(), y: r(), s: 0.6 + r() * 0.5 })); }
  // the section: NACA 2412, leading edge at x = 0
  const foil = [];
  for (let k = 0; k <= 60; k++) {
    const b = k / 60 * Math.PI, x = (1 - Math.cos(b)) / 2, yt = 0.6 * (0.2969 * Math.sqrt(x) - 0.126 * x - 0.3516 * x * x + 0.2843 * x ** 3 - 0.1015 * x ** 4);
    const yc = x < 0.4 ? 0.02 / 0.16 * (0.8 * x - x * x) : 0.02 / 0.36 * (0.2 + 0.8 * x - x * x);
    foil.push([x, yc + yt]); foil.unshift([x, yc - yt]);
  }
  const P = ([x, y]) => { const X = (x - 0.4) * ch, Y = -y * ch; return [cx + X * Math.cos(a) - Y * Math.sin(a), cy + X * Math.sin(a) + Y * Math.cos(a)]; };
  // streamline offset: air is pushed away from the section, more on top (lift), and turned down behind it
  const flow = (x, y0) => {
    const dx = (x - cx) / (ch * 0.55), dy = y0 - cy, away = Math.exp(-dx * dx) * ch * 0.16 * Math.exp(-Math.abs(dy) / (ch * 0.35));
    const down = ch * 0.06 * (1 + Math.tanh(dx * 1.4)) * Math.exp(-Math.abs(dy) / (ch * 0.6));
    return y0 + (dy < 0 ? -away * 1.25 : away * 0.7) + down;
  };
  g.lineCap = 'round';
  for (const p of S.p) {
    const x = ((p.x + t * 0.06 * p.s) % 1.2 - 0.1) * W, y0 = p.y * H, fast = y0 < cy ? 1 : 0.6;
    const len = 44 * p.s * fast;
    g.strokeStyle = y0 < cy ? C.accent : C.t3; g.globalAlpha = 0.3 + 0.6 * Math.exp(-Math.abs(y0 - cy) / (H * 0.35));
    g.lineWidth = 1.5; g.beginPath(); g.moveTo(x - len, flow(x - len, y0)); g.lineTo(x, flow(x, y0)); g.stroke();
  }
  g.globalAlpha = 1;
  g.beginPath(); foil.forEach((q, k) => { const [x, y] = P(q); k ? g.lineTo(x, y) : g.moveTo(x, y); }); g.closePath();
  g.fillStyle = C.bg; g.fill(); g.strokeStyle = C.accent; g.lineWidth = 2; g.stroke();
}

// ---- Propulsion: a bell nozzle firing, with shock diamonds that shimmer in the plume ----
function prop(g, W, H, t, C) {
  const cy = H * 0.5, s = Math.min(H * 0.3, W * 0.12, 200), x0 = W * 0.6;
  const throat = s * 0.22, exit = s * 0.62, len = s * 1.5;
  const wall = k => { const u = k / 30; return throat + (exit - throat) * Math.sqrt(u); };
  // plume: a glow, then the diamonds
  const flick = 1 + 0.04 * Math.sin(t * 31) + 0.03 * Math.sin(t * 17);
  const pl = g.createLinearGradient(x0 + len, 0, W, 0);
  pl.addColorStop(0, C.hl); pl.addColorStop(1, 'rgba(0,0,0,0)');
  g.globalAlpha = 0.35; g.fillStyle = pl;
  g.beginPath(); g.moveTo(x0 + len, cy - exit); g.quadraticCurveTo(x0 + len + s * 3, cy - exit * 0.95 * flick, W + 20, cy - exit * 0.6); g.lineTo(W + 20, cy + exit * 0.6); g.quadraticCurveTo(x0 + len + s * 3, cy + exit * 0.95 * flick, x0 + len, cy + exit); g.closePath(); g.fill();
  g.globalAlpha = 1;
  const d = exit * 1.6;
  for (let k = 0; k < 7; k++) {
    const x = x0 + len + d * (k + 0.55), a = Math.max(0, 1 - k / 7) * (0.75 + 0.25 * Math.sin(t * 9 + k * 1.7));
    g.globalAlpha = a; g.strokeStyle = C.warn; g.lineWidth = 1.4;
    g.beginPath(); g.moveTo(x - d / 2, cy - exit * 0.8 * (1 - k * 0.07)); g.lineTo(x, cy); g.lineTo(x - d / 2, cy + exit * 0.8 * (1 - k * 0.07)); g.stroke();
    const r = g.createRadialGradient(x, cy, 0, x, cy, exit * 0.35); r.addColorStop(0, C.hl); r.addColorStop(1, 'rgba(0,0,0,0)');
    g.fillStyle = r; g.beginPath(); g.ellipse(x, cy, exit * 0.35, exit * 0.22, 0, 0, 2 * Math.PI); g.fill();
  }
  g.globalAlpha = 1;
  // chamber and bell
  g.strokeStyle = C.accent; g.lineWidth = 2; g.fillStyle = C.bg;
  const ch = s * 0.5, cl = s * 0.8;
  g.beginPath(); g.moveTo(x0 - cl, cy - ch); g.lineTo(x0 - s * 0.25, cy - ch); g.quadraticCurveTo(x0 - s * 0.05, cy - throat, x0, cy - throat);
  for (let k = 0; k <= 30; k++) g.lineTo(x0 + len * k / 30, cy - wall(k));
  g.lineTo(x0 + len, cy + exit);
  for (let k = 30; k >= 0; k--) g.lineTo(x0 + len * k / 30, cy + wall(k));
  g.quadraticCurveTo(x0 - s * 0.05, cy + throat, x0 - s * 0.25, cy + ch); g.lineTo(x0 - cl, cy + ch); g.closePath(); g.fill(); g.stroke();
  // cooling channels
  g.globalAlpha = 0.35; g.lineWidth = 1;
  for (let k = 3; k < 30; k += 3) { const x = x0 + len * k / 30; g.beginPath(); g.moveTo(x, cy - wall(k)); g.lineTo(x, cy + wall(k)); g.stroke(); }
  g.globalAlpha = 1;
}

// ---- Structures: a simply supported beam, deflecting under a load that walks along it ----
function struct(g, W, H, t, C) {
  const L = Math.min(W * 0.44, 700), x0 = W * 0.5, y0 = H * 0.42, sag = H * 0.12;
  const a = 0.5 + 0.38 * Math.sin(t * 0.5), b = 1 - a;
  // exact deflection of a simply supported beam under a point load at a (shape only)
  const v = x => x <= a ? b * x * (1 - b * b - x * x) : a * (1 - x) * (1 - a * a - (1 - x) * (1 - x));
  let vm = 0; for (let k = 0; k <= 60; k++) vm = Math.max(vm, v(k / 60));
  const Y = x => y0 + sag * v(x) / (vm || 1);
  // undeformed
  g.strokeStyle = C.t3; g.setLineDash([4, 5]); g.lineWidth = 1; g.beginPath(); g.moveTo(x0, y0); g.lineTo(x0 + L, y0); g.stroke(); g.setLineDash([]);
  // bending moment, below
  const my = y0 + sag + H * 0.16, mh = H * 0.12;
  g.fillStyle = C.accent; g.globalAlpha = 0.12; g.beginPath(); g.moveTo(x0, my); g.lineTo(x0 + a * L, my + mh); g.lineTo(x0 + L, my); g.closePath(); g.fill();
  g.globalAlpha = 0.5; g.strokeStyle = C.accent; g.lineWidth = 1.2; g.stroke(); g.globalAlpha = 1;
  // the beam, thick, with stress colour from the moment
  for (let k = 0; k < 80; k++) {
    const x1 = k / 80, x2 = (k + 1) / 80, m = x1 <= a ? x1 / a : (1 - x1) / b;
    g.strokeStyle = m > 0.66 ? C.hl : m > 0.33 ? C.warn : C.accent; g.lineWidth = 7;
    g.beginPath(); g.moveTo(x0 + x1 * L, Y(x1)); g.lineTo(x0 + x2 * L, Y(x2)); g.stroke();
  }
  // supports
  g.fillStyle = C.bg; g.strokeStyle = C.t2; g.lineWidth = 1.5;
  for (const x of [x0, x0 + L]) { g.beginPath(); g.moveTo(x, y0 + 4); g.lineTo(x - 12, y0 + 24); g.lineTo(x + 12, y0 + 24); g.closePath(); g.fill(); g.stroke(); }
  // the load
  const lx = x0 + a * L, ly = Y(a) - 6;
  g.strokeStyle = C.hl; g.fillStyle = C.hl; g.lineWidth = 2.4;
  g.beginPath(); g.moveTo(lx, ly - H * 0.2); g.lineTo(lx, ly - 10); g.stroke();
  g.beginPath(); g.moveTo(lx, ly); g.lineTo(lx - 7, ly - 13); g.lineTo(lx + 7, ly - 13); g.closePath(); g.fill();
}

// ---- Flight: an orbit drawing itself round a planet, with the satellite at its head ----
function flight(g, W, H, t, C, S) {
  const cx = W * 0.66, cy = H * 0.46, R = Math.min(H * 0.12, 90), A = Math.min(W * 0.24, H * 0.62, 400), e = 0.55, B = A * Math.sqrt(1 - e * e), tilt = -0.35;
  const fx = cx - A * e * Math.cos(tilt), fy = cy - A * e * Math.sin(tilt);   // the planet sits at a focus
  const at = E => { const x = A * Math.cos(E), y = B * Math.sin(E); return [cx + x * Math.cos(tilt) - y * Math.sin(tilt), cy + x * Math.sin(tilt) + y * Math.cos(tilt)]; };
  // Kepler: mean anomaly runs evenly, so the satellite speeds up near the planet
  const T = 9, M = (t / T % 1) * 2 * Math.PI; let E = M; for (let k = 0; k < 6; k++) E -= (E - e * Math.sin(E) - M) / (1 - e * Math.cos(E));
  const Ep = E + Math.PI;   // start the drawing at periapsis
  g.strokeStyle = C.line; g.lineWidth = 1; g.setLineDash([3, 5]); g.beginPath();
  for (let k = 0; k <= 120; k++) { const [x, y] = at(k / 120 * 2 * Math.PI); k ? g.lineTo(x, y) : g.moveTo(x, y); } g.stroke(); g.setLineDash([]);
  g.strokeStyle = C.accent; g.lineWidth = 2.2; g.beginPath();
  for (let k = 0; k <= 80; k++) { const [x, y] = at(Math.PI + (Ep - Math.PI) * k / 80); k ? g.lineTo(x, y) : g.moveTo(x, y); } g.stroke();
  const gr = g.createRadialGradient(fx - R * 0.35, fy - R * 0.4, R * 0.1, fx, fy, R);
  gr.addColorStop(0, C.accent); gr.addColorStop(1, C.bg);
  g.fillStyle = gr; g.beginPath(); g.arc(fx, fy, R, 0, 2 * Math.PI); g.fill(); g.strokeStyle = C.accent; g.lineWidth = 1; g.stroke();
  const [sx, sy] = at(Ep);
  g.fillStyle = C.hl; g.beginPath(); g.arc(sx, sy, 5, 0, 2 * Math.PI); g.fill();
  g.globalAlpha = 0.25; g.beginPath(); g.arc(sx, sy, 12, 0, 2 * Math.PI); g.fill(); g.globalAlpha = 1;
}

// ---- Reference: the equations Atlas solves, drifting slowly past ----
const EQS = ['L = ½ ρ V² S C_L', 'p₀/p = (1 + (γ−1)/2 · M²)^(γ/(γ−1))', 'Δv = I_sp g₀ ln(m₀/m_f)', 'v² = μ (2/r − 1/a)', 'σ = M y / I', 'Re = ρ V L / μ', 'C_D = C_D0 + C_L² / (π e AR)', 'T = 2π √(a³/μ)', 'q = ½ ρ V²', 'a = √(γ R T)', 'h = c_p T', 'F = ṁ V_e + (p_e − p_a) A_e'];
function ref(g, W, H, t, C, S) {
  if (!S.q) { const r = rng(5); S.q = EQS.map((s, k) => ({ s, y: 0.08 + 0.84 * ((k * 0.37 + r() * 0.2) % 1), x: r(), v: 0.006 + r() * 0.01, z: 0.4 + r() * 0.6 })); }
  g.textBaseline = 'middle';
  for (const q of S.q) {
    const size = Math.round(16 + 18 * q.z), w = eq(g, q.s, 0, 0, size, false), x = ((q.x + t * q.v) % 1) * (W + w) - w;
    g.globalAlpha = 0.12 + 0.3 * q.z; g.fillStyle = q.z > 0.8 ? C.accent : C.t2;
    eq(g, q.s, x, q.y * H, size, true);
  }
  g.globalAlpha = 1;
}

// an equation in math type: _x or _(…) is set as a subscript, ^(…) as a superscript; returns its width
function eq(g, s, x, y, size, draw) {
  const face = px => `${px}px "Cambria Math", "STIX Two Math", Georgia, serif`;
  let w = 0;
  for (const part of s.split(/(_\([^)]*\)|_[A-Za-z0-9]+|\^\([^)]*\))/)) {
    if (!part) continue;
    const sub = part[0] === '_', sup = part[0] === '^', txt = sub || sup ? part.slice(1).replace(/^\((.*)\)$/, '$1') : part;
    const px = sub || sup ? Math.round(size * 0.62) : size;
    g.font = face(px);
    if (draw) g.fillText(txt, x + w, y + (sub ? size * 0.28 : sup ? -size * 0.36 : 0));
    w += g.measureText(txt).width;
  }
  return w;
}
