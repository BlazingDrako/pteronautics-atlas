// Live mini-scenes behind the bands of the Home page (js/app.js renderHome): flow over a wing, a firing nozzle, a
// beam bending under a moving load, an orbit drawing itself and drifting equations. Each is a canvas that fills its
// band; only scenes on screen are animated, everything stops when Home is left, and with reduced motion each scene is
// drawn once, still.
//
//   const stop = runScenes(homeEl, [[canvas, 'aero'], [canvas, 'prop'], …]);
import { cssVar } from './ui.js';

const SCENES = { aero, prop, struct, flight, ref };

export function runScenes(root, list) {
  const still = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const items = list.map(([cv, kind]) => ({ cv, g: cv.getContext('2d'), draw: SCENES[kind] || (() => { }), on: false, W: 0, H: 0, state: {} }));
  const size = it => {
    const dpr = Math.min(devicePixelRatio || 1, 2), r = it.cv.getBoundingClientRect();
    it.W = r.width; it.H = r.height;
    it.cv.width = Math.max(1, Math.round(r.width * dpr)); it.cv.height = Math.max(1, Math.round(r.height * dpr));
    it.g.setTransform(dpr, 0, 0, dpr, 0, 0);
    if (still) paint(it, 4);
  };
  const colors = () => ({ accent: cssVar('--accent'), hl: cssVar('--hl'), warn: cssVar('--warn'), good: cssVar('--good'), t2: cssVar('--text-2'), t3: cssVar('--text-3'), line: cssVar('--border-strong'), bg: cssVar('--bg'), font: cssVar('--font') });
  let C = colors();
  const paint = (it, t) => { if (!it.W || !it.H) return; it.g.clearRect(0, 0, it.W, it.H); it.draw(it.g, it.W, it.H, t, C, it.state); };
  const ro = new ResizeObserver(es => { for (const e of es) { const it = items.find(x => x.cv === e.target); if (it) size(it); } });
  const io = new IntersectionObserver(es => { for (const e of es) { const it = items.find(x => x.cv === e.target); if (it) it.on = e.isIntersecting; } }, { root, threshold: 0 });
  for (const it of items) { ro.observe(it.cv); io.observe(it.cv); }
  const onTheme = () => { C = colors(); if (still) items.forEach(it => paint(it, 4)); };
  addEventListener('themechange', onTheme);
  let raf = 0;
  const stop = () => { cancelAnimationFrame(raf); ro.disconnect(); io.disconnect(); removeEventListener('themechange', onTheme); };
  if (!still) {
    const loop = now => {
      if (!root.isConnected) { stop(); return; }
      for (const it of items) if (it.on) paint(it, now / 1000);
      raf = requestAnimationFrame(loop);
    };
    raf = requestAnimationFrame(loop);
  }
  return stop;
}

// a seeded random, so a scene looks the same each visit
const rng = (s = 11) => () => (s = (s * 16807) % 2147483647) / 2147483647;

// ---- Aerodynamics: streaks of air bending around a pitched airfoil, faster over the top ----
function aero(g, W, H, t, C, S) {
  const cx = W * 0.62, cy = H * 0.48, ch = Math.min(W * 0.42, 620), a = 7 * Math.PI / 180;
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
  const cy = H * 0.5, s = Math.min(H * 0.34, 210), x0 = W * 0.42;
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
  const L = Math.min(W * 0.62, 900), x0 = W * 0.34, y0 = H * 0.42, sag = H * 0.12;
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
  if (!S.st) { const r = rng(9); S.st = Array.from({ length: 120 }, () => [r(), r(), r()]); }
  for (const [x, y, z] of S.st) { g.globalAlpha = 0.15 + 0.35 * z; g.fillStyle = C.t2; g.fillRect(x * W, y * H, 1.3, 1.3); }
  g.globalAlpha = 1;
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
