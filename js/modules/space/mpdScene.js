// Electromagnetic thrusters, working. The coaxial Lorentz force accelerator: current flows radially from the anode
// cylinder to the cathode on axis and sets up an azimuthal magnetic field (⊙ above the axis, ⊗ below); j × B blows
// the plasma downstream and pumps it toward the axis, piling pressure on the cathode face (the parabolic profile).
// The railgun: current through an armature bridging two rails in a field B is pushed along them. The pulsed plasma
// thruster: each discharge ablates the face of a Teflon bar and the arc's j × B throws the puff out; the pulse rate
// sets the average thrust. Drag the current lead to change the current.
import { Scene } from './scene.js';
import { ramps, rgb } from '../../lib/kit.js';

export class MpdScene extends Scene {
  constructor() {
    super({ cls: 'sp-mpd' });
    this.state = { device: 'lfa', J: 20e3, Jmax: 200e3, ra: 0.05, rc: 0.01, rate: 1, Ibit: 1e-3, Imax: 0.05 };
    this.parts = []; this.acc = 0; this.arm = 0; this.pulse = 0; this.flash = 0; this.bar = 0;
    this.onJFn = null;
    this.grip({
      hit: (x, y) => this.lead && Math.abs(x - this.lead.x) < 14 && y > this.lead.y0 - 8 && y < this.lead.y1 + 8,
      drag: ({ dy }) => { const st = this.state, k = st.device === 'ppt' ? 'Ibit' : 'J', lo = k === 'J' ? 1e3 : 1e-5, hi = k === 'J' ? st.Jmax : st.Imax;
        if (this.drag.v0 === undefined) this.drag.v0 = st[k];
        const v = Math.max(lo, Math.min(hi, this.drag.v0 * Math.exp(-dy / 70))); st[k] = v; this.onJFn && this.onJFn(v, k); this.draw(); },
      title: 'Drag the current lead up to raise the current (in a pulsed thruster, the impulse per pulse), down to lower it',
    });
    this.animate(true);
  }
  onCurrent(fn) { this.onJFn = fn; }
  f() { const st = this.state; return st.device === 'ppt' ? Math.min(1, Math.sqrt(st.Ibit / st.Imax)) : Math.min(1, Math.sqrt(st.J / st.Jmax)); }   // 0..1 visual level
  set(patch = {}) { if (patch.device && patch.device !== this.state.device) { this.parts = []; this.arm = 0; this.bar = 0; } super.set(patch); }

  step(dt) {
    const st = this.state, f = this.f();
    if (st.device === 'lfa') {
      this.acc += dt * (8 + 50 * f);
      while (this.acc >= 1) { this.acc -= 1; const sg = Math.random() < 0.5 ? 1 : -1; this.parts.push({ u: 0.3 + Math.random() * 1.6, v: sg * (0.6 + Math.random() * 1.6), sp: 0 }); }
      for (const p of this.parts) { const push = (0.4 + 6 * f * f) ; p.sp = Math.min(1, push / 6.4);
        p.u += dt * push * (p.u > 3 ? 1.3 : 1); if (p.u < 3.4) p.v -= dt * Math.sign(p.v) * 1.6 * f * f * Math.min(1, Math.abs(p.v)); }
      this.parts = this.parts.filter(p => p.u < 8.5);
    } else if (st.device === 'railgun') {
      this.arm += dt * (0.3 + 3.5 * f * f) * (0.4 + this.arm * 0.6);
      if (this.arm > 7) this.arm = 0;
    } else {
      this.pulse += dt * Math.min(4, Math.max(0.25, st.rate)); this.flash = Math.max(0, this.flash - dt * 4);
      if (this.pulse >= 1) { this.pulse -= 1; this.flash = 1; this.bar = Math.min(0.6, this.bar + 0.02);
        for (let k = 0; k < 18; k++) this.parts.push({ u: 1.6 + this.bar * 0.5, v: (Math.random() - 0.5) * 1.4, vu: 2 + 5 * f * f * (0.6 + Math.random() * 0.6), vv: (Math.random() - 0.5) * 0.8, sp: f, t: 0 }); }
      for (const p of this.parts) { p.u += dt * p.vu; p.v += dt * p.vv; p.t += dt; }
      this.parts = this.parts.filter(p => p.u < 8.5);
      if (this.bar >= 0.6) this.bar = 0;
    }
  }

  paint(g, b) {
    const st = this.state;
    if (st.device === 'railgun') return this.paintRail(g, b);
    if (st.device === 'ppt') return this.paintPpt(g, b);
    const L = 8.5, R = 2.6, s = Math.min(b.w / (L + 0.6), b.h / (2 * R + 0.4)), x0 = b.x + (b.w - (L + 0.6) * s) / 2 + 0.6 * s, cy = b.y + b.h / 2;
    const X = u => x0 + u * s, Y = v => cy - v * s, f = this.f(), wall = this.col('--text-2');
    const rc = 0.45, ra = 2.2, tip = 3;
    // anode cylinder
    g.fillStyle = this.col('--surface'); g.strokeStyle = wall; g.lineWidth = 1.6;
    for (const sg of [1, -1]) { const y = Y(sg * (ra + 0.3)); g.fillRect(X(0), Math.min(y, Y(sg * ra)), 3.6 * s, 0.3 * s); g.strokeRect(X(0), Math.min(y, Y(sg * ra)), 3.6 * s, 0.3 * s); }
    this.label(g, 'Anode', X(1.8), Y(ra + 0.3) - 5, { align: 'center' });
    // cathode with a conical tip
    g.fillStyle = this.col('--text-3');
    g.beginPath(); g.moveTo(X(-0.6), Y(rc)); g.lineTo(X(tip - 0.8), Y(rc)); g.lineTo(X(tip), Y(0)); g.lineTo(X(tip - 0.8), Y(-rc)); g.lineTo(X(-0.6), Y(-rc)); g.closePath(); g.fill();
    this.label(g, 'Cathode', X(0.2), Y(0) + 5, { color: '--surface' });
    // current lead (the grip)
    this.lead = { x: X(-0.35), y0: Y(ra + 0.3), y1: Y(rc) };
    g.strokeStyle = this.col('--accent'); g.lineWidth = this.drag ? 5 : 3.5; g.beginPath(); g.moveTo(this.lead.x, this.lead.y0); g.lineTo(this.lead.x, this.lead.y1); g.stroke();
    this.label(g, `J = ${(st.J / 1e3).toFixed(1)} kA`, this.lead.x - 6, Y(ra + 0.3) - 5, { align: 'left', color: '--accent' });
    // radial current lines, anode → cathode
    const n = 3 + Math.round(9 * f);
    g.strokeStyle = this.col('--t-2'); g.lineWidth = 1.2; g.globalAlpha = 0.75;
    for (let k = 0; k < n; k++) { const u = 0.4 + (k + 0.5) / n * (tip - 0.6), rcu = u < tip - 0.8 ? rc : rc * (tip - u) / 0.8;
      for (const sg of [1, -1]) { g.beginPath(); g.moveTo(X(u), Y(sg * ra)); g.lineTo(X(u + 0.1), Y(sg * rcu)); g.stroke(); } }
    g.globalAlpha = 1;
    // azimuthal B: ⊙ above the axis, ⊗ below
    g.strokeStyle = this.col('--v-1'); g.fillStyle = this.col('--v-1'); g.lineWidth = 1.2;
    const rr = 0.13 * s;
    for (const u of [0.9, 1.9]) for (const v of [0.95, 1.6]) {
      g.beginPath(); g.arc(X(u), Y(v), rr, 0, 7); g.stroke(); g.beginPath(); g.arc(X(u), Y(v), 2, 0, 7); g.fill();
      g.beginPath(); g.arc(X(u), Y(-v), rr, 0, 7); g.stroke();
      g.beginPath(); g.moveTo(X(u) - rr * 0.7, Y(-v) - rr * 0.7); g.lineTo(X(u) + rr * 0.7, Y(-v) + rr * 0.7); g.moveTo(X(u) + rr * 0.7, Y(-v) - rr * 0.7); g.lineTo(X(u) - rr * 0.7, Y(-v) + rr * 0.7); g.stroke();
    }
    this.label(g, 'B_θ', X(1.4), Y(0.95) + 5, { align: 'center', color: '--v-1' });
    // j × B arrows: downstream (blowing) and inward (pumping), growing with J²
    const arrow = (u, v, du, dv) => { const x1 = X(u), y1 = Y(v), x2 = X(u + du), y2 = Y(v + dv), a = Math.atan2(y2 - y1, x2 - x1);
      g.beginPath(); g.moveTo(x1, y1); g.lineTo(x2, y2); g.stroke(); g.beginPath(); g.moveTo(x2, y2); g.lineTo(x2 - 7 * Math.cos(a - 0.4), y2 - 7 * Math.sin(a - 0.4)); g.lineTo(x2 - 7 * Math.cos(a + 0.4), y2 - 7 * Math.sin(a + 0.4)); g.closePath(); g.fill(); };
    g.strokeStyle = this.col('--accent'); g.fillStyle = this.col('--accent'); g.lineWidth = 2.2;
    const len = 0.25 + 1.6 * f * f;
    for (const sg of [1, -1]) { arrow(2.6, sg * 1.25, len, 0); arrow(3.4, sg * 1.3, len * 0.55, -sg * len * 0.5); }
    this.label(g, 'j × B', X(2.6 + len) + 6, Y(1.25) + 4, { color: '--accent' });
    // plasma
    for (const p of this.parts) { g.fillStyle = rgb(ramps.speed(0.4 + 0.6 * p.sp), p.u > 6.5 ? Math.max(0, 1 - (p.u - 6.5) / 2) : 1); g.beginPath(); g.arc(X(p.u), Y(p.v), 2, 0, 7); g.fill(); }
    // parabolic pressure profile on the cathode face
    g.strokeStyle = this.col('--t-3'); g.lineWidth = 2; g.beginPath();
    for (let k = 0; k <= 20; k++) { const r = -rc + 2 * rc * k / 20, dp = (1 - (r / rc) ** 2) * (0.3 + 1.4 * f * f); k ? g.lineTo(X(tip + dp), Y(r)) : g.moveTo(X(tip + dp), Y(r)); }
    g.stroke();
    this.label(g, 'pressure on the cathode tip', X(tip + 0.3), Y(-rc) + 18, { color: '--t-3' });
  }

  paintRail(g, b) {
    const f = this.f(), s = Math.min(b.w / 9, b.h / 4), x0 = b.x + (b.w - 9 * s) / 2, cy = b.y + b.h / 2, X = u => x0 + u * s, Y = v => cy - v * s;
    // B into the page everywhere
    g.strokeStyle = this.col('--v-1'); g.lineWidth = 1; const rr = 5;
    for (let u = 0.6; u < 9; u += 0.9) for (const v of [-1.6, -0.35, 0.35, 1.6]) { g.beginPath(); g.arc(X(u), Y(v), rr, 0, 7); g.stroke(); g.beginPath(); g.moveTo(X(u) - 3.5, Y(v) - 3.5); g.lineTo(X(u) + 3.5, Y(v) + 3.5); g.moveTo(X(u) + 3.5, Y(v) - 3.5); g.lineTo(X(u) - 3.5, Y(v) + 3.5); g.stroke(); }
    this.label(g, 'B into the page', X(0.5), Y(1.6) - 10, { color: '--v-1' });
    // rails
    g.fillStyle = this.col('--text-2');
    for (const v of [0.9, -0.9]) g.fillRect(X(0.5), Y(v) - 0.12 * s, 8.3 * s, 0.24 * s);
    this.label(g, 'Rails', X(8.8), Y(0.9) - 0.12 * s - 5, { align: 'right' });
    // current lead
    this.lead = { x: X(0.5), y0: Y(0.9), y1: Y(-0.9) };
    g.strokeStyle = this.col('--accent'); g.lineWidth = this.drag ? 5 : 3.5; g.beginPath(); g.moveTo(this.lead.x, this.lead.y0); g.lineTo(this.lead.x, this.lead.y1); g.stroke();
    this.label(g, `J = ${(this.state.J / 1e3).toFixed(1)} kA`, X(0.5) - 4, Y(-0.9) + 0.12 * s + 16, { align: 'left', color: '--accent' });
    // armature
    const ua = 1.4 + this.arm;
    g.fillStyle = this.col('--t-2'); g.fillRect(X(ua) - 0.15 * s, Y(0.9), 0.3 * s, 1.8 * s);
    this.label(g, 'Armature (length L)', X(ua) + 0.25 * s, Y(0.9) - 0.12 * s - 8, { align: 'left' });
    g.strokeStyle = this.col('--accent'); g.fillStyle = this.col('--accent'); g.lineWidth = 2.2;
    const len = (0.3 + 1.8 * f * f) * s, x1 = X(ua) + 0.2 * s, x2 = x1 + len;
    g.beginPath(); g.moveTo(x1, cy); g.lineTo(x2, cy); g.stroke(); g.beginPath(); g.moveTo(x2, cy); g.lineTo(x2 - 8, cy - 5); g.lineTo(x2 - 8, cy + 5); g.closePath(); g.fill();
    this.label(g, 'F = L J × B', x2 + 6, cy + 4, { color: '--accent' });
  }

  paintPpt(g, b) {
    const f = this.f(), s = Math.min(b.w / 10, b.h / 4), x0 = b.x + (b.w - 10 * s) / 2 + 1.2 * s, cy = b.y + b.h / 2, X = u => x0 + u * s, Y = v => cy - v * s;
    // electrodes
    g.fillStyle = this.col('--text-2');
    for (const v of [1, -1]) g.fillRect(X(1.4), Y(v) - 0.1 * s, 3.2 * s, 0.2 * s);
    this.label(g, 'Electrodes', X(3), Y(1) - 0.1 * s - 6, { align: 'center' });
    // Teflon bar fed by a spring
    const face = 1.4 + this.bar * 0.5;
    g.fillStyle = this.col('--text-2'); g.globalAlpha = 0.85; g.fillRect(X(-0.2), Y(0.85), (face + 0.2) * s, 1.7 * s); g.globalAlpha = 1;
    g.strokeStyle = this.col('--text-3'); g.lineWidth = 1.5; g.beginPath();
    for (let k = 0; k <= 16; k++) { const u = -0.9 + k * 0.7 / 16; g.lineTo(X(u), Y(k % 2 ? 0.25 : -0.25)); } g.stroke();
    this.label(g, 'Teflon bar', X(0.5), Y(-0.85) + 18, { align: 'center' });
    this.label(g, 'Spring', X(-0.55), Y(0.25) - 8, { align: 'center', color: '--text-3' });
    // current lead
    this.lead = { x: X(1.2), y0: Y(1.6), y1: Y(1.05) };
    g.strokeStyle = this.col('--accent'); g.lineWidth = this.drag ? 5 : 3.5; g.beginPath(); g.moveTo(this.lead.x, this.lead.y0); g.lineTo(this.lead.x, this.lead.y1); g.stroke();
    this.label(g, `impulse bit ${(this.state.Ibit * 1e3).toPrecision(3)} mN·s`, this.lead.x + 6, Y(1.6) + 4, { color: '--accent' });
    // arc on discharge
    if (this.flash > 0) { g.strokeStyle = this.col('--t-3'); g.globalAlpha = this.flash; g.lineWidth = 3; g.beginPath();
      for (let k = 0; k <= 10; k++) g.lineTo(X(face + 0.15 + (Math.random() - 0.5) * 0.12), Y(1 - 2 * k / 10)); g.stroke(); g.globalAlpha = 1; }
    for (const p of this.parts) { g.fillStyle = rgb(ramps.speed(0.4 + 0.6 * p.sp), Math.max(0, 1 - p.t / 1.5)); g.beginPath(); g.arc(X(p.u), Y(p.v), 2, 0, 7); g.fill(); }
    this.label(g, `${this.state.rate.toPrecision(2)} pulses per second`, X(6.5), Y(-1.6), { align: 'center' });
  }
}
