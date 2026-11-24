// Entry corridor: sweep the entry angle and find the band between skipping out (too shallow) and exceeding the
// deceleration or heating limit (too steep), with the heat load traded against peak loads across it.
import { h, section, cssVar, hexToRgb } from '../../lib/ui.js';
import { Plot } from '../../lib/plot.js';
import * as X from '../../solvers/launch.js';
import { bound, boundSelect, boundToggle, metricsGrid, insightsList, card, put } from '../propulsion/common.js';
import { presetOf, entryState } from './entryTab.js';
import { Wcm2 } from './common.js';

const soft = (v, a) => { const s = cssVar(v); if (s.startsWith('#')) { const [r, g, b] = hexToRgb(s); return `rgba(${r},${g},${b},${a})`; } return s; };

export function corridorTab({ keep = o => o } = {}) {
  const S = keep({ ...entryState(X.ENTRY_VEHICLES[0]), nLimit: 10, qLimit: 600, rad: true });
  const controls = h('div'), main = h('div', { class: 'cf-main-inner' });
  const metrics = metricsGrid();
  const nCard = card('Peak deceleration against entry angle', 'Each point is a full simulated entry. Steeper entries dive into dense air at high speed and decelerate harder. The shaded band is the corridor: captured without exceeding either limit.');
  const np = new Plot(nCard, { xlabel: 'entry angle below the horizon (°)', ylabel: 'peak deceleration (g)', xname: '|γ|', yname: 'n', xfmt: v => v.toFixed(2) + '°', yfmt: v => v.toFixed(2) + ' g', legendPos: 'above' });
  const qCard = card('Peak heating against entry angle', 'Peak heat flux also rises with the entry angle, roughly as √(sin γ) for a ballistic entry.');
  const qp = new Plot(qCard, { xlabel: 'entry angle below the horizon (°)', ylabel: 'peak heat flux (W/cm²)', xname: '|γ|', yname: 'q̇', xfmt: v => v.toFixed(2) + '°', yfmt: v => v.toFixed(0) + ' W/cm²', legendPos: 'above' });
  const QCard = card('Heat load against entry angle', 'The total heat soaked up per square meter goes the other way: a shallow entry is gentler but lasts longer, so the heat shield has to absorb more. The design entry angle balances peak loads against heat-shield mass.');
  const Qp = new Plot(QCard, { xlabel: 'entry angle below the horizon (°)', ylabel: 'heat load (MJ/m²)', xname: '|γ|', yname: 'Q', xfmt: v => v.toFixed(2) + '°', yfmt: v => v.toFixed(0) + ' MJ/m²', legendPos: 'above' });
  const tCard = card('Trajectories across the corridor', 'Altitude against ground range for entry angles just outside, at the edges and inside the corridor. Shallow ones skim and skip; steep ones plunge.');
  const tp = new Plot(tCard, { xlabel: 'ground range (km)', ylabel: 'altitude (km)', xname: 'range', yname: 'h', xfmt: v => v.toFixed(0) + ' km', yfmt: v => v.toFixed(1) + ' km', legendPos: 'above' });
  for (const p of [np, qp, Qp, tp]) p.wrap.style.height = '250px';
  const insCard = card('Notes'); const insEl = h('div'); insCard.append(insEl);
  main.append(metrics.el, h('div', { class: 'cf-grid2b' }, nCard, qCard), h('div', { class: 'cf-grid2b' }, QCard, tCard), insCard);

  const pre = () => presetOf(S.veh);
  const build = () => {
    const s0 = section('Vehicle');
    put(s0.body,
      boundSelect(S, 'veh', 'Vehicle', X.ENTRY_VEHICLES.map(v => ({ value: v.id, label: v.label })), () => { Object.assign(S, entryState(pre())); build(); run(); }),
      bound(S, 'V', 'Entry speed', 2000, 16000, { step: 10, digits: 0, unit: 'm/s', onInput: () => run() }),
      bound(S, 'beta', 'Ballistic coefficient β', 20, 20000, { step: 1, log: true, digits: 0, unit: 'kg/m²', onInput: () => run() }),
      bound(S, 'LD', 'L/D', 0, 1.5, { step: 0.01, digits: 2, onInput: () => run() }),
      bound(S, 'bank', 'Bank angle σ', 0, 180, { step: 1, digits: 0, unit: '°', onInput: () => run(), tip: 'Held constant through the entry. Real capsules modulate the bank to fly the corridor; a fixed bank shows the bare physics.' }),
      bound(S, 'Rn', 'Nose radius', 0.01, 8, { step: 0.01, log: true, digits: 2, unit: 'm', onInput: () => run() }),
      boundToggle(S, 'rad', 'Include radiative heating', () => run()));
    const s1 = section('Limits');
    put(s1.body,
      bound(S, 'nLimit', 'Deceleration limit', 2, 100, { step: 0.5, log: true, digits: 1, unit: 'g', onInput: () => run(), tip: 'Crews tolerate about 8–12 g briefly, lying on their backs; robotic probes and warheads far more.' }),
      bound(S, 'qLimit', 'Heat-flux limit', 20, 20000, { step: 10, log: true, digits: 0, unit: 'W/cm²', onInput: () => run(), tip: 'Set by the heat-shield material: reusable silica tiles about 40–60 W/cm², PICA and AVCOAT several hundred, carbon-phenolic thousands.' }));
    controls.replaceChildren(s0.el, s1.el);
  };

  function run() {
    const c = n => cssVar(n), v = pre();
    const base = { planet: v.planet, V: S.V, beta: S.beta, LD: S.LD, bank: S.bank, Rn: S.Rn, radiative: S.rad, nLimit: S.nLimit, qLimit: S.qLimit };
    const gMax = -Math.max(12, 2.5 * Math.abs(v.gamma));
    const C = X.corridor({ ...base, gMin: -0.3, gMax, n: 36 });
    const sm = C.samples, ax = sm.map(s => -s.gamma);
    const over = C.over !== null ? -C.over : null, under = C.under !== null ? -C.under : null;
    const x0 = over ?? 0.3, x1 = under ?? -gMax;
    const bands = [];
    if (over !== null && over > 0.3) bands.push({ x0: 0.3, x1: over, color: soft('--upper', 0.12) });
    if (over !== null && x1 > x0) bands.push({ x0, x1, color: soft('--good', 0.16) });
    if (under !== null) bands.push({ x0: under, x1: -gMax, color: soft('--bad', 0.10) });
    const pts = (key, f = 1) => sm.map(s => s.captured ? s[key] * f : NaN);
    np.setData({ series: [{ x: ax, y: pts('n'), color: c('--bad'), width: 2.2, points: true, pointSize: 3, label: 'peak deceleration (captured)' }],
      hlines: [{ y: S.nLimit, color: c('--bad'), dash: [6, 4], label: `limit ${S.nLimit} g`, labelAt: 1, labelBelow: true }], vbands: bands });
    qp.setData({ series: [{ x: ax, y: pts('q', 1e-4), color: c('--hl'), width: 2.2, points: true, pointSize: 3, label: 'peak heat flux (captured)' }],
      hlines: [{ y: S.qLimit, color: c('--hl'), dash: [6, 4], label: `limit ${S.qLimit} W/cm²`, labelAt: 1, labelBelow: true }], vbands: bands });
    Qp.setData({ series: [{ x: ax, y: pts('Q', 1e-6), color: c('--upper'), width: 2.2, points: true, pointSize: 3, label: 'heat load (captured)' }], vbands: bands });
    for (const p of [np, qp, Qp]) p.setOpts({ xlim: [0, -gMax] });
    // trajectories
    const picks = [];
    if (over !== null && over > 0.5) picks.push([Math.max(0.3, over * 0.85), '--upper', 'too shallow']);
    if (over !== null) picks.push([over + 0.005, '--good', 'shallow edge']);
    if (over !== null && under !== null) picks.push([(over + under) / 2, '--good', 'middle']);
    if (under !== null) { picks.push([under - 0.005, '--good', 'steep edge']); picks.push([Math.min(-gMax, under + Math.max(1, under * 0.25)), '--bad', 'too steep']); }
    const series = picks.map(([g, col, lab], k) => {
      const r = X.entry({ ...base, gamma: -g });
      return { x: r.s.map(s => s / 1000), y: r.h.map(z => z / 1000), color: c(col), width: lab === 'middle' ? 2.6 : 1.6, dash: lab.includes('edge') ? [6, 3] : null, label: `${g.toFixed(2)}° ${lab}` };
    });
    tp.setData({ series });
    tp.setOpts({ ylim: [0, X.PLANETS[v.planet].ei / 1000 * 1.1] });

    const Qedge = over !== null && under !== null && under > over ? [X.entry({ ...base, gamma: -(under - 0.005) }).heatLoad, X.entry({ ...base, gamma: -(over + 0.005) }).heatLoad] : null;
    metrics.set([
      { k: 'Shallow edge', v: over !== null ? `−${over.toFixed(2)}°` : 'none in range', s: over !== null ? (over <= 0.3 + 1e-9 ? 'captured at every angle swept' : 'shallower skips out or is not captured') : 'skips at every angle swept', cls: over === null ? 'bad' : '' },
      { k: 'Steep edge', v: under !== null ? `−${under.toFixed(2)}°` : 'beyond the sweep', s: under !== null ? `limited by ${C.limitedBy === 'g' ? 'deceleration' : 'heating'}` : `within limits to −${(-gMax).toFixed(0)}°` },
      { k: 'Corridor width', v: over !== null && under !== null ? Math.max(0, under - over).toFixed(2) + '°' : '—', s: over !== null && under !== null && under < over ? 'closed: no safe angle' : '', cls: over !== null && under !== null && under - over < 0.5 ? 'warn' : '' },
      { k: 'Heat load in the corridor', v: Qedge ? `${(Qedge[0] / 1e6).toFixed(0)}–${(Qedge[1] / 1e6).toFixed(0)} MJ/m²` : '—', s: 'steep edge to shallow edge' },
      { k: 'Design angle (preset)', v: `${v.gamma}°`, s: v.label.split(' (')[0] },
    ]);
    const I = [];
    if (over !== null && under !== null && under > over) I.push({ type: 'i', t: `A ${(under - over).toFixed(2)}° wide target`, d: `At the entry interface the vehicle has to arrive between −${over.toFixed(2)}° and −${under.toFixed(2)}°. Seen from the approach trajectory days earlier this is a keyhole a few kilometers wide in altitude, which is why lunar returns made midcourse corrections on the way home.` });
    if (over !== null && under !== null && under <= over) I.push({ type: 'b', t: 'The corridor is closed', d: 'Every angle that is steep enough to be captured already exceeds a limit. Use more lift (a lower bank angle), a lower entry speed, or relax a limit.' });
    if (S.V > Math.sqrt(X.PLANETS[v.planet].mu / (X.PLANETS[v.planet].R + X.PLANETS[v.planet].ei))) I.push({ type: 'i', t: 'Faster than orbital speed: skipping is possible', d: 'Above circular speed a vehicle that is not slowed enough on the first pass leaves the atmosphere again. Below it (returning from low orbit) every entry is eventually captured, and the shallow limit becomes a question of landing accuracy and heat load instead.' });
    I.push({ type: 'i', t: 'Lift widens the corridor', d: 'With lift pointed down a capsule can be held in the atmosphere at shallow angles; with lift up it can pull out of a steep plunge. Apollo\'s guidance rolled the lift vector during entry to fly a corridor about 2° wide; with the bank held fixed, the corridor here is narrower.' });
    insightsList(insEl, I);
  }
  build();
  return { controls, main, show() { run(); } };
}
