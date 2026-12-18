// Beamed energy and momentum, working. Beam: a Gaussian beam leaves its waist, spreads past the Rayleigh range,
// and a receiver catches part of it (the photons that land on it light up); the intensity profile across the beam at
// the receiver is drawn beside it. Drag the source aperture to change the waist and the receiver to change the
// range. Sail: sunlight strikes a sail and reflects; the thrust is along the sail's normal, shrinking as cos²θ; drag
// the sail to turn it. MagSail: solar-wind protons meet the loop's field and turn back on Larmor semicircles when
// r_L ≪ R, or pass through when the field is too weak.
import { Scene } from './scene.js';
import { spot, rayleigh } from '../../solvers/beamed.js';
import { fmt } from './common.js';

export class BeamScene extends Scene {
  constructor() {
    super({ cls: 'sp-beam' });
    this.state = { mode: 'beam', w0: 1, lambda: 1.06e-6, z: 1e6, R: 5, theta: 0, rL: 1e3, Rloop: 50e3, reflects: true, reflect: 0.9 };
    this.ph = []; this.acc = 0; this.on = {};
    this.grip({ hit: (x, y) => this.state.mode === 'beam' && this.src && Math.abs(x - this.src.x) < 12 && Math.abs(y - this.src.y) < 12,
      drag: ({ dy }) => { if (this.drag.v0 === undefined) this.drag.v0 = this.state.w0; const v = Math.max(0.01, Math.min(20, this.drag.v0 * Math.exp(-dy / 60))); this.state.w0 = v; this.on.w0?.(v); this.draw(); },
      title: 'Drag the source edge up or down to change the beam waist' });
    this.grip({ hit: (x, y) => this.state.mode === 'beam' && this.rcv && Math.abs(x - this.rcv.x) < 12 && y > this.rcv.y0 && y < this.rcv.y1,
      drag: ({ dx }) => { if (this.drag.v0 === undefined) this.drag.v0 = this.state.z; const v = Math.max(1e3, Math.min(1e10, this.drag.v0 * Math.exp(dx / 50))); this.state.z = v; this.on.z?.(v); this.draw(); },
      title: 'Drag the receiver left or right to change the range' });
    this.grip({ hit: (x, y) => this.state.mode === 'sail' && this.sc && Math.hypot(x - this.sc.x, y - this.sc.y) < this.sc.r,
      drag: ({ x, y }) => { const a = Math.atan2(-(y - this.sc.y), x - this.sc.x); let th = Math.atan(Math.tan(a)); th = Math.max(-1.45, Math.min(1.45, th)); this.state.theta = th; this.on.theta?.(th); this.draw(); },
      title: 'Drag the sail to turn it against the sunlight' });
    this.animate(true);
  }
  onChange(key, fn) { this.on[key] = fn; }
  set(patch = {}) { if (patch.mode && patch.mode !== this.state.mode) this.ph = []; super.set(patch); }

  step(dt) {
    const st = this.state;
    if (st.mode === 'beam') {
      this.acc += dt * 40;
      while (this.acc >= 1) { this.acc -= 1; let g = 0; for (let k = 0; k < 3; k++) g += Math.random(); this.ph.push({ u: 0, s: (g / 3 - 0.5) * 1.6 }); }
      for (const p of this.ph) p.u += dt * 0.35;
      this.ph = this.ph.filter(p => p.u < 1.25 && !p.dead);
    } else if (st.mode === 'sail') {
      this.acc += dt * 14;
      while (this.acc >= 1) { this.acc -= 1; this.ph.push({ x: 0, y: (Math.random() - 0.5) * 1.6, back: false, t: 0 }); }
      for (const p of this.ph) { p.t += dt; if (!p.back) p.x += dt * 1.4; else { p.x += p.vx * dt; p.y += p.vy * dt; } }
      this.ph = this.ph.filter(p => p.t < 3);
    } else {
      this.acc += dt * 16;
      while (this.acc >= 1) { this.acc -= 1; this.ph.push({ x: -1, y: (Math.random() - 0.5) * 1.7, ang: null, t: 0 }); }
      for (const p of this.ph) { p.t += dt; if (p.ang === null) p.x += dt * 0.9; else { p.ang += dt * 0.9 / Math.max(p.r, 0.05); } }
      this.ph = this.ph.filter(p => p.t < 4 && p.x < 1.2 && !(p.ang !== null && p.ang > Math.PI));
    }
  }

  paint(g, b) { const m = this.state.mode; if (m === 'sail') return this.paintSail(g, b); if (m === 'magsail') return this.paintMag(g, b); return this.paintBeam(g, b); }

  paintBeam(g, b) {
    const st = this.state, z0 = rayleigh(st), w = u => spot({ w0: st.w0, lambda: st.lambda, z: u });
    const prof = Math.min(120, b.w * 0.2), W = b.w - prof - 30, zmax = st.z * 1.2, wz = w(st.z);
    const ymax = Math.max(wz, st.R, st.w0) * 1.25, x0 = b.x + 24, cy = b.y + b.h / 2, sy = (b.h / 2 - 22) / ymax;
    const X = u => x0 + u / zmax * W, Y = v => cy - v * sy, acc = this.col('--accent');
    // envelope (1/e² radius)
    g.fillStyle = acc; g.globalAlpha = 0.08; g.beginPath();
    for (let k = 0; k <= 80; k++) { const u = zmax * k / 80; g.lineTo(X(u), Y(w(u))); }
    for (let k = 80; k >= 0; k--) { const u = zmax * k / 80; g.lineTo(X(u), Y(-w(u))); }
    g.fill(); g.globalAlpha = 1;
    g.strokeStyle = acc; g.lineWidth = 1.4; g.setLineDash([5, 4]);
    for (const sg of [1, -1]) { g.beginPath(); for (let k = 0; k <= 80; k++) { const u = zmax * k / 80; g.lineTo(X(u), Y(sg * w(u))); } g.stroke(); }
    g.setLineDash([]);
    g.strokeStyle = this.col('--line-strong'); g.beginPath(); g.moveTo(X(0), cy); g.lineTo(X(zmax), cy); g.stroke();
    // Rayleigh range
    if (z0 < zmax) { g.strokeStyle = this.col('--text-3'); g.setLineDash([2, 4]); g.beginPath(); g.moveTo(X(z0), b.y + 14); g.lineTo(X(z0), b.y + b.h - 14); g.stroke(); g.setLineDash([]);
      this.label(g, 'z₀', X(z0) + 4, b.y + 22, { color: '--text-3' }); }
    else this.label(g, `z₀ = ${(z0 / st.z).toPrecision(2)} × range: still near field`, X(zmax * 0.5), b.y + 16, { align: 'center', color: '--text-3' });
    // source aperture (waist grip)
    const hw = Math.max(4, st.w0 * sy);
    g.fillStyle = this.col('--text-2'); g.fillRect(X(0) - 8, cy - hw, 6, 2 * hw);
    this.src = { x: X(0) - 5, y: cy - hw };
    g.fillStyle = acc; g.beginPath(); g.arc(this.src.x, this.src.y, this.drag ? 6 : 4.5, 0, 7); g.fill();
    this.label(g, `waist w₀ ${fmtLen(st.w0)}`, X(0) - 6, cy + hw + 16, { align: 'left' });
    // receiver
    const hr = Math.max(3, st.R * sy), xr = X(st.z);
    this.rcv = { x: xr, y0: cy - hr - 6, y1: cy + hr + 6 };
    g.fillStyle = this.col('--text-2'); g.fillRect(xr, cy - hr, 5, 2 * hr);
    this.label(g, `receiver R ${fmtLen(st.R)}`, xr + 8, cy - hr - 6, { align: 'left' });
    this.label(g, `range ${fmtLen(st.z)}`, xr, b.y + b.h - 4, { align: 'center', color: '--text-3' });
    // photons
    for (const p of this.ph) {
      const u = p.u * zmax / 1.2, v = p.s * w(u) / 0.8;
      if (u > st.z && !p.checked) { p.checked = true; p.hit = Math.abs(p.s * wz / 0.8) <= st.R; if (p.hit) p.dead = true; }
      g.fillStyle = p.hit ? this.col('--t-3') : acc; g.beginPath(); g.arc(X(u), Y(v), 1.8, 0, 7); g.fill();
    }
    g.fillStyle = this.col('--t-3'); g.globalAlpha = 0.35; g.fillRect(xr - 3, cy - hr, 3, 2 * hr); g.globalAlpha = 1;
    // intensity profile across the beam at the receiver
    const px = b.x + b.w - prof, pw = prof - 8;
    g.strokeStyle = this.col('--line'); g.beginPath(); g.moveTo(px, b.y + 14); g.lineTo(px, b.y + b.h - 14); g.stroke();
    g.fillStyle = acc; g.globalAlpha = 0.25; g.beginPath(); g.moveTo(px, Y(ymax));
    for (let k = 0; k <= 60; k++) { const r = -ymax + 2 * ymax * k / 60; g.lineTo(px + pw * Math.exp(-2 * r * r / (wz * wz)), Y(r)); }
    g.lineTo(px, Y(-ymax)); g.fill(); g.globalAlpha = 1;
    g.strokeStyle = this.col('--t-3'); g.lineWidth = 1.4;
    for (const sg of [1, -1]) { g.beginPath(); g.moveTo(px - 4, Y(sg * st.R)); g.lineTo(px + pw, Y(sg * st.R)); g.stroke(); }
    this.label(g, 'I(r) at receiver', px + pw / 2, b.y + 14, { align: 'center' });
  }

  paintSail(g, b) {
    const st = this.state, s = Math.min(b.w / 6, b.h / 2.4), cy = b.y + b.h / 2, x0 = b.x + 20, X = u => x0 + u * s, Y = v => cy - v * s;
    // the Sun
    const grd = g.createRadialGradient(X(0), cy, 2, X(0), cy, 0.7 * s);
    grd.addColorStop(0, this.col('--t-3')); grd.addColorStop(1, 'transparent');
    g.fillStyle = grd; g.beginPath(); g.arc(X(0), cy, 0.7 * s, 0, 7); g.fill();
    this.label(g, 'Sun', X(0.1), cy + 0.5 * s + 14);
    const sx = X(3.4), th = st.theta, nx = Math.cos(th), ny = Math.sin(th), half = 0.9;
    this.sc = { x: sx, y: cy, r: half * s };
    // photons: in along +x, reflect off the sail plane
    for (const p of this.ph) {
      if (!p.back) { const xs = 3.4 - p.y * Math.tan(th); if (Math.abs(p.y) < half * Math.cos(th) && p.x >= xs) { p.back = Math.random() < st.reflect; p.x = xs;
          const d = { x: 1, y: 0 }, dot = d.x * nx + d.y * ny; p.vx = 1.4 * (d.x - 2 * dot * nx); p.vy = 1.4 * (d.y - 2 * dot * ny); if (!p.back) p.t = 99; } }
      g.fillStyle = p.back ? this.col('--t-2') : this.col('--t-3'); g.beginPath(); g.arc(X(p.x), Y(p.y), 1.8, 0, 7); g.fill();
    }
    // sail
    g.strokeStyle = this.col('--text'); g.lineWidth = this.drag ? 5 : 3.5; g.beginPath();
    g.moveTo(sx - ny * half * s, cy - nx * half * s); g.lineTo(sx + ny * half * s, cy + nx * half * s); g.stroke();
    // thrust along the normal, ∝ cos²θ
    const L = (0.3 + 1.2 * Math.cos(th) ** 2) * s;
    g.strokeStyle = this.col('--accent'); g.fillStyle = this.col('--accent'); g.lineWidth = 2.4;
    const x2 = sx + nx * L, y2 = cy - ny * L, a = Math.atan2(y2 - cy, x2 - sx);
    g.beginPath(); g.moveTo(sx, cy); g.lineTo(x2, y2); g.stroke();
    g.beginPath(); g.moveTo(x2, y2); g.lineTo(x2 - 9 * Math.cos(a - 0.4), y2 - 9 * Math.sin(a - 0.4)); g.lineTo(x2 - 9 * Math.cos(a + 0.4), y2 - 9 * Math.sin(a + 0.4)); g.closePath(); g.fill();
    this.label(g, 'thrust ∝ cos²θ', Math.min(x2 + 8, b.x + b.w - 100), y2 - 10, { color: '--accent' });
    this.label(g, `Sail, θ = ${(th * 180 / Math.PI).toFixed(0)}°`, sx, cy - half * s - 10, { align: 'center' });
  }

  paintMag(g, b) {
    const st = this.state, s = Math.min(b.w / 5.5, b.h / 2.3), cy = b.y + b.h / 2, cx = b.x + b.w * 0.62, X = u => cx + u * s, Y = v => cy - v * s;
    // the loop seen edge-on, and its field region
    g.strokeStyle = this.col('--v-1'); g.globalAlpha = 0.3; g.lineWidth = 1;
    for (const k of [0.55, 0.8, 1.05]) { g.beginPath(); g.ellipse(cx, cy, k * s, k * 0.95 * s, 0, 0, 7); g.stroke(); }
    g.globalAlpha = 1; g.strokeStyle = this.col('--text'); g.lineWidth = 3; g.beginPath(); g.ellipse(cx, cy, 0.12 * s, 0.85 * s, 0, 0, 7); g.stroke();
    this.label(g, `Superconducting loop, R = ${fmtLen(st.Rloop)}`, cx, cy + 0.85 * s + 18, { align: 'center' });
    this.label(g, 'Solar wind', b.x + 10, b.y + 18, { color: '--text-3' });
    const edge = -1.05, rd = Math.max(0.04, Math.min(0.5, st.rL / st.Rloop * 1.2));
    for (const p of this.ph) {
      if (p.ang === null && st.reflects && p.x >= edge - (1 - Math.min(1, Math.abs(p.y))) * 0.2) { p.ang = 0; p.r = rd; p.cx = p.x; p.cy = p.y + rd * Math.sign(p.y || 1); }
      let x = p.x, y = p.y;
      if (p.ang !== null) { const sg = Math.sign(p.y || 1); x = p.cx + p.r * Math.sin(p.ang); y = p.cy - sg * p.r * Math.cos(p.ang); }
      else if (!st.reflects && p.x > edge) y = p.y * (1 + 0.05 * Math.sin((p.x - edge) * 3));
      g.fillStyle = p.ang !== null ? this.col('--t-2') : this.col('--t-3');
      g.beginPath(); g.arc(X(x - 0.0), Y(y), 2, 0, 7); g.fill();
    }
    this.label(g, st.reflects ? `protons reflect: r_L = ${fmtLen(st.rL)} ≪ R` : `protons pass: r_L = ${fmtLen(st.rL)} is not ≪ R`, b.x + 10, b.y + b.h - 6, { color: st.reflects ? '--accent' : '--hl' });
  }
}

function fmtLen(m) { return m >= 1e3 ? fmt(m, 'm') : m >= 1 ? m.toPrecision(3) + ' m' : m >= 1e-2 ? (m * 100).toPrecision(3) + ' cm' : (m * 1e3).toPrecision(3) + ' mm'; }
