// Nuclear thermal: the reactor-heated hydrogen rocket working on the stage, the neutron chain that powers it
// (six-factor formula, prompt criticality), reactor power, and the four classes of core (lecture 21).
import { h, cssVar, section } from '../../lib/ui.js';
import { Plot } from '../../lib/plot.js';
import * as N from '../../solvers/nuclear.js';
import { bound, boundSeg, boundToggle, metricsGrid, insightsList, card, put, table, fmt } from './common.js';
import { ReactorScene } from './reactorScene.js';

const D2R = Math.PI / 180;

export function nuclearTab({ keep = o => o } = {}) {
  const S = keep({ eps: 1.03, Lf: 0.97, p: 0.71, Lt: 0.99, f: 0.79, eta: 1.8, tau: 1e-4, drums: 90,
    core: 'solid', Tc: 2700, pc: 40e5, area: 100, F: 333e3, dissoc: true,
    nN: 1e14, sigV: 1.29e-22, Vf: 0.1, rhoF: 19050, Afuel: 235 });
  const controls = h('div'), main = h('div', { class: 'cf-main-inner' });
  const metrics = metricsGrid();
  const scene = new ReactorScene();
  const sCard = card('Nuclear thermal rocket, in section', 'Liquid hydrogen cools the nozzle and the reflector, then flows through channels in the hot fuel elements and leaves through the nozzle. Turn the control drums (drag one) to change how many neutrons are absorbed: the dark poison side facing the core lowers k. Particles are coloured by gas temperature.');
  sCard.append(scene.el);
  let drumsCtl = null;
  scene.onDrums(a => { S.drums = a; if (drumsCtl) drumsCtl.set(a); run(); });

  const popCard = card('Neutron population over one second', 'n/n₀ = k^(t/τ). With a prompt generation time τ of about 10⁻⁴ s there are 10 000 generations a second, so k = 1.001 multiplies the population 21 900 times in one second and k = 0.999 all but stops it. Real reactors are controllable because a small fraction of neutrons are delayed by seconds.');
  const pp = new Plot(popCard, { xlabel: 'time (s)', ylabel: 'n / n₀', logy: true, xname: 't', yname: 'n/n0', xfmt: v => v.toFixed(3) + ' s', yfmt: v => v.toExponential(2), legendPos: 'above' });
  pp.wrap.style.height = '260px';
  const eCard = card('Energy per kilogram', 'Fission releases over six orders of magnitude more energy per kilogram than any chemical propellant (lecture 21). A chemical rocket\'s propellant is both its energy source and its exhaust; a nuclear rocket separates the two, so the exhaust can be the lightest gas there is.');
  const eEl = h('div', { class: 'sp-bars' }); eCard.append(eEl);
  const fCard = card('Where one fission\'s 200 MeV goes', 'Neutrinos escape, so about 190 MeV per fission is usable: 3.04 × 10⁻¹¹ J. Reactor power is the fission rate times this: R_f = n⟨σ_f v⟩ N_T w.');
  const fEl = h('div'); fCard.append(fEl);
  const rCard = card('Reactor power from the fission rate', 'R_f = n⟨σ_f v⟩ N_T w: neutron density times fission frequency per fuel atom times the number of fuel atoms N_T = (ρ_f/m_f)V times the energy per fission.');
  const rEl = h('div'); rCard.append(rEl);
  const cCard = card('Classes of nuclear thermal rocket', 'Hotter cores give more specific impulse but are harder to keep together. Isp values as quoted in lecture 21; real engines are reference points, not model outputs.');
  const cEl = h('div'); cCard.append(cEl);
  const insCard = card('What the reactor tells you'); const insEl = h('div'); insCard.append(insEl);
  main.append(metrics.el, sCard, h('div', { class: 'cf-grid2b' }, popCard, eCard), h('div', { class: 'cf-grid2b' }, fCard, rCard), cCard, insCard);

  const build = () => {
    const s0 = section('Neutron cycle');
    put(s0.body,
      bound(S, 'eps', 'Fast fission factor ε', 1, 1.1, { step: 0.001, digits: 3, onInput: run, tip: 'Extra neutrons from fission by fast neutrons before they slow down.' }),
      bound(S, 'Lf', 'Fast non-leakage L_f', 0.8, 1, { step: 0.001, digits: 3, onInput: run }),
      bound(S, 'p', 'Resonance escape p', 0.5, 0.95, { step: 0.001, digits: 3, onInput: run, tip: 'Fraction of neutrons not captured (by U-238 and others) while slowing down through the resonance energies.' }),
      bound(S, 'Lt', 'Thermal non-leakage L_t', 0.8, 1, { step: 0.001, digits: 3, onInput: run }),
      bound(S, 'f', 'Thermal utilization f', 0.5, 0.95, { step: 0.001, digits: 3, onInput: run, tip: 'Fraction of thermal neutrons absorbed in the fuel rather than elsewhere. The control drums change it: the drag on the picture moves f by up to ±0.02 around this value.' }),
      bound(S, 'eta', 'Production factor η', 1.5, 2.2, { step: 0.001, digits: 3, onInput: run, tip: 'Fission neutrons produced per neutron absorbed in the fuel.' }),
      drumsCtl = bound(S, 'drums', 'Control drum angle', 0, 180, { step: 1, digits: 0, unit: '°', onInput: run, tip: '0°: poison faces the core (fewest neutrons). 180°: reflector faces the core. 90° leaves f as set above.' }),
      bound(S, 'tau', 'Generation time τ', 1e-5, 1e-3, { step: 1e-6, log: true, digits: 6, unit: 's', onInput: run }));
    const s1 = section('Core and nozzle');
    put(s1.body,
      boundSeg(S, 'core', 'Core type', Object.entries(N.CORES).map(([value, c]) => ({ value, label: c.label.replace(' core', '') })), run),
      bound(S, 'Tc', 'Core exit temperature', 1000, 3500, { step: 10, digits: 0, unit: 'K', onInput: run, tip: 'The hydrogen leaves the core at about the fuel temperature, so the fuel\'s melting point sets the Isp of a solid core.' }),
      bound(S, 'pc', 'Chamber pressure', 5, 150, { step: 0.5, digits: 1, unit: 'bar', scale: 1e5, onInput: run }),
      bound(S, 'area', 'Expansion ratio ε', 10, 300, { step: 1, digits: 0, log: true, onInput: run }),
      bound(S, 'F', 'Vacuum thrust', 10, 1000, { step: 1, digits: 0, log: true, unit: 'kN', scale: 1e3, onInput: run }),
      boundToggle(S, 'dissoc', 'Hydrogen dissociation in the chamber', run, 'At high temperature some H₂ splits into H atoms. Lower molar mass at the same core temperature means faster exhaust: dissociation helps a large, hot NTR (lecture 21 p46).'));
    const s2 = section('Reactor power calculator');
    put(s2.body,
      bound(S, 'nN', 'Neutron density n', 1e12, 1e16, { log: true, digits: 2, unit: 'm⁻³', onInput: run, format: v => v.toExponential(2) }),
      bound(S, 'sigV', 'Fission frequency ⟨σ_f v⟩', 1e-23, 1e-21, { log: true, digits: 2, unit: 'm³/s', onInput: run, format: v => v.toExponential(2), tip: 'U-235 at thermal speed: σ_f ≈ 585 barn × 2200 m/s ≈ 1.3 × 10⁻²² m³/s.' }),
      bound(S, 'Vf', 'Fuel volume V', 0.01, 1, { log: true, digits: 3, unit: 'm³', onInput: run }),
      bound(S, 'rhoF', 'Fuel density ρ_f', 5000, 19100, { step: 10, digits: 0, unit: 'kg/m³', onInput: run }));
    controls.replaceChildren(s0.el, s1.el, s2.el);
  };

  function run() {
    const c = n => cssVar(n);
    const fEff = S.f - 0.02 * Math.cos(S.drums * D2R);
    const six = N.sixFactor({ eps: S.eps, Lf: S.Lf, p: S.p, Lt: S.Lt, f: fEff, eta: S.eta });
    const k = six.k, lg = N.populationLog10(k, { tau: S.tau, t: 1 });
    // growth in one second as text; past ~1e308 only its power of ten is finite
    const grow = Math.abs(lg) < 6 && lg > -4 ? (10 ** lg).toPrecision(3) : `${(10 ** (lg - Math.floor(lg))).toFixed(2)} × 10^${Math.floor(lg)}`;
    const r = N.ntrPerformance({ Tc: S.Tc, pc: S.pc, eps: S.area, F: S.F, dissociation: S.dissoc });
    const core = N.CORES[S.core], overT = S.Tc > core.Tmax;
    scene.set({ k, Tc: S.Tc, eps: S.area, ue: r.ue, drums: S.drums, core: S.core });

    const ser = kk => N.populationSeries(kk, { tau: S.tau, tEnd: 1 });
    const a = ser(1.001), b = ser(0.999), m = ser(k);
    pp.setData({ series: [
      { x: a.t, y: a.n, color: c('--text-3'), width: 1.2, dash: [5, 4], label: 'k = 1.001' },
      { x: b.t, y: b.n, color: c('--text-3'), width: 1.2, dash: [2, 3], label: 'k = 0.999' },
      { x: m.t, y: m.n.map(v => Math.min(v, 1e30)), color: k > 1.002 ? c('--hl') : c('--accent'), width: 2.4, label: `this reactor, k = ${k.toFixed(4)}` },
    ] });
    pp.setOpts({ ylim: [1e-8, 1e8] });

    const pd = N.POWER_DENSITY, lmax = Math.log10(pd.fission), lmin = 6;
    const bar = (label, v, cls) => h('div', { class: 'sp-bar' }, h('span', {}, label),
      h('i', { class: cls, style: { width: (100 * (Math.log10(v) - lmin + 0.3) / (lmax - lmin + 0.3)).toFixed(1) + '%' } }), h('b', { class: 'num' }, v.toExponential(2) + ' J/kg'));
    eEl.replaceChildren(bar('Storable bipropellant', pd.storable, ''), bar('LOX / LH₂', pd.cryo, ''), bar('U-235 fission', pd.fission, 'hot'));

    fEl.replaceChildren(table(['Carried by', 'Energy'], [...N.FISSION_ENERGY.map(x => [x.label, x.MeV + ' MeV']),
      { cells: ['Usable per fission', `${N.USABLE_MEV} MeV = ${(N.USABLE_MEV * N.MEV).toExponential(3)} J`], hl: true }]));

    const mF = S.Afuel * 1.6605e-27, NT = S.rhoF / mF * S.Vf, Pr = N.reactorPower({ n: S.nN, sigmaVf: S.sigV, V: S.Vf, rhoF: S.rhoF, mF });
    rEl.replaceChildren(table(['Quantity', 'Value'], [
      ['Fuel atoms N_T = (ρ_f/m_f)V', NT.toExponential(3)],
      ['Fissions per second n⟨σ_f v⟩N_T', (S.nN * S.sigV * NT).toExponential(3) + ' /s'],
      { cells: ['Reactor power R_f', fmt(Pr, 'W')], hl: true },
      ['Power this engine needs', fmt(r.P, 'W')],
    ]));

    cEl.replaceChildren(table(['Core', 'Vacuum Isp', 'F/W', 'Engines'], Object.entries(N.CORES).map(([id, cc]) => ({
      cells: [cc.label, cc.IspVac[0] === cc.IspVac[1] ? cc.IspVac[0] + ' s' : `${cc.IspVac[0]}–${cc.IspVac[1]} s`, cc.FW,
        N.REFERENCE.filter(x => x.core === id).map(x => x.F ? `${x.name} ${fmt(x.F, 'N')}, ${x.Isp} s` : x.note || x.Isp + ' s').join('; ')],
      hl: id === S.core }))), h('p', { class: 'hint' }, h('b', {}, core.label + ': '), core.note));

    metrics.set([
      { k: 'Neutron k', v: k.toFixed(4), s: k > 1.002 ? 'supercritical' : k < 0.998 ? 'subcritical' : 'critical', cls: k > 1.002 ? 'bad' : 'good', tip: 'k = ε L_f p L_t f η' },
      { k: 'Growth in one second', v: grow + '×', s: `${(1 / S.tau).toFixed(0)} generations` },
      { k: 'Vacuum Isp', v: r.IspVac.toFixed(0) + ' s', s: `uₑ ${(r.ue / 1000).toFixed(2)} km/s, γ ${r.gamma.toFixed(3)}` },
      { k: 'Thrust', v: fmt(S.F, 'N'), s: `ṁ ${r.mdot.toFixed(1)} kg/s of H₂` },
      { k: 'Reactor power', v: fmt(r.P, 'W'), s: overT ? `${S.Tc} K is above a ${core.label.toLowerCase()}'s ~${core.Tmax} K` : `to heat H₂ to ${S.Tc} K`, cls: overT ? 'bad' : '' },
    ]);

    const L = [];
    if (k > 1.002) L.push({ type: 'w', t: `Supercritical: k = ${k.toFixed(4)}`, d: `Every generation multiplies the neutrons by k, and there are ${(1 / S.tau).toFixed(0)} generations a second, so the power grows ${grow} times in one second. Turn the drums toward the core (poison side in) to bring k back to 1.` });
    else if (k < 0.998) L.push({ type: 'i', t: `Subcritical: k = ${k.toFixed(4)}`, d: 'Each generation is smaller than the last and the chain dies out. Turn the drums so the reflector side faces the core to return more neutrons.' });
    else L.push({ type: 'g', t: 'Critical: steady power', d: 'k ≈ 1: each fission causes on average exactly one more. The reactor holds whatever power it is at; the drums trim k to raise or lower it.' });
    L.push({ type: 'i', t: `Why hydrogen: ${r.IspVac.toFixed(0)} s at ${S.Tc} K`, d: `Exhaust speed goes as √(T/M). A chemical engine is stuck with heavy combustion products (M ≈ 10–20 g/mol); a reactor can heat pure hydrogen, M = ${(r.MW * 1000).toFixed(2)} g/mol here, roughly doubling the Isp of the best chemical engine at a lower temperature.` });
    if (S.dissoc && r.alpha > 0.002) L.push({ type: 'i', t: `${(r.alpha * 100).toFixed(1)}% of the hydrogen is dissociated`, d: 'H atoms weigh half as much as H₂ molecules, so at the same core temperature the exhaust is lighter and faster. In a big, high-pressure NTR the flow stays near equilibrium, so dissociation helps; in a small electrothermal thruster the energy is lost to frozen flow instead.' });
    if (overT) L.push({ type: 'b', t: `${S.Tc} K is beyond a ${core.label.toLowerCase()}`, d: `${core.note} Pick a hotter core class or lower the temperature.` });
    insightsList(insEl, L);
  }
  build();
  return { controls, main, show() { run(); }, destroy() { scene.destroy(); } };
}
