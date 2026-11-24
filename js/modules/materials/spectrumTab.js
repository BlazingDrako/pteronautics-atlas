// Variable-amplitude fatigue: a stress history (ground–air–ground flights, blocks or random loading), rainflow
// counting, and Palmgren–Miner damage summed cycle by cycle with a mean-stress correction.
import { h, section, cssVar } from '../../lib/ui.js';
import { Plot } from '../../lib/plot.js';
import * as X from '../../solvers/materials.js';
import { bound, boundSeg, boundSelect, metricsGrid, insightsList, card, put } from '../propulsion/common.js';
import { table } from '../../lib/tabbed.js';

const fmtN = N => !isFinite(N) ? '∞' : N >= 1e9 ? N.toExponential(2) : N >= 1e6 ? (N / 1e6).toFixed(2) + ' M' : N >= 1e4 ? (N / 1e3).toFixed(1) + ' k' : N >= 10 ? N.toFixed(0) : N.toFixed(2);
const METHODS = Object.entries(X.MEAN_METHODS).map(([value, m]) => ({ value, label: m.label }));

export function spectrumTab({ keep = o => o } = {}) {
  const S = keep({ kind: 'gag', mat: 'al2024', method: 'goodman', Kf: 2.5, flights: 20, s1g: 80, gust: 0.35, gustsPerFlight: 30, ground: -0.25, seed: 7,
    sa1: 120, n1: 2000, sa2: 60, n2: 20000, sm: 40, order: 'hilo', rms: 35, nRandom: 400 });
  const controls = h('div'), main = h('div', { class: 'cf-main-inner' });
  const metrics = metricsGrid();
  const hCard = card('Stress history', 'The turning points (peaks and valleys) of the nominal stress. Only the turning points matter for fatigue: how fast the stress moves between them does not, for metals at room temperature.');
  const hp = new Plot(hCard, { xlabel: 'turning point', ylabel: 'nominal stress (MPa)', xname: '#', yname: 'σ', xfmt: v => v.toFixed(0), yfmt: v => v.toFixed(1) + ' MPa', legend: false });
  hp.wrap.style.height = '230px';
  const cCard = card('Counted cycles and the damage they do', 'Rainflow counting pairs each rise with the fall that closes it, so a small wobble on top of a big swing counts as its own small cycle and the big swing is not lost. Bars: the share of all counted cycles in each range; line: the share of total damage from that range. Large rare cycles usually do most of the damage.');
  const cp = new Plot(cCard, { xlabel: 'cycle range Δσ (MPa, nominal)', ylabel: 'share (%)', xname: 'Δσ', yname: 'share', xfmt: v => v.toFixed(0) + ' MPa', yfmt: v => v.toFixed(2) + '%', legendPos: 'above' });
  cp.wrap.style.height = '260px';
  const tCard = card('Most damaging cycles', 'Each counted cycle\'s amplitude and mean go through the mean-stress correction to a fully reversed amplitude S_ar, the S–N curve gives its life N, and it uses up count/N of the part (Miner\'s rule).'); const tEl = h('div'); tCard.append(tEl);
  const insCard = card('Notes'); const insEl = h('div'); insCard.append(insEl);
  main.append(metrics.el, hCard, cCard, h('div', { class: 'cf-grid2b' }, tCard, insCard));

  const build = () => {
    const s0 = section('Loading');
    put(s0.body, boundSeg(S, 'kind', 'History', [{ value: 'gag', label: 'Flights' }, { value: 'blocks', label: 'Two blocks' }, { value: 'random', label: 'Random' }], () => { build(); run(); }));
    if (S.kind === 'gag') put(s0.body,
      bound(S, 's1g', '1-g stress in flight', 10, 300, { step: 1, digits: 0, unit: 'MPa', onInput: run, tip: 'Wing lower skin in level flight: tension from the wing bending upward.' }),
      bound(S, 'gust', 'Gust severity', 0.02, 1.5, { step: 0.01, digits: 2, onInput: run, tip: 'Typical gust load as a fraction of the 1-g stress. Gust sizes follow an exponential distribution: many small, few large.' }),
      bound(S, 'gustsPerFlight', 'Gusts per flight', 0, 200, { step: 1, digits: 0, onInput: run }),
      bound(S, 'ground', 'Ground stress / 1-g stress', -1, 0.5, { step: 0.01, digits: 2, onInput: run, tip: 'On the ground the wing hangs on the landing gear and the lower skin goes into compression. Each flight adds one ground–air–ground (GAG) cycle, the largest in the spectrum.' }),
      bound(S, 'flights', 'Flights in the block', 1, 100, { step: 1, digits: 0, onInput: run }),
      bound(S, 'seed', 'Random seed', 1, 99, { step: 1, digits: 0, onInput: run }));
    else if (S.kind === 'blocks') put(s0.body,
      bound(S, 'sa1', 'Block 1 amplitude', 5, 400, { step: 1, digits: 0, unit: 'MPa', onInput: run }),
      bound(S, 'n1', 'Block 1 cycles', 1, 1e6, { step: 1, log: true, digits: 0, onInput: run }),
      bound(S, 'sa2', 'Block 2 amplitude', 5, 400, { step: 1, digits: 0, unit: 'MPa', onInput: run }),
      bound(S, 'n2', 'Block 2 cycles', 1, 1e6, { step: 1, log: true, digits: 0, onInput: run }),
      bound(S, 'sm', 'Mean stress', -200, 300, { step: 1, digits: 0, unit: 'MPa', onInput: run }),
      boundSeg(S, 'order', 'Order', [{ value: 'hilo', label: 'High then low' }, { value: 'lohi', label: 'Low then high' }], run, 'Miner\'s rule gives the same damage in either order. Tests do not: high-then-low fails sooner (sum below 1), low-then-high later.'));
    else put(s0.body,
      bound(S, 'rms', 'RMS stress', 5, 200, { step: 1, digits: 0, unit: 'MPa', onInput: run }),
      bound(S, 'sm', 'Mean stress', -200, 300, { step: 1, digits: 0, unit: 'MPa', onInput: run }),
      bound(S, 'nRandom', 'Length (oscillations)', 50, 2000, { step: 10, digits: 0, onInput: run }),
      bound(S, 'seed', 'Random seed', 1, 99, { step: 1, digits: 0, onInput: run }));
    const s1 = section('Part');
    put(s1.body,
      boundSelect(S, 'mat', 'Material', Object.entries(X.FATIGUE_MATERIALS).map(([value, m]) => ({ value, label: m.label })), run),
      bound(S, 'Kf', 'Fatigue notch factor K_f', 1, 5, { step: 0.05, digits: 2, onInput: run, tip: 'Multiplies the nominal stresses to give the local stress at the critical detail (a fastener hole is about 2–3).' }),
      boundSelect(S, 'method', 'Mean-stress correction', METHODS, run));
    controls.replaceChildren(s0.el, s1.el);
  };

  function run() {
    const c = n => cssVar(n);
    const mat = X.FATIGUE_MATERIALS[S.mat], cur = X.snCurve(mat, { k: 1 });
    const hist = X.loadHistory({ ...S, n1: Math.round(S.n1), n2: Math.round(S.n2) });
    const cyc = X.rainflow(hist), dm = X.minerDamage(cyc, mat, cur, S.method, S.Kf);
    // history plot (thin it out for very long histories)
    const maxPts = 2500, step = Math.max(1, Math.ceil(hist.length / maxPts));
    const hx = [], hy = []; for (let i = 0; i < hist.length; i += step) { hx.push(i); hy.push(hist[i]); }
    hp.setData({ series: [{ x: hx, y: hy, color: c('--hl'), width: 1.2 }], hlines: [{ y: 0, color: c('--border-strong'), dash: [1, 0] }] });
    // bin by range
    const rmax = Math.max(1e-9, ...dm.rows.map(r => r.range)), nb = 24, bw = rmax / nb;
    const bins = Array.from({ length: nb }, (_, i) => ({ lo: i * bw, hi: (i + 1) * bw, n: 0, d: 0 }));
    for (const r of dm.rows) { const b = bins[Math.min(nb - 1, Math.floor(r.range / bw))]; b.n += r.count; b.d += r.d; }
    // bars drawn as outlines from a floor
    const barX = [], barY = [];
    const nTot = dm.cycles || 1;
    for (const b of bins) if (b.n > 0) { const v = b.n / nTot * 100; barX.push(b.lo + bw * 0.08, b.lo + bw * 0.08, b.hi - bw * 0.08, b.hi - bw * 0.08, NaN); barY.push(0, v, v, 0, NaN); }
    const dShare = bins.map(b => dm.D > 0 ? b.d / dm.D * 100 : 0);
    cp.setData({ series: [
      { x: barX, y: barY, color: c('--upper'), width: 2, label: '% of cycles' },
      { x: bins.map(b => (b.lo + b.hi) / 2), y: dShare, color: c('--bad'), width: 2.2, points: true, pointSize: 3, label: '% of damage' },
    ] });
    cp.setOpts({ ylim: [0, 100] });

    const top = dm.rows.filter(r => r.d > 0).sort((a, b) => b.d - a.d).slice(0, 8);
    tEl.replaceChildren(top.length ? table(['Cycle (nominal)', 'count', 'S_ar MPa', 'life N', '% of damage'], top.map(r => [
      `${r.from.toFixed(0)} → ${r.to.toFixed(0)} MPa`, r.count === 1 ? '1' : '½', r.sar === Infinity ? 'static' : r.sar.toFixed(0), fmtN(r.N), (r.d / dm.D * 100).toFixed(1) + '%'])) : h('div', { class: 'hint' }, 'No damaging cycles: every cycle is below the endurance limit.'));

    const unit = S.kind === 'gag' ? 'flights' : 'blocks';
    const per = S.kind === 'gag' ? S.flights : 1;
    const repeats = dm.repeats, lifeUnits = repeats * per;
    const largest = dm.rows.reduce((a, b) => (b.range > a.range ? b : a), dm.rows[0] || { range: 0, mean: 0 });
    metrics.set([
      { k: 'Cycles counted', v: fmtN(dm.cycles), s: `from ${hist.length} turning points` },
      { k: 'Damage per block', v: dm.D > 0 ? dm.D.toExponential(3) : '0', s: 'Miner sum Σ n/N' },
      { k: 'Life', v: isFinite(lifeUnits) ? fmtN(lifeUnits) + ' ' + (S.kind === 'gag' ? 'flights' : 'blocks') : 'infinite', s: S.kind === 'gag' ? `${fmtN(repeats)} repeats of the ${S.flights}-flight block` : 'until Σ n/N = 1' },
      { k: 'Largest cycle', v: largest.range.toFixed(0) + ' MPa range', s: `mean ${largest.mean.toFixed(0)} MPa` },
      { k: 'Scatter factor 3 life', v: isFinite(lifeUnits) ? fmtN(lifeUnits / 3) + ' ' + unit : '∞', s: 'safe life with a typical factor' },
    ]);

    const L = [];
    if (S.kind === 'gag') {
      const gs = S.ground * S.s1g, gag = dm.rows.filter(r => Math.min(r.from, r.to) <= gs + 1e-6);
      const share = gag.reduce((s, r) => s + r.d, 0) / (dm.D || 1), nShare = gag.reduce((s, r) => s + r.count, 0) / (dm.cycles || 1);
      L.push({ type: 'i', t: `Ground–air–ground cycles: ${(nShare * 100).toFixed(1)}% of the cycles, ${(share * 100).toFixed(0)}% of the damage`, d: 'Each flight swings the lower skin from compression on the ground to the biggest gust peak in the air. Rainflow counting pairs the ground valley with that peak even though many smaller gusts interrupt it, which simpler counting methods (peak or level crossing) miss.' });
    }
    if (S.kind === 'blocks') {
      const N1 = cur.life(X.equivalentAmplitude(S.Kf * S.sa1, S.Kf * S.sm, mat, S.method)), N2 = cur.life(X.equivalentAmplitude(S.Kf * S.sa2, S.Kf * S.sm, mat, S.method));
      L.push({ type: 'i', t: 'Miner\'s rule by hand', d: `D = n₁/N₁ + n₂/N₂ = ${Math.round(S.n1)}/${fmtN(N1)} + ${Math.round(S.n2)}/${fmtN(N2)} = ${(S.n1 / N1 + S.n2 / N2).toExponential(3)} per block. Failure is predicted when D reaches 1.` });
      L.push({ type: 'w', t: 'Sequence matters, Miner does not see it', d: S.order === 'hilo' ? 'High loads first start a crack early and the low loads then grow it: tests on this order often fail at Miner sums of 0.6–0.8.' : 'Low loads first can "coax" (strengthen) some steels; tests on this order often reach Miner sums above 1. Overloads later also leave compressive residual stress at a crack tip that slows growth.' });
    }
    if (S.kind === 'random') L.push({ type: 'i', t: 'Narrow-band random loading', d: 'Nearly every peak is followed by a valley of similar size, so the amplitudes follow a Rayleigh distribution. Rainflow and simple peak counting agree well here; they differ for broad-band loading.' });
    if (!mat.endurance) L.push({ type: 'i', t: 'Every cycle counts', d: `${mat.label} has no endurance limit, so even the smallest gusts add some damage. With steel or titanium, cycles below the endurance limit would add none.` });
    L.push({ type: 'i', t: 'Why aircraft are inspected, not just retired', d: 'Fatigue lives scatter by factors of 3–10 between nominally identical parts. Safe-life design divides the predicted life by a scatter factor; damage-tolerant design (next tab) assumes a crack is already there and inspects before it can grow to a critical size.' });
    insightsList(insEl, L);
  }
  build();
  return { controls, main, show() { run(); } };
}
