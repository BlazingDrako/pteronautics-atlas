// Electrothermal thrusters in section, working. Resistojet: propellant through a catalyst bed, then past a coiled
// heater glowing at its temperature, into a small nozzle. Arcjet: gas swirls along a rod cathode into a narrow
// constrictor where a flickering arc column heats it far hotter than any wall could survive, and leaves through the
// anode nozzle. RF (helicon): a coil around a dielectric tube heats the gas with no electrode touching it, and a
// magnetic nozzle expands it. Beside the device, the energy budget: electrical power splitting into heating losses,
// frozen flow, nozzle losses and jet power, so η = η_h η_f η_n is something you see. Drag the heater or arc for power.
import { Scene } from './scene.js';
import { ramps, rgb } from '../../lib/kit.js';

const TMAX = 6000;
const tFrac = T => Math.max(0, Math.min(1, (T - 250) / (TMAX - 250)));
// cold gas reads as cool blue, warming into the temperature ramp
const gasColor = T => {
  const f = tFrac(T);
  if (f >= 0.12) return ramps.temperature(f);
  const a = ramps.speed(0.75), b = ramps.temperature(0.12), u = f / 0.12;
  return a.map((x, i) => Math.round(x + (b[i] - x) * u));
};
const BUDGET = [
  { key: 'jet', label: 'jet power', col: '--accent' },
  { key: 'nozzle', label: 'nozzle losses', col: '--text-3' },
  { key: 'frozen', label: 'frozen flow', col: '--t-1' },
  { key: 'heatLoss', label: 'heating losses', col: '--t-2' },
];

export class ArcjetScene extends Scene {
  constructor() {
    super({ cls: 'sp-arcjet' });
    this.state = { type: 'arcjet', Tc: 3000, ue: 6000, P: 2000, Pmax: 1e5, Tbed: 1300, over: false,
      budget: { jet: 0.4, nozzle: 0.05, frozen: 0.35, heatLoss: 0.2 } };
    this.shown = { ...this.state.budget };
    this.parts = Array.from({ length: 150 }, () => ({ u: Math.random() * 12.5, lane: Math.random() * 2 - 1 }));
    this.onPowerFn = null;
    this.grip({
      hit: (x, y) => { const r = this.hot; return r && x > r.x0 && x < r.x1 && y > r.y0 && y < r.y1; },
      drag: ({ dy }) => {
        if (this.drag.p0 === undefined) this.drag.p0 = this.state.P;
        const P = Math.max(10, Math.min(this.state.Pmax, this.drag.p0 * Math.exp(-dy / 70)));
        this.state.P = P; this.onPowerFn && this.onPowerFn(P); this.draw();
      },
      title: 'Drag the heater or arc up for more electrical power, down for less',
    });
    this.animate(true);
  }
  onPower(fn) { this.onPowerFn = fn; }

  // ease the budget bar while frames run; snap it when they don't (reduced motion, hidden or off-screen)
  set(patch = {}) {
    Object.assign(this.state, patch);
    if (this.reduce || !this.raf) this.shown = { ...this.state.budget };
    this.draw();
  }

  // layout: the device on the left, the energy budget on the right (or below when narrow)
  layout(b) {
    const narrow = b.w < 560;
    const bud = narrow ? { x: b.x, y: b.y + b.h - 54, w: b.w, h: 54, horiz: true } : { x: b.x + b.w - 170, y: b.y + 8, w: 170, h: b.h - 16, horiz: false };
    const dev = narrow ? { x: b.x, y: b.y, w: b.w, h: b.h - 70 } : { x: b.x, y: b.y, w: b.w - 190, h: b.h };
    const L = 12, R = 1.95, s = Math.min(dev.w / L, dev.h / (2 * R));
    const x0 = dev.x + (dev.w - L * s) / 2, cy = dev.y + dev.h / 2;
    return { bud, s, X: u => x0 + u * s, Y: v => cy - v * s, cy, throat: 6.2, exit: 9.4 };
  }

  // flow radius (where particles may be) at axial position u
  rFlow(u) {
    const t = this.state.type, th = 6.2, ex = 9.4;
    const nozzle = (r0, rt, re) => u < th - 0.5 ? r0 : u < th ? rt + (r0 - rt) * ((th - u) / 0.5) ** 1.5 : u <= ex ? rt + (re - rt) * ((u - th) / (ex - th)) ** 0.8 : re + (u - ex) * 0.35;
    if (t === 'resistojet') return u < 0.7 ? 0.3 : nozzle(1.05, 0.2, 1.3);
    if (t === 'rf') return u < 0.7 ? 0.3 : u < 6.2 ? 0.75 : 0.75 + (u - 6.2) * 0.42;
    return u < 0.7 ? 0.3 : u < 5 ? 1.0 : u < 6.2 ? 0.22 : nozzle(0.22, 0.22, 1.6);
  }
  // local gas temperature along the axis
  T(u, lane = 0) {
    const st = this.state, Tc = st.Tc, Te = Math.max(300, Tc * 0.3);
    const exp = f => Tc - (Tc - Te) * Math.min(1, Math.max(0, f));
    if (st.type === 'resistojet') {
      if (u < 0.7) return 300;
      if (u < 2.6) return 300 + (st.Tbed - 300) * (u - 0.7) / 1.9;
      if (u < 5.6) return st.Tbed + (Tc - st.Tbed) * Math.sin((u - 2.6) / 3 * Math.PI / 2);
      return u < 6.2 ? Tc : exp((u - 6.2) / 4.5);
    }
    if (st.type === 'rf') return u < 1 ? 300 : u < 5.6 ? 300 + (Tc - 300) * Math.min(1, (u - 1) / 3.5) : exp((u - 5.6) / 5);
    if (u < 5) return 300 + (u > 4.4 ? (u - 4.4) * 400 : 0);
    if (u < 6.2) return Tc * (1 + 0.8 * (1 - Math.abs(lane)));   // the arc core is far hotter than the mean
    return exp((u - 6.2) / 4.5) * (1 + 0.3 * (1 - Math.abs(lane)) * Math.max(0, 1 - (u - 6.2) / 2));
  }
  speed(u) {
    const ue = Math.max(500, this.state.ue), fast = 0.9 + ue / 2500;
    if (u < 0.7) return 0.6;
    if (u < 5) return 0.35;
    if (u < 6.2) return this.state.type === 'arcjet' ? 1.2 : 0.5;
    return fast * Math.min(1, 0.35 + (u - 6.2) / 2);
  }

  step(dt) {
    for (const p of this.parts) {
      p.u += this.speed(p.u) * dt;
      if (p.u > 12.5) { p.u = Math.random() * 0.4; p.lane = Math.random() * 2 - 1; }
    }
    const tgt = this.state.budget, k = Math.min(1, dt * 4);
    for (const b of BUDGET) this.shown[b.key] += ((tgt[b.key] || 0) - this.shown[b.key]) * k;
  }

  paint(g, box, t) {
    const st = this.state, G = this.layout(box), { X, Y, s } = G;
    const wall = this.col('--text-2'), line = this.col('--line-strong'), sunk = this.col('--surface');
    const hot = rgb(ramps.temperature(tFrac(st.Tc)));
    g.lineJoin = 'round';
    // body outline (both halves) and walls
    const outline = sign => {
      g.beginPath();
      for (let u = 0; u <= (st.type === 'rf' ? 6.2 : 9.4); u += 0.05) { const r = this.rFlow(u) + 0.12; const px = X(u), py = Y(sign * r); u === 0 ? g.moveTo(px, py) : g.lineTo(px, py); }
      g.stroke();
    };
    g.strokeStyle = wall; g.lineWidth = 2; outline(1); outline(-1);
    // axis
    g.strokeStyle = line; g.setLineDash([5, 5]); g.lineWidth = 1; g.beginPath(); g.moveTo(X(0), Y(0)); g.lineTo(X(12.4), Y(0)); g.stroke(); g.setLineDash([]);
    const flick = this.reduce ? 1 : 0.85 + 0.15 * Math.sin(t * 37) * Math.sin(t * 23 + 1);
    const pf = Math.max(0.15, Math.min(1, Math.log10(Math.max(st.P, 10)) / 5));   // power, 10 W … 100 kW → 0.2 … 1

    if (st.type === 'resistojet') {
      // catalyst bed: packed pellets
      g.fillStyle = sunk; g.fillRect(X(0.7), Y(1.05), 1.9 * s, 2.1 * s);
      g.strokeStyle = line; g.lineWidth = 1;
      for (let u = 0.85; u < 2.6; u += 0.28) for (let v = -0.9; v <= 0.9; v += 0.28) { g.beginPath(); g.arc(X(u + (Math.round(v * 3.6) % 2) * 0.12), Y(v), 0.1 * s, 0, 7); g.stroke(); }
      // heater coil along the wall, glowing at the heater temperature
      g.strokeStyle = hot; g.lineWidth = Math.max(2, 0.12 * s); g.globalAlpha = 0.6 + 0.4 * pf;
      for (const sign of [1, -1]) {
        g.beginPath();
        for (let u = 2.8; u <= 5.6; u += 0.04) { const v = sign * (0.88 + 0.1 * Math.sin((u - 2.8) * 14)); u === 2.8 ? g.moveTo(X(u), Y(v)) : g.lineTo(X(u), Y(v)); }
        g.stroke();
      }
      g.globalAlpha = 1;
      this.hot = { x0: X(2.8), x1: X(5.6), y0: Y(1.1), y1: Y(-1.1) };
      this.label(g, 'Catalyst bed', X(1.65), Y(1.17) - 4, { align: 'center' });
      this.label(g, 'Heater coil', X(4.2), Y(1.17) - 4, { align: 'center' });
    } else if (st.type === 'arcjet') {
      // the arc column: cathode tip through the constrictor, attaching to the anode nozzle wall
      const tipU = 4.6;
      const path = (sign, wob) => { g.beginPath(); g.moveTo(X(tipU), Y(0));
        for (let u = tipU; u <= 7.4; u += 0.08) { const f = (u - tipU) / (7.4 - tipU), v = sign * (u < 6.2 ? 0.02 : (this.rFlow(u)) * ((u - 6.2) / 1.2) ** 2) + wob * Math.sin(u * 9 + t * 40) * 0.03 * (1 - f); g.lineTo(X(u), Y(v)); }
        g.stroke(); };
      g.lineCap = 'round';
      for (const [w, a] of [[0.34, 0.18], [0.18, 0.35], [0.06, 1]]) {
        g.strokeStyle = rgb(ramps.temperature(Math.min(1, 0.75 + a * 0.25)), a * flick * (0.5 + 0.5 * pf)); g.lineWidth = Math.max(1.2, w * s * (0.5 + pf));
        path(1, 1); path(-1, -1);
      }
      g.lineCap = 'butt';
      // cathode rod on the axis
      g.fillStyle = this.col('--text-3'); g.beginPath(); g.moveTo(X(0.3), Y(0.28)); g.lineTo(X(4.1), Y(0.28)); g.lineTo(X(tipU), Y(0)); g.lineTo(X(4.1), Y(-0.28)); g.lineTo(X(0.3), Y(-0.28)); g.closePath(); g.fill();
      this.hot = { x0: X(4.3), x1: X(7.6), y0: Y(1.2), y1: Y(-1.2) };
      this.label(g, 'Cathode (−)', X(2.2), Y(1.12) - 4, { tx: X(2.2), ty: Y(0.3), align: 'center' });
      this.label(g, 'Constrictor', X(5.6), Y(1.3) - 4, { tx: X(5.6), ty: Y(0.36), align: 'center' });
      this.label(g, 'Anode nozzle (+)', X(8.4), Y(-1.9) + 16, { tx: X(8.2), ty: Y(-1.45), align: 'center' });
      this.label(g, 'Arc column', X(4.6), Y(-1.12) + 18, { tx: X(5.4), ty: Y(-0.06), align: 'right' });
    } else {
      // helicon coil around a dielectric tube, plasma glowing inside, magnetic nozzle field lines
      const glow = g.createLinearGradient(X(1), 0, X(6.2), 0);
      glow.addColorStop(0, rgb(ramps.temperature(tFrac(st.Tc) * 0.4), 0)); glow.addColorStop(0.6, rgb(ramps.temperature(tFrac(st.Tc)), 0.35 * pf + 0.1)); glow.addColorStop(1, rgb(ramps.temperature(tFrac(st.Tc)), 0.2));
      g.fillStyle = glow; g.fillRect(X(1), Y(0.75), 5.2 * s, 1.5 * s);
      g.strokeStyle = this.col('--t-1'); g.lineWidth = Math.max(2, 0.1 * s);
      for (let u = 2; u <= 4.8; u += 0.4) { g.beginPath(); g.ellipse(X(u), Y(0), 0.16 * s, 1.05 * s, 0, 0, 7); g.stroke(); }
      g.strokeStyle = line; g.lineWidth = 1; g.setLineDash([3, 4]);
      for (const v of [0.35, 0.7, 1.05]) for (const sg of [1, -1]) { g.beginPath(); g.moveTo(X(5), Y(sg * v)); g.bezierCurveTo(X(7), Y(sg * v), X(8.5), Y(sg * v * 2.2), X(11), Y(sg * v * 3.4)); g.stroke(); }
      g.setLineDash([]);
      this.hot = { x0: X(1.8), x1: X(5), y0: Y(1.2), y1: Y(-1.2) };
      this.label(g, 'Helicon antenna', X(3.4), Y(1.1) - 4, { align: 'center' });
      this.label(g, 'Magnetic nozzle', X(9.5), Y(2) - 4, { align: 'center' });
    }
    // gas particles
    for (const p of this.parts) {
      const r = this.rFlow(p.u);
      let v = p.lane * r * 0.9;
      if (st.type === 'arcjet' && p.u < 5) v = Math.sign(p.lane || 1) * (0.36 + Math.abs(p.lane) * (r - 0.42));
      const T = this.T(p.u, p.lane), fade = p.u > 9.4 ? Math.max(0, 1 - (p.u - 9.4) / 3) : 1;
      g.fillStyle = rgb(gasColor(T), 0.95 * fade);
      g.beginPath(); g.arc(X(p.u), Y(v), Math.max(1.4, 0.06 * s), 0, 7); g.fill();
    }
    // plume, faint, longer with exhaust speed
    if (st.type !== 'rf') {
      const re = this.rFlow(9.4), pl = Math.min(3, 0.6 + st.ue / 4000);
      const grd = g.createLinearGradient(X(9.4), 0, X(9.4 + pl), 0);
      grd.addColorStop(0, rgb(ramps.temperature(tFrac(st.Tc * 0.45)), 0.25)); grd.addColorStop(1, rgb(ramps.temperature(tFrac(st.Tc * 0.3)), 0));
      g.fillStyle = grd; g.beginPath(); g.moveTo(X(9.4), Y(re)); g.lineTo(X(9.4 + pl), Y(re * 0.5)); g.lineTo(X(9.4 + pl), Y(-re * 0.5)); g.lineTo(X(9.4), Y(-re)); g.fill();
    }
    this.label(g, 'Propellant in', X(0), Y(-1.12) + 18, { align: 'left', color: '--text-3' });
    if (st.over) this.label(g, st.overText || 'Over temperature', X(4.5), Y(-2.1) + 30, { align: 'center', color: '--hl' });
    this.paintBudget(g, G.bud);
  }

  paintBudget(g, B) {
    const P = this.state.P, sh = this.shown, tot = BUDGET.reduce((a, b) => a + Math.max(0, sh[b.key]), 0) || 1;
    const fmtW = w => w >= 1e6 ? (w / 1e6).toPrecision(3) + ' MW' : w >= 1e3 ? (w / 1e3).toPrecision(3) + ' kW' : w.toPrecision(3) + ' W';
    if (B.horiz) {
      let x = B.x;
      this.label(g, `Energy budget of ${fmtW(P)} electrical`, B.x, B.y + 12, { color: '--text' });
      for (const b of BUDGET) {
        const w = B.w * Math.max(0, sh[b.key]) / tot;
        g.fillStyle = this.col(b.col); g.fillRect(x, B.y + 18, Math.max(0, w - 1), 14);
        if (w > 64) this.label(g, `${b.label} ${(100 * sh[b.key] / tot).toFixed(0)}%`, x + 2, B.y + 50);
        x += w;
      }
      return;
    }
    const barW = 26, top = B.y + 22, H = B.h - 30;
    this.label(g, 'Energy budget', B.x, B.y + 12, { color: '--text' });
    let y = top;
    for (const b of BUDGET) {
      const f = Math.max(0, sh[b.key]) / tot, hh = H * f;
      g.fillStyle = this.col(b.col); g.fillRect(B.x, y, barW, Math.max(0, hh - 1));
      const cy = y + hh / 2;
      this.label(g, b.label, B.x + barW + 8, cy + 1);
      this.label(g, `${(100 * f).toFixed(0)}%  ${fmtW(P * f)}`, B.x + barW + 8, cy + 15, { color: '--text-3' });
      y += hh;
    }
    g.strokeStyle = this.col('--line-strong'); g.lineWidth = 1; g.strokeRect(B.x - 0.5, top - 0.5, barW + 1, H + 1);
  }
}
