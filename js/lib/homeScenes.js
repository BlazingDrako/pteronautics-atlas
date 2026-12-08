// The Home page's one continuous flight (js/app.js renderHome): a single canvas fixed behind the page, drawn from
// the scroll position u (0 = the hero, 1 = the first discipline, …). It opens on a runway at sunset, and scrolling
// is the takeoff; as u grows the sky darkens to space, the ground falls away, the Earth's limb rises and the stars come out, and each
// discipline's own scene (flow over a wing, a turbofan running, a beam bending, a rocket climbing, drifting
// equations, an orbit) holds while its section is pinned on screen, then hands over to the next.
// The sky follows the theme and the secret skins (its colours come from the tokens when a skin is on).
// Everything stops when Home is left; with reduced motion the scene is redrawn only when the page scrolls.
//
//   const stop = runFlight(homeEl, canvas, () => u, u => …);
//
// The scroll position is handed to onFrame each frame, so the page's words and telemetry move in step with the picture.
import { cssVar } from './ui.js';

// the scene for each stop of the flight, in scroll order (the takeoff is part of the ground, drawn with the sky)
const STOPS = [null, aero, prop, struct, climb, ref, flight];

// a css colour as [r, g, b]
const probe = document.createElement('canvas').getContext('2d');
function toRGB(c) {
  probe.fillStyle = 'black'; probe.fillStyle = c || 'black';
  const v = probe.fillStyle;
  if (v[0] === '#') return [1, 3, 5].map(i => parseInt(v.slice(i, i + 2), 16));
  const m = v.match(/[\d.]+/g); return m ? m.slice(0, 3).map(Number) : [0, 0, 0];
}

export function runFlight(root, cv, getU, onFrame) {
  const still = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const g = cv.getContext('2d'), layer = document.createElement('canvas'), lg = layer.getContext('2d');
  const S = STOPS.map(() => ({})), sky = {};
  let W = 0, H = 0, dpr = 1;
  const size = () => {
    dpr = Math.min(devicePixelRatio || 1, 1.5); W = cv.clientWidth; H = cv.clientHeight;
    for (const c of [cv, layer]) { c.width = Math.max(1, Math.round(W * dpr)); c.height = Math.max(1, Math.round(H * dpr)); }
    g.setTransform(dpr, 0, 0, dpr, 0, 0); lg.setTransform(dpr, 0, 0, dpr, 0, 0);
    paint(still ? 4 : performance.now() / 1000);
  };
  const colors = () => {
    // read from Home itself, which stays dark (or takes a secret skin) whatever the tools' theme is
    const v = n => cssVar(n, root);
    const C = { accent: v('--accent'), hl: v('--hl'), warn: v('--warn'), good: v('--good'), text: v('--text'), t2: v('--text-2'), t3: v('--text-3'), line: v('--border-strong'), bg: v('--stage'), font: v('--font'), mono: v('--mono') };
    const st = toRGB(C.bg), ac = toRGB(C.accent), hl = toRGB(C.hl), black = [0, 0, 0];
    C.stage = st;
    // the sky at the runway (top, middle, horizon), in daylight blue higher up, and in space
    C.P = document.documentElement.dataset.skin
      ? { top: mix(st, ac, 0.06), mid: mix(st, hl, 0.08), low: mix(st, hl, 0.2), dayTop: mix(st, ac, 0.12), dayMid: mix(st, ac, 0.2), dayLow: mix(st, ac, 0.35), space: mix(st, black, 0.4), glow: hl, sun: mix(ac, [255, 255, 255], 0.5), ground: mix(st, black, 0.55) }
      : { top: [12, 22, 40], mid: [34, 32, 48], low: [62, 44, 52], dayTop: [10, 24, 52], dayMid: [18, 42, 80], dayLow: [26, 58, 104], space: [1, 2, 5], glow: [255, 150, 110], sun: [235, 240, 248], ground: [3, 5, 9] };
    return C;
  };
  let C = colors();
  let su = getU();
  function paint(t) {
    const target = getU();
    su = target;
    if (onFrame) onFrame(su);
    if (!W || !H) return;
    const u = su;
    g.clearRect(0, 0, W, H);
    atmosphere(g, W, H, t, u, C, sky);
    takeoff(g, W, H, t, C, sky, u);
    // one stop at a time: each holds while its words are up (|u − k| < 0.2) and is gone by halfway to the next, so
    // between stops there is only the sky changing; the next scene arrives before its words do
    STOPS.forEach((draw, k) => {
      const d = u - k, w = smooth((0.5 - Math.abs(d)) / 0.3);
      if (!draw || w <= 0.003) return;
      const slide = Math.sign(d) * Math.max(0, Math.abs(d) - 0.2);
      lg.clearRect(0, 0, W, H);
      lg.save(); lg.translate(0, -slide * H * 0.8); draw(lg, W, H, t, C, S[k], u); lg.restore();
      g.globalAlpha = w; g.drawImage(layer, 0, 0, W, H); g.globalAlpha = 1;
    });
    // a dark wash down the left side keeps the big type readable over the scenes
    const [r0, g0, b0] = C.stage, v = g.createLinearGradient(0, 0, W * 0.62, 0);
    v.addColorStop(0, `rgba(${r0},${g0},${b0},0.8)`); v.addColorStop(0.55, `rgba(${r0},${g0},${b0},0.35)`); v.addColorStop(1, `rgba(${r0},${g0},${b0},0)`);
    g.fillStyle = v; g.fillRect(0, 0, W, H);
  }
  const ro = new ResizeObserver(size); ro.observe(cv);
  const onTheme = () => { C = colors(); if (still) paint(4); };
  const onScroll = () => { if (still) paint(4); };
  addEventListener('themechange', onTheme); addEventListener('scroll', onScroll, { passive: true });
  let raf = 0;
  const stop = () => { cancelAnimationFrame(raf); ro.disconnect(); removeEventListener('themechange', onTheme); removeEventListener('scroll', onScroll); };
  if (!still) {
    // the home scenes are decoration, not a simulation: 30 frames a second looks the same and halves the drawing work;
    // they also rest while the page is scrolled past them
    let lastPaint = 0;
    const loop = now => {
      if (!root.isConnected) { stop(); return; }
      raf = requestAnimationFrame(loop);
      if (document.hidden || now - lastPaint < 1000 / 30 - 3) return;
      const r = cv.getBoundingClientRect();
      if (r.bottom <= 0 || r.top >= innerHeight) return;
      lastPaint = now; paint(now / 1000);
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
const rgba = (c, a) => `rgba(${c[0]},${c[1]},${c[2]},${a})`;
// where the horizon sits: low on the screen at the runway, then gone below the bottom edge as the jet climbs
// (it dips as the nose comes up at rotation; after liftoff the climb pitches the ground cleanly out of the bottom of
// the frame, gone before the first discipline arrives)
const horizonY = (H, u) => H * (0.8 + 0.04 * ramp(0.1, 0.24, u) + 0.4 * ramp(0.24, 0.46, u) * ramp(0.24, 0.46, u));

// ---- the sky: a sunset at the runway, daylight blue then black with altitude; the Earth's limb rises, stars come out ----
function atmosphere(g, W, H, t, u, C, S) {
  const P = C.P, day = ramp(0.5, 1.8, u), space = ramp(1.8, 4.2, u);
  const top = mix(mix(P.top, P.dayTop, day), P.space, space), mid = mix(mix(P.mid, P.dayMid, day), P.space, space), low = mix(mix(P.low, P.dayLow, day), P.space, space);
  const hy = horizonY(H, u), sky = g.createLinearGradient(0, 0, 0, Math.max(hy, H));
  sky.addColorStop(0, rgb(top)); sky.addColorStop(0.62, rgb(mid)); sky.addColorStop(1, rgb(low));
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
  // the Earth's limb, rising from below once the sky goes dark, sinking away again before the orbit
  const lr = ramp(3.0, 4.6, u) * (1 - ramp(5.3, 5.9, u));
  if (lr > 0.01) {
    const R = W * 1.15, cx = W * 0.6, cy = H + R - H * 0.2 * lr;
    const body = g.createRadialGradient(cx, cy - R, R * 0.02, cx, cy, R);
    body.addColorStop(0, rgb(mix(P.dayLow, P.space, 0.4))); body.addColorStop(0.08, rgb(mix(P.dayTop, P.space, 0.3))); body.addColorStop(1, rgb(P.space));
    g.globalAlpha = lr;
    g.fillStyle = body; g.beginPath(); g.arc(cx, cy, R, 0, 2 * Math.PI); g.fill();
    // the thin blue line of the atmosphere
    for (const [w, a] of [[14, 0.08], [6, 0.18], [2, 0.7]]) { g.strokeStyle = C.accent; g.globalAlpha = lr * a; g.lineWidth = w; g.beginPath(); g.arc(cx, cy, R + w / 2, Math.PI * 1.1, Math.PI * 1.9); g.stroke(); }
    g.globalAlpha = 1;
  }
}

// ---- the opening: a runway running straight into the sunset, seen from the cockpit. Scrolling is the takeoff: the
// roll speeds up (the lights blur into streaks), the nose comes up, the wheels leave the ground and the runway
// shrinks away below as the climb goes on ----
function takeoff(g, W, H, t, C, S, u) {
  const P = C.P, fade = 1 - ramp(0.42, 0.5, u);
  const now = t, dt = S.last == null ? 0 : Math.min(0.05, Math.max(0, now - S.last)); S.last = now;
  if (fade <= 0.01) return;
  const climb = ramp(0.16, 0.46, u), dusk = 1 - ramp(0.4, 1.6, u);
  // ground speed builds through the roll; the runway marks travel at it (accumulated, so scrolling never jumps them)
  const speed = 6 + 34 * ramp(0, 0.3, u) + 20 * climb;
  S.travel = (S.travel || 0) + speed * dt;
  // a little rumble on the ground, smooth once airborne
  const shake = (1 - climb) * ramp(0.02, 0.25, u) * 1.2;
  const hy = horizonY(H, u) + shake * Math.sin(t * 53) + shake * 0.6 * Math.sin(t * 31);
  g.globalAlpha = fade;
  // the glow of the sun just under the horizon
  if (dusk > 0.01) {
    const gl = g.createRadialGradient(W * 0.64, hy, 0, W * 0.64, hy, W * 0.7);
    gl.addColorStop(0, rgba(P.glow, 0.4 * dusk)); gl.addColorStop(0.4, rgba(P.glow, 0.12 * dusk)); gl.addColorStop(1, rgba(P.glow, 0));
    g.fillStyle = gl; g.fillRect(0, 0, W, H);
  }
  if (hy >= H) { g.globalAlpha = 1; return; }
  g.fillStyle = rgb(P.ground); g.fillRect(0, hy, W, H - hy + 1);
  g.strokeStyle = rgba(P.glow, 0.55 * dusk + 0.15); g.lineWidth = 1; g.beginPath(); g.moveTo(0, hy); g.lineTo(W, hy); g.stroke();
  // perspective from a camera at height hc: a ground point d ahead and x to the side lands at
  // (vx + f·x/d, hy + f·hc/d). On the ground hc = 1; climbing, hc grows and the runway narrows to a strip
  const hc = 1 + 28 * climb * climb, f = (H - hy) * 1.15, vx = W * 0.64, half = W * 0.42 / f;
  const Y = d => hy + f * hc / d, Xs = (x, d) => vx + f * x / d;
  const dNear = Math.max(0.6, hc * 0.9);
  // runway surface and edges
  const dFar = 400;
  g.fillStyle = 'rgba(255,255,255,0.025)';
  g.beginPath(); g.moveTo(Xs(-half, dFar), Y(dFar)); g.lineTo(Xs(half, dFar), Y(dFar)); g.lineTo(Xs(half, dNear), Y(dNear)); g.lineTo(Xs(-half, dNear), Y(dNear)); g.closePath(); g.fill();
  g.strokeStyle = rgba(C.stage.map(v => 255 - v * 0.4), 0.22); g.lineWidth = 1;
  for (const sx of [-1, 1]) { g.beginPath(); g.moveTo(Xs(sx * half, dFar), Y(dFar)); g.lineTo(Xs(sx * half, dNear), Y(dNear)); g.stroke(); }
  // marks along the runway: edge lights every unit, centre-line dashes every two, a crosswise line every ten
  const blur = Math.min(0.9, speed * 0.012);   // how far a mark smears toward the viewer in one glance
  const mark = (spacing, draw) => {
    const off = S.travel % spacing;
    for (let d = spacing - off; d < 90; d += spacing) if (d > dNear * 0.5) draw(d, Math.max(dNear * 0.5, d - blur * spacing * 0.8));
  };
  mark(10, d => { g.strokeStyle = 'rgba(255,255,255,0.06)'; g.lineWidth = 1; g.beginPath(); g.moveTo(Xs(-half * 6, d), Y(d)); g.lineTo(Xs(half * 6, d), Y(d)); g.stroke(); });
  mark(2, (d, d2) => {
    const k = clamp01(4 / d);
    g.strokeStyle = rgba(P.sun, 0.25 + 0.5 * k); g.lineWidth = 0.6 + 3.2 * k * (1 / Math.sqrt(hc));
    g.beginPath(); g.moveTo(vx, Y(d)); g.lineTo(vx, Y(d2 + (d - d2) * 0.5)); g.stroke();
  });
  g.strokeStyle = C.warn; g.lineCap = 'round';
  mark(1, (d, d2) => {
    const k = clamp01(3 / d);
    g.globalAlpha = fade * (0.25 + 0.75 * k); g.lineWidth = 1 + 4 * k / Math.sqrt(hc);
    for (const sx of [-1, 1]) { g.beginPath(); g.moveTo(Xs(sx * half * 1.04, d), Y(d)); g.lineTo(Xs(sx * half * 1.04, d2), Y(d2) + 0.01); g.stroke(); }
  });
  g.lineCap = 'butt';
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
  g.fillStyle = C.text; g.strokeStyle = C.line; g.lineWidth = 1;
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

// The air around the engine, across the whole screen: streaks drift left to right, the ones ahead of the inlet narrow
// into it (the captured streamtube), the rest bow around the nacelle, and behind the nozzle the near ones are pulled
// into the jet and warmed. E: inlet x (xi), nozzle exit x (xe), axis (cy), engine radius (R) and length (Lx).
function intake(g, W, H, t, C, S, E) {
  const { xi, xe, cy, R, Lx } = E, Rc = 1.5 * R, rIn = 0.92 * R;
  if (!S.a) { const r = rng(29); S.a = Array.from({ length: 420 }, () => ({ x: r(), y: r(), s: 0.6 + r() * 0.5 })); }
  // where a streak that started at offset d0 from the axis is at x
  const at = (x, d0) => {
    const a = Math.abs(d0), sg = d0 < 0 ? -1 : 1;
    const inn = ramp(xi - Lx * 0.9, xi, x), out = ramp(xe, xe + Lx * 1.6, x);
    if (a < Rc) {
      if (x > xi && x < xe + Lx * 0.35) return null;                 // inside the engine: its own particles show it
      if (x <= xi) return sg * a * (1 - inn * (1 - rIn / Rc));          // narrowing into the inlet
      return sg * a / Rc * R * (0.45 + 0.75 * out);                    // leaving in the jet, spreading as it mixes
    }
    const near = Math.exp(-(a - Rc) / (2.2 * R));
    const around = x <= xi ? inn : 1 - out;                            // bowed round the nacelle, relaxing downstream
    return sg * (a + 0.12 * R * near * around - 0.25 * R * near * out); // and drawn in a little by the jet
  };
  // faint streamlines across the whole screen, so the streaks ride on a visible flow field
  g.lineWidth = 1;
  for (let d0 = -H * 0.55; d0 <= H * 0.55; d0 += Math.max(18, H * 0.045)) {
    const hot = Math.abs(d0) < Rc;
    g.strokeStyle = hot ? C.accent : C.t3; g.globalAlpha = hot ? 0.16 : 0.07 + 0.1 * Math.exp(-(Math.abs(d0) - Rc) / (H * 0.25));
    g.beginPath(); let pen = false;
    for (let x = -10; x <= W + 10; x += 12) { const y = at(x, d0); if (y == null) { pen = false; continue; } pen ? g.lineTo(x, cy + y) : g.moveTo(x, cy + y); pen = true; }
    g.stroke();
  }
  g.lineCap = 'round';
  for (const p of S.a) {
    const d0 = (p.y - 0.5) * H * 1.1, hot = Math.abs(d0) < Rc;
    const speed = 0.06 * p.s;
    const x = ((p.x + t * speed) % 1.2 - 0.1) * W;
    const jetPart = hot && x > xe, len = (jetPart ? 70 : 40) * p.s;
    const a1 = at(x - len, d0), a2 = at(x, d0);
    if (a1 == null || a2 == null) continue;
    const heat = jetPart ? 1 - Math.abs(d0) / Rc : 0;
    g.strokeStyle = heat > 0.55 ? C.hl : heat > 0.2 ? C.warn : Math.abs(d0) < 2.6 * R ? C.accent : C.t3;
    g.globalAlpha = (hot ? 0.7 : 0.3 + 0.5 * Math.exp(-(Math.abs(d0) - Rc) / (H * 0.3))) * (jetPart ? 1 - 0.5 * ramp(xe, W, x) : 1);
    g.lineWidth = hot ? 1.5 : 1.2;
    g.beginPath(); g.moveTo(x - len, cy + a1); g.lineTo(x, cy + a2); g.stroke();
  }
  g.globalAlpha = 1;
}

// ---- Propulsion: a turbofan in section, fan spinning; air splits into the bypass and the core, which heats
// stage by stage through the compressor, combustor and turbine and leaves as a hot jet inside a cool sheath ----
function prop(g, W, H, t, C, S) {
  const Lx = Math.min(W * 0.4, 680), R = Math.min(H * 0.2, Lx * 0.26), x0 = W * 0.78 - Lx * 0.5, cy = H * 0.48;
  const X = f => x0 + f * Lx;
  intake(g, W, H, t, C, S, { xi: X(0), xe: X(0.84), cy, R, Lx });
  const lerp = (a, b, k) => a + (b - a) * k, seg = (f, a, b) => clamp01((f - a) / (b - a));
  // radii (fractions of R) along the engine, f = 0 at the inlet lip
  const nacIn = f => f < 0.06 ? 1.04 - 0.04 * seg(f, 0, 0.06) : 1 - 0.12 * seg(f, 0.3, 0.62);
  const nacOut = f => 1.06 + 0.1 * Math.sin(Math.PI * Math.min(1, f / 0.7)) * (f < 0.62 ? 1 : 0) - 0.12 * seg(f, 0.45, 0.62);
  const cowl = f => f < 0.62 ? 0.46 + 0.05 * Math.sin(Math.PI * seg(f, 0.24, 0.62)) : lerp(0.46, 0.3, seg(f, 0.62, 0.84));
  const casing = f => f < 0.46 ? lerp(0.43, 0.32, seg(f, 0.24, 0.46)) : f < 0.58 ? 0.36 : f < 0.72 ? lerp(0.3, 0.37, seg(f, 0.58, 0.72)) : lerp(0.37, 0.25, seg(f, 0.72, 0.84));
  // the spool: spinner, compressor drum, a slim shaft through the combustor, turbine discs, tail cone
  const hub = f => f < 0.03 ? 0 : f < 0.15 ? 0.24 * Math.sqrt(seg(f, 0.03, 0.15)) : f < 0.24 ? lerp(0.24, 0.2, seg(f, 0.15, 0.24))
    : f < 0.46 ? 0.2 : f < 0.48 ? lerp(0.2, 0.07, seg(f, 0.46, 0.48)) : f < 0.57 ? 0.07 : f < 0.59 ? lerp(0.07, 0.19, seg(f, 0.57, 0.59))
    : f < 0.84 ? lerp(0.19, 0.15, seg(f, 0.59, 0.84)) : 0.15 * (1 - seg(f, 0.84, 0.95));
  const now = t; const dt = S.last == null ? 0 : Math.min(0.05, Math.max(0, now - S.last)); S.last = now;
  // exhaust: a hot core jet inside the cooler bypass sheath
  const ex = X(0.84), shim = 1 + 0.04 * Math.sin(t * 23);
  // the plume runs on to the edge of the screen, spreading as it mixes with the air around it
  const jl = Math.max(Lx * 0.7, W - ex + 20), sl = Math.max(Lx * 0.8, W - X(0.62) + 20);
  const jet = g.createLinearGradient(ex, 0, ex + jl, 0);
  jet.addColorStop(0, C.hl); jet.addColorStop(0.45, C.warn); jet.addColorStop(1, 'rgba(0,0,0,0)');
  g.globalAlpha = 0.45; g.fillStyle = jet;
  g.beginPath(); g.moveTo(ex, cy - R * 0.25); g.quadraticCurveTo(ex + jl * 0.35, cy - R * 0.3 * shim, ex + jl, cy - R * 0.55); g.lineTo(ex + jl, cy + R * 0.55); g.quadraticCurveTo(ex + jl * 0.35, cy + R * 0.3 * shim, ex, cy + R * 0.25); g.closePath(); g.fill();
  const sheath = g.createLinearGradient(X(0.62), 0, X(0.62) + sl, 0);
  sheath.addColorStop(0, C.accent); sheath.addColorStop(1, 'rgba(0,0,0,0)');
  g.globalAlpha = 0.14; g.fillStyle = sheath;
  g.beginPath(); g.moveTo(X(0.62), cy - R * nacIn(0.62)); g.quadraticCurveTo(X(0.62) + sl * 0.4, cy - R * 0.5, X(0.62) + sl, cy - R * 0.95); g.lineTo(X(0.62) + sl, cy + R * 0.95); g.quadraticCurveTo(X(0.62) + sl * 0.4, cy + R * 0.5, X(0.62), cy + R * nacIn(0.62)); g.closePath(); g.fill();
  g.globalAlpha = 1;
  // combustor glow
  const cf = 0.85 + 0.15 * Math.sin(t * 19) * Math.sin(t * 7);
  const burn = g.createRadialGradient(X(0.53), cy, 0, X(0.53), cy, R * 0.6);
  burn.addColorStop(0, C.hl); burn.addColorStop(1, 'rgba(0,0,0,0)');
  g.globalAlpha = 0.9 * cf; g.fillStyle = burn; g.fillRect(X(0.44), cy - R * 0.6, Lx * 0.2, R * 1.2); g.globalAlpha = 1;
  // solid parts, both halves: nacelle, core cowl, the spool
  const band = (f0, f1, inner, outer, sgn) => {
    g.beginPath();
    for (let k = 0; k <= 40; k++) { const f = lerp(f0, f1, k / 40); g.lineTo(X(f), cy - sgn * R * outer(f)); }
    for (let k = 40; k >= 0; k--) { const f = lerp(f0, f1, k / 40); g.lineTo(X(f), cy - sgn * R * inner(f)); }
    g.closePath(); g.fill(); g.stroke();
  };
  const metal = C.bg;   // dark fill and accent outline, like the wing section
  g.fillStyle = metal; g.strokeStyle = C.accent; g.lineWidth = 1.5; g.lineJoin = 'round';
  for (const sgn of [1, -1]) {
    band(0, 0.62, nacIn, nacOut, sgn);
    band(0.24, 0.84, casing, cowl, sgn);
  }
  g.beginPath();
  for (let k = 0; k <= 60; k++) { const f = lerp(0.03, 0.95, k / 60); g.lineTo(X(f), cy - R * hub(f)); }
  for (let k = 60; k >= 0; k--) { const f = lerp(0.03, 0.95, k / 60); g.lineTo(X(f), cy + R * hub(f)); }
  g.closePath(); g.fill(); g.stroke();
  // blade rows: compressor (cool to warm) and turbine (hot), rotors shimmering as they turn
  const rows = [...Array.from({ length: 9 }, (_, k) => [0.26 + k * 0.024, k / 8 * 0.6, k % 2 === 0]), ...Array.from({ length: 5 }, (_, k) => [0.6 + k * 0.026, 1, k % 2 === 0])];
  for (const [f, heat, rotor] of rows) {
    const x = X(f), col = heat < 0.3 ? C.accent : heat < 1 ? C.warn : C.hl;
    g.strokeStyle = col; g.lineWidth = 2.4; g.globalAlpha = rotor ? 1 : 0.55;
    g.setLineDash(rotor ? [3, 2] : []); g.lineDashOffset = rotor ? -t * 40 : 0;
    for (const sgn of [1, -1]) { g.beginPath(); g.moveTo(x, cy - sgn * R * hub(f)); g.lineTo(x, cy - sgn * R * casing(f)); g.stroke(); }
  }
  g.setLineDash([]); g.globalAlpha = 1;
  // flow: particles in the bypass and in the core, coloured by how hot the air is there
  if (!S.p) { const r = rng(17); S.p = Array.from({ length: 220 }, (_, k) => ({ f: r() * 1.5 - 0.2, q: r(), sgn: r() < 0.5 ? 1 : -1, core: k % 3 === 0, s: 0.8 + r() * 0.4 })); }
  const fEnd = Math.max(1.35, (W + 20 - x0) / Lx);   // particles leave at the edge of the screen
  const sp = (p, f) => (p.core ? (f < 0.24 ? 0.2 : f < 0.46 ? 0.13 : f < 0.58 ? 0.2 : 0.42) : 0.26) * p.s;
  g.lineCap = 'round';
  for (const p of S.p) {
    p.f += sp(p, p.f) * dt;
    if (p.f > fEnd) { p.f = -0.2; p.q = Math.random(); }
    const f = p.f;
    let lo, hi;
    if (p.core) { lo = f < 0.15 ? 0.06 : f < 0.95 ? hub(f) : 0; hi = f < 0.24 ? 0.45 : f < 0.84 ? casing(f) : 0.25 + 0.3 * seg(f, 1.1, fEnd); }
    else { lo = f < 0.24 ? 0.47 : f < 0.84 ? cowl(Math.max(f, 0.24)) + 0.02 : 0.3 - 0.06 * seg(f, 0.84, 1.35) + 0.3 * seg(f, 1.1, fEnd); hi = f < 0 ? 1 + -f * 1.2 : f < 0.62 ? nacIn(f) - 0.02 : nacIn(0.62) - 0.5 * seg(f, 0.62, 1.35) + 0.4 * seg(f, 1.1, fEnd); }
    if (hi <= lo) continue;
    const r = lerp(lo, hi, p.q), y = cy - p.sgn * R * r, x = X(f), len = sp(p, f) * Lx * 0.09;
    const heat = p.core ? (f < 0.24 ? 0 : f < 0.46 ? seg(f, 0.24, 0.46) * 0.6 : 1) : 0;
    g.strokeStyle = heat < 0.3 ? C.accent : heat < 1 ? C.warn : C.hl;
    g.globalAlpha = (0.35 + 0.5 * (p.core ? 1 : 0.6)) * (1 - 0.6 * seg(f, 1.05, fEnd)) * seg(f, -0.2, -0.05);
    g.lineWidth = p.core ? 1.6 : 1.2; g.beginPath(); g.moveTo(x - len, y); g.lineTo(x, y); g.stroke();
  }
  g.globalAlpha = 1;
  // the fan, spinning: each blade seen edge-on sweeps between the two halves
  const fx = X(0.15), N = 22, ph = t * 7;
  for (let i = 0; i < N; i++) {
    const th = ph + i * 2 * Math.PI / N, c = Math.cos(th), sn = Math.sin(th);
    const r0 = hub(0.15) * R, r1 = 0.98 * R, tw = sn * Lx * 0.022;
    g.strokeStyle = C.text; g.globalAlpha = 0.2 + 0.7 * (sn + 1) / 2; g.lineWidth = 2.6;
    g.beginPath(); g.moveTo(fx - tw * 0.4, cy - c * r0); g.lineTo(fx + tw, cy - c * r1); g.stroke();
  }
  g.globalAlpha = 1;
  // the spinner
  g.fillStyle = metal; g.strokeStyle = C.accent; g.lineWidth = 1.5;
  g.beginPath(); g.moveTo(X(0.03), cy); for (let k = 0; k <= 20; k++) { const f = lerp(0.03, 0.15, k / 20); g.lineTo(X(f), cy - R * hub(f)); } for (let k = 20; k >= 0; k--) { const f = lerp(0.03, 0.15, k / 20); g.lineTo(X(f), cy + R * hub(f)); } g.closePath(); g.fill(); g.stroke();
  // what each part is, along the bottom
  g.font = `500 ${11}px ${C.mono}`; g.textAlign = 'center'; g.textBaseline = 'top'; g.fillStyle = C.t3; g.strokeStyle = C.line; g.lineWidth = 1;
  const ly = cy + R * 1.32;
  [[0.15, 'FAN'], [0.36, 'COMPRESSOR'], [0.53, 'COMBUSTOR'], [0.65, 'TURBINE'], [0.84, 'NOZZLE']].forEach(([f, label], k) => {
    const dy = k % 2 ? 16 : 0;   // every other label a line lower, so neighbours never touch
    g.beginPath(); g.moveTo(X(f), ly - 8); g.lineTo(X(f), ly - 2 + dy); g.stroke(); g.fillText(label, X(f), ly + 2 + dy);
  });
  g.textAlign = 'start';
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
  const T = 9, kepler = M => { let E = M; for (let k = 0; k < 6; k++) E -= (E - e * Math.sin(E) - M) / (1 - e * Math.cos(E)); return E; };
  const M = (t / T % 1) * 2 * Math.PI, Ep = kepler(M) + Math.PI;   // + π: the orbit's drawing starts at periapsis
  g.strokeStyle = C.line; g.lineWidth = 1; g.setLineDash([3, 5]); g.beginPath();
  for (let k = 0; k <= 120; k++) { const [x, y] = at(k / 120 * 2 * Math.PI); k ? g.lineTo(x, y) : g.moveTo(x, y); } g.stroke(); g.setLineDash([]);
  // the trail: where the satellite was over the last 70% of an orbit, fading and thinning behind it, so it never
  // resets; spaced in time, so it stretches out where the satellite runs fast past the planet
  const N = 90, span = 0.7 * 2 * Math.PI;
  g.strokeStyle = C.accent; g.lineCap = 'round';
  let prev = at(Ep);
  for (let k = 1; k <= N; k++) {
    const q = at(kepler(M - span * k / N) + Math.PI), f = 1 - (k - 0.5) / N;
    g.globalAlpha = f ** 1.4; g.lineWidth = 0.6 + 1.8 * f;
    g.beginPath(); g.moveTo(prev[0], prev[1]); g.lineTo(q[0], q[1]); g.stroke(); prev = q;
  }
  g.globalAlpha = 1;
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
