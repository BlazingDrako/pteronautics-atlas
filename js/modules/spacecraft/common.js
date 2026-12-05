// Shared pieces for the Spacecraft Systems tabs: a small 3-D view of a box-shaped spacecraft (drag to turn the camera)
// with its body axes, angular momentum and a trail, plus re-exports of the shared helpers.
import { h, cssVar, hexToRgb } from '../../lib/ui.js';
import * as X from '../../solvers/spacecraft.js';
export { player, idxAt, fmtT } from '../launch/common.js';

const rgbOf = v => { const s = cssVar(v); if (s.startsWith('#')) return hexToRgb(s); const m = s.match(/\d+(\.\d+)?/g); return m ? m.slice(0, 3).map(Number) : [128, 128, 128]; };
// box half-sizes that have the given principal inertias (up to scale)
export function boxFromInertia(I) {
  const [a, b, c] = I, raw = [(b + c - a) / 2, (a + c - b) / 2, (a + b - c) / 2], top = Math.max(...raw);
  const s = raw.map(v => Math.sqrt(Math.max(top * 0.01, v))), m = Math.max(...s);
  return s.map(v => v / m);
}

export class AttitudeView {
  constructor({ height = '320px' } = {}) {
    this.el = h('div', { class: 'cf-chart', style: { height, position: 'relative' } });
    this.cv = h('canvas'); this.el.append(this.cv);
    this.g = this.cv.getContext('2d');
    this.cam = { az: -0.75, el: 0.42 };
    this.data = null;
    let drag = null;
    this.cv.style.cursor = 'grab'; this.cv.style.touchAction = 'none';
    this.cv.addEventListener('pointerdown', e => { drag = { x: e.clientX, y: e.clientY, az: this.cam.az, el: this.cam.el }; this.cv.setPointerCapture(e.pointerId); this.cv.style.cursor = 'grabbing'; });
    this.cv.addEventListener('pointermove', e => { if (!drag) return; this.cam.az = drag.az - (e.clientX - drag.x) * 0.008; this.cam.el = Math.max(-1.5, Math.min(1.5, drag.el + (e.clientY - drag.y) * 0.008)); this.draw(); });
    const up = () => { drag = null; this.cv.style.cursor = 'grab'; };
    this.cv.addEventListener('pointerup', up); this.cv.addEventListener('pointercancel', up);
    this.ro = new ResizeObserver(() => this.draw()); this.ro.observe(this.el);
    // a scene: shown full screen by the deck, which says what floats over it (js/lib/deck.js)
    this.el.dataset.fill = ''; this.el.__setInsets = ins => { this.ins = ins; this.draw(); };
    this.onTheme = () => this.draw(); addEventListener('themechange', this.onTheme);
  }
  // data: { q, size [hx,hy,hz], H (inertial vector, any scale), trail [[x,y,z]...] inertial unit points, ghost q, labels }
  set(d) { this.data = d; this.draw(); }
  destroy() { this.ro.disconnect(); removeEventListener('themechange', this.onTheme); }
  draw() {
    const d = this.data; if (!d) return;
    const dpr = Math.min(devicePixelRatio || 1, 2), W = this.el.clientWidth, H = this.el.clientHeight;
    if (!W || !H) return;
    if (this.cv.width !== Math.round(W * dpr) || this.cv.height !== Math.round(H * dpr)) { this.cv.width = Math.round(W * dpr); this.cv.height = Math.round(H * dpr); }
    const g = this.g; g.setTransform(dpr, 0, 0, dpr, 0, 0); g.clearRect(0, 0, W, H);
    const c = n => cssVar(n);
    const { az, el } = this.cam, ca = Math.cos(az), sa = Math.sin(az), ce = Math.cos(el), se = Math.sin(el);
    const I = this.ins || {}, Wf = Math.max(120, W - (I.l || 0) - (I.r || 0)), Hf = Math.max(100, H - (I.t || 0) - (I.b || 0));
    const S = Math.min(Wf, Hf) * 0.27, cx = (I.l || 0) + Wf / 2, cy = (I.t || 0) + Hf / 2 + 6;
    // world (z up) → camera: turn about z by az, tilt by el; screen x right, y down, depth toward the viewer
    const P = v => { const x1 = ca * v[0] - sa * v[1], y1 = sa * v[0] + ca * v[1], z1 = v[2]; const y2 = ce * y1 - se * z1, z2 = se * y1 + ce * z1; return [cx + S * x1, cy - S * z2, -y2]; };
    const arrow = (v, col, lab, w = 2) => {
      const a = P([0, 0, 0]), b = P(v); g.strokeStyle = col; g.fillStyle = col; g.lineWidth = w;
      g.beginPath(); g.moveTo(a[0], a[1]); g.lineTo(b[0], b[1]); g.stroke();
      const ang = Math.atan2(b[1] - a[1], b[0] - a[0]); g.beginPath(); g.moveTo(b[0], b[1]); g.lineTo(b[0] - 8 * Math.cos(ang - 0.4), b[1] - 8 * Math.sin(ang - 0.4)); g.lineTo(b[0] - 8 * Math.cos(ang + 0.4), b[1] - 8 * Math.sin(ang + 0.4)); g.fill();
      if (lab) { g.font = '11px ' + c('--font'); g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(lab, b[0] + 12 * Math.cos(ang), b[1] + 12 * Math.sin(ang)); }
    };
    // inertial reference axes, faint
    g.globalAlpha = 0.35; for (const [v, l] of [[[1.6, 0, 0], 'X'], [[0, 1.6, 0], 'Y'], [[0, 0, 1.6], 'Z']]) arrow(v, c('--text-3'), l, 1); g.globalAlpha = 1;
    // trail of the tracked body axis
    if (d.trail && d.trail.length > 1) {
      g.strokeStyle = c('--warn'); g.lineWidth = 1.2; g.globalAlpha = 0.7; g.beginPath();
      d.trail.forEach((p, i) => { const s = P(p.map(v => v * 1.45)); i ? g.lineTo(s[0], s[1]) : g.moveTo(s[0], s[1]); }); g.stroke(); g.globalAlpha = 1;
    }
    const box = (q, size, ghost) => {
      const [hx, hy, hz] = size, V = [];
      for (const sx of [-1, 1]) for (const sy of [-1, 1]) for (const sz of [-1, 1]) V.push(X.qrot(q, [sx * hx, sy * hy, sz * hz]));
      const F = [[0, 1, 3, 2, [-1, 0, 0]], [4, 5, 7, 6, [1, 0, 0]], [0, 1, 5, 4, [0, -1, 0]], [2, 3, 7, 6, [0, 1, 0]], [0, 2, 6, 4, [0, 0, -1]], [1, 3, 7, 5, [0, 0, 1]]];
      const PV = V.map(P), base = rgbOf('--accent');
      const faces = F.map(f => ({ f, z: (PV[f[0]][2] + PV[f[1]][2] + PV[f[2]][2] + PV[f[3]][2]) / 4, n: X.qrot(q, f[4]) })).sort((a, b) => a.z - b.z);
      for (const { f, n } of faces) {
        const lit = 0.35 + 0.65 * Math.max(0, n[0] * 0.3 + n[1] * -0.5 + n[2] * 0.8);
        g.beginPath(); for (let k = 0; k < 4; k++) { const p = PV[f[k]]; k ? g.lineTo(p[0], p[1]) : g.moveTo(p[0], p[1]); } g.closePath();
        if (ghost) { g.setLineDash([4, 4]); g.strokeStyle = c('--text-3'); g.lineWidth = 1; g.stroke(); g.setLineDash([]); }
        else { g.fillStyle = `rgba(${base.map(v => Math.round(v * lit)).join(',')},0.92)`; g.fill(); g.strokeStyle = c('--border-strong'); g.lineWidth = 1; g.stroke(); }
      }
    };
    if (d.ghost) box(d.ghost, d.size, true);
    box(d.q, d.size, false);
    // body axes
    const ax = [['--hl', 'x'], ['--good', 'y'], ['--upper', 'z']];
    ax.forEach(([col, lab], k) => { const b = [0, 0, 0]; b[k] = 1.3 * Math.max(0.6, d.size[k] + 0.3); arrow(X.qrot(d.q, b), c(col), lab); });
    if (d.H && X.norm(d.H) > 0) { const hn = X.norm(d.H); arrow(d.H.map(v => v / hn * 1.6), c('--warn'), 'H', 2.4); }
    g.fillStyle = c('--text-3'); g.font = '10.5px ' + c('--font'); g.textAlign = 'left'; g.textBaseline = 'bottom';
    g.fillText(d.caption || 'drag to turn', 8, H - 6);
  }
}
