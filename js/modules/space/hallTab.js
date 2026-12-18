// Hall thrusters (lecture 24): a radial magnetic field traps electrons in an azimuthal Hall current; the ions they
// make fall through the quasi-neutral potential drop, so there is no space-charge limit. Hollow cathodes supply and
// neutralize the electrons by thermionic emission.
import { h, cssVar, section } from '../../lib/ui.js';
import { Plot } from '../../lib/plot.js';
import * as E from '../../solvers/electric.js';
import { bound, boundSeg, metricsGrid, insightsList, card, put, table, fmt } from './common.js';
import { HallScene } from './hallScene.js';
import { Scene } from './scene.js';
import { ramps, rgb } from '../../lib/kit.js';

const PROPS = [{ value: 'Xe', label: 'Xe' }, { value: 'Kr', label: 'Kr' }, { value: 'Ar', label: 'Ar' }];

// a hollow cathode in section, parts labelled (lecture 24 p33–35)
class CathodeSketch extends Scene {
  constructor() { super({ cls: 'sp-cathode' }); delete this.el.dataset.fill; this.el.__setInsets = null; this.state = { T: 1700, Tmax: 2000 }; this.animate(true); }
  paint(g, b) {
    const s = Math.min(b.w / 12, b.h / 6), x0 = b.x + (b.w - 10.5 * s) / 2, cy = b.y + b.h / 2, X = u => x0 + u * s, Y = v => cy - v * s;
    const wall = this.col('--text-2'), f = Math.min(1, this.state.T / 2400), over = this.state.T > this.state.Tmax;
    for (const sg of [1, -1]) {
      g.fillStyle = this.col('--surface'); g.strokeStyle = wall; g.lineWidth = 1.4;
      g.fillRect(X(0), Y(sg > 0 ? 1.1 : -0.75), 8 * s, 0.35 * s); g.strokeRect(X(0), Y(sg > 0 ? 1.1 : -0.75), 8 * s, 0.35 * s);            // cathode tube
      g.fillStyle = rgb(ramps.temperature(f), 1); g.fillRect(X(4.5), Y(sg > 0 ? 0.75 : -0.45), 3.3 * s, 0.3 * s);                    // insert, glowing
      g.strokeStyle = this.col('--t-1'); g.lineWidth = 2; g.beginPath();
      for (let u = 4.4; u <= 7.9; u += 0.05) { const v = sg * (1.3 + 0.1 * Math.sin(u * 18)); u === 4.4 ? g.moveTo(X(u), Y(v)) : g.lineTo(X(u), Y(v)); }
      g.stroke();                                                                                                                      // heater
      g.strokeStyle = this.col('--line-strong'); g.lineWidth = 1; g.strokeRect(X(4.2), Y(sg > 0 ? 1.75 : -1.5), 3.9 * s, 0.25 * s); // sheathing
      g.strokeStyle = wall; g.lineWidth = 2; g.beginPath(); g.moveTo(X(9.3), Y(sg * 2.1)); g.lineTo(X(9.3), Y(sg * 0.45)); g.lineTo(X(9.7), Y(sg * 0.45)); g.stroke(); // keeper
      g.lineWidth = 2.6; g.beginPath(); g.moveTo(X(8), Y(sg * 1.1)); g.lineTo(X(8), Y(sg * 0.12)); g.stroke();                     // orifice plate
    }
    // emitted electrons leaving through the orifice
    g.fillStyle = this.col('--v-1');
    for (let k = 0; k < 8; k++) { const u = 8.2 + (k * 0.37 + this.t * 2) % 3, v = Math.sin(k * 2.1) * 0.15 * (u - 7.8); g.beginPath(); g.arc(X(u), Y(v), 1.8, 0, 7); g.fill(); }
    this.label(g, 'Insert (emitter)', X(6.1), Y(0.1) + 5, { align: 'center', color: over ? '--hl' : '--text' });
    this.label(g, 'Heater', X(4.3), Y(1.45) - 2, { align: 'right' });
    this.label(g, 'Reflective sheathing', X(6.1), Y(2.0) - 4, { align: 'center' });
    this.label(g, 'Orifice plate', X(8.15), Y(-0.5) + 5, { align: 'left' });
    this.label(g, 'Keeper', X(9.5), Y(2.1) - 4, { align: 'center' });
    this.label(g, 'Gas in', X(0.1), Y(0) + 5, { color: '--text-3' });
  }
  step() {}
}
export function hallTab({ keep = o => o } = {}) {
  const S = keep({ prop: 'Xe', Vd: 300, Jd: 4.5, phiC: 15, i: 0.2, Z: 1, B: 0.02, channels: 1, cathode: 'LaB6', Tk: 1700, divergence: 45 });
  const controls = h('div'), main = h('div', { class: 'cf-main-inner' });
  const metrics = metricsGrid();
  const scene = new HallScene();
  const sCard = card('Hall thruster, in section', 'Gas enters through the anode at the back of the annular channel. The radial magnetic field near the exit traps electrons from the cathode in an azimuthal E×B drift, the Hall current (end-on, top right). They ionize the gas, and the ions, too heavy to be held, fall through the potential drop and leave in a wide beam. Drag the anode to change the discharge voltage.');
  sCard.append(scene.el);
  let vCtl = null;
  scene.onVoltage(v => { S.Vd = v; vCtl && vCtl.set(v); run(); });
  const c1 = card('Hollow cathode', 'One cathode starts and sustains the discharge and neutralizes the beam (a second is carried as a spare). A heater brings a low-work-function insert to emitting temperature; the orifice plate keeps the internal plasma dense; the sheathing reflects heat back; the keeper starts the discharge and shields the insert from ion erosion.');
  const sk = new CathodeSketch(); c1.append(sk.el);
  const c2 = card('Thermionic emission of the two inserts', 'j_e = A_G T² exp(−qφ_eff/kT) with A_G = λ_R A₀ = 0.5 × 120 A/cm²K² and φ_eff = φ₀ + αT: LaB₆ 2.66 eV + 1.23 × 10⁻⁴ eV/K, BaO-W 1.67 eV + 2.82 × 10⁻⁴ eV/K (lecture 24 p36). BaO-W emits at lower temperature; LaB₆ tolerates far more heat and contamination.');
  const p2 = new Plot(c2, { xlabel: 'insert temperature (K)', ylabel: 'j_e (A/cm²)', logy: true, xname: 'T', yname: 'j_e', xfmt: v => v.toFixed(0) + ' K', yfmt: v => v.toPrecision(3) + ' A/cm²', legendPos: 'above' });
  p2.wrap.style.height = '240px';
  const c3 = card('Performance against discharge voltage', 'With the current split i and cathode potential held, raising V_d speeds the ions (Isp ∝ √φ_a) and lifts efficiency toward 1 − i, since the fixed cathode fall |φ_c| becomes a smaller share.');
  const p3 = new Plot(c3, { xlabel: 'discharge voltage V_d (V)', ylabel: 'Isp (s) / efficiency × 4000', xname: 'V_d', yname: 'value', xfmt: v => v.toFixed(0) + ' V', yfmt: v => v.toFixed(0), legendPos: 'above' });
  p3.wrap.style.height = '240px';
  const c4 = card('Hall thrusters, single and nested', 'Representative published figures. Nested channels share one magnetic circuit and cathode, packing more power into the same footprint. Choose one to load its voltage, current and channel count.');
  const t4 = h('div'); c4.append(t4);
  const insCard = card('What the thruster tells you'); const insEl = h('div'); insCard.append(insEl);
  main.append(metrics.el, sCard, h('div', { class: 'cf-grid2b' }, c1, c2), h('div', { class: 'cf-grid2b' }, c3, c4), insCard);

  const build = () => {
    const s0 = section('Discharge');
    vCtl = bound(S, 'Vd', 'Discharge voltage V_d', 50, 1000, { step: 5, digits: 0, unit: 'V', onInput: run, tip: 'Set by the power supply between anode and cathode: V_d = φ_a − φ_c.' });
    put(s0.body,
      boundSeg(S, 'prop', 'Propellant', PROPS, run),
      vCtl,
      bound(S, 'Jd', 'Discharge current J_d', 0.1, 200, { log: true, digits: 2, unit: 'A', onInput: run }),
      bound(S, 'phiC', 'Cathode potential |φ_c|', 0, 50, { step: 0.5, digits: 1, unit: 'V', onInput: run, tip: 'The cathode floats below ground during operation; the ions only fall through φ_a = V_d − |φ_c|.' }),
      bound(S, 'i', 'Electron current fraction i', 0, 1, { step: 0.01, digits: 2, onInput: run, tip: 'i = J_e / J_d: the share of the discharge current carried by electrons reaching the anode instead of ions leaving in the beam. Measured with a Faraday probe sweep.' }),
      bound(S, 'Z', 'Mean ion charge ⟨Z⟩', 1, 2, { step: 0.01, digits: 2, onInput: run }),
      bound(S, 'B', 'Radial field B', 0.002, 0.1, { log: true, digits: 4, unit: 'T', onInput: run }),
      bound(S, 'channels', 'Channels', 1, 3, { step: 1, digits: 0, onInput: run }),
      bound(S, 'divergence', 'Beam divergence half-angle', 20, 80, { step: 1, digits: 0, unit: '°', onInput: run }),
      h('div', { class: 'sp-presets' }, ...E.HALL_REFERENCE.map(r => h('button', { type: 'button', class: 'btn sm', title: r.note, onclick: () => { Object.assign(S, { Vd: r.Vd, Jd: r.P / r.Vd, channels: r.channels }); build(); run(); } }, r.name))));
    const s1 = section('Hollow cathode');
    put(s1.body,
      boundSeg(S, 'cathode', 'Insert', [{ value: 'LaB6', label: 'LaB₆' }, { value: 'BaOW', label: 'BaO-W 411' }], run),
      bound(S, 'Tk', 'Insert temperature', 1000, 2400, { step: 10, digits: 0, unit: 'K', onInput: run }));
    controls.replaceChildren(s0.el, s1.el);
  };

  function run() {
    const c = n => cssVar(n), r = E.hall({ prop: S.prop, Vd: S.Vd, Jd: S.Jd, phiC: S.phiC, i: S.i, Z: S.Z });
    const M = E.PROPELLANTS[S.prop] * E.MU, el = E.species('e');
    const rLe = E.larmor({ u: Math.sqrt(2 * E.QE * 10 / E.ME), q: el.q, m: el.m, B: S.B }), rLi = E.larmor({ u: r.ui, q: E.QE, m: M, B: S.B });
    const Ef = r.phiA / 0.025, drift = E.exbDrift({ E: Ef, B: S.B });
    scene.set({ Vd: S.Vd, ui: r.ui, Jb: r.Jb, i: S.i, B: S.B, channels: S.channels, divergence: S.divergence, drift });
    const mat = E.CATHODE_MATERIALS[S.cathode], je = E.richardsonCathode({ material: S.cathode, T: S.Tk }), over = S.Tk > mat.Tmax;
    sk.set({ T: S.Tk, Tmax: mat.Tmax });
    const Ts = Array.from({ length: 70 }, (_, k) => 1000 + k * 20);
    p2.setData({ series: [
      { x: Ts, y: Ts.map(T => E.richardsonCathode({ material: 'LaB6', T }) / 1e4), color: c('--accent'), width: 2.2, label: 'LaB₆' },
      { x: Ts, y: Ts.map(T => E.richardsonCathode({ material: 'BaOW', T }) / 1e4), color: c('--t-2'), width: 2.2, label: 'BaO-W 411' },
      { x: [S.Tk], y: [je / 1e4], color: over ? c('--hl') : c('--text'), line: false, points: true, pointSize: 6, label: `${mat.label} at ${S.Tk} K` },
    ] });
    p2.setOpts({ ylim: [1e-4, 1e3] });
    const Vs = Array.from({ length: 60 }, (_, k) => 50 + k * 16);
    const rs = Vs.map(V => E.hall({ prop: S.prop, Vd: V, Jd: S.Jd, phiC: S.phiC, i: S.i, Z: S.Z }));
    p3.setData({ series: [
      { x: Vs, y: rs.map(q => q.Isp), color: c('--accent'), width: 2.4, label: 'Isp (s)' },
      { x: Vs, y: rs.map(q => q.eta * 4000), color: c('--t-2'), width: 2, dash: [6, 4], label: 'efficiency × 4000' },
      { x: [S.Vd], y: [r.Isp], color: c('--text'), line: false, points: true, pointSize: 5, noLegend: true },
    ], vlines: [{ x: S.Vd, color: c('--text-3') }] });
    t4.replaceChildren(table(['Thruster', 'Channels', 'Power', 'Thrust', 'Isp', 'Notes'], E.HALL_REFERENCE.map(d => ({
      cells: [d.name, d.channels, fmt(d.P, 'W'), fmt(d.F, 'N'), d.Isp + ' s', d.note], hl: d.channels === S.channels && d.Vd === S.Vd }))));

    metrics.set([
      { k: 'Specific impulse', v: r.Isp.toFixed(0) + ' s', s: `uᵢ ${fmt(r.ui, 'm/s')}` },
      { k: 'Thrust', v: fmt(r.F, 'N'), s: `beam ${fmt(r.Jb, 'A')}` },
      { k: 'Jet power', v: fmt(r.Pj, 'W'), s: `of ${fmt(r.P, 'W')} discharge` },
      { k: 'Efficiency', v: (100 * r.eta).toFixed(1) + ' %', s: 'η = (1 − i)(1 − |φ_c|/V_d)' },
      { k: 'Thrust per power', v: (r.FP * 1e6).toPrecision(3) + ' mN/kW', s: `φ_a = ${r.phiA.toFixed(0)} V` },
    ]);

    const L = [];
    if (rLe < 0.025 && rLi > 0.025) L.push({ type: 'g', t: 'Electrons held, ions free', d: `At ${fmt(S.B, 'T')} a 10 eV electron circles on ${fmt(rLe, 'm')} but an exiting ion on ${fmt(rLi, 'm')}: the field traps electrons in the Hall current across a channel a few centimetres long while the ions pass straight through.` });
    else if (rLe >= 0.025) L.push({ type: 'w', t: 'Field too weak to trap electrons', d: `The electron Larmor radius (${fmt(rLe, 'm')}) is comparable to the channel: electrons would short straight to the anode. Raise B.` });
    else L.push({ type: 'w', t: 'Ions magnetized too', d: `The ion Larmor radius (${fmt(rLi, 'm')}) is smaller than the channel: ions would be turned. Lower B.` });
    if (S.i > 0.9) L.push({ type: 'b', t: 'Almost no beam', d: 'Nearly all the discharge current is electrons going to the anode: the power heats the anode instead of accelerating ions.' });
    L.push({ type: 'i', t: 'No space-charge limit', d: 'The acceleration zone is a quasi-neutral plasma, so unlike an ion engine the thrust density is not capped by the Child–Langmuir law; the price is a wide beam (40–80°) and ionization and acceleration tangled together.' });
    if (over) L.push({ type: 'b', t: `${mat.label} insert above ~${mat.Tmax} K`, d: `${mat.note}. Lower the temperature or use the other insert.` });
    else L.push({ type: 'i', t: `${mat.label} emits ${(je / 1e4).toPrecision(3)} A/cm² at ${S.Tk} K`, d: `${mat.note}.` });
    insightsList(insEl, L);
  }
  build();
  return { controls, main, show() { run(); }, destroy() { scene.destroy(); sk.destroy(); } };
}
