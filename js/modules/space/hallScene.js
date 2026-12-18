// A Hall thruster in section, working. Gas enters through the anode at the back of the annular channel; the
// magnetic circuit puts a radial field across the channel near its exit. Electrons from the cathode outside are
// caught there in an azimuthal E×B drift, the Hall current, shown end-on in the inset as a glowing ring and in the
// section as electrons flickering through the cut plane. They ionize the gas; the ions are too heavy to be held
// and fall through the potential drop to leave in a wide beam (the divergence cone). Nested channels are drawn
// concentric. Drag the anode to change the discharge voltage.
import { Scene } from './scene.js';
import { ramps, rgb } from '../../lib/kit.js';

export class HallScene extends Scene {
  constructor() {
    super({ cls: 'sp-hall' });
    this.state = { Vd: 300, ui: 20000, Jb: 3.6, i: 0.2, B: 0.02, channels: 1, divergence: 45, drift: 1e6 };
    this.ions = []; this.neutrals = []; this.flick = []; this.cath = []; this.acc = 0; this.nacc = 0; this.rot = 0;
    this.onVFn = null;
    this.grip({
      hit: (x, y) => (this.anodes || []).some(a => x > a.x0 && x < a.x1 && y > a.y0 && y < a.y1),
      drag: ({ dy, dx }) => { if (this.drag.v0 === undefined) this.drag.v0 = this.state.Vd;
        const v = Math.max(50, Math.min(1000, this.drag.v0 * Math.exp((dx - dy) / 90))); this.state.Vd = v; this.onVFn && this.onVFn(v); this.draw(); },
      title: 'Drag the anode up (or right) to raise the discharge voltage, down to lower it',
    });
    this.animate(true);
  }
  onVoltage(fn) { this.onVFn = fn; }

  // channel k (0 = innermost) spans radii [r0, r1]
  chans() {
    const n = Math.max(1, Math.min(3, Math.round(this.state.channels))), w = 0.62, gap = 0.42, out = [];
    for (let k = 0; k < n; k++) { const r0 = 0.75 + k * (w + gap); out.push({ r0, r1: r0 + w }); }
    return out;
  }

  step(dt) {
    const st = this.state, C = this.chans(), L = 3, fast = 1.2 + st.ui / 6000;
    this.rot += dt * Math.min(6, 1 + Math.log10(Math.max(st.drift, 10)) - 3);
    // neutrals from the anode
    this.nacc += dt * 10 * C.length;
    while (this.nacc >= 1) { this.nacc -= 1; const c = C[Math.floor(Math.random() * C.length)], sg = Math.random() < 0.5 ? 1 : -1;
      this.neutrals.push({ u: 0.05, v: sg * (c.r0 + 0.08 + Math.random() * (c.r1 - c.r0 - 0.16)) }); }
    for (const n of this.neutrals) n.u += dt * 0.7;
    // ionization at the beam rate: a neutral near the ionization zone becomes an ion
    this.acc += dt * Math.min(70, (st.Jb) * 9) ;
    while (this.acc >= 1) {
      this.acc -= 1;
      const cand = this.neutrals.findIndex(n => n.u > 1.6);
      const n = cand >= 0 ? this.neutrals.splice(cand, 1)[0] : (() => { const c = C[Math.floor(Math.random() * C.length)]; const sg = Math.random() < 0.5 ? 1 : -1; return { u: 1.9, v: sg * (c.r0 + 0.1 + Math.random() * (c.r1 - c.r0 - 0.2)) }; })();
      const th = (Math.random() * 2 - 1) * st.divergence * Math.PI / 180 * 0.9;
      this.ions.push({ u: n.u, v: n.v, th, sp: 0 });
    }
    this.neutrals = this.neutrals.filter(n => n.u < L + 0.2);
    for (const p of this.ions) {
      if (p.u < L) { const f = Math.max(0, (p.u - 1.6) / (L - 1.6)); p.sp = Math.sqrt(Math.min(1, f)); p.u += dt * (0.4 + fast * p.sp); }
      else { p.sp = 1; p.u += dt * fast * Math.cos(p.th); p.v += dt * fast * Math.sin(p.th) * Math.sign(p.v || 1); }
    }
    this.ions = this.ions.filter(p => p.u < 8.5 && Math.abs(p.v) < 6);
    // electrons flickering through the section plane in the Hall-current zone
    this.flick = this.flick.filter(f => (f.t += dt) < 0.25);
    for (let k = 0; k < 3 * C.length; k++) if (Math.random() < dt * 30) { const c = C[Math.floor(Math.random() * C.length)], sg = Math.random() < 0.5 ? 1 : -1;
      this.flick.push({ u: 2.1 + Math.random() * 0.85, v: sg * (c.r0 + Math.random() * (c.r1 - c.r0)), t: 0 }); }
    // cathode electrons: some to the beam, some into the channel
    if (Math.random() < dt * 18) this.cath.push({ u: 3.7, v: -(C.at(-1).r1 + 0.75), t: 0, toBeam: Math.random() < 1 - st.i });
    for (const e of this.cath) { e.t += dt; if (e.toBeam) { e.u += dt * 2.2; e.v += dt * 1.1; } else { e.u -= dt * 1.4; e.v += dt * 1.0; } }
    this.cath = this.cath.filter(e => e.t < 1.2);
  }

  paint(g, b) {
    const st = this.state, C = this.chans(), Rmax = C.at(-1).r1 + 0.95, L = 3;
    const inset = Math.min(150, b.w * 0.24), main = { x: b.x, w: b.w - inset - 20 };
    const s = Math.min(main.w / 8.4, b.h / (2 * Rmax + 0.6)), x0 = main.x + 0.25 * s, cy = b.y + b.h / 2;
    const X = u => x0 + u * s, Y = v => cy - v * s, wall = this.col('--text-2'), line = this.col('--line-strong');
    // divergence cones
    g.fillStyle = this.col('--accent'); g.globalAlpha = 0.07;
    const th = st.divergence * Math.PI / 180;
    g.save(); g.beginPath(); g.rect(main.x, b.y, main.w, b.h); g.clip();
    for (const c of C) for (const sg of [1, -1]) { const m = sg * (c.r0 + c.r1) / 2, len = 4.6, w = len * Math.tan(th);
      g.beginPath(); g.moveTo(X(L), Y(m)); g.lineTo(X(L + len), Y(m + w)); g.lineTo(X(L + len), Y(m - w)); g.closePath(); g.fill(); }
    g.restore();
    g.globalAlpha = 1;
    // magnetic poles (inner, between channels, outer) and channel walls
    g.fillStyle = this.col('--surface'); g.strokeStyle = wall; g.lineWidth = 1.6;
    const solid = (r0, r1) => { for (const sg of [1, -1]) { const ya = Y(sg * r1), yb = Y(sg * r0); g.fillRect(X(-0.2), Math.min(ya, yb), (L + 0.2) * s, Math.abs(yb - ya)); g.strokeRect(X(-0.2), Math.min(ya, yb), (L + 0.2) * s, Math.abs(yb - ya)); } };
    g.fillRect(X(-0.2), Y(C[0].r0), (L + 0.2) * s, 2 * C[0].r0 * s); g.strokeRect(X(-0.2), Y(C[0].r0), (L + 0.2) * s, 2 * C[0].r0 * s);
    for (let k = 1; k < C.length; k++) solid(C[k - 1].r1, C[k].r0);
    solid(C.at(-1).r1, C.at(-1).r1 + 0.4);
    this.label(g, 'Magnetic poles', X(1.5), Y(C.at(-1).r1 + 0.4) - 4, { align: 'center' });
    // radial B lines across each channel near the exit, and the anode at the back
    this.anodes = [];
    for (const c of C) for (const sg of [1, -1]) {
      g.strokeStyle = this.col('--v-1'); g.lineWidth = 1; g.setLineDash([3, 3]);
      for (const u of [2.15, 2.5, 2.85]) { g.beginPath(); g.moveTo(X(u), Y(sg * c.r0)); g.lineTo(X(u), Y(sg * c.r1)); g.stroke(); }
      g.setLineDash([]);
      g.fillStyle = this.col('--accent'); const ya = Y(sg * c.r1) , yb = Y(sg * c.r0);
      g.fillRect(X(0), Math.min(ya, yb) + 2, 0.16 * s, Math.abs(yb - ya) - 4);
      this.anodes.push({ x0: X(-0.1), x1: X(0.35), y0: Math.min(ya, yb), y1: Math.max(ya, yb) });
    }
    // axis
    g.strokeStyle = line; g.setLineDash([5, 5]); g.beginPath(); g.moveTo(X(-0.2), Y(0)); g.lineTo(X(8.2), Y(0)); g.stroke(); g.setLineDash([]);
    // neutrals, electrons, ions
    g.fillStyle = this.col('--text-3');
    for (const n of this.neutrals) { g.beginPath(); g.arc(X(n.u), Y(n.v), 1.6, 0, 7); g.fill(); }
    g.fillStyle = this.col('--v-1');
    for (const f of this.flick) { g.globalAlpha = 1 - f.t / 0.25; g.beginPath(); g.arc(X(f.u), Y(f.v), 2.2, 0, 7); g.fill(); }
    g.globalAlpha = 1;
    for (const e of this.cath) { g.beginPath(); g.arc(X(e.u), Y(e.v), 1.6, 0, 7); g.fill(); }
    for (const p of this.ions) { g.fillStyle = rgb(ramps.speed(0.45 + 0.55 * p.sp), p.u > 6.5 ? Math.max(0, 1 - (p.u - 6.5) / 2) : 1); g.beginPath(); g.arc(X(p.u), Y(p.v), 2.3, 0, 7); g.fill(); }
    // cathode
    const cv = -(C.at(-1).r1 + 0.75);
    g.fillStyle = this.col('--text-3'); g.fillRect(X(3.3), Y(cv) - 0.12 * s, 0.45 * s, 0.24 * s);
    this.label(g, 'Hollow cathode', X(3.3), Y(cv) + 0.12 * s + 15, { align: 'left' });
    this.label(g, `Anode +${st.Vd.toFixed(0)} V`, X(-0.2), Y(-(C.at(-1).r1 + 0.4)) + 16, { align: 'left', color: '--accent' });
    this.label(g, 'Radial B', X(2.5), Y(C.at(-1).r1 + 0.4) - 18, { align: 'center', color: '--v-1' });
    this.label(g, `Beam, ±${st.divergence.toFixed(0)}° divergence`, X(6.5), Y(Rmax) + 12, { align: 'center' });
    // end-on inset: the annulus with the Hall current
    const ix = b.x + b.w - inset / 2, iy = b.y + inset / 2 + 18, sc = (inset / 2 - 8) / (C.at(-1).r1 + 0.4);
    g.fillStyle = this.col('--surface'); g.beginPath(); g.arc(ix, iy, (C.at(-1).r1 + 0.4) * sc, 0, 7); g.fill();
    g.strokeStyle = wall; g.lineWidth = 1; g.stroke();
    const vis = rgb(ramps.speed(0.7), 1);
    for (const c of C) {
      g.fillStyle = this.col('--bg'); g.beginPath(); g.arc(ix, iy, c.r1 * sc, 0, 7); g.arc(ix, iy, c.r0 * sc, 0, 7, true); g.fill();
      g.strokeStyle = this.col('--v-1'); g.globalAlpha = 0.35 + 0.4 * Math.min(1, st.Jb / 5); g.lineWidth = (c.r1 - c.r0) * sc * 0.55;
      g.beginPath(); g.arc(ix, iy, (c.r0 + c.r1) / 2 * sc, 0, 7); g.stroke(); g.globalAlpha = 1;
      g.fillStyle = vis;
      for (let k = 0; k < 10; k++) { const a = this.rot + k * Math.PI / 5; g.beginPath(); g.arc(ix + Math.cos(a) * (c.r0 + c.r1) / 2 * sc, iy + Math.sin(a) * (c.r0 + c.r1) / 2 * sc, 1.8, 0, 7); g.fill(); }
    }
    this.label(g, 'Hall current, end-on', ix, iy - inset / 2 + 2, { align: 'center' });
  }
}
