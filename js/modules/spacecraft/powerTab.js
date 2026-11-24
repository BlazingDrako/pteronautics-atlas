// Power: size a solar array and battery for a load through sunlight and eclipse (SMAD's method), with cell
// degradation over the mission and the battery's state of charge over a few orbits.
import { h, section, cssVar } from '../../lib/ui.js';
import { Plot } from '../../lib/plot.js';
import * as X from '../../solvers/spacecraft.js';
import { bound, boundSelect, boundToggle, metricsGrid, insightsList, card, put } from '../propulsion/common.js';
import { table } from '../../lib/tabbed.js';
import { fmtT } from './common.js';

const MOUNTS = { track: { label: 'Sun-tracking wings', cos: 1 }, fixed: { label: 'Fixed panels (about 30° off the Sun on average)', cos: Math.cos(30 * Math.PI / 180) }, body: { label: 'Body-mounted on a spinning cylinder', cos: 1 / Math.PI } };

export function powerTab({ keep = o => o } = {}) {
  const S = keep({ alt: 500, beta: 0, Pd: 400, Pe: 300, cell: 'tj', mount: 'track', life: 5, battery: 'liion', autoDoD: true, DoD: 30, ppt: true });
  const controls = h('div'), main = h('div', { class: 'cf-main-inner' });
  const metrics = metricsGrid();
  const sCard = card('Battery state of charge', 'Three orbits with the array sized below. The battery drains through each eclipse and recharges in sunlight; the deepest discharge is the depth of discharge (DoD) the battery was sized for.');
  const sp = new Plot(sCard, { xlabel: 'time (min)', ylabel: 'state of charge (%)', xname: 't', yname: 'SoC', xfmt: v => v.toFixed(1) + ' min', yfmt: v => v.toFixed(1) + '%', legendPos: 'above' });
  const pCard = card('Power flows', 'Array output (at end of life), the load, and the battery (positive while charging). In sunlight the array carries the load and recharges the battery; in eclipse the battery carries everything.');
  const pp = new Plot(pCard, { xlabel: 'time (min)', ylabel: 'power (W)', xname: 't', yname: 'P', xfmt: v => v.toFixed(1) + ' min', yfmt: v => v.toFixed(0) + ' W', legendPos: 'above' });
  const lCard = card('Array area against mission life', 'Radiation slowly damages the cells. Arrays are sized for end of life, so they are oversized at launch; triple-junction cells both start higher and degrade more slowly.');
  const lp = new Plot(lCard, { xlabel: 'mission life (years)', ylabel: 'array area (m²)', xname: 'life', yname: 'area', xfmt: v => v.toFixed(1) + ' yr', yfmt: v => v.toFixed(2) + ' m²', legendPos: 'above' });
  for (const p of [sp, pp, lp]) p.wrap.style.height = '250px';
  const bCard = card('Sizing', 'SMAD\'s method: P_sa = (P_e T_e/X_e + P_d T_d/X_d)/T_d, where X_e and X_d are the efficiencies of the paths through the battery and direct to the loads. Array output per square meter is ηS · I_d · cos θ at the start of life and falls by (1 − d)^years.');
  const bEl = h('div'); bCard.append(bEl);
  const insCard = card('Notes'); const insEl = h('div'); insCard.append(insEl);
  main.append(metrics.el, h('div', { class: 'cf-grid2b' }, sCard, pCard), h('div', { class: 'cf-grid2b' }, lCard, bCard), insCard);

  const build = () => {
    const s0 = section('Orbit and loads');
    put(s0.body,
      bound(S, 'alt', 'Altitude', 200, 36000, { step: 10, log: true, digits: 0, unit: 'km', onInput: () => run() }),
      bound(S, 'beta', 'Beta angle β', 0, 90, { step: 0.5, digits: 1, unit: '°', onInput: () => run() }),
      bound(S, 'Pd', 'Load in sunlight', 1, 20000, { step: 1, log: true, digits: 0, unit: 'W', onInput: () => run() }),
      bound(S, 'Pe', 'Load in eclipse', 1, 20000, { step: 1, log: true, digits: 0, unit: 'W', onInput: () => run(), tip: 'Often lower than the day load (payload off) but including heaters.' }));
    const s1 = section('Solar array');
    put(s1.body,
      boundSelect(S, 'cell', 'Cells', Object.entries(X.CELLS).map(([value, c]) => ({ value, label: c.label })), () => run()),
      boundSelect(S, 'mount', 'Mounting', Object.entries(MOUNTS).map(([value, m]) => ({ value, label: m.label })), () => run()),
      bound(S, 'life', 'Mission life', 0.5, 15, { step: 0.5, digits: 1, unit: 'years', onInput: () => run() }),
      boundToggle(S, 'ppt', 'Peak-power tracking', () => run(), 'A peak-power tracker runs the array at its best operating point but costs some conversion efficiency (X_e 0.60, X_d 0.80); direct energy transfer is simpler (0.65, 0.85) but the array must be matched to the bus.'));
    const s2 = section('Battery');
    put(s2.body,
      boundSelect(S, 'battery', 'Chemistry', Object.entries(X.BATTERIES).map(([value, b]) => ({ value, label: b.label })), () => run()),
      boundToggle(S, 'autoDoD', 'Depth of discharge from the cycle life', () => { build(); run(); }, 'A LEO satellite cycles its battery 5000+ times a year; deep cycles wear it out fast, so the allowed DoD falls with the number of cycles.'),
      S.autoDoD ? null : bound(S, 'DoD', 'Depth of discharge', 5, 90, { step: 1, digits: 0, unit: '%', onInput: () => run() }));
    controls.replaceChildren(s0.el, s1.el, s2.el);
  };

  function run() {
    const c = n => cssVar(n), hh = S.alt * 1000, cosInc = MOUNTS[S.mount].cos;
    const pre = X.powerBudget({ h: hh, beta: S.beta, Pd: S.Pd, Pe: S.Pe, cell: S.cell, life: S.life, cosInc, DoD: 0.3, battery: S.battery, ppt: S.ppt });
    const DoD = S.autoDoD ? X.allowedDoD(Math.max(1, pre.cycles), S.battery) : S.DoD / 100;
    const B = X.powerBudget({ h: hh, beta: S.beta, Pd: S.Pd, Pe: S.Pe, cell: S.cell, life: S.life, cosInc, DoD, battery: S.battery, ppt: S.ppt });
    const xe = S.ppt ? 0.6 : 0.65, xd = S.ppt ? 0.8 : 0.85;
    const sim = X.powerSim({ h: hh, beta: S.beta, Pd: S.Pd, Pe: S.Pe, area: B.area, Peol: B.Peol, Wh: B.Wh, eff: X.BATTERIES[S.battery].eff, Xd: xd, Xe: xe });
    const tm = sim.t.map(v => v / 60);
    const bands = []; let st = null;
    sim.shade.forEach((s, i) => { if (s && st === null) st = tm[i]; if (!s && st !== null) { bands.push({ x0: st, x1: tm[i], color: c('--accent-soft') }); st = null; } });
    if (st !== null) bands.push({ x0: st, x1: tm[tm.length - 1], color: c('--accent-soft') });
    sp.setData({ series: [{ x: tm, y: sim.soc.map(v => v * 100), color: c('--good'), width: 2.4, label: 'state of charge' }],
      hlines: [{ y: (1 - DoD) * 100, color: c('--bad'), dash: [5, 4], label: `sized DoD ${(DoD * 100).toFixed(0)}%`, labelAt: 1, labelBelow: true }], vbands: bands });
    sp.setOpts({ ylim: [Math.max(0, (1 - DoD) * 100 - 15), 101] });
    pp.setData({ series: [
      { x: tm, y: sim.arr, color: c('--warn'), width: 2, label: 'array (to the bus)' },
      { x: tm, y: sim.load, color: c('--hl'), width: 2, label: 'load' },
      { x: tm, y: sim.bat, color: c('--upper'), width: 1.6, dash: [5, 3], label: 'battery' },
    ], hlines: [{ y: 0, color: c('--text-3') }], vbands: bands });
    const ys = []; for (let y = 0.5; y <= 15; y += 0.25) ys.push(y);
    lp.setData({ series: Object.entries(X.CELLS).map(([id, cc], k) => ({ x: ys, y: ys.map(y => X.powerBudget({ h: hh, beta: S.beta, Pd: S.Pd, Pe: S.Pe, cell: id, life: y, cosInc, DoD, battery: S.battery, ppt: S.ppt }).area), color: c(['--text-3', '--upper', '--hl'][k]), width: id === S.cell ? 2.6 : 1.4, label: cc.label })),
      vlines: [{ x: S.life, color: c('--text-3') }] });
    bEl.replaceChildren(table(['Quantity', 'Value'], [
      ['Orbit period', fmtT(B.P)], ['Eclipse', B.Te > 0 ? `${fmtT(B.Te)} (${(B.fe * 100).toFixed(1)}%)` : 'none'],
      ['Array power needed, P_sa', B.Psa.toFixed(0) + ' W'], ['Cell output in full sunlight, ηS', B.P0.toFixed(0) + ' W/m²'],
      ['Start of life, with I_d 0.77 and cos θ', B.Pbol.toFixed(0) + ' W/m²'], [`End of life after ${S.life} years`, `${B.Peol.toFixed(0)} W/m² (×${B.Ld.toFixed(3)})`],
      { cells: ['Array area', B.area.toFixed(2) + ' m²'], hl: true }, ['Array mass', B.arrayMass.toFixed(1) + ' kg'], ['Array power at launch', B.BOL.toFixed(0) + ' W'],
      ['Battery cycles over the mission', B.cycles ? B.cycles.toFixed(0) : '0'], ['Depth of discharge', (DoD * 100).toFixed(0) + '%'],
      { cells: ['Battery capacity', B.Wh.toFixed(0) + ' Wh'], hl: true }, ['Battery mass', B.batMass.toFixed(1) + ' kg'],
    ]));
    metrics.set([
      { k: 'Array area', v: B.area.toFixed(2) + ' m²', s: `${B.Psa.toFixed(0)} W needed at end of life` },
      { k: 'Battery', v: B.Wh.toFixed(0) + ' Wh', s: `at ${(DoD * 100).toFixed(0)}% DoD, ${B.batMass.toFixed(1)} kg` },
      { k: 'Power system mass', v: (B.arrayMass + B.batMass).toFixed(1) + ' kg', s: 'array + battery (not the electronics)' },
      { k: 'Lowest charge', v: (sim.minSoc * 100).toFixed(1) + '%', s: sim.minSoc < 1 - DoD - 0.02 ? 'deeper than designed' : 'within the design', cls: sim.minSoc < 1 - DoD - 0.02 ? 'bad' : 'good' },
      { k: 'Eclipse', v: B.Te > 0 ? fmtT(B.Te) : 'none', s: `${fmtT(B.Td)} of sunlight` },
    ]);
    const L = [];
    L.push({ type: 'i', t: `The array must deliver ${(B.Psa / S.Pd).toFixed(2)}× the day load`, d: `In ${fmtT(B.Td)} of sunlight it has to run the loads and put back everything the battery gave out in ${fmtT(B.Te)} of eclipse, through a charge–discharge path that loses about 40%. In low orbit a third of every orbit is dark.` });
    if (S.autoDoD) L.push({ type: 'i', t: `${B.cycles.toFixed(0)} cycles limit the depth of discharge to ${(DoD * 100).toFixed(0)}%`, d: 'Batteries last longer the more shallowly they are cycled. A geostationary satellite sees only about 90 eclipses a year, in two seasons, and can use 60–80% DoD; a LEO satellite cycles 15 times a day and stays near 20–30%.' });
    if (S.mount === 'body') L.push({ type: 'w', t: 'Body-mounted cells', d: 'On a spinning cylinder only the cells facing the Sun work at any moment, on average 1/π of the area, so the array is three times larger than with wings that track the Sun. It is simpler and robust, which is why small satellites and spinners use it.' });
    if (S.alt > 20000) L.push({ type: 'i', t: 'High orbit', d: 'At geostationary height eclipses only happen around the equinoxes and last at most 72 minutes, so the battery is small relative to the power; the array dominates.' });
    insightsList(insEl, L);
  }
  build();
  return { controls, main, show() { run(); } };
}
