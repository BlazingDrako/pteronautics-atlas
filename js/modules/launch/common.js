// Shared pieces for the Launch & Reentry tabs: a to-scale (or height-exaggerated) side view of a trajectory over the
// curved planet, a play/pause animation loop, a Δv waterfall and small formatters.
import { h, cssVar, icon } from '../../lib/ui.js';

export const km = v => (v / 1000).toFixed(v < 1e4 ? 2 : v < 1e5 ? 1 : 0);
export const fmtT = s => !isFinite(s) ? '—' : s < 100 ? s.toFixed(1) + ' s' : s < 3600 ? `${Math.floor(s / 60)} min ${String(Math.round(s % 60)).padStart(2, '0')} s` : (s / 3600).toFixed(2) + ' h';
export const Wcm2 = q => (q / 1e4).toFixed(q < 1e5 ? 1 : 0) + ' W/cm²';

// index of the last sample at or before time t (arrays sorted)
export function idxAt(ts, t) {
  let lo = 0, hi = ts.length - 1;
  if (t <= ts[0]) return 0;
  if (t >= ts[hi]) return hi;
  while (hi - lo > 1) { const m = (lo + hi) >> 1; if (ts[m] <= t) lo = m; else hi = m; }
  return lo;
}

// Side view of a trajectory over the planet. s: ground range (m), hgt: height (m), both arrays; R planet radius.
// opts: exag (height exaggeration), atm (top of the drawn atmosphere, m), color(i) per-point color, cursor index,
// marks [{i, label}], glyph(g, x, y, angle) drawn at the cursor, fixed: keep the frame from the whole path.
export function drawArc(g, W, H, { s, hgt, R, exag = 1, atm = 100e3, color, cursor = s.length - 1, marks = [], glyph, ground = '--border', label }) {
  const c = n => cssVar(n);
  if (exag === 'flat') return drawFlat(g, W, H, { s, hgt, atm, color, cursor, marks, glyph, label });
  const P = i => { const th = s[i] / R, r = R + hgt[i] * exag; return [r * Math.sin(th), r * Math.cos(th) - R]; };
  // frame: the whole path and the ground under it
  let x0 = Infinity, x1 = -Infinity, y0 = Infinity, y1 = -Infinity;
  const th0 = Math.min(0, ...s.map(v => v / R)), th1 = Math.max(...s.map(v => v / R));
  for (let i = 0; i < s.length; i += Math.max(1, Math.floor(s.length / 400))) { const [x, y] = P(i); x0 = Math.min(x0, x); x1 = Math.max(x1, x); y0 = Math.min(y0, y); y1 = Math.max(y1, y); }
  const [xe, ye] = P(s.length - 1); x0 = Math.min(x0, xe); x1 = Math.max(x1, xe); y1 = Math.max(y1, ye);
  for (const th of [th0, th1, (th0 + th1) / 2]) { const x = R * Math.sin(th), y = R * Math.cos(th) - R; x0 = Math.min(x0, x); x1 = Math.max(x1, x); y0 = Math.min(y0, y); }
  y1 = Math.max(y1, atm * exag * 1.05);
  const span = Math.max(x1 - x0, 1), padX = span * 0.06 + 1, padY = Math.max((y1 - y0) * 0.12, span * 0.02);
  x0 -= padX; x1 += padX; y0 -= padY; y1 += padY;
  const sc = Math.min((W - 20) / (x1 - x0), (H - 20) / (y1 - y0));
  const ox = (W - (x1 - x0) * sc) / 2 - x0 * sc, oy = (H + (y1 - y0) * sc) / 2 + y0 * sc;
  const X = x => ox + x * sc, Y = y => oy - y * sc;
  // a path that wraps far around the planet: draw the whole planet as a disc with its atmosphere as a ring
  if (th1 - th0 > 1.2) {
    const cx = X(0), cy = Y(-R), rr = R * sc, ra = (R + atm * exag) * sc;
    const rg = g.createRadialGradient(cx, cy, rr, cx, cy, Math.max(ra, rr + 2));
    rg.addColorStop(0, c('--accent-soft')); rg.addColorStop(1, 'rgba(0,0,0,0)');
    g.fillStyle = rg; g.beginPath(); g.arc(cx, cy, Math.max(ra, rr + 2), 0, 2 * Math.PI); g.fill();
    g.fillStyle = c('--bg-sunk'); g.strokeStyle = c('--border-strong'); g.lineWidth = 1.2; g.beginPath(); g.arc(cx, cy, rr, 0, 2 * Math.PI); g.fill(); g.stroke();
    g.setLineDash([3, 4]); g.strokeStyle = c('--text-3'); g.lineWidth = 0.8; g.beginPath(); g.arc(cx, cy, ra, 0, 2 * Math.PI); g.stroke(); g.setLineDash([]);
  } else {
  const tA = th0 - 0.4 * (th1 - th0 + 0.01), tB = th1 + 0.4 * (th1 - th0 + 0.01), n = 160;
  const arc = (rr, a, b) => { const pts = []; for (let k = 0; k <= n; k++) { const th = a + (b - a) * k / n; pts.push([X(rr * Math.sin(th)), Y(rr * Math.cos(th) - R)]); } return pts; };
  const top = arc(R + atm * exag, tA, tB), surf = arc(R, tA, tB);
  const grad = g.createLinearGradient(0, Y(0), 0, Y(atm * exag));
  grad.addColorStop(0, c('--accent-soft')); grad.addColorStop(1, 'rgba(0,0,0,0)');
  g.fillStyle = grad; g.beginPath(); top.forEach(([x, y], k) => k ? g.lineTo(x, y) : g.moveTo(x, y)); for (let k = surf.length - 1; k >= 0; k--) g.lineTo(...surf[k]); g.closePath(); g.fill();
  g.fillStyle = c('--bg-sunk'); g.strokeStyle = c('--border-strong'); g.lineWidth = 1.2;
  g.beginPath(); surf.forEach(([x, y], k) => k ? g.lineTo(x, y) : g.moveTo(x, y)); g.lineTo(W + 50, H + 50); g.lineTo(-50, H + 50); g.closePath(); g.fill();
  g.beginPath(); surf.forEach(([x, y], k) => k ? g.lineTo(x, y) : g.moveTo(x, y)); g.stroke();
  g.setLineDash([3, 4]); g.strokeStyle = c('--text-3'); g.lineWidth = 0.8; g.beginPath(); top.forEach(([x, y], k) => k ? g.lineTo(x, y) : g.moveTo(x, y)); g.stroke(); g.setLineDash([]);
  g.fillStyle = c('--text-3'); g.font = '10.5px ' + c('--font'); g.textAlign = 'left'; g.textBaseline = 'bottom';
  const [lx, ly] = top[Math.round(n * 0.1)];
  g.fillText(label || `${(atm / 1000).toFixed(0)} km`, Math.max(4, lx), Math.max(12, ly - 2));
  }
  // path: drawn faint in full, solid up to the cursor
  const pts = s.map((_, i) => P(i).map((v, k) => (k ? Y(v) : X(v))));
  g.lineWidth = 1.2; g.strokeStyle = c('--text-3'); g.globalAlpha = 0.45; g.beginPath(); pts.forEach(([x, y], k) => k ? g.lineTo(x, y) : g.moveTo(x, y)); g.stroke(); g.globalAlpha = 1;
  g.lineWidth = 2.4;
  let prev = null;
  for (let i = 1; i <= cursor; i++) {
    const col = color ? color(i) : c('--hl');
    if (col !== prev) { if (prev) g.stroke(); g.strokeStyle = col; g.beginPath(); g.moveTo(...pts[i - 1]); prev = col; }
    g.lineTo(...pts[i]);
  }
  if (prev) g.stroke();
  // event marks
  g.font = '10px ' + c('--font'); g.textBaseline = 'middle';
  for (const m of marks) {
    if (m.i > cursor) continue;
    const [x, y] = pts[m.i]; g.fillStyle = c('--text-2'); g.beginPath(); g.arc(x, y, 2.6, 0, 2 * Math.PI); g.fill();
  }
  if (glyph && pts[cursor]) {
    const i = cursor, j = Math.min(s.length - 1, i + 1), k = Math.max(0, i - 1);
    const ang = Math.atan2(pts[j][1] - pts[k][1], pts[j][0] - pts[k][0]);
    glyph(g, pts[i][0], pts[i][1], isFinite(ang) ? ang : -Math.PI / 2);
  }
  return { X, Y, sc };
}

// Play/pause loop: calls tick(dt) every frame while playing and visible
export function player(button, { label = 'Play', onToggle } = {}) {
  let playing = true, visible = false, raf = null, last = 0, tick = () => {};
  const paint = () => button.replaceChildren(icon(playing ? 'pause' : 'play', 14), playing ? ' Pause' : ' ' + label);
  const loop = () => {
    cancelAnimationFrame(raf); last = 0;
    const step = t => { if (!playing || !visible) return; const dt = last ? Math.min(0.05, (t - last) / 1000) : 0; last = t; tick(dt); raf = requestAnimationFrame(step); };
    raf = requestAnimationFrame(step);
  };
  button.addEventListener('click', () => { playing = !playing; paint(); onToggle && onToggle(playing); if (playing) loop(); });
  paint();
  return {
    onTick(fn) { tick = fn; },
    get playing() { return playing; },
    set playing(v) { playing = v; paint(); if (v) loop(); },
    show() { visible = true; if (playing) loop(); },
    hide() { visible = false; cancelAnimationFrame(raf); },
  };
}

// A timeline under a flight picture: a track you drag (or click, or step with the arrow keys) to scrub through the
// flight, with a tick at each event. Dragging pauses the player; Play carries on from where you let go.
//   const tl = timeline({ onScrub: f => { frac = f; draw(); } });   tl.set(frac) in draw(); tl.setEvents([{ f, label }])
export function timeline({ onScrub, label = 'Flight time' }) {
  const fill = h('div', { class: 'lr-tl-fill' }), head = h('div', { class: 'lr-tl-head' }), marks = h('div', { class: 'lr-tl-marks' });
  const el = h('div', { class: 'lr-tl', role: 'slider', tabindex: '0', 'aria-label': label, 'aria-valuemin': '0', 'aria-valuemax': '100', title: 'Drag to scrub through the flight' },
    h('div', { class: 'lr-tl-track' }, fill, marks, head));
  let f = 0, drag = false;
  const show = () => { const p = (f * 100).toFixed(2) + '%'; fill.style.width = p; head.style.left = p; el.setAttribute('aria-valuenow', String(Math.round(f * 100))); };
  const at = e => { const r = el.getBoundingClientRect(); return Math.min(1, Math.max(0, (e.clientX - r.left) / r.width)); };
  const go = x => { f = x; show(); onScrub(f); };
  el.addEventListener('pointerdown', e => { drag = true; try { el.setPointerCapture(e.pointerId); } catch { } el.classList.add('on'); go(at(e)); e.preventDefault(); });
  el.addEventListener('pointermove', e => { if (drag) go(at(e)); });
  const end = () => { drag = false; el.classList.remove('on'); };
  el.addEventListener('pointerup', end); el.addEventListener('pointercancel', end);
  el.addEventListener('keydown', e => {
    const d = { ArrowRight: 0.01, ArrowLeft: -0.01, PageUp: 0.1, PageDown: -0.1, Home: -1, End: 1 }[e.key];
    if (d === undefined) return;
    e.preventDefault(); go(Math.min(1, Math.max(0, f + d)));
  });
  show();
  return {
    el,
    set(x) { if (!drag) { f = Math.min(1, Math.max(0, x)); show(); } },
    setEvents(list) { marks.replaceChildren(...list.filter(m => m.f >= 0 && m.f <= 1).map(m => h('span', { style: { left: (m.f * 100).toFixed(2) + '%' }, title: m.label }))); },
  };
}

// Waterfall of a Δv budget: rows {label, v (m/s, signed), kind: 'total'|'loss'|'gain'|'result', tip}
export function waterfall(el, rows, scale) {
  const max = scale || Math.max(...rows.map(r => Math.abs(r.v)));
  el.replaceChildren(...rows.map(r => {
    const col = r.kind === 'loss' ? 'var(--bad)' : r.kind === 'gain' ? 'var(--good)' : r.kind === 'result' ? 'var(--hl)' : 'var(--upper)';
    const w = Math.max(0.4, Math.abs(r.v) / max * 100);
    return h('div', { class: 'lr-wf-row' },
      h('div', { class: 'lr-wf-head' }, h('span', { class: 'lr-wf-label', title: r.label }, r.label), h('span', { class: 'lr-wf-val' }, (r.kind === 'loss' ? '−' : r.kind === 'gain' ? '+' : '') + (Math.abs(r.v) / 1000).toFixed(3) + ' km/s')),
      h('div', { class: 'lr-wf-track' }, h('div', { class: 'lr-wf-bar', style: { width: w.toFixed(2) + '%', background: col } })));
  }));
}

// Unrolled view: ground range across, height up, the height scale stretched to fill the frame
export function drawFlat(g, W, H, { s, hgt, atm, color, cursor, marks = [], glyph, label }) {
  const c = n => cssVar(n);
  const xMax = Math.max(...s, 1), yMax = Math.max(atm, ...hgt) * 1.08;
  const L = 12, Rr = W - 12, T = 22, B = H - 26;
  const X = x => L + (Rr - L) * x / xMax, Y = y => B - (B - T) * y / yMax;
  const ex = ((B - T) / yMax) / ((Rr - L) / xMax);
  const grad = g.createLinearGradient(0, Y(0), 0, Y(atm));
  grad.addColorStop(0, c('--accent-soft')); grad.addColorStop(1, 'rgba(0,0,0,0)');
  g.fillStyle = grad; g.fillRect(L, Y(atm), Rr - L, Y(0) - Y(atm));
  g.fillStyle = c('--bg-sunk'); g.fillRect(0, B, W, H - B); g.strokeStyle = c('--border-strong'); g.lineWidth = 1.2; g.beginPath(); g.moveTo(0, B); g.lineTo(W, B); g.stroke();
  g.setLineDash([3, 4]); g.strokeStyle = c('--text-3'); g.lineWidth = 0.8; g.beginPath(); g.moveTo(L, Y(atm)); g.lineTo(Rr, Y(atm)); g.stroke(); g.setLineDash([]);
  g.fillStyle = c('--text-3'); g.font = '10.5px ' + c('--font'); g.textAlign = 'left'; g.textBaseline = 'bottom';
  g.fillText(label || `${(atm / 1000).toFixed(0)} km`, L + 2, Y(atm) - 2);
  g.textAlign = 'right'; g.textBaseline = 'top';
  g.fillText(`${(xMax / 1000).toFixed(0)} km of ground range · heights stretched ×${ex.toFixed(0)}`, Rr, B + 6);
  const pts = s.map((v, i) => [X(v), Y(hgt[i])]);
  g.lineWidth = 1.2; g.strokeStyle = c('--text-3'); g.globalAlpha = 0.45; g.beginPath(); pts.forEach(([x, y], k) => k ? g.lineTo(x, y) : g.moveTo(x, y)); g.stroke(); g.globalAlpha = 1;
  g.lineWidth = 2.4; let prev = null;
  for (let i = 1; i <= cursor; i++) { const col = color ? color(i) : c('--hl'); if (col !== prev) { if (prev) g.stroke(); g.strokeStyle = col; g.beginPath(); g.moveTo(...pts[i - 1]); prev = col; } g.lineTo(...pts[i]); }
  if (prev) g.stroke();
  for (const m of marks) { if (m.i > cursor) continue; const [x, y] = pts[m.i]; g.fillStyle = c('--text-2'); g.beginPath(); g.arc(x, y, 2.6, 0, 2 * Math.PI); g.fill(); }
  if (glyph && pts[cursor]) {
    // direction of travel in true (unstretched) proportions, so the vehicle is not drawn nose-down
    const i = cursor, j = Math.min(s.length - 1, i + 1), k = Math.max(0, i - 1);
    const ang = Math.atan2(-(hgt[j] - hgt[k]), s[j] - s[k]);
    glyph(g, pts[i][0], pts[i][1], isFinite(ang) ? ang : 0);
  }
  return { X, Y };
}
