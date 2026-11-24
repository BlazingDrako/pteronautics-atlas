// Material selection (Ashby charts): stiffness or strength against density on log axes, with the guide line of
// a performance index through a chosen material, and every material ranked by the mass it would need.
import { h, section, cssVar } from '../../lib/ui.js';
import { Plot } from '../../lib/plot.js';
import * as X from '../../solvers/materials.js';
import { boundSeg, boundSelect, metricsGrid, insightsList, card, put } from '../propulsion/common.js';
import { table } from '../../lib/tabbed.js';

const CLASSES = { metal: ['Metals', '--upper'], composite: ['Composites', '--hl'], polymer: ['Polymers', '--turb'], ceramic: ['Ceramics', '--wake'], natural: ['Natural', '--good'], foam: ['Foams', '--warn'] };

export function selectTab({ keep = o => o } = {}) {
  const S = keep({ prop: 'E', shape: 'beam', ref: 'al7075' });
  const controls = h('div'), main = h('div', { class: 'cf-main-inner' });
  const metrics = metricsGrid();
  const pCard = card('Property chart', 'Every material as a point on log axes. For a light part, the best material maximizes a performance index such as E/ρ, E^½/ρ or E^⅓/ρ depending on how it is loaded. On log axes each index is a straight line: every material on the dashed line through the reference does equally well, and those above it do better.');
  const pl = new Plot(pCard, { xlabel: 'density ρ (kg/m³)', ylabel: 'Young\'s modulus E (GPa)', xname: 'ρ', yname: 'value', logx: true, logy: true, xfmt: v => v.toFixed(0) + ' kg/m³', yfmt: v => v.toPrecision(3), legendPos: 'above' });
  pl.wrap.style.height = '420px';
  const rCard = card('Ranking', 'Mass of the same component made from each material, relative to the reference, when the material is the only change and the size is free to adjust to meet the stiffness or strength target.'); const rEl = h('div'); rCard.append(rEl);
  const insCard = card('Notes'); const insEl = h('div'); insCard.append(insEl);
  main.append(metrics.el, pCard, h('div', { class: 'cf-grid2b' }, rCard, insCard));

  const build = () => {
    const s0 = section('Design requirement');
    put(s0.body,
      boundSeg(S, 'prop', 'Limited by', [{ value: 'E', label: 'Stiffness' }, { value: 's', label: 'Strength' }], run),
      boundSeg(S, 'shape', 'Component', [{ value: 'tie', label: 'Tie' }, { value: 'beam', label: 'Beam' }, { value: 'panel', label: 'Panel' }], run, 'Tie: a rod in tension of fixed length. Beam: fixed length and stiffness, cross-section size free. Panel: fixed length and width, thickness free (a skin in bending or buckling).'),
      boundSelect(S, 'ref', 'Reference material', X.ASHBY.map(m => ({ value: m.id, label: m.label })), run));
    controls.replaceChildren(s0.el);
  };

  function run() {
    const c = n => cssVar(n);
    const ix = X.INDICES[S.prop][S.shape], ref = X.ASHBY.find(m => m.id === S.ref) || X.ASHBY[0];
    const key = S.prop, n = ix.n;
    const series = Object.entries(CLASSES).map(([cls, [label, col]]) => {
      const ms = X.ASHBY.filter(m => m.cls === cls);
      return { x: ms.map(m => m.rho), y: ms.map(m => m[key]), color: c(col), line: false, points: true, pointSize: 4.5, label, extra: i => `<b>${ms[i].label}</b><br>${ix.label} = ${X.ashbyIndex(ms[i], key, S.shape).toPrecision(3)}` };
    });
    // guide line: property = (M·ρ)^n through the reference
    const M = X.ashbyIndex(ref, key, S.shape), rx = [20, 20000];
    series.push({ x: rx, y: rx.map(r => (M * r) ** n), color: c('--text-2'), width: 1.4, dash: [6, 4], label: `${ix.label} of ${ref.label.split(' (')[0]}`, skipBounds: true });
    series.push({ x: [ref.rho], y: [ref[key]], color: c('--text'), line: false, points: true, pointSize: 7, hollow: [true], noLegend: true, extra: () => `<b>${ref.label}</b> (reference)` });
    pl.setData({ series });
    pl.setOpts({ ylabel: key === 'E' ? 'Young\'s modulus E (GPa)' : 'strength σf (MPa)', xlim: [30, 12000], ylim: key === 'E' ? [0.01, 1000] : [0.5, 3000] });

    const ranked = X.ASHBY.map(m => ({ m, rel: X.relativeMass(m, ref, key, S.shape) })).sort((a, b) => a.rel - b.rel);
    rEl.replaceChildren(table(['Material', ix.label, 'mass vs reference'], ranked.map(({ m, rel }) => ({ cells: [m.label, X.ashbyIndex(m, key, S.shape).toPrecision(3), rel.toFixed(2) + '×'], hl: m.id === ref.id }))));
    const best = ranked[0], bestMetal = ranked.find(r => r.m.cls === 'metal');
    metrics.set([
      { k: 'Performance index', v: ix.label, s: ix.why },
      { k: 'Best on this chart', v: best.m.label, s: `${best.rel.toFixed(2)}× the reference mass` },
      { k: 'Best metal', v: bestMetal.m.label, s: `${bestMetal.rel.toFixed(2)}×` },
      { k: 'Reference index', v: M.toPrecision(3), s: key === 'E' ? 'GPa and kg/m³' : 'MPa and kg/m³' },
    ]);
    const I = [];
    I.push({ type: 'i', t: 'Why the exponent changes', d: S.shape === 'tie' ? 'A tie\'s stiffness is EA/L: area scales mass and stiffness together, so mass ∝ ρ/E. Every metal sits close to the same E/ρ (about 25 GPa per 1000 kg/m³), so for ties the metals are nearly equal and only fibers win clearly.'
      : S.shape === 'beam' ? 'A beam\'s bending stiffness goes as E·I and I grows as the square of its area, so mass ∝ ρ/E^½. Light materials gain: a lower-density material gets a thicker section for free. This is why wood and aluminum beat steel here.'
      : 'A panel\'s bending stiffness goes as E·t³, so mass ∝ ρ/E^⅓. Density matters even more: foams, balsa and magnesium do well, and sandwich panels put a light core between stiff skins to exploit this.' });
    I.push({ type: 'i', t: 'Indices are a first cut', d: 'They ignore cost, fatigue, toughness, temperature, corrosion and how the part is made. Aluminum airframes won for decades on cost, damage tolerance and repairability even where composites score higher on stiffness per weight.' });
    if (S.prop === 's') I.push({ type: 'w', t: 'Strength numbers mix definitions', d: 'Metals and polymers are plotted at yield, composites and wood at tensile strength along the fibers, ceramics at flexural strength. Composites are much weaker in compression and across the fibers (see the Laminates tab).' });
    insightsList(insEl, I);
  }
  build();
  return { controls, main, show() { run(); } };
}
