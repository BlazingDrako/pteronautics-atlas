// Ion engines (lecture 23): ions made in a discharge chamber are accelerated electrostatically through a pair of
// grids. The space charge of the ions themselves limits the current a gap can carry (Child–Langmuir), which caps
// the thrust per unit beam area; the picture chokes when you ask for more.
import { h, cssVar, section } from '../../lib/ui.js';
import { Plot } from '../../lib/plot.js';
import * as E from '../../solvers/electric.js';
import { bound, boundSeg, metricsGrid, insightsList, card, put, table, fmt } from './common.js';
import { IonScene } from './ionScene.js';

const PROPS = [{ value: 'Xe', label: 'Xe' }, { value: 'Kr', label: 'Kr' }, { value: 'Ar', label: 'Ar' }];

export function ionTab({ keep = o => o } = {}) {
  const S = keep({ prop: 'Xe', Vb: 1100, Va: 180, xa: 0.6e-3, D: 0.28, F: 0.092, etaU: 0.9, Jd: 10, Vd: 25, Jn: 1.8, Vn: 15, Pmisc: 50 });
  const controls = h('div'), main = h('div', { class: 'cf-main-inner' });
  const metrics = metricsGrid();
  const scene = new IonScene();
  const sCard = card('Gridded ion engine, in section', 'Electrons from the hollow cathode, held by the ring magnets, ionize the propellant in the discharge chamber (each flash is an ionization). Ions reaching the screen grid are pulled through its holes by the negative accel grid and leave at u = √(2qV_b/M); the neutralizer adds electrons to the beam. Ask for more thrust than the grids can carry and the ions crowd at the screen grid. Drag the accel grid to change the gap.');
  sCard.append(scene.el);
  let gapCtl = null;
  scene.onGap(v => { S.xa = v; gapCtl && gapCtl.set(v); run(); });
  const c1 = card('Potential across the grid gap', 'With no ions in the gap the potential falls linearly from the screen grid to the accel grid. A space-charge-limited ion current bends it into the Child–Langmuir shape ϕ = Δϕ[1 − (x/xₐ)^(4/3)]: the ions\' own charge flattens the field near the screen grid, which is what limits the current.');
  const p1 = new Plot(c1, { xlabel: 'distance across the gap (mm)', ylabel: 'ϕ (V)', xname: 'x', yname: 'ϕ', xfmt: v => v.toFixed(3) + ' mm', yfmt: v => v.toFixed(0) + ' V', legendPos: 'above' });
  p1.wrap.style.height = '240px';
  const c2 = card('Current density against the limit', 'j_max = (4ε₀/9)√(2q/M) Δϕ^(3/2)/xₐ². The beam current the thrust needs, spread over the beam area, must stay below it; equivalently F/A_B ≤ (8ε₀/9)(Δϕ/xₐ)².');
  const b2 = h('div', { class: 'sp-bars' }); c2.append(b2);
  const c3 = card('Efficiency and power', 'η = η_u η_el: propellant utilization (the fraction of the propellant that leaves as beam ions) times electrical efficiency (beam power over all the power the engine draws).');
  const t3 = h('div'); c3.append(t3);
  const c4 = card('Ion engines that have flown', 'Representative published figures, not lecture values (except the quiz). Choose one to load its propellant, beam voltage, size and thrust.');
  const t4 = h('div'); c4.append(t4);
  const insCard = card('What the engine tells you'); const insEl = h('div'); insCard.append(insEl);
  main.append(metrics.el, sCard, h('div', { class: 'cf-grid2b' }, c1, c2), h('div', { class: 'cf-grid2b' }, c3, c4), insCard);

  const preset = o => { Object.assign(S, o); build(); run(); };
  const build = () => {
    const s0 = section('Engine');
    gapCtl = bound(S, 'xa', 'Grid gap xₐ', 0.2, 5, { log: true, digits: 2, unit: 'mm', scale: 1e-3, onInput: run, tip: 'A smaller gap carries more current (j ∝ 1/xₐ²) but is harder to keep aligned and survive erosion; real grids sit about 0.5–1 mm apart.' });
    put(s0.body,
      boundSeg(S, 'prop', 'Propellant', PROPS, run, 'Xenon: heavy and easily ionized, the standard. Krypton is cheaper but lighter, so less thrust per watt at the same voltage.'),
      bound(S, 'Vb', 'Beam voltage V_b', 100, 5000, { step: 10, digits: 0, unit: 'V', onInput: run, tip: 'Net voltage the ions fall through: it sets their exit speed u = √(2qV_b/M).' }),
      bound(S, 'Va', 'Accel grid voltage |V_a|', 0, 1000, { step: 5, digits: 0, unit: 'V', onInput: run, tip: 'The accel grid sits negative so the total voltage across the gap, Δϕ = V_b + |V_a|, is larger (more current) and so beam electrons cannot flow back into the engine.' }),
      gapCtl,
      bound(S, 'D', 'Beam diameter D_B', 2, 60, { step: 0.5, digits: 1, unit: 'cm', scale: 0.01, onInput: run }),
      bound(S, 'F', 'Thrust wanted', 1, 3000, { log: true, digits: 1, unit: 'mN', scale: 1e-3, onInput: run }),
      h('div', { class: 'sp-presets' },
        h('button', { type: 'button', class: 'btn sm', title: 'Lecture 23 quiz: krypton, 4000 V, 2 mm gap, 1 N', onclick: () => preset({ prop: 'Kr', Vb: 4000, Va: 0, xa: 2e-3, D: 0.25, F: 1 }) }, 'L23 quiz'),
        ...E.ION_REFERENCE.map(r => h('button', { type: 'button', class: 'btn sm', title: r.note, onclick: () => preset({ prop: r.prop, Vb: r.Vb, D: r.D, F: r.F, Va: 180, xa: 0.6e-3 }) }, r.name.split(' (')[0]))));
    const s1 = section('Power and losses');
    put(s1.body,
      bound(S, 'etaU', 'Propellant utilization η_u', 0.3, 1, { step: 0.01, digits: 2, onInput: run, tip: 'Fraction of the propellant that is ionized and accelerated; the rest leaks out of the grids as slow neutrals.' }),
      bound(S, 'Jd', 'Discharge current J_d', 0, 40, { step: 0.1, digits: 1, unit: 'A', onInput: run }),
      bound(S, 'Vd', 'Discharge voltage V_d', 10, 60, { step: 0.5, digits: 1, unit: 'V', onInput: run }),
      bound(S, 'Jn', 'Neutralizer current J_n', 0, 10, { step: 0.1, digits: 1, unit: 'A', onInput: run }),
      bound(S, 'Vn', 'Neutralizer voltage V_n', 0, 40, { step: 0.5, digits: 1, unit: 'V', onInput: run }),
      bound(S, 'Pmisc', 'Other losses', 0, 500, { step: 1, digits: 0, unit: 'W', onInput: run, tip: 'Heaters, keepers, power-processing losses.' }));
    controls.replaceChildren(s0.el, s1.el);
  };

  function run() {
    const c = n => cssVar(n);
    const pre = E.ionEngine({ prop: S.prop, Vb: S.Vb, Va: S.Va, xa: S.xa, D: S.D, F: S.F });
    const r = E.ionEngine({ prop: S.prop, Vb: S.Vb, Va: S.Va, xa: S.xa, D: S.D, F: S.F, mdot: pre.mdotIon / S.etaU, Jd: S.Jd, Vd: S.Vd, Jn: S.Jn, Vn: S.Vn, Pmisc: S.Pmisc });
    scene.set({ Jb: r.Jb, ui: r.ui, Vb: S.Vb, Va: S.Va, xa: S.xa, limited: r.limited, pass: r.limited ? r.Fmax / S.F : 1 });

    const xs = Array.from({ length: 60 }, (_, i) => i / 59 * S.xa);
    p1.setData({ series: [
      { x: xs.map(x => x * 1e3), y: xs.map(x => r.dphi * (1 - x / S.xa)), color: c('--text-3'), width: 1.6, dash: [6, 4], label: 'vacuum (no ions): linear' },
      { x: xs.map(x => x * 1e3), y: xs.map(x => E.clPotential({ dphi: r.dphi, xa: S.xa, x })), color: c('--accent'), width: 2.4, label: 'space-charge limited: x^(4/3)' },
    ] });
    const jmax = r.jmax, jj = r.j, scale = Math.max(jmax, jj) || 1;
    const bar = (label, v, cls) => h('div', { class: 'sp-bar' }, h('span', {}, label), h('i', { class: cls, style: { width: (100 * v / scale).toFixed(1) + '%' } }), h('b', { class: 'num' }, fmt(v, 'A/m²')));
    b2.replaceChildren(bar('Needed j = J_B / A_B', jj, r.limited ? 'over' : ''), bar('Limit j_max', jmax, 'cool'),
      h('p', { class: 'hint' }, `Beam area ${(r.AB * 1e4).toPrecision(3) + ' cm²'}; the thrust needs at least ${(r.Amin * 1e4).toPrecision(3)} cm². Perveance ${r.perveance.toExponential(2)} A/V^1.5 against the space-charge limit ${r.perveanceScl.toExponential(2)}.`));
    t3.replaceChildren(table(['Item', 'Value'], [
      ['Beam power J_B V_b', fmt(r.Jb * S.Vb, 'W')], ['Discharge J_d V_d', fmt(S.Jd * S.Vd, 'W')], ['Neutralizer J_n V_n', fmt(S.Jn * S.Vn, 'W')], ['Other', fmt(S.Pmisc, 'W')],
      ['Total input power', fmt(r.Pin, 'W')], ['Electrical η_el', r.etaEl.toFixed(3)], ['Utilization η_u', r.etaU.toFixed(3)],
      { cells: ['Overall η = η_u η_el', r.eta.toFixed(3)], hl: true }, ['Propellant flow ṁ', fmt(r.mdot * 1000, 'g/s')],
    ]));
    t4.replaceChildren(table(['Engine', 'Diameter', 'Power', 'Thrust', 'Isp'], [
      { cells: ['L23 quiz (Kr, 4000 V, 2 mm)', '—', '—', '1 N', '9 800 s'], hl: S.prop === 'Kr' && S.Vb === 4000 },
      ...E.ION_REFERENCE.map(d => ({ cells: [d.name, (d.D * 100).toFixed(0) + ' cm', fmt(d.P, 'W'), fmt(d.F, 'N'), d.Isp + ' s'], hl: Math.abs(d.F - S.F) < 1e-4 && d.Vb === S.Vb }))]));

    metrics.set([
      { k: 'Ion speed', v: fmt(r.ui, 'm/s'), s: `Isp ${r.Isp.toFixed(0)} s` },
      { k: 'Beam current', v: fmt(r.Jb, 'A'), s: `jet power ${fmt(r.Pj, 'W')}` },
      { k: 'Thrust', v: fmt(S.F, 'N'), s: `max ${fmt(r.Fmax, 'N')} for this beam` },
      { k: 'Thrust density', v: fmt(r.thrustDensity, 'N/m²'), s: `limit ${fmt(r.thrustDensityMax, 'N/m²')}`, cls: r.limited ? 'bad' : '' },
      { k: 'Efficiency', v: (100 * r.eta).toFixed(1) + ' %', s: `η_u ${r.etaU.toFixed(2)} × η_el ${r.etaEl.toFixed(2)}` },
    ]);

    const L = [];
    if (r.limited) L.push({ type: 'b', t: 'Space-charge limited: the beam chokes', d: `This beam (${(r.AB * 1e4).toPrecision(3) + ' cm²'}) can carry at most ${fmt(r.Fmax, 'N')} at Δϕ = ${r.dphi.toFixed(0)} V across ${(S.xa * 1e3).toFixed(2)} mm. Widen the beam, narrow the gap, raise the voltage, or ask for less thrust.` });
    else L.push({ type: 'g', t: `Within the space-charge limit (${(100 * S.F / r.Fmax).toFixed(0)}% of it)`, d: 'The grids can carry the current this thrust needs. Thrust density, not power, is what makes ion engines physically large for their thrust.' });
    L.push({ type: 'i', t: `Thrust density at most ${fmt(r.thrustDensityMax, 'N/m²')}`, d: 'F/A ≤ (8ε₀/9)(Δϕ/xₐ)² does not depend on the propellant: a heavier ion gives more thrust per ampere but the same thrust per area. It is a few newtons per square metre, so a 1 N engine needs a beam tens of centimetres across.' });
    if (S.Va < 0.05 * S.Vb) L.push({ type: 'w', t: 'Accel grid barely negative', d: 'Without a negative accel grid, beam electrons (from the neutralizer) can stream back into the engine — electron backstreaming — and the extra current wastes power.' });
    insightsList(insEl, L);
  }
  build();
  return { controls, main, show() { run(); }, destroy() { scene.destroy(); } };
}
