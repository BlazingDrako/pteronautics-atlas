// Charged particles in crossed fields, side by side: electrons on the left, the chosen ion on the right, in the same
// box under the same fields. E points right (from the anode toward the exit, as in a Hall thruster channel) and
// B points into the page. Both boxes are Δφ/E wide, so an ion that crosses one has fallen through Δφ; each species
// runs at its own slow-motion factor so both can be seen. Electrons spin on tiny Larmor circles and drift
// sideways at E/B, wrapping around (in a Hall thruster that drift closes on itself around the annulus): they are
// trapped. Ions are 1823 × 131 times heavier per charge and barely bend: they leave. Drag the E arrow or the B mark.
import { Scene } from './scene.js';
import { cssVar } from '../../lib/ui.js';
import * as E from '../../solvers/electric.js';

const N = 14, TRAIL = 46;

export class FieldScene extends Scene {
  constructor() {
    super({ cls: 'sp-fields' });
    this.state = { E: 2e4, B: 0.02, sp: 'Xe+', u0: 1e4, D: 0.015, custom: null };
    this.sw = { e: [], i: [] };
    this.onEFn = null; this.onBFn = null;
    this.grip({
      hit: (x, y) => this.eHit && x > this.eHit.x0 && x < this.eHit.x1 && Math.abs(y - this.eHit.y) < 14,
      drag: ({ dx }) => { if (this.drag.E0 === undefined) this.drag.E0 = this.state.E;
        const v = Math.max(1, Math.min(1e6, this.drag.E0 * Math.exp(dx / 90))); this.state.E = v; this.onEFn && this.onEFn(v); this.draw(); },
      title: 'Drag the E arrow right to strengthen the electric field, left to weaken it',
    });
    this.grip({
      hit: (x, y) => (this.bHit || []).some(p => Math.hypot(x - p.x, y - p.y) < 16),
      drag: ({ dy }) => { if (this.drag.B0 === undefined) this.drag.B0 = this.state.B;
        const v = Math.max(1e-5, Math.min(1, this.drag.B0 * Math.exp(-dy / 90))); this.state.B = v; this.onBFn && this.onBFn(v); this.draw(); },
      title: 'Drag the B mark up to strengthen the magnetic field, down to weaken it',
    });
    this.reseed(); this.still();
    this.animate(true);
  }
  onE(fn) { this.onEFn = fn; }
  onB(fn) { this.onBFn = fn; }

  ion() { return this.state.sp === 'custom' && this.state.custom ? E.species(this.state.custom) : E.species(this.state.sp); }

  set(patch = {}) {
    const re = ('sp' in patch && patch.sp !== this.state.sp) || ('D' in patch && Math.abs(patch.D / this.state.D - 1) > 0.02) || ('custom' in patch && JSON.stringify(patch.custom) !== JSON.stringify(this.state.custom));
    Object.assign(this.state, patch);
    if (re) this.reseed();
    this.still();
    this.draw();
  }
  // reduced motion: no animation, but a frozen picture with each particle's recent path
  settle() {}   // still() below draws this scene's frozen frame, with trails
  still() { if (!this.reduce) return; for (const p of [...this.sw.e, ...this.sw.i]) p.trail = []; for (let k = 0; k < TRAIL; k++) this.step(0.05); }

  // the time a species needs for one gyration or one crossing, whichever is shorter (s)
  tau(sp) {
    const { E: Ef, B, u0, D } = this.state;
    const Om = E.cyclotron({ q: sp.q, m: sp.m, B }), magnetized = Om > 0 && u0 / Om < D;
    // the drift only sets the pace for a species the field actually holds
    const uc = Math.max(u0, E.exitSpeed({ q: sp.q, m: sp.m, dphi: Ef * D }), magnetized ? Math.min(E.exbDrift({ E: Ef, B }), 3e8) : 0, 1);
    return Math.min(Om > 0 ? 2 * Math.PI / Om : Infinity, D / uc);
  }

  spawn(kind) {
    const D = this.state.D, u0 = this.state.u0, a = (Math.random() - 0.5) * 0.5;
    const x = kind === 'i' ? Math.random() * 0.08 * D : (0.25 + Math.random() * 0.5) * D;
    const vx = kind === 'i' ? u0 * Math.cos(a) : u0 * Math.cos(Math.random() * 6.283), vy = kind === 'i' ? u0 * Math.sin(a) : u0 * Math.sin(Math.random() * 6.283);
    return { x, y: Math.random() * D, vx, vy, trail: [] };
  }
  reseed() { this.sw.e = Array.from({ length: N }, () => this.spawn('e')); this.sw.i = Array.from({ length: N }, () => this.spawn('i')); }

  advance(kind, sp, realDt) {
    const { E: Ef, B, D } = this.state, tau = this.tau(sp);
    const simT = realDt * tau / 1.6;                      // one characteristic time ≈ 1.6 s on screen
    const sub = 24, dt = simT / sub;
    for (const p of this.sw[kind]) {
      let st = p;
      for (let k = 0; k < sub; k++) {
        st = E.pushParticle(st, { q: sp.q, m: sp.m, E: [Ef, 0], B, dt });
        if (st.y < 0) st.y += D; else if (st.y > D) st.y -= D;   // the drift direction closes on itself
      }
      const jump = Math.abs(st.y - p.y) > D / 2;
      Object.assign(p, { x: st.x, y: st.y, vx: st.vx, vy: st.vy });
      if (jump) p.trail = [];
      p.trail.push([p.x, p.y]); if (p.trail.length > TRAIL) p.trail.shift();
      if (p.x > D || p.x < 0 || !Number.isFinite(p.x)) Object.assign(p, this.spawn(kind));
    }
  }

  step(dt) { this.advance('e', E.species('e'), dt); this.advance('i', this.ion(), dt); }

  paint(g, b) {
    const st = this.state, ion = this.ion(), el = E.species('e');
    // rows: a caption line, then the E label and arrow above each box; under each box the title with the B mark,
    // then the Larmor radius, then the slow-down factor, each on its own line so nothing overlaps
    const gap = 30, HEAD = 50;
    g.save(); g.font = `500 ${cssVar('--fs-label')} ${cssVar('--font')}`;
    const fits = (t, w) => g.measureText(t).width <= w;
    const pick = (w, ...opts) => opts.find(t => fits(t, w)) || opts[opts.length - 1];
    // on a narrow screen the box title and the B mark do not share a line: the B mark gets a line of its own
    const ownB = !fits(`${ion.label} ions    B = ${fmtB(st.B)}`, (b.w - gap) / 2 - 24);
    g.restore();
    const FOOT = ownB ? 78 : 60;
    const pw = Math.max(40, Math.min((b.w - gap) / 2, b.h - HEAD - FOOT)), y0 = b.y + HEAD + Math.max(0, (b.h - HEAD - FOOT - pw) / 2);
    const x0 = b.x + (b.w - (2 * pw + gap)) / 2;
    this.bHit = [];
    const panel = (px, kind, sp, colName) => {
      const D = st.D, X = x => px + x / D * pw, Y = y => y0 + pw - y / D * pw;
      g.strokeStyle = this.col('--line-strong'); g.lineWidth = 1; g.strokeRect(px, y0, pw, pw);
      // B into the page: a grid of ⊗ marks
      g.strokeStyle = this.col('--text-3'); g.globalAlpha = 0.5;
      const n = 5;
      for (let i = 0; i < n; i++) for (let j = 0; j < n; j++) {
        const cx = px + (i + 0.5) * pw / n, cy = y0 + (j + 0.5) * pw / n, r = 4;
        g.beginPath(); g.arc(cx, cy, r, 0, 7); g.moveTo(cx - r * 0.7, cy - r * 0.7); g.lineTo(cx + r * 0.7, cy + r * 0.7); g.moveTo(cx + r * 0.7, cy - r * 0.7); g.lineTo(cx - r * 0.7, cy + r * 0.7); g.stroke();
      }
      g.globalAlpha = 1;
      // E arrow along the top
      const ay = y0 - 12; g.strokeStyle = this.col('--accent'); g.fillStyle = this.col('--accent'); g.lineWidth = 2;
      g.beginPath(); g.moveTo(px + 10, ay); g.lineTo(px + pw - 12, ay); g.stroke();
      g.beginPath(); g.moveTo(px + pw - 4, ay); g.lineTo(px + pw - 14, ay - 5); g.lineTo(px + pw - 14, ay + 5); g.fill();
      this.label(g, `E = ${fmtE(st.E)}`, px + 12, ay - 4, { color: '--accent' });
      if (kind === 'e') this.eHit = { x0: px, x1: px + pw, y: ay };
      // B mark (draggable)
      const bx = px + pw - 9, by = y0 + pw + (ownB ? 66 : 12);
      g.strokeStyle = this.col('--text'); g.lineWidth = 1.6; g.beginPath(); g.arc(bx, by, 7, 0, 7); g.moveTo(bx - 5, by - 5); g.lineTo(bx + 5, by + 5); g.moveTo(bx + 5, by - 5); g.lineTo(bx - 5, by + 5); g.stroke();
      this.label(g, `B = ${fmtB(st.B)}`, bx - 12, by + 6, { align: 'right' });
      this.bHit.push({ x: bx, y: by });
      // Larmor circle at the starting speed, if it fits
      const rL = E.larmor({ u: st.u0, q: sp.q, m: sp.m, B: st.B });
      g.save(); g.beginPath(); g.rect(px, y0, pw, pw); g.clip();
      if (rL < 0.45 * D && rL / D * pw > 3) {
        g.strokeStyle = this.col('--text-2'); g.setLineDash([3, 3]); g.lineWidth = 1;
        g.beginPath(); g.arc(px + pw * 0.82, y0 + pw * 0.18, rL / D * pw, 0, 7); g.stroke(); g.setLineDash([]);
      }
      // particles and trails
      const col = this.col(colName), rgbC = this.rgbOf(colName);
      for (const p of this.sw[kind]) {
        if (p.trail.length > 1) {
          g.strokeStyle = `rgba(${rgbC.join(',')},0.45)`; g.lineWidth = 1.2; g.beginPath();
          p.trail.forEach(([tx, ty], i) => (i ? g.lineTo(X(tx), Y(ty)) : g.moveTo(X(tx), Y(ty)))); g.stroke();
        }
        g.fillStyle = col; g.beginPath(); g.arc(X(p.x), Y(p.y), kind === 'e' ? 2.4 : 3.6, 0, 7); g.fill();
      }
      g.restore();
      // titles and readouts
      const Om = E.cyclotron({ q: sp.q, m: sp.m, B: st.B });
      this.label(g, kind === 'e' ? 'Electrons' : `${sp.label} ions`, px, y0 + pw + 18, { color: '--text' });
      const rTxt = rL > 10 * D ? pick(pw, `r_L ${fmtL(rL)}: far wider than the box`, `r_L ${fmtL(rL)} ≫ box`, `r_L ${fmtL(rL)}`) : `r_L ${fmtL(rL)}`;
      this.label(g, rTxt, px, y0 + pw + 35, { color: '--text-3' });
      this.label(g, pick(pw, `slowed ${slow(this.tau(sp))} to watch`, `slowed ${slow(this.tau(sp))}`), px, y0 + pw + 51, { color: '--text-3' });
      return Om;
    };
    panel(x0, 'e', el, '--v-1');
    panel(x0 + pw + gap, 'i', ion, '--t-2');
    // drift arrow between the boxes (E × B points down the page for E right, B in)
    const vd = E.exbDrift({ E: st.E, B: st.B }), mx = x0 + pw + gap / 2;
    if (st.B > 0 && vd < 3e8) {
      g.strokeStyle = this.col('--text-2'); g.fillStyle = this.col('--text-2'); g.lineWidth = 1.6;
      g.beginPath(); g.moveTo(mx, y0 + pw * 0.3); g.lineTo(mx, y0 + pw * 0.66); g.stroke();
      g.beginPath(); g.moveTo(mx, y0 + pw * 0.7); g.lineTo(mx - 5, y0 + pw * 0.62); g.lineTo(mx + 5, y0 + pw * 0.62); g.fill();
      this.label(g, 'E×B', mx, y0 + pw * 0.28, { align: 'center' });
    }
    this.label(g, pick(2 * pw + gap, `Both boxes ${fmtL(st.D)} across: an ion crossing one falls through ${fmtV(st.E * st.D)}`, `Boxes ${fmtL(st.D)} across = ${fmtV(st.E * st.D)} drop`),
      x0 + pw + gap / 2, b.y + 16, { align: 'center', color: '--text-3' });
  }
}
const fmtE = v => v >= 1e3 ? (v / 1e3).toPrecision(3) + ' kV/m' : v.toPrecision(3) + ' V/m';
const fmtB = v => v >= 0.1 ? v.toPrecision(3) + ' T' : (v * 1e3).toPrecision(3) + ' mT';
const fmtV = v => v >= 1e3 ? (v / 1e3).toPrecision(3) + ' kV' : v.toPrecision(3) + ' V';
function fmtL(v) {
  if (!Number.isFinite(v) || v > 1e6) return '∞';
  return v >= 1 ? v.toPrecision(3) + ' m' : v >= 1e-3 ? (v * 1e3).toPrecision(3) + ' mm' : (v * 1e6).toPrecision(3) + ' µm';
}
// how much slower than real time a species is shown: one characteristic time τ in 1.6 s
function slow(tau) { const f = 1.6 / tau; return f >= 1 ? '×' + f.toExponential(0).replace('e+', 'e') : '×' + f.toPrecision(2); }
