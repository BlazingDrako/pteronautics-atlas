// Stress-life fatigue: the S–N curve of a metal with Marin factors and a notch, the load cycle, mean-stress
// corrections on the Haigh diagram, and the predicted life and safety factors.
import { h, section, cssVar } from '../../lib/ui.js';
import { Plot } from '../../lib/plot.js';
import * as X from '../../solvers/materials.js';
import { bound, boundSeg, boundSelect, boundToggle, metricsGrid, insightsList, card, put } from '../propulsion/common.js';
import { table } from '../../lib/tabbed.js';

const fmtN = N => !isFinite(N) ? '∞' : N >= 1e6 ? (N / 1e6).toFixed(N >= 1e8 ? 0 : 2) + ' M' : N >= 1e4 ? (N / 1e3).toFixed(0) + ' k' : N.toFixed(0);
const EX = [
  { id: 'shaft', label: 'Machined 4130 shaft in bending', o: { mat: 'steel4130', surface: 'machined', d: 25, loading: 'bending', rel: 0.99, Kt: 1.7, r: 1.5, sa: 95, sm: 60 } },
  { id: 'skin', label: '2024-T3 wing skin at a rivet hole', o: { mat: 'al2024', surface: 'machined', d: 7.6, loading: 'axial', rel: 0.9, Kt: 2.5, r: 2.4, sa: 40, sm: 70 } },
  { id: 'bolt', label: 'Ti-6Al-4V bolt, preloaded', o: { mat: 'ti64', surface: 'ground', d: 8, loading: 'axial', rel: 0.99, Kt: 3, r: 0.4, sa: 60, sm: 450 } },
  { id: 'coupon', label: 'Polished coupon, fully reversed', o: { mat: 'al7075', surface: 'polished', d: 7.6, loading: 'bending', rel: 0.5, Kt: 1, r: 1, sa: 200, sm: 0 } },
];
const METHODS = Object.entries(X.MEAN_METHODS).map(([value, m]) => ({ value, label: m.label }));
const MCOL = { goodman: '--upper', gerber: '--good', soderberg: '--lam', morrow: '--turb', swt: '--warn' };

export function snTab({ keep = o => o } = {}) {
  const S = keep({ ex: 'shaft', ...EX[0].o, method: 'goodman', infinite: true, Nt: 1e6 });
  const controls = h('div'), main = h('div', { class: 'cf-main-inner' });
  const metrics = metricsGrid();
  const snCard = card('S–N curve', 'Stress amplitude a polished, fully reversed specimen survives for N cycles (Basquin\'s law between 10³ cycles and the long-life point). The modified curve applies the Marin factors for surface, size, loading and reliability, phased in from no effect at 10³ cycles to full effect at long life. The dot is this load, as an equivalent fully reversed amplitude, at its predicted life.');
  const sn = new Plot(snCard, { xlabel: 'cycles to failure N', ylabel: 'stress amplitude (MPa)', xname: 'N', yname: 'σa', logx: true, xfmt: v => fmtN(v), yfmt: v => v.toFixed(1) + ' MPa', legendPos: 'above' });
  sn.wrap.style.height = '300px';
  const hgCard = card('Haigh diagram', 'Allowable amplitude against mean stress at the chosen life for five mean-stress criteria. Points below a line survive by that criterion. The dashed line through the operating point is the load line: scaling the whole load moves along it, and where it meets the selected criterion gives the safety factor. The yield line σa + σm = Sy marks first-cycle yielding.');
  const hg = new Plot(hgCard, { xlabel: 'mean stress σm (MPa)', ylabel: 'amplitude σa (MPa)', xname: 'σm', yname: 'σa', xfmt: v => v.toFixed(0) + ' MPa', yfmt: v => v.toFixed(1) + ' MPa', legendPos: 'above' });
  hg.wrap.style.height = '300px';
  const wCard = card('The load cycle', 'Stress against time at the critical point, after the fatigue notch factor K_f. Amplitude σa and mean σm set σmax, σmin and the stress ratio R = σmin/σmax.');
  const wave = new Plot(wCard, { xlabel: 'cycles', ylabel: 'stress (MPa)', xname: 't', yname: 'σ', xfmt: v => v.toFixed(2), yfmt: v => v.toFixed(1) + ' MPa', legend: false });
  wave.wrap.style.height = '200px';
  const kCard = card('Endurance-limit modifiers', 'Marin factors (Shigley): surface finish k_a = a·Su^b, size k_b for round bars in bending or torsion, load type k_c and reliability k_e. Their product scales the long-life strength.'); const kEl = h('div'); kCard.append(kEl);
  const insCard = card('Notes'); const insEl = h('div'); insCard.append(insEl);
  main.append(metrics.el, h('div', { class: 'cf-grid2b' }, snCard, hgCard), h('div', { class: 'cf-grid2b' }, wCard, kCard), insCard);

  const build = () => {
    const s0 = section('Part and material');
    const custom = () => { S.ex = 'custom'; };
    put(s0.body,
      boundSelect(S, 'ex', 'Example', [...EX.map(e => ({ value: e.id, label: e.label })), { value: 'custom', label: 'Custom' }], v => { const e = EX.find(x => x.id === v); if (e) Object.assign(S, e.o); build(); run(); }),
      boundSelect(S, 'mat', 'Material', Object.entries(X.FATIGUE_MATERIALS).map(([value, m]) => ({ value, label: m.label })), () => { custom(); run(); }),
      boundSelect(S, 'surface', 'Surface finish', Object.entries(X.SURFACES).map(([value, m]) => ({ value, label: m.label })), () => { custom(); run(); }),
      boundSeg(S, 'loading', 'Loading', Object.entries(X.LOADINGS).map(([value, m]) => ({ value, label: m.label })), () => { custom(); build(); run(); }),
      S.loading !== 'axial' ? bound(S, 'd', 'Diameter', 2, 250, { step: 0.1, log: true, digits: 1, unit: 'mm', onInput: () => { custom(); run(); }, tip: 'Bigger parts hold more flaws in the highly stressed volume, so they are weaker in fatigue.' }) : null,
      boundSelect(S, 'rel', 'Reliability', X.RELIABILITY.map(([r]) => ({ value: r, label: +(r * 100).toFixed(2) + '%' })), v => { S.rel = +v; custom(); run(); }, 'Published curves are median (50%) lives. Asking for more parts to survive lowers the allowable stress.'));
    const s1 = section('Notch');
    put(s1.body,
      bound(S, 'Kt', 'Stress concentration K_t', 1, 5, { step: 0.05, digits: 2, onInput: () => { custom(); run(); }, tip: 'Elastic peak stress over nominal stress at a hole, fillet or groove. A hole in a wide plate has K_t = 3.' }),
      S.Kt > 1 ? bound(S, 'r', 'Notch radius', 0.05, 20, { step: 0.05, log: true, digits: 2, unit: 'mm', onInput: () => { custom(); run(); }, tip: 'Sharp notches in soft materials hurt less than K_t suggests: the notch sensitivity q measures how much of K_t is felt in fatigue.' }) : null);
    const s2 = section('Loading at the notch (nominal)');
    put(s2.body,
      bound(S, 'sa', 'Amplitude σa', 0, 800, { step: 1, digits: 0, unit: 'MPa', onInput: () => { custom(); run(); } }),
      bound(S, 'sm', 'Mean σm', -400, 1000, { step: 1, digits: 0, unit: 'MPa', onInput: () => { custom(); run(); } }),
      boundSelect(S, 'method', 'Mean-stress correction', METHODS, run, 'Goodman is the common design choice, Gerber fits ductile test data better, Soderberg is conservative, Morrow and SWT come from strain-life practice.'),
      boundToggle(S, 'infinite', 'Design for infinite life', () => { build(); run(); }, 'For steels and titanium, the endurance limit. Aluminum has none, so its "infinite" life uses the 5×10⁸-cycle strength.'),
      !S.infinite ? bound(S, 'Nt', 'Target life', 1e3, 1e9, { step: 1, log: true, digits: 0, unit: 'cycles', onInput: run, format: v => fmtN(v) }) : null);
    controls.replaceChildren(s0.el, s1.el, s2.el);
  };

  function run() {
    const c = n => cssVar(n);
    const mat = X.FATIGUE_MATERIALS[S.mat];
    const mk = X.marin({ Su: mat.Su, surface: S.surface, d: S.d, loading: S.loading, reliability: S.rel });
    const raw = X.snCurve(mat), cur = X.snCurve(mat, { k: mk.k });
    const ns = X.notchSensitivity(mat, S.r), Kf = S.Kt > 1 ? X.fatigueNotchFactor(S.Kt, ns.q) : 1;
    const sa = Kf * S.sa, sm = Kf * S.sm;
    const sar = X.equivalentAmplitude(sa, sm, mat, S.method);
    const N = sar === Infinity ? 1 : cur.life(sar);
    const Nt = S.infinite ? Infinity : S.Nt;
    const sf = X.fatigueSafety(sa, sm, mat, S.method, cur, Nt);
    const smax = sm + sa, smin = sm - sa, R = Math.abs(smax) > 1e-9 ? smin / smax : -1;

    // S–N
    const Ns = []; for (let lg = 0; lg <= 9.5; lg += 0.05) Ns.push(10 ** lg);
    const SaL = cur.Se || cur.Sa(5e8);
    sn.setData({ series: [
      { x: Ns, y: Ns.map(raw.Sa), color: c('--text-3'), width: 1.4, dash: [5, 4], label: 'polished specimen' },
      { x: Ns, y: Ns.map(cur.Sa), color: c('--hl'), width: 2.4, label: 'this part (Marin factors)' },
      ...(isFinite(N) && isFinite(sar) ? [{ x: [N], y: [sar], color: c('--bad'), line: false, points: true, pointSize: 5, label: 'this load', extra: () => `life ${fmtN(N)} cycles` }]
        : isFinite(sar) ? [{ x: [1e9], y: [sar], color: c('--good'), line: false, points: true, pointSize: 5, label: 'this load (below the endurance limit)' }] : []),
    ], hlines: [...(cur.Se ? [{ y: cur.Se, color: c('--good'), label: `endurance limit ${cur.Se.toFixed(0)} MPa`, labelAt: 0, labelBelow: true }] : []), { y: mat.Su, color: c('--text-3'), label: `Su ${mat.Su} MPa`, labelAt: 1, labelBelow: true }] });
    sn.setOpts({ ylim: [0, mat.Su * 1.05] });

    // Haigh
    const Sallow = sf.S;
    const xs = []; for (let x = -mat.Su * 0.6; x <= mat.Su * 1.15; x += mat.Su / 150) xs.push(x);
    const lines = Object.keys(X.MEAN_METHODS).map(k => ({ x: xs, y: xs.map(x => { const v = X.haighLine(mat, k, Sallow, x); return v > 0 && (k === 'swt' || x < mat.Su * 1.12) ? v : NaN; }), color: c(MCOL[k]), width: k === S.method ? 2.8 : 1.2, alpha: k === S.method ? 1 : 0.65, label: X.MEAN_METHODS[k].label }));
    const yl = xs.map(x => { const v = mat.Sy - Math.abs(x); return v >= 0 ? v : NaN; });
    const n = sf.n, lx = [0, sm * Math.min(n, 6) * 1.05], ly = [0, sa * Math.min(n, 6) * 1.05];
    hg.setData({ series: [...lines,
      { x: xs, y: yl, color: c('--bad'), width: 1.2, dash: [2, 3], label: 'yield (Langer)' },
      { x: lx, y: ly, color: c('--text-2'), width: 1, dash: [5, 4], noLegend: true, skipBounds: true },
      { x: [sm], y: [sa], color: c('--bad'), line: false, points: true, pointSize: 5, label: 'operating point', extra: () => `n = ${n.toFixed(2)}` },
    ] });
    hg.setOpts({ xlim: [-mat.Su * 0.6, mat.Su * 1.15], ylim: [0, Math.max(Sallow * 1.25, sa * 1.15, mat.Sy * 0.3)] });

    // waveform
    const t = []; for (let i = 0; i <= 300; i++) t.push(i / 100);
    wave.setData({ series: [{ x: t, y: t.map(x => sm + sa * Math.sin(2 * Math.PI * x)), color: c('--hl'), width: 2.2 }],
      hlines: [{ y: smax, color: c('--bad'), label: `σmax ${smax.toFixed(0)}`, labelAt: 1 }, { y: sm, color: c('--text-3'), label: `σm ${sm.toFixed(0)}`, labelAt: 0 }, { y: smin, color: c('--upper'), label: `σmin ${smin.toFixed(0)}`, labelAt: 1, labelBelow: true }, { y: 0, color: c('--border-strong'), dash: [1, 0], bound: true }] });

    kEl.replaceChildren(table(['Factor', 'value', ''], [
      ['Surface k_a', mk.ka.toFixed(3), X.SURFACES[S.surface].label],
      ['Size k_b', mk.kb.toFixed(3), S.loading === 'axial' ? 'axial: none' : S.d.toFixed(1) + ' mm'],
      ['Load k_c', mk.kc.toFixed(3), X.LOADINGS[S.loading].label],
      ['Reliability k_e', mk.ke.toFixed(3), (S.rel * 100) + '%'],
      { cells: ['Product k', mk.k.toFixed(3), `long-life strength ${(mat.Sf * mk.k).toFixed(0)} MPa`], hl: true },
      ['Notch sensitivity q', S.Kt > 1 ? ns.q.toFixed(3) : '—', S.Kt > 1 ? `a = ${ns.a.toFixed(3)} mm` : 'no notch'],
      ['Fatigue notch factor K_f', Kf.toFixed(3), S.Kt > 1 ? `of K_t = ${S.Kt.toFixed(2)}` : ''],
    ]));

    const lifeTxt = sar === Infinity ? 'static failure' : isFinite(N) ? fmtN(N) + ' cycles' : 'infinite';
    metrics.set([
      { k: 'Predicted life', v: lifeTxt, s: `${X.MEAN_METHODS[S.method].label}, S_ar ${isFinite(sar) ? sar.toFixed(0) + ' MPa' : '—'}`, cls: isFinite(N) && N < (S.infinite ? 1e9 : S.Nt) ? 'bad' : '' },
      { k: 'Fatigue safety factor', v: isFinite(n) ? n.toFixed(2) : '∞', s: S.infinite ? 'for infinite life' : `for ${fmtN(S.Nt)} cycles` },
      { k: 'Yield safety factor', v: sf.nYield.toFixed(2), s: `Sy ${mat.Sy} MPa vs σmax ${(Math.abs(sa) + Math.abs(sm)).toFixed(0)}` },
      { k: 'Allowable amplitude', v: Sallow.toFixed(0) + ' MPa', s: 'fully reversed, at that life' },
      { k: 'Stress ratio R', v: isFinite(R) ? R.toFixed(2) : '—', s: `σmax ${smax.toFixed(0)}, σmin ${smin.toFixed(0)} MPa` },
      { k: 'Fatigue notch factor', v: Kf.toFixed(2), s: S.Kt > 1 ? `K_t ${S.Kt.toFixed(2)}, q ${ns.q.toFixed(2)}` : 'smooth' },
    ]);

    const L = [];
    if (sar === Infinity) L.push({ type: 'b', t: 'The mean stress alone breaks it', d: 'σm reaches the limit of the chosen criterion: this is a static failure, not fatigue.' });
    else if (smax > mat.Sy) L.push({ type: 'w', t: 'It yields on the first cycle', d: `σmax = ${smax.toFixed(0)} MPa is above the yield strength. Local yielding at the notch redistributes the mean stress, so stress-life predictions are unreliable; strain-life (Coffin–Manson) methods are the tool here.` });
    if (!mat.endurance) L.push({ type: 'i', t: `${mat.label} has no endurance limit`, d: 'The curve keeps falling: any cyclic stress eventually causes failure. This is why aircraft aluminum structure has a finite, certified life and is inspected for cracks.' });
    else L.push({ type: 'i', t: 'Endurance limit', d: `Below ${cur.Se.toFixed(0)} MPa (fully reversed, after Marin factors) this ${mat.kind === 'ti' ? 'titanium' : 'steel'} survives indefinitely in clean air. Corrosion, fretting and high temperature remove it.` });
    if (Kf > 1) L.push({ type: 'i', t: `The notch takes ${((1 - 1 / Kf) * 100).toFixed(0)}% off the strength`, d: `K_f = ${Kf.toFixed(2)} of K_t = ${S.Kt.toFixed(2)}. ${ns.q < 0.7 ? 'The notch is sharp compared with the material\'s characteristic length, so the full peak is not felt.' : 'The notch is blunt enough that nearly the full elastic peak counts.'} Most real fatigue cracks start at holes, fillets and threads.` });
    if (S.sm > 0 && S.method === 'gerber') L.push({ type: 'i', t: 'Gerber is less conservative', d: 'Its parabola runs through the scatter of ductile test data, so failures fall either side of it. Goodman (a straight line) sits below most of the data and is preferred for design.' });
    if (S.ex === 'skin') L.push({ type: 'i', t: 'Why rivet holes are cold-worked', d: 'Expanding the hole with a mandrel leaves compressive residual stress around it: a negative local mean stress, which by any of these criteria raises the life. Interference-fit fasteners do the same.' });
    insightsList(insEl, L);
  }
  build();
  return { controls, main, show() { run(); } };
}
