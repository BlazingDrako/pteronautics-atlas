// A gridded ion engine in section, working. Electrons from the hollow cathode spiral in the discharge chamber,
// held by the ring magnets, and now and then ionize a neutral atom (a flash, and an ion appears). Ions drift to
// the screen grid and are pulled through its apertures by the accel grid, speeding up across the gap (coloured on
// the speed ramp by the local potential from the Child–Langmuir profile); the neutralizer outside adds electrons
// to the beam so the spacecraft does not charge up. Beam density follows the beam current. When the thrust asked
// for exceeds the space-charge limit, ions crowd at the screen grid and only part of them get through. Drag the
// accel grid to change the gap.
import { Scene } from './scene.js';
import { ramps, rgb } from '../../lib/kit.js';
import { clPotential } from '../../solvers/electric.js';

const HOLES = [-1.5, -0.9, -0.3, 0.3, 0.9, 1.5];

export class IonScene extends Scene {
  constructor() {
    super({ cls: 'sp-ion' });
    this.state = { Jb: 1.8, ui: 40000, Vb: 1100, Va: 180, xa: 0.6e-3, limited: false, pass: 1 };
    this.el_ = Array.from({ length: 7 }, () => ({ gx: 1 + Math.random() * 4, gy: (Math.random() - 0.5) * 3, a: Math.random() * 6.28 }));
    this.ions = []; this.flashes = []; this.neut = []; this.crowd = []; this.acc = 0;
    this.onGapFn = null;
    this.grip({
      hit: (x, y) => this.accX !== undefined && Math.abs(x - this.accX) < 10 && y > this.gy0 && y < this.gy1,
      drag: ({ dx }) => { if (this.drag.xa0 === undefined) this.drag.xa0 = this.state.xa;
        const v = Math.max(0.2e-3, Math.min(5e-3, this.drag.xa0 * Math.exp(dx / 60))); this.state.xa = v; this.onGapFn && this.onGapFn(v); this.draw(); },
      title: 'Drag the accel grid to widen or narrow the grid gap',
    });
    this.animate(true);
  }
  onGap(fn) { this.onGapFn = fn; }

  gapU() { return 0.18 + Math.min(1.2, this.state.xa / 1e-3 * 0.32); }   // drawn gap width (not to scale)

  step(dt) {
    const st = this.state, g1 = 6, g2 = 6 + this.gapU();
    // chamber electrons: fast gyration about a slowly wandering guiding centre
    for (const e of this.el_) {
      e.a += dt * 22; e.gx += (Math.random() - 0.5) * dt * 2; e.gy += (Math.random() - 0.5) * dt * 2;
      e.gx = Math.min(5.5, Math.max(0.9, e.gx)); e.gy = Math.min(1.6, Math.max(-1.6, e.gy));
    }
    // ionization at the beam-current rate
    this.acc += dt * Math.min(60, Math.max(3, st.Jb * 18));
    while (this.acc >= 1) {
      this.acc -= 1;
      const e = this.el_[Math.floor(Math.random() * this.el_.length)];
      const x = e.gx + 0.12 * Math.cos(e.a), y = e.gy + 0.12 * Math.sin(e.a);
      this.flashes.push({ x, y, t: 0 });
      this.ions.push({ x, y, vx: 1.4 + Math.random() * 0.8, vy: (Math.random() - 0.5) * 0.2, stage: 0, go: Math.random() < st.pass });
    }
    for (const f of this.flashes) f.t += dt;
    this.flashes = this.flashes.filter(f => f.t < 0.35);
    const fast = 1.5 + st.ui / 9000;
    for (const p of this.ions) {
      if (p.stage === 0) {
        p.x += p.vx * dt; p.y += p.vy * dt;
        if (p.x >= g1 - 0.15) {
          if (!p.go) { p.stage = 3; p.t = 0; p.x = g1 - 0.15 - Math.random() * 0.25; continue; }   // crowding: space charge holds it back
          const h = HOLES.reduce((a, b) => (Math.abs(b - p.y) < Math.abs(a - p.y) ? b : a));
          p.y = h + (Math.random() - 0.5) * 0.12; p.stage = 1;
        }
      } else if (p.stage === 1) {
        const f = Math.min(1, Math.max(0, (p.x - g1) / (g2 - g1)));
        const phi = clPotential({ dphi: 1, xa: 1, x: f });          // fraction of Δϕ still ahead
        p.sp = Math.sqrt(1 - phi); p.x += (0.6 + fast * p.sp) * dt;
        if (p.x > g2) p.stage = 2;
      } else if (p.stage === 2) {
        p.sp = Math.sqrt(st.Vb / (st.Vb + st.Va)); p.x += fast * p.sp * dt; p.y += p.y * 0.02 * dt;
      } else { p.t += dt; p.y += (Math.random() - 0.5) * dt * 0.5; }
    }
    this.ions = this.ions.filter(p => p.x < 12.5 && !(p.stage === 3 && p.t > 2.5));
    // neutralizer electrons join the beam
    if (Math.random() < dt * Math.min(30, 4 + st.Jb * 8)) this.neut.push({ x: 7.2, y: -2.45, t: 0 });
    for (const n of this.neut) { n.t += dt; n.x += dt * 2.6; n.y += dt * (n.y < -0.6 ? 2.4 : (Math.random() - 0.5) * 1.5); }
    this.neut = this.neut.filter(n => n.x < 12.5);
  }

  paint(g, b) {
    const st = this.state, L = 12.5, R = 2.8, s = Math.min(b.w / L, b.h / (2 * R));
    const x0 = b.x + (b.w - L * s) / 2, cy = b.y + b.h / 2, X = u => x0 + u * s, Y = v => cy - v * s;
    const wall = this.col('--text-2'), line = this.col('--line-strong'), g1 = 6, g2 = 6 + this.gapU();
    // chamber: anode wall, back plate
    g.strokeStyle = wall; g.lineWidth = 2.4;
    g.beginPath(); g.moveTo(X(g1), Y(2)); g.lineTo(X(0.6), Y(2)); g.lineTo(X(0), Y(1.3)); g.lineTo(X(0), Y(-1.3)); g.lineTo(X(0.6), Y(-2)); g.lineTo(X(g1), Y(-2)); g.stroke();
    this.label(g, 'Anode (chamber wall)', X(1.2), Y(2) + 18, { align: 'left', color: '--text-3' });
    // ring magnets
    g.fillStyle = this.col('--t-1');
    for (const u of [0.25, 2.4, 4.6]) for (const sg of [1, -1]) g.fillRect(X(u), Y(sg * 2.28) - (sg > 0 ? 0 : 0.28 * s) + (sg > 0 ? 0 : 0), 0.5 * s, 0.28 * s);
    this.label(g, 'Ring magnets', X(2.65), Y(-2.3) + 18, { align: 'center' });
    // hollow cathode
    g.fillStyle = this.col('--text-3'); g.fillRect(X(0), Y(0.22), 1.1 * s, 0.44 * s);
    this.label(g, 'Hollow cathode', X(0.2), Y(-0.3) + 16, { align: 'left' });
    // axis
    g.strokeStyle = line; g.lineWidth = 1; g.setLineDash([5, 5]); g.beginPath(); g.moveTo(X(0), Y(0)); g.lineTo(X(L), Y(0)); g.stroke(); g.setLineDash([]);
    // grids with apertures
    const grid = (u, col, wdt) => {
      g.strokeStyle = col; g.lineWidth = wdt;
      let v = 2;
      for (const h of [...HOLES].reverse()) { g.beginPath(); g.moveTo(X(u), Y(v)); g.lineTo(X(u), Y(h + 0.13)); g.stroke(); v = h - 0.13; }
      g.beginPath(); g.moveTo(X(u), Y(v)); g.lineTo(X(u), Y(-2)); g.stroke();
    };
    grid(g1, wall, 3); grid(g2, this.col('--accent'), this.drag ? 5 : 3.5);
    this.accX = X(g2); this.gy0 = Y(2); this.gy1 = Y(-2);
    this.label(g, `Screen grid +${st.Vb.toFixed(0)} V`, X(g1) - 4, Y(2.55), { align: 'right' });
    this.label(g, `Accel grid −${st.Va.toFixed(0)} V`, X(g2) + 4, Y(2.55), { align: 'left', color: '--accent' });
    this.label(g, `gap ${(st.xa * 1e3).toFixed(2)} mm`, X(g1) - 4, Y(-2) + 18, { align: 'right', color: '--text-3' });
    // neutralizer
    g.fillStyle = this.col('--text-3'); g.fillRect(X(6.6), Y(-2.35), 0.6 * s, 0.25 * s);
    this.label(g, 'Neutralizer', X(6.6), Y(-2.6) + 16, { align: 'left' });
    // electrons in the chamber
    const eCol = this.col('--text-2');
    g.strokeStyle = eCol; g.fillStyle = eCol; g.lineWidth = 1;
    for (const e of this.el_) {
      g.globalAlpha = 0.4; g.beginPath(); g.arc(X(e.gx), Y(e.gy), 0.12 * s, 0, 7); g.stroke(); g.globalAlpha = 1;
      g.beginPath(); g.arc(X(e.gx + 0.12 * Math.cos(e.a)), Y(e.gy + 0.12 * Math.sin(e.a)), 1.8, 0, 7); g.fill();
    }
    for (const n of this.neut) { g.beginPath(); g.arc(X(n.x), Y(n.y), 1.6, 0, 7); g.fill(); }
    // ionization flashes
    for (const f of this.flashes) { g.strokeStyle = this.col('--t-3'); g.globalAlpha = 1 - f.t / 0.35; g.lineWidth = 1.5; g.beginPath(); g.arc(X(f.x), Y(f.y), (0.05 + f.t * 0.6) * s, 0, 7); g.stroke(); }
    g.globalAlpha = 1;
    // ions
    for (const p of this.ions) {
      const sp = p.stage === 0 || p.stage === 3 ? 0.08 : p.sp || 0;
      g.fillStyle = p.stage === 3 ? this.col('--hl') : p.stage === 0 ? this.col('--t-2') : rgb(ramps.speed(0.45 + 0.55 * sp), p.x > 9.5 ? Math.max(0, 1 - (p.x - 9.5) / 3) : 1);
      g.beginPath(); g.arc(X(p.x), Y(p.y), 2.3, 0, 7); g.fill();
    }
    this.label(g, 'Ion beam', X(10.5), Y(1.4), { align: 'center' });
    this.label(g, 'ions', X(1.2), Y(-2) - 6, { color: '--t-2' }); this.label(g, 'electrons', X(1.9), Y(-2) - 6, { color: '--text-2' });
    if (st.limited) this.label(g, `Space-charge limited: only ${(100 * st.pass).toFixed(0)}% of the ions get through`, b.x + b.w / 2, b.y + b.h, { align: 'center', color: '--hl' });
  }
}
