// Charged particles (lectures 23–24): how electric and magnetic fields move ions and electrons, which every electric
// thruster beyond the arcjet relies on, and the collisions and atomic levels that make ionization possible.
import { h, cssVar, section, segmented } from '../../lib/ui.js';
import { Plot } from '../../lib/plot.js';
import * as E from '../../solvers/electric.js';
import { bound, boundSeg, metricsGrid, insightsList, card, put, table, fmt } from './common.js';
import { FieldScene } from './fieldScene.js';
import { Scene } from './scene.js';

const SPECIES = [{ value: 'H+', label: 'H⁺' }, { value: 'Ar+', label: 'Ar⁺' }, { value: 'Kr+', label: 'Kr⁺' }, { value: 'Xe+', label: 'Xe⁺' }, { value: 'custom', label: 'Custom' }];
const MODES = [{ value: 'fields', label: 'Fields' }, { value: 'atoms', label: 'Collisions and atoms' }];
const INF = 8;   // the upper-level slider's last stop stands for n = ∞ (ionization)

// the hydrogen level ladder with the chosen transition
class LevelLadder extends Scene {
  constructor() { super({ cls: 'sp-ladder' }); delete this.el.dataset.fill; this.el.__setInsets = null; this.state = { n1: 2, n2: 1 }; }
  paint(g, b) {
    const { n1, n2 } = this.state, E1 = -E.RYDBERG_EV, x0 = b.x + 70, x1 = b.x + b.w - 120;
    const Y = e => b.y + 8 + (b.h - 30) * (e / E1);          // 0 eV at the top, −13.6 eV at the bottom
    const tags = [];   // labels to place: the upper levels bunch together, so they are spread apart below
    for (let n = 1; n <= 7; n++) {
      const e = E.bohrLevel(n) / E.QE, y = Y(e), on = n === n1 || n === n2;
      g.strokeStyle = this.col(on ? '--accent' : '--line-strong'); g.lineWidth = on ? 2.4 : 1.2;
      g.beginPath(); g.moveTo(x0, y); g.lineTo(x1, y); g.stroke();
      if (n <= 3 || on) tags.push({ y, l: `n = ${n}`, r: `${e.toFixed(2)} eV`, on });
    }
    const yi = Y(0); g.strokeStyle = this.col('--text-2'); g.setLineDash([5, 4]); g.lineWidth = 1.2; g.beginPath(); g.moveTo(x0, yi); g.lineTo(x1, yi); g.stroke(); g.setLineDash([]);
    tags.push({ y: yi, l: 'n = ∞', r: 'ionized, 0 eV', on: n1 >= INF });
    // keep every label at least one line apart: push down from the top, then back up from the bottom edge
    const GAP = 14, top = b.y + 10, bottom = b.y + b.h - 4;
    tags.sort((a, c) => a.y - c.y);
    tags.forEach((t, i) => { t.ly = Math.max(t.y, i ? tags[i - 1].ly + GAP : top); });
    for (let i = tags.length - 1; i >= 0; i--) t_up(i);
    function t_up(i) { const lim = i === tags.length - 1 ? bottom : tags[i + 1].ly - GAP; if (tags[i].ly > lim) tags[i].ly = lim; }
    g.strokeStyle = this.col('--line-strong'); g.lineWidth = 1;
    for (const t of tags) {
      const moved = Math.abs(t.ly - t.y) > 1;
      if (moved) { g.beginPath(); g.moveTo(x0 - 2, t.y); g.lineTo(x0 - 6, t.ly); g.moveTo(x1 + 2, t.y); g.lineTo(x1 + 6, t.ly); g.stroke(); }
      this.label(g, t.l, x0 - 9, t.ly + 5, { align: 'right', color: t.on ? '--text' : '--text-3' });
      this.label(g, t.r, x1 + 9, t.ly + 5, { color: t.on ? '--text' : '--text-3' });
    }
    // the transition arrow, downward: emission of a photon
    const ya = n1 >= INF ? yi : Y(E.bohrLevel(n1) / E.QE), yb = Y(E.bohrLevel(n2) / E.QE), ax = (x0 + x1) / 2;
    g.strokeStyle = this.col('--hl'); g.fillStyle = this.col('--hl'); g.lineWidth = 2;
    g.beginPath(); g.moveTo(ax, ya); g.lineTo(ax, yb - 8); g.stroke();
    g.beginPath(); g.moveTo(ax, yb); g.lineTo(ax - 5, yb - 9); g.lineTo(ax + 5, yb - 9); g.fill();
    // a little wave for the photon
    g.beginPath(); for (let i = 0; i <= 40; i++) { const u = i / 40, px = ax + 12 + u * 60, py = (ya + yb) / 2 + 5 * Math.sin(u * Math.PI * 6); i ? g.lineTo(px, py) : g.moveTo(px, py); } g.stroke();
  }
}

export function particlesTab({ keep = o => o } = {}) {
  const S = keep({ sp: 'Xe+', A: 131, Z: 1, E: 2e4, B: 0.02, u0: 1e4, dphi: 300, n: 1e19, Q: 1e-19, T: 3, mode: 'fields', n1: 2, n2: 1 });
  const controls = h('div'), main = h('div', { class: 'cf-main-inner' });
  const metrics = metricsGrid();
  const scene = new FieldScene();
  const sCard = card('Electrons and ions in the same crossed fields', 'E points right, B points into the page. Electrons (left) gyrate on tiny circles and drift sideways at E/B: they are trapped. Ions (right), thousands of times heavier, barely bend and are accelerated out. That difference is the Hall thruster. Each side runs in its own slow motion; drag the E arrow or the B mark.');
  sCard.append(scene.el);
  let eCtl, bCtl, n1Ctl, n2Ctl;
  scene.onE(v => { S.E = v; eCtl && eCtl.set(v); run(); });
  scene.onB(v => { S.B = v; bCtl && bCtl.set(v); run(); });
  const modeSeg = segmented(MODES, S.mode, v => { S.mode = v; build(); showMode(); run(); });
  const modeHost = h('div');
  const insCard = card('What the fields do'); const insEl = h('div'); insCard.append(insEl);
  main.append(metrics.el, sCard, h('div', { class: 'sp-modebar' }, modeSeg.el), modeHost, insCard);

  const V = {};
  V.fields = (() => {
    const c1 = card('Motion in fields, by species', 'Exit speed after falling through Δφ, cyclotron frequency Ω_c = |q|B/m, Larmor radius r_L = u/Ω_c at the starting speed, and the E×B drift E/B, which is the same for every species.');
    const t1 = h('div'); c1.append(t1);
    return { el: c1, t1 };
  })();
  V.atoms = (() => {
    const c1 = card('A beam through a gas: Γ = Γ₀ e^(−x/λ)', 'Each target presents a cross-section Q, so a beam loses particles as dΓ = −nQΓ dx. The mean free path λ = 1/(nQ) is the distance over which the beam falls to 1/e; the collision frequency is ν = nQv̄.');
    const strip = h('div', { class: 'sp-atten' }); const scale = h('div', { class: 'sp-atten-scale' });
    const pa = new Plot(c1, { xlabel: 'distance (m)', ylabel: 'Γ / Γ₀', xname: 'x', yname: 'Γ/Γ₀', xfmt: v => fmt(v, 'm'), yfmt: v => v.toFixed(3) });
    pa.wrap.style.height = '200px'; c1.append(strip, scale);
    const c2 = card('Energy levels of hydrogen', 'E_n = −R∞hc / n² = −13.6 eV / n². An electron dropping from n₁ to n₂ emits a photon of energy E_n₁ − E_n₂ and wavelength λ = hc / ΔE; going up instead needs that energy from a collision. From n = ∞ the step is the ionization energy.');
    const lad = new LevelLadder(); const t2 = h('div'); c2.append(lad.el, t2);
    const c3 = card('Thermal speeds', 'Mean thermal speed v̄ = √(8kT/πm) for electrons and the chosen ion at the same temperature.');
    const t3 = h('div'); c3.append(t3);
    return { el: h('div', {}, c1, h('div', { class: 'cf-grid2b' }, c2, c3)), pa, strip, scale, lad, t2, t3 };
  })();
  const showMode = () => { modeSeg.set(S.mode); modeHost.replaceChildren(V[S.mode].el); };

  const build = () => {
    const s0 = section('Particle and fields');
    eCtl = bound(S, 'E', 'Electric field E', 1, 1e6, { log: true, digits: 0, unit: 'V/m', onInput: run, format: v => v.toPrecision(3) });
    bCtl = bound(S, 'B', 'Magnetic field B', 1e-5, 1, { log: true, digits: 5, unit: 'T', onInput: run, format: v => v.toPrecision(3) });
    put(s0.body,
      boundSeg(S, 'sp', 'Ion', SPECIES, () => { build(); run(); }, 'Xenon is the usual ion-engine propellant: heavy (more thrust per watt at a given Isp) and easy to ionize.'),
      ...(S.sp === 'custom' ? [bound(S, 'A', 'Mass number A', 1, 250, { step: 1, digits: 0, onInput: run }), bound(S, 'Z', 'Charge number Z', 1, 3, { step: 1, digits: 0, onInput: run })] : []),
      eCtl, bCtl,
      bound(S, 'u0', 'Starting speed', 10, 1e6, { log: true, digits: 0, unit: 'm/s', onInput: run, format: v => v.toPrecision(3) }),
      bound(S, 'dphi', 'Potential drop Δφ', 1, 5000, { log: true, digits: 0, unit: 'V', onInput: run, tip: 'The voltage an ion falls through. The boxes in the picture are Δφ/E wide, so ions leaving them have fallen through exactly this.' }));
    const out = [s0.el];
    if (S.mode === 'atoms') {
      const s1 = section('Gas and transition');
      put(s1.body,
        bound(S, 'n', 'Target density n', 1e15, 1e23, { log: true, digits: 2, unit: 'm⁻³', onInput: run, format: v => v.toExponential(2) }),
        bound(S, 'Q', 'Cross-section Q', 1e-21, 1e-17, { log: true, digits: 2, unit: 'm²', onInput: run, format: v => v.toExponential(2), tip: 'Xenon\'s ionization cross-section peaks near 5 × 10⁻²⁰ m²; charge exchange is a few times 10⁻¹⁹ m².' }),
        bound(S, 'T', 'Temperature', 0.01, 100, { log: true, digits: 2, unit: 'eV', onInput: run }),
        n1Ctl = bound(S, 'n1', 'Upper level n₁', 2, INF, { step: 1, digits: 0, onInput: () => { if (S.n2 >= S.n1) { S.n2 = S.n1 - 1; n2Ctl.set(S.n2); } run(); }, format: v => (v >= INF ? '∞' : String(v)) }),
        n2Ctl = bound(S, 'n2', 'Lower level n₂', 1, 7, { step: 1, digits: 0, onInput: () => { if (S.n2 >= S.n1) { S.n1 = Math.min(INF, S.n2 + 1); n1Ctl.set(S.n1); } run(); } }));
      out.push(s1.el);
    }
    controls.replaceChildren(...out);
  };

  function run() {
    const c = n => cssVar(n), el = E.species('e'), ion = S.sp === 'custom' ? E.species({ A: S.A, Z: S.Z }) : E.species(S.sp);
    const D = Math.min(10, Math.max(1e-5, S.dphi / S.E));
    scene.set({ E: S.E, B: S.B, u0: S.u0, sp: S.sp, D, custom: S.sp === 'custom' ? { A: S.A, Z: S.Z } : null });
    const row = sp => {
      const ue = E.exitSpeed({ q: sp.q, m: sp.m, dphi: S.dphi }), Om = E.cyclotron({ q: sp.q, m: sp.m, B: S.B }), rL = E.larmor({ u: S.u0, q: sp.q, m: sp.m, B: S.B });
      return { ue, Om, rL };
    };
    const re = row(el), ri = row(ion), vd = E.exbDrift({ E: S.E, B: S.B });
    const trapped = re.rL < D, free = ri.rL > D;

    if (S.mode === 'fields') {
      V.fields.t1.replaceChildren(table(['', 'Electron', ion.label + ' ion'], [
        ['Mass', fmt(el.m, 'kg'), fmt(ion.m, 'kg') + ` (${(ion.m / el.m).toFixed(0)} × m_e)`],
        ['Exit speed through Δφ', fmt(re.ue, 'm/s'), fmt(ri.ue, 'm/s')],
        ['Cyclotron frequency Ω_c', fmt(re.Om, 'rad/s'), fmt(ri.Om, 'rad/s')],
        ['Larmor radius at u₀', fmt(re.rL, 'm'), fmt(ri.rL, 'm')],
        { cells: ['Trapped in the box?', trapped ? 'yes: r_L < box' : 'no', free ? 'no: r_L > box' : 'yes'], hl: trapped && free },
        ['E×B drift', fmt(vd, 'm/s'), fmt(vd, 'm/s')],
      ]));
    } else {
      const v = V.atoms, lam = E.meanFreePath({ n: S.n, Q: S.Q }), Tk = S.T * E.QE / E.KB;
      const xs = Array.from({ length: 80 }, (_, i) => i / 79 * 5 * lam);
      v.pa.setData({ series: [{ x: xs, y: xs.map(x => Math.exp(-x / lam)), color: c('--accent'), width: 2.4, label: 'Γ/Γ₀' }],
        vlines: [{ x: lam, color: c('--text-3') }] });
      v.pa.setOpts({ ylim: [0, 1.02], legend: false });
      v.strip.style.background = `linear-gradient(90deg, ${[0, 1, 2, 3, 4, 5].map(k => `color-mix(in srgb, var(--accent) ${(100 * Math.exp(-k)).toFixed(1)}%, transparent) ${k * 20}%`).join(', ')})`;
      v.scale.replaceChildren(...[0, 1, 2, 3, 4, 5].map(k => h('span', {}, k ? `${k}λ` : '0')));
      v.lad.set({ n1: S.n1, n2: S.n2 });
      const ph = S.n1 >= INF ? { eV: E.RYDBERG_EV / (S.n2 * S.n2) } : E.photon({ n1: S.n1, n2: S.n2 });
      const lamP = 1239.84193 / ph.eV;   // nm
      const band = lamP < 380 ? 'ultraviolet' : lamP <= 750 ? 'visible' : 'infrared';
      v.t2.replaceChildren(table(['Transition', 'Value'], [
        ['n₁ → n₂', `${S.n1 >= INF ? '∞' : S.n1} → ${S.n2}`], ['Photon energy', ph.eV.toFixed(3) + ' eV'],
        { cells: ['Wavelength', `${lamP.toFixed(1)} nm (${band})`], hl: true },
      ]));
      const ve = E.thermalSpeed({ T: Tk, m: el.m }), vi = E.thermalSpeed({ T: Tk, m: ion.m });
      v.t3.replaceChildren(table(['', 'Electron', ion.label]
        , [['v̄ = √(8kT/πm)', fmt(ve, 'm/s'), fmt(vi, 'm/s')], ['√(kT/m)', fmt(Math.sqrt(E.KB * Tk / el.m), 'm/s'), fmt(Math.sqrt(E.KB * Tk / ion.m), 'm/s')],
          ['Collision frequency ν = nQv̄', fmt(E.collisionFreq({ n: S.n, Q: S.Q, v: ve }), 'Hz'), fmt(E.collisionFreq({ n: S.n, Q: S.Q, v: vi }), 'Hz')]]),
        h('p', { class: 'hint' }, 'The lecture quotes 750 km/s and 1.5 km/s for xenon at 3 eV: those match √(kT/m). The mean speed of a Maxwellian is √(8/π) ≈ 1.6 times larger.'));
    }

    const lamM = E.meanFreePath({ n: S.n, Q: S.Q });
    metrics.set([
      { k: 'Ion exit speed', v: fmt(ri.ue, 'm/s'), s: `through ${fmt(S.dphi, 'V')}` },
      { k: 'Electron Ω_c', v: fmt(re.Om, 'rad/s'), s: `ion ${fmt(ri.Om, 'rad/s')}` },
      { k: 'Larmor radius', v: fmt(re.rL, 'm'), s: `electron; ion ${fmt(ri.rL, 'm')}` },
      { k: 'E×B drift', v: fmt(vd, 'm/s'), s: 'E / B, any species', cls: vd > 3e8 ? 'bad' : '' },
      { k: 'Mean free path', v: fmt(lamM, 'm'), s: `n ${S.n.toExponential(1)} m⁻³` },
    ]);

    const L = [];
    if (trapped && free) L.push({ type: 'g', t: 'Electrons trapped, ions free: a Hall thruster', d: `The electron Larmor radius (${fmt(re.rL, 'm')}) is far smaller than the ${fmt(D, 'm')} box, so electrons are held by B and can only drift sideways at E/B; the ions\' radius (${fmt(ri.rL, 'm')}) is larger than the box, so they are accelerated out almost unbent.` });
    else if (!trapped) L.push({ type: 'i', t: 'Electrons are not trapped', d: `With B = ${fmt(S.B, 'T')} the electron Larmor radius (${fmt(re.rL, 'm')}) is larger than the box: the field is too weak (or the electrons too fast) to hold them. Raise B.` });
    else L.push({ type: 'w', t: 'Ions are magnetized too', d: `The ion Larmor radius (${fmt(ri.rL, 'm')}) is smaller than the box, so ions also gyrate and drift instead of leaving. A Hall thruster needs B strong enough for electrons but weak enough for ions.` });
    L.push({ type: 'i', t: `${(ion.m / el.m).toFixed(0)} electron masses per ion`, d: 'At the same energy an electron moves √(m_i/m_e) faster than an ion and gyrates m_i/m_e faster. That one ratio is why electrons can carry current and be confined while ions carry the momentum.' });
    if (vd > 3e8) L.push({ type: 'b', t: 'E/B exceeds the speed of light', d: 'The non-relativistic drift E/B is meaningless here; real fields of this kind never reach it. Raise B or lower E.' });
    insightsList(insEl, L);
  }
  build(); showMode();
  return { controls, main, show() { run(); }, destroy() { scene.destroy(); V.atoms.lad.destroy(); } };
}
