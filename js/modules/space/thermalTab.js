// Electrothermal (lectures 21–22): resistojets, arcjets and RF thrusters heat the propellant electrically and
// expand it in a nozzle. The picture shows the device working and where the electrical power goes; four sub-views
// below cover performance, high-temperature hydrogen (frozen flow), hydrazine decomposition and electric arcs.
import { h, cssVar, section, segmented } from '../../lib/ui.js';
import { Plot } from '../../lib/plot.js';
import * as E from '../../solvers/electric.js';
import { bound, boundSeg, metricsGrid, insightsList, card, put, table, fmt } from './common.js';
import { ArcjetScene } from './arcjetScene.js';
import { Scene } from './scene.js';

const PROPS = [{ value: 'H2', label: 'H₂' }, { value: 'N2H4', label: 'N₂H₄' }, { value: 'NH3', label: 'NH₃' }, { value: 'He', label: 'He' }, { value: 'Ar', label: 'Ar' }];
const TYPES = [{ value: 'resistojet', label: 'Resistojet' }, { value: 'arcjet', label: 'Arcjet' }, { value: 'rf', label: 'RF / helicon' }];
const MODES = [{ value: 'perf', label: 'Performance' }, { value: 'h2', label: 'Hot hydrogen' }, { value: 'n2h4', label: 'Hydrazine' }, { value: 'arcs', label: 'Arcs' }];
const HEATER_MAX = 2700;   // K, roughly what a refractory-metal resistojet heater survives
const ATM = 101325;

// the discharge V–I curve with its regions, and the two arc instabilities (lecture 22 p40, p43)
class ArcSketch extends Scene {
  constructor() { super({ cls: 'sp-arcs' }); delete this.el.dataset.fill; this.el.__setInsets = null; }
  paint(g, b) {
    const acc = this.col('--accent'), line = this.col('--line-strong');
    const w = Math.max(160, Math.min(b.w * 0.6, b.w - 330)), x0 = b.x + 34, y0 = b.y + 10, hh = b.h - 40;
    const P = [['O', 0, 0], ['A', 0.1, 0.3], ['B', 0.24, 0.36], ['C', 0.36, 0.78], ['D', 0.44, 0.95], ['E', 0.52, 0.5], ['F', 0.7, 0.55], ['G', 0.8, 0.82], ['H', 1, 0.16]];
    const X = u => x0 + u * w, Y = v => y0 + hh * (1 - v);
    g.strokeStyle = line; g.lineWidth = 1; g.beginPath(); g.moveTo(x0, y0); g.lineTo(x0, y0 + hh); g.lineTo(x0 + w, y0 + hh); g.stroke();
    g.strokeStyle = acc; g.lineWidth = 2.2; g.beginPath();
    P.forEach(([, u, v], i) => (i ? g.lineTo(X(u), Y(v)) : g.moveTo(X(u), Y(v))));
    // the arc region falls steeply after G: draw G→H as a curve
    g.stroke();
    for (const [n, u, v] of P) { g.fillStyle = acc; g.beginPath(); g.arc(X(u), Y(v), 3, 0, 7); g.fill(); this.label(g, n, X(u) + 5, Y(v) - 3, { color: '--text' }); }
    this.label(g, 'discharge current (log)', x0 + w / 2, y0 + hh + 18, { align: 'center', color: '--text-3' });
    g.save(); g.translate(x0 - 14, y0 + hh / 2); g.rotate(-Math.PI / 2); this.label(g, 'voltage', 0, 0, { align: 'center', color: '--text-3' }); g.restore();
    // region names beside the curve
    let y = y0 + 6;
    for (const r of E.DISCHARGE_REGIONS) { this.label(g, r.id, x0 + w + 20, y + 12, { color: '--text' }); this.label(g, r.label, x0 + w + 60, y + 12); y += 18; }
    // sausage and kink sketches
    const sy = y + 18, sx = x0 + w + 24, L = Math.min(150, b.x + b.w - sx - 10);
    if (sy + 46 < b.y + b.h && L > 60) {
      const col = this.col('--t-3'); g.fillStyle = col; g.globalAlpha = 0.8;
      g.beginPath();
      for (let i = 0; i <= 40; i++) { const u = i / 40, r = 6 * (1 - 0.6 * Math.cos(u * Math.PI * 6) ** 2); const px = sx + u * L; i ? g.lineTo(px, sy - r) : g.moveTo(px, sy - r); }
      for (let i = 40; i >= 0; i--) { const u = i / 40, r = 6 * (1 - 0.6 * Math.cos(u * Math.PI * 6) ** 2); g.lineTo(sx + u * L, sy + r); }
      g.fill();
      g.strokeStyle = col; g.lineWidth = 8; g.lineCap = 'round'; g.beginPath();
      for (let i = 0; i <= 40; i++) { const u = i / 40, px = sx + u * L, py = sy + 30 + 7 * Math.sin(u * Math.PI * 3); i ? g.lineTo(px, py) : g.moveTo(px, py); }
      g.stroke(); g.lineCap = 'butt'; g.globalAlpha = 1;
      this.label(g, 'sausage', sx + L + 8, sy + 5);
      this.label(g, 'kink', sx + L + 8, sy + 35);
    }
  }
}

export function thermalTab({ keep = o => o } = {}) {
  const S = keep({ type: 'arcjet', prop: 'N2H4', Tc: 3000, pc: 1e5, P: 2000, etaH: 0.85, etaN: 0.9, xi: 1, x: 0.4, mode: 'perf',
    T: 3000, dissoc: 0.6, a2: 0.3, a1: 0.4, a2p: 0.3, a1p: 0.4, phiW: 4.5, Ec: 1e8 });
  const controls = h('div'), main = h('div', { class: 'cf-main-inner' });
  const metrics = metricsGrid();
  const scene = new ArcjetScene();
  const sCard = card('Electrothermal thruster, in section', 'Electricity heats the propellant, and a nozzle turns the heat into exhaust speed. Particles are coloured by gas temperature. The bar shows where the electrical power goes: η = η_h η_f η_n. Drag the heater or the arc to change the power; switch the thruster type in the inputs.');
  sCard.append(scene.el);
  let pCtl = null;
  scene.onPower(P => { S.P = P; if (pCtl) pCtl.set(P); run(); });
  const modeSeg = segmented(MODES, S.mode, v => { S.mode = v; build(); showMode(); run(); });
  const modeHost = h('div');
  const insCard = card('What the thruster tells you'); const insEl = h('div'); insCard.append(insEl);
  main.append(metrics.el, sCard, h('div', { class: 'sp-modebar' }, modeSeg.el), modeHost, insCard);

  // ---- sub-view cards, built once
  const V = {};
  V.perf = (() => {
    const c1 = card('Where the energy goes', 'h_c is the stagnation enthalpy the gas carries out of the chamber, h_e the part still frozen in dissociation at the exit. Ideal expansion turns the difference into kinetic energy: ½uₑ² = h_c − h_e.');
    const t1 = h('div'); c1.append(t1);
    const c2 = card('Hydrazine resistojet: Isp = 2η_hx P₀ / (g₀F)', 'With a matched nozzle and negligible gas-generator enthalpy, all the thrust comes from the electrical heating (lecture 22 p34): for a given power, more thrust means less specific impulse.');
    const t2 = h('div'); c2.append(t2);
    const c3 = card('Flown and tested electrothermal thrusters', 'Quoted figures from the lectures. Choose one to set the thruster type, propellant and power; the model\'s Isp for your chamber settings is shown beside the quoted value.');
    const t3 = h('div'); c3.append(t3);
    return { el: h('div', {}, h('div', { class: 'cf-grid2b' }, c1, c2), c3), t1, t2, t3 };
  })();
  V.h2 = (() => {
    const c1 = card('Species fractions per original H₂ molecule', 'α₂ molecules, α₁ atoms, α₂⁺ molecular ions, α₁⁺ atomic ions. Atoms are conserved (α₂ + α₂⁺ + ½α₁ + ½α₁⁺ = 1), charge is neutral (α_e = α₂⁺ + α₁⁺), and the equation of state picks up the indicated factor p/ρ = α_p N₀kT (lecture 22 p7–12).');
    const t1 = h('div'); c1.append(t1);
    const c2 = card('Frozen against equilibrium exhaust speed', 'H₂ at temperature T with a fraction dissociated. In the chamber h_c = N₀[α₂·9/2 kT + α₁·5/2 kT + ½α₁E_d]; at the exit the fraction ξ of the dissociation is still frozen: h_e = ½ξα₁N₀E_d (lecture 22 p19–20).');
    const b2 = h('div', { class: 'sp-bars' }); c2.append(b2);
    const c3 = card('Worst-case frozen-flow efficiency of hydrogen', 'η̂_f = (h_c − h_e(ξ = 1)) / h_c against specific impulse at three chamber pressures. Higher pressure holds dissociation down at the temperature a given Isp needs, so less energy is locked away (lecture 22 p21).');
    const p3 = new Plot(c3, { xlabel: 'specific impulse (s)', ylabel: 'η̂_f', xname: 'Isp', yname: 'η̂_f', xfmt: v => v.toFixed(0) + ' s', yfmt: v => v.toFixed(3), legendPos: 'above' });
    p3.wrap.style.height = '260px';
    return { el: h('div', {}, h('div', { class: 'cf-grid2b' }, c1, c2), c3), t1, b2, p3 };
  })();
  V.n2h4 = (() => {
    const c1 = card('Adiabatic decomposition temperature', 'N₂H₄ → 4/3(1−x) NH₃ + 1/3(1+2x) N₂ + 2x H₂. The first step is fast and exothermic; the ammonia dissociation that follows is slow and endothermic, so the residence time in the catalyst bed sets x, and more x means a cooler gas (lecture 22 p24–27). Solved from the lecture\'s enthalpy curve fits.');
    const p1 = new Plot(c1, { xlabel: 'ammonia dissociation x', ylabel: 'T (K)', xname: 'x', yname: 'T', xfmt: v => v.toFixed(2), yfmt: v => v.toFixed(0) + ' K', legendPos: 'above' });
    p1.wrap.style.height = '240px';
    const c2 = card('Specific impulse and c*', 'Dissociation cools the gas but also lightens it. c* peaks near x ≈ 0.3; vacuum Isp is best as x → 0, which is why monopropellant thrusters keep x low while arcjets run 0.3–0.5 for life (lecture 22 p28–30). The model expands the mixture frozen to p_e/p_c = 8 × 10⁻⁴ with NASA thermodynamic data; the dots are the lecture\'s table.');
    const p2 = new Plot(c2, { xlabel: 'ammonia dissociation x', ylabel: 'Isp (s), c*/10 (m/s)', xname: 'x', yname: 'value', xfmt: v => v.toFixed(2), yfmt: v => v.toFixed(1), legendPos: 'above' });
    p2.wrap.style.height = '240px';
    const c3 = card('Lecture 22 table, p_e/p_c = 8 × 10⁻⁴ (ε ≈ 50)', 'The lecture\'s values beside this model at the same x.');
    const t3 = h('div'); c3.append(t3);
    return { el: h('div', {}, h('div', { class: 'cf-grid2b' }, c1, c2), c3), p1, p2, t3 };
  })();
  V.arcs = (() => {
    const c1 = card('From a spark to an arc', 'As the discharge current grows, a gap passes through the Townsend regions, breaks down, glows, and finally becomes an arc: the current is carried by electrons boiled off a hot cathode and the voltage falls (lecture 22 p40). Arcs are unstable to sausage (pinching) and kink modes; an axial magnetic field, a gas vortex or a constrictor holds them steady.');
    const sk = new ArcSketch(); c1.append(sk.el);
    const c2 = card('Thermionic emission from the cathode', 'Richardson–Dushman: j_e = A_r T² exp(−φ_eff / kT), with A_r = 60 A/cm²K². The field at the cathode surface lowers the work function (Schottky): φ_eff = φ_w − √(q E / 4πε₀). The glow-to-arc transition is the cathode getting hot enough to emit (lecture 22 p41).');
    const p2 = new Plot(c2, { xlabel: 'cathode temperature (K)', ylabel: 'j_e (A/m²)', logy: true, xname: 'T', yname: 'j_e', xfmt: v => v.toFixed(0) + ' K', yfmt: v => v.toExponential(2), legendPos: 'above' });
    p2.wrap.style.height = '260px';
    return { el: h('div', {}, c1, c2), sk, p2 };
  })();
  const showMode = () => { modeSeg.set(S.mode); modeHost.replaceChildren(V[S.mode].el); };

  const build = () => {
    const s0 = section('Thruster');
    put(s0.body,
      boundSeg(S, 'type', 'Heating method', TYPES, () => { build(); run(); }, 'Resistojet: a hot resistive element heats the gas. Arcjet: an electric arc through the gas itself. RF: radio-frequency waves heat a plasma with no electrode in the gas.'),
      boundSeg(S, 'prop', 'Propellant', PROPS, () => { build(); run(); }, 'Hydrazine is the most common: it decomposes on a catalyst first, so it arrives hot and storable. Hydrogen is lightest but dissociates, locking energy away (frozen flow).'),
      h('div', { class: 'sp-presets' }, ...E.ET_REFERENCE.map(r => h('button', { type: 'button', class: 'btn sm', title: r.note, onclick: () => {
        S.type = r.type; S.prop = r.prop; S.P = r.P; build(); run();
      } }, r.name))));
    const s1 = section('Chamber and losses');
    pCtl = bound(S, 'P', 'Electrical power', 10, 1e5, { log: true, digits: 0, unit: 'W', onInput: run, format: v => fmt(v, 'W') });
    put(s1.body,
      bound(S, 'Tc', 'Chamber temperature', 500, 12000, { step: 10, digits: 0, unit: 'K', onInput: run, tip: 'Mean gas temperature leaving the heating zone. A resistojet is limited by its heater (about 2700 K); an arc core runs at 10 000–20 000 K, so the mixed gas can be much hotter.' }),
      bound(S, 'pc', 'Chamber pressure', 0.001, 10, { log: true, digits: 3, unit: 'atm', scale: ATM, onInput: run }),
      pCtl,
      bound(S, 'etaH', 'Heating efficiency η_h', 0.05, 1, { step: 0.01, digits: 2, onInput: run, tip: 'Fraction of the electrical power that ends up in the gas; the rest heats the electrodes and walls and is radiated away.' }),
      bound(S, 'etaN', 'Nozzle efficiency η_n', 0.05, 1, { step: 0.01, digits: 2, onInput: run, tip: 'Divergence, boundary-layer and incomplete-expansion losses.' }),
      bound(S, 'xi', 'Frozen fraction ξ', 0, 1, { step: 0.01, digits: 2, onInput: run, tip: 'Fraction of the chamber\'s dissociation still frozen at the nozzle exit. 0: the atoms recombine and give their energy back (equilibrium). 1: none recombine, so that energy leaves unused (frozen flow). Small, fast-expanding thrusters are close to 1.' }),
      ...(S.prop === 'N2H4' || S.mode === 'n2h4' ? [bound(S, 'x', 'Ammonia dissociation x', 0, 1, { step: 0.01, digits: 2, onInput: run, tip: 'Fraction of the ammonia from the catalyst bed that has dissociated into N₂ and H₂; set by the residence time in the bed. Matters for a resistojet (the arc decomposes everything).' })] : []));
    const out = [s0.el, s1.el];
    if (S.mode === 'h2') {
      const s2 = section('Hot hydrogen');
      put(s2.body,
        bound(S, 'T', 'Gas temperature', 300, 6000, { step: 10, digits: 0, unit: 'K', onInput: run }),
        bound(S, 'dissoc', 'Fraction dissociated', 0, 1, { step: 0.01, digits: 2, onInput: run, tip: 'The lecture\'s example: 0.01 atm and 3000 K, 60 % dissociated.' }),
        bound(S, 'a2', 'α₂ molecules', 0, 1, { step: 0.01, digits: 2, onInput: run }), bound(S, 'a1', 'α₁ atoms', 0, 2, { step: 0.01, digits: 2, onInput: run }),
        bound(S, 'a2p', 'α₂⁺ molecular ions', 0, 1, { step: 0.01, digits: 2, onInput: run }), bound(S, 'a1p', 'α₁⁺ atomic ions', 0, 2, { step: 0.01, digits: 2, onInput: run }));
      out.push(s2.el);
    }
    if (S.mode === 'arcs') {
      const s2 = section('Cathode');
      put(s2.body,
        bound(S, 'phiW', 'Work function φ_w', 2, 6, { step: 0.05, digits: 2, unit: 'eV', onInput: run, tip: 'Tungsten 4.5 eV; thoriated tungsten about 2.6 eV, which is why it is used for cathodes.' }),
        bound(S, 'Ec', 'Surface field E', 1e5, 1e10, { log: true, digits: 2, unit: 'V/m', onInput: run, format: v => v.toExponential(2) }));
      out.push(s2.el);
    }
    controls.replaceChildren(...out);
  };

  function run() {
    const c = n => cssVar(n);
    const r = E.etPerformance({ prop: S.prop, type: S.type, Tc: S.Tc, pc: S.pc, P: S.P, etaH: S.etaH, etaN: S.etaN, xi: S.xi, x: S.x });
    const tooHot = S.type === 'resistojet' && S.Tc > HEATER_MAX;
    const Tbed = S.prop === 'N2H4' ? E.hydrazine(S.x).T : 300;
    scene.set({ type: S.type, Tc: S.Tc, ue: r.ue, P: S.P, budget: r.budget, Tbed: Math.min(Tbed, S.Tc), over: tooHot, overText: `Heater above ~${HEATER_MAX} K` });

    if (S.mode === 'perf') {
      const v = V.perf;
      v.t1.replaceChildren(table(['Quantity', 'Value'], [
        ['Chamber enthalpy h_c', fmt(r.hc, 'J/kg')], ['Frozen at exit h_e', fmt(r.he, 'J/kg')],
        ['H₂ dissociated in the chamber', (100 * r.alpha).toFixed(1) + ' %'], ['Mean molar mass', (r.MW * 1000).toFixed(2) + ' g/mol'],
        ['Heating η_h', S.etaH.toFixed(2)], ['Frozen flow η_f = (h_c − h_e)/h_c', r.etaF.toFixed(3)], ['Nozzle η_n', S.etaN.toFixed(2)],
        { cells: ['Overall η = η_h η_f η_n', r.eta.toFixed(3)], hl: true },
        ['Ideal uₑ = √(2h_c)', fmt(Math.sqrt(2 * r.hc), 'm/s')], ['Mass flow ṁ = η_h P / h_c', fmt(r.mdot * 1000, 'g/s')],
      ]));
      const IspR = E.resistojetIsp({ etaHx: S.etaH, P0: S.P, F: r.F });
      v.t2.replaceChildren(table(['Quantity', 'Value'], [['η_hx (heat exchange)', S.etaH.toFixed(2)], ['P₀', fmt(S.P, 'W')], ['F', fmt(r.F, 'N')],
        { cells: ['Isp = 2η_hx P₀ / (g₀F)', Number.isFinite(IspR) ? IspR.toFixed(0) + ' s' : '—'], hl: true }]),
        h('p', { class: 'hint' }, 'This formula ignores the gas generator\'s own enthalpy and the nozzle loss, so it sits above the full model\'s Isp.'));
      v.t3.replaceChildren(table(['Device', 'Power', 'Thrust', 'Quoted Isp', 'Notes'], E.ET_REFERENCE.map(d => ({
        cells: [d.name, fmt(d.P, 'W'), fmt(d.F, 'N'), (d.type === 'rf' ? '4 000–10 000' : '≥ ' + d.Isp).replace('≥ 303', '303') + ' s', d.note], hl: d.type === S.type }))));
    } else if (S.mode === 'h2') {
      const v = V.h2, mix = E.hydrogenMix({ a2: S.a2, a1: S.a1, a2p: S.a2p, a1p: S.a1p }), ok = Math.abs(mix.atomCheck - 1) < 0.005;
      v.t1.replaceChildren(table(['Quantity', 'Value'], [['Free electrons α_e = α₂⁺ + α₁⁺', mix.alphaE.toFixed(3)], ['Indicated factor α_p', mix.alphaP.toFixed(3)],
        { cells: ['Atoms conserved: α₂ + α₂⁺ + ½α₁ + ½α₁⁺', mix.atomCheck.toFixed(3) + (ok ? ' ✓' : ' ≠ 1: not a possible mixture')], hl: !ok }]));
      const u = xi => E.hydrogenUe({ T: S.T, dissoc: S.dissoc, xi }).ue, u0 = u(0), umax = Math.max(u0, 1);
      const bar = (label, val, cls) => h('div', { class: 'sp-bar' }, h('span', {}, label), h('i', { class: cls, style: { width: (100 * val / umax).toFixed(1) + '%' } }), h('b', { class: 'num' }, fmt(val, 'm/s')));
      v.b2.replaceChildren(bar('Equilibrium, ξ = 0', u0, ''), bar(`Your ξ = ${S.xi.toFixed(2)}`, u(S.xi), ''), bar('Frozen, ξ = 1', u(1), 'cool'));
      const Is = Array.from({ length: 60 }, (_, i) => 500 + i * 35);
      const cols = ['--t-1', '--text-2', '--accent'];
      v.p3.setData({ series: [0.1, 1, 10].map((pa, i) => ({ x: Is, y: E.frozenEfficiencyCurve({ p: pa * ATM, Isps: Is }), color: c(cols[i]), width: 2, label: `${pa} atm` })),
        vlines: [{ x: r.Isp, color: c('--text-3') }] });
      v.p3.setOpts({ ylim: [0, 1.02], xlim: [500, 2600] });
    } else if (S.mode === 'n2h4') {
      const v = V.n2h4, xs = Array.from({ length: 41 }, (_, i) => i / 40), hz = xs.map(x => E.hydrazine(x)), T = E.HYDRAZINE_TABLE, cur = E.hydrazine(S.x);
      v.p1.setData({ series: [
        { x: xs, y: hz.map(q => q.T), color: c('--t-2'), width: 2.4, label: 'from the lecture\'s curve fits' },
        { x: T.map(r => r[0]), y: T.map(r => r[1]), color: c('--text-2'), line: false, points: true, pointSize: 4, hollow: T.map(() => true), label: 'lecture table' },
        { x: [S.x], y: [cur.T], color: c('--accent'), line: false, points: true, pointSize: 6, label: `x = ${S.x.toFixed(2)}` },
      ] });
      v.p2.setData({ series: [
        { x: xs, y: hz.map(q => q.Isp), color: c('--accent'), width: 2.4, label: 'Isp, frozen expansion (model)' },
        { x: T.map(r => r[0]), y: T.map(r => r[4]), color: c('--text-2'), line: false, points: true, pointSize: 4, hollow: T.map(() => true), label: 'Isp, lecture table' },
        { x: xs, y: hz.map(q => q.cstar / 10), color: c('--v-1'), width: 1.8, dash: [6, 4], label: 'c* / 10' },
      ], vlines: [{ x: S.x, color: c('--text-3') }] });
      v.t3.replaceChildren(table(['x', 'T (K)', 'γ', 'MW (g/mol)', 'Isp, lecture (s)', 'T, model (K)', 'MW, model', 'Isp, model (s)', 'c* (m/s)'],
        T.map(row => { const m = E.hydrazine(row[0]); return { cells: [row[0].toFixed(1), row[1], row[2].toFixed(3), row[3].toFixed(row[3] < 11 ? 2 : 1), row[4].toFixed(1), m.T.toFixed(0), (m.MW * 1000).toFixed(2), m.Isp.toFixed(1), m.cstar.toFixed(0)], hl: Math.abs(row[0] - S.x) < 0.1 }; })));
    } else {
      const v = V.arcs, Ts = Array.from({ length: 80 }, (_, i) => 1000 + i * 50), pe = E.phiEff({ phiW: S.phiW, E: S.Ec });
      v.p2.setData({ series: [
        { x: Ts, y: Ts.map(T => E.richardson({ T, phi: S.phiW })), color: c('--text-2'), width: 1.8, dash: [6, 4], label: `zero field, φ_w = ${S.phiW.toFixed(2)} eV` },
        { x: Ts, y: Ts.map(T => E.richardson({ T, phi: pe })), color: c('--accent'), width: 2.4, label: `Schottky, φ_eff = ${pe.toFixed(2)} eV` },
      ] });
      v.p2.setOpts({ ylim: [1e-4, 1e10] });
      v.sk.draw();
    }

    metrics.set([
      { k: 'Exhaust speed', v: fmt(r.ue, 'm/s'), s: `Isp ${r.Isp.toFixed(0)} s` },
      { k: 'Thrust', v: fmt(r.F, 'N'), s: `ṁ ${fmt(r.mdot * 1000, 'g/s')}` },
      { k: 'Thrust per power', v: (r.FP * 1e6).toPrecision(3) + ' mN/kW', s: 'F/P = 2η/uₑ' },
      { k: 'Overall efficiency', v: (100 * r.eta).toFixed(1) + ' %', s: 'η = η_h η_f η_n' },
      { k: 'Frozen-flow η_f', v: r.etaF.toFixed(3), s: `${(100 * r.alpha).toFixed(1)} % of H₂ dissociated`, cls: r.etaF < 0.6 ? 'warn' : '' },
    ]);

    const L = [];
    if (tooHot) L.push({ type: 'b', t: `${S.Tc} K is beyond a resistojet heater`, d: `Refractory-metal heaters survive about ${HEATER_MAX} K. Hotter gas needs the heat put straight into the gas: an arcjet or an RF discharge.` });
    if (r.budget.frozen > 0.15) L.push({ type: 'w', t: `${(100 * r.budget.frozen).toFixed(0)} % of the power leaves as frozen flow`, d: `At ${S.Tc} K and ${(S.pc / ATM).toPrecision(2)} atm, ${(100 * r.alpha).toFixed(0)} % of the hydrogen is dissociated, and with ξ = ${S.xi.toFixed(2)} most of that energy never comes back in the nozzle. Higher pressure, a longer nozzle or a propellant with less hydrogen all reduce it (lecture 22 p21).` });
    else L.push({ type: 'g', t: 'Little energy lost to frozen flow', d: 'The gas is not hot enough, or not dissociated enough, for frozen flow to matter: most of the heating power reaches the nozzle.' });
    L.push({ type: 'i', t: `${(r.FP * 1e6).toPrecision(3)} mN per kilowatt at ${r.Isp.toFixed(0)} s`, d: 'Electrothermal thrusters sit at the high-thrust, low-Isp end of electric propulsion: their exhaust speed is still set by how hot the gas can be made, like a chemical rocket.' });
    insightsList(insEl, L);
  }
  build(); showMode();
  return { controls, main, show() { run(); }, destroy() { scene.destroy(); V.arcs.sk.destroy(); } };
}
