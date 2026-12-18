// Nuclear thermal rocket in section, working: liquid hydrogen cools the nozzle wall and the beryllium reflector,
// turns into the core, heats in the fuel channels to the core temperature and leaves through the nozzle. The
// control drums in the reflector turn (a grip) to set the neutron multiplication; fission sparks in the core follow
// the neutron population, sparse below critical and crowding in above it. Particles are coloured on the
// temperature ramp by their local gas temperature; the plume grows with the exhaust speed.
import { Scene } from './scene.js';
import { ramps, rgb } from '../../lib/kit.js';

const TMAX = 3600;                       // top of the temperature ramp (K)
const tFrac = T => Math.max(0, Math.min(1, (T - 20) / (TMAX - 20)));

export class ReactorScene extends Scene {
  constructor() {
    super({ cls: 'sp-reactor' });
    this.state = { k: 1, Tc: 2700, eps: 100, ue: 9000, drums: 90, core: 'solid', over: false };
    this.parts = []; this.sparks = []; this.onDrumsFn = null;
    for (let i = 0; i < 140; i++) this.parts.push({ s: Math.random(), v: 0.05 + Math.random() * 0.03, lane: Math.random() });
    this.grip({
      hit: (x, y) => (this.drumPos || []).some(d => Math.hypot(x - d.x, y - d.y) < d.r + 6),
      drag: ({ dy }) => {
        if (this.drag.a0 === undefined) this.drag.a0 = this.state.drums;
        const a = Math.max(0, Math.min(180, this.drag.a0 - dy * 0.9));
        this.state.drums = a; this.onDrumsFn && this.onDrumsFn(a); this.draw();
      },
      title: 'Drag a control drum up or down to turn all twelve: the dark poison side toward the core absorbs neutrons',
    });
    this.animate(true);
  }
  onDrums(fn) { this.onDrumsFn = fn; }

  // engine geometry in the free box, scaled to fit (engine length 10 units, radius 2.2 units)
  geom(b) {
    const L = 10.6, R = 2.6, s = Math.min(b.w / (L + 3.2), b.h / (2 * R + 0.6));
    const x0 = b.x + (b.w - (L + 3.2) * s) / 2, cy = b.y + b.h / 2;
    const X = u => x0 + u * s, Y = v => cy - v * s;
    const eps = Math.max(4, Math.min(300, this.state.eps));
    const rt = 0.42, re = Math.min(2.3, rt * Math.sqrt(eps) * 0.32 + 0.6);
    return { s, X, Y, cy, rt, re, core: [1.1, 5.6], rIn: 1.35, rRef: 1.95, chamberEnd: 6.6, throat: 7.2, exit: 10.6 };
  }

  // the hydrogen path as (u, v, T) points: jacket from nozzle exit back to the front, reflector, then the core
  path(G) {
    const Tc = this.state.Tc, Te = Tc * 0.32, P = [];
    const jacketR = u => this.wallR(G, u) + 0.12;
    for (let u = G.exit; u >= G.chamberEnd; u -= 0.25) P.push([u, jacketR(u), 25 + (G.exit - u) * 8, 'jacket']);
    for (let u = G.chamberEnd; u >= 0.7; u -= 0.3) P.push([u, (G.rIn + G.rRef) / 2 + 0.12, 70 + (G.chamberEnd - u) * 12, 'reflector']);
    P.push([0.55, 0.9, 150, 'turn']);
    for (let u = G.core[0]; u <= G.core[1]; u += 0.2) { const f = (u - G.core[0]) / (G.core[1] - G.core[0]); P.push([u, 0.6, 150 + (Tc - 150) * Math.sin(f * Math.PI / 2), 'core']); }
    P.push([G.chamberEnd, 0.4, Tc, 'flow']);
    for (let u = G.chamberEnd + 0.2; u <= G.exit + 2.8; u += 0.2) {
      const f = Math.max(0, Math.min(1, (u - G.throat) / (G.exit - G.throat)));
      P.push([u, u < G.throat ? this.wallR(G, u) * 0.5 : u <= G.exit ? this.wallR(G, u) * 0.5 : this.wallR(G, G.exit) * (0.5 + (u - G.exit) * 0.12), u < G.throat ? Tc * 0.95 : u <= G.exit ? Tc - (Tc - Te) * f : Te * (1 - (u - G.exit) * 0.2), 'flow']);
    }
    // cumulative length for even speed
    let acc = 0; const out = P.map((p, i) => { if (i) acc += Math.hypot(p[0] - P[i - 1][0], p[1] - P[i - 1][1]); return { u: p[0], v: p[1], T: p[2], seg: p[3], d: acc }; });
    out.total = acc; return out;
  }

  // inner wall radius of chamber and nozzle at axial position u
  wallR(G, u) {
    if (u <= G.chamberEnd) return G.rIn;
    if (u <= G.throat) { const f = (u - G.chamberEnd) / (G.throat - G.chamberEnd); return G.rt + (G.rIn - G.rt) * (0.5 + 0.5 * Math.cos(Math.PI * f)); }
    const f = (u - G.throat) / (G.exit - G.throat);
    return G.rt + (G.re - G.rt) * Math.sqrt(f) * (1.15 - 0.15 * f);
  }

  // gas colour: cold hydrogen reads as cool blue, warming into the temperature ramp
  gasColor(T) {
    const f = tFrac(T);
    if (f >= 0.16) return ramps.temperature(f);
    const a = ramps.speed(0.75), b = ramps.temperature(0.16), u = f / 0.16;
    return a.map((x, i) => Math.round(x + (b[i] - x) * u));
  }

  step(dt) {
    const st = this.state;
    const speed = 0.12 + 0.05 * Math.min(2, st.ue / 9000);
    for (const p of this.parts) { p.s += dt * speed * p.v * 8; if (p.s > 1) { p.s -= 1; p.lane = Math.random(); } }
    // fission sparks: rate follows the neutron population trend, kept within what reads on screen
    const rate = 40 * Math.max(0.15, Math.min(6, Math.exp((st.k - 1) * 400)));
    let n = rate * dt; while (n > 0) { if (Math.random() < n) this.sparks.push({ x: Math.random(), y: Math.random(), age: 0 }); n -= 1; }
    for (const s of this.sparks) s.age += dt;
    this.sparks = this.sparks.filter(s => s.age < 0.35).slice(-400);
  }

  paint(g, b) {
    const st = this.state, G = this.geom(b), { X, Y, s } = G;
    const ink = this.col('--text'), ink3 = this.col('--text-3'), line = this.col('--line-strong'), surf = this.col('--surface');
    const coreT = ramps.temperature(tFrac(st.Tc * (st.k > 1.002 ? 1.08 : 1)));
    g.lineJoin = 'round';
    // plume (behind everything): pale, faint for hydrogen, longer with exhaust speed
    const pl = Math.min(3.2, 1.2 + st.ue / 6000), re = G.re;
    // a hydrogen plume is almost invisible: a faint, pale cone fading out, longer with exhaust speed
    const grd = g.createLinearGradient(X(G.exit), 0, X(G.exit + pl), 0);
    grd.addColorStop(0, rgb(ramps.speed(0.85), 0.28)); grd.addColorStop(1, rgb(ramps.speed(0.85), 0));
    g.fillStyle = grd; g.beginPath(); g.moveTo(X(G.exit), Y(re * 0.92)); g.quadraticCurveTo(X(G.exit + pl * 0.45), Y(re * 0.75), X(G.exit + pl), Y(re * 0.35)); g.lineTo(X(G.exit + pl), Y(-re * 0.35)); g.quadraticCurveTo(X(G.exit + pl * 0.45), Y(-re * 0.75), X(G.exit), Y(-re * 0.92)); g.fill();
    // pressure vessel and reflector (both halves)
    for (const sg of [1, -1]) {
      g.fillStyle = this.col('--sunk') || surf; g.strokeStyle = line; g.lineWidth = 1.2;
      g.beginPath(); g.rect(X(0.5), Y(sg > 0 ? G.rRef + 0.25 : -G.rIn), X(G.chamberEnd) - X(0.5), (G.rRef + 0.25 - G.rIn) * s); g.fill(); g.stroke();
    }
    // core: fuel elements with channels, glowing by temperature
    const cx0 = X(G.core[0]), cx1 = X(G.core[1]);
    const cg = g.createLinearGradient(cx0, 0, cx1, 0);
    cg.addColorStop(0, rgb(ramps.temperature(0.08), 0.85)); cg.addColorStop(1, rgb(coreT, 0.9));
    g.fillStyle = cg; g.fillRect(cx0, Y(G.rIn), cx1 - cx0, 2 * G.rIn * s);
    g.strokeStyle = line; g.lineWidth = 1;
    for (let v = -G.rIn + 0.22; v < G.rIn; v += 0.27) { g.beginPath(); g.moveTo(cx0, Y(v)); g.lineTo(cx1, Y(v)); g.stroke(); }
    g.strokeStyle = ink; g.lineWidth = 1.4; g.strokeRect(cx0, Y(G.rIn), cx1 - cx0, 2 * G.rIn * s);
    // fission sparks
    const hot = st.k > 1.002, cold = st.k < 0.998;
    for (const sp of this.sparks) {
      const a = 1 - sp.age / 0.35, x = cx0 + sp.x * (cx1 - cx0), y = Y(-G.rIn + 2 * G.rIn * sp.y);
      g.fillStyle = hot ? rgb(this.rgbOf('--hl'), a) : rgb(ramps.temperature(1), a * (cold ? 0.5 : 0.9));
      g.beginPath(); g.arc(x, y, 1.2 + 1.6 * a, 0, 7); g.fill();
    }
    // control drums in the reflector: half poison (dark), half reflector; all turn together
    this.drumPos = [];
    const ang = st.drums * Math.PI / 180, dr = Math.min(0.26, (G.rRef - G.rIn) * 0.42) * s;
    for (const sg of [1, -1]) for (let i = 0; i < 4; i++) {
      const u = G.core[0] + (i + 0.5) * (G.core[1] - G.core[0]) / 4, x = X(u), y = Y(sg * (G.rIn + G.rRef + 0.25) / 2);
      this.drumPos.push({ x, y, r: dr });
      // poison side faces the core (toward the axis) at 0°, away at 180°
      const face = (sg > 0 ? Math.PI / 2 : -Math.PI / 2) + ang * (sg > 0 ? 1 : -1);
      g.fillStyle = this.col('--surface'); g.beginPath(); g.arc(x, y, dr, 0, 7); g.fill();
      g.fillStyle = ink3; g.beginPath(); g.moveTo(x, y); g.arc(x, y, dr, face - Math.PI / 2, face + Math.PI / 2); g.closePath(); g.fill();
      g.strokeStyle = this.drag ? this.col('--accent') : ink; g.lineWidth = this.drag ? 2 : 1.2; g.beginPath(); g.arc(x, y, dr, 0, 7); g.stroke();
    }
    // chamber, nozzle walls (with the cooling jacket)
    g.strokeStyle = ink; g.lineWidth = 2;
    for (const sg of [1, -1]) {
      g.beginPath(); g.moveTo(X(G.core[1]), Y(sg * G.rIn));
      for (let u = G.core[1]; u <= G.exit + 1e-6; u += 0.05) g.lineTo(X(u), Y(sg * this.wallR(G, u)));
      g.stroke();
      g.strokeStyle = line; g.lineWidth = 1; g.beginPath();
      for (let u = G.chamberEnd; u <= G.exit + 1e-6; u += 0.05) { const yy = Y(sg * (this.wallR(G, u) + 0.22)); u === G.chamberEnd ? g.moveTo(X(u), yy) : g.lineTo(X(u), yy); }
      g.stroke(); g.strokeStyle = ink; g.lineWidth = 2;
    }
    // hydrogen particles along the path, both halves, coloured by local temperature
    const P = this.path(G);
    for (const p of this.parts) {
      const d = p.s * P.total; let i = 1; while (i < P.length - 1 && P[i].d < d) i++;
      const a = P[i - 1], c = P[i], f = (d - a.d) / Math.max(1e-9, c.d - a.d);
      const u = a.u + (c.u - a.u) * f, v = a.v + (c.v - a.v) * f, T = a.T + (c.T - a.T) * f;
      const seg = c.seg;
      const vv = seg === 'core' ? 0.1 + p.lane * (G.rIn - 0.22) : seg === 'flow' ? Math.max(0.04, v * 2 * p.lane) : Math.max(0.05, v + (p.lane - 0.5) * 0.1);
      const fade = u > G.exit ? Math.max(0, 1 - (u - G.exit) / 2.8) : 1;
      g.fillStyle = rgb(this.gasColor(T), 0.95 * fade);
      for (const sg of [1, -1]) { g.beginPath(); g.arc(X(u), Y(sg * vv), 2.1, 0, 7); g.fill(); }
    }
    // axis
    g.setLineDash([6, 5]); g.strokeStyle = line; g.lineWidth = 1; g.beginPath(); g.moveTo(X(0.2), Y(0)); g.lineTo(X(G.exit + 0.4), Y(0)); g.stroke(); g.setLineDash([]);
    // labels as data
    const top = Y(G.rRef + 0.25) - 8;
    this.label(g, 'Fuel elements (core)', X(G.core[0]) + 8, Y(-G.rRef - 0.25) + 22, { align: 'left' });
    this.label(g, 'Beryllium reflector', X(0.6), top, { align: 'left' });
    this.label(g, 'Control drums', this.drumPos[3].x + dr + 10, top, { tx: this.drumPos[3].x + dr * 0.7, ty: this.drumPos[3].y - dr * 0.7, align: 'left' });
    this.label(g, 'Throat', X(G.throat) + 6, Y(-G.rRef - 0.25) + 22, { tx: X(G.throat), ty: Y(-G.rt) + 2, align: 'left' });
    this.label(g, 'H₂ in', X(G.exit) + 4, Y(G.re + 0.34) - 2, { align: 'left', color: '--text-3' });
    this.label(g, st.k > 1.002 ? 'Supercritical: power rising' : st.k < 0.998 ? 'Subcritical: chain dying out' : 'Critical: steady power', X(G.core[0]) + 8, Y(-G.rRef - 0.25) + 40, { align: 'left', color: st.k > 1.002 ? '--hl' : '--text-2' });
  }


}
