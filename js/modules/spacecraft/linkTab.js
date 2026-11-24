// Link budget: transmitter power and antenna gain against free-space loss, receiver gain over noise temperature, and
// the energy per bit over noise density the modulation and coding need, from a CubeSat overhead to Voyager.
import { h, section, cssVar } from '../../lib/ui.js';
import { Plot } from '../../lib/plot.js';
import * as X from '../../solvers/spacecraft.js';
import { bound, boundSeg, boundSelect, metricsGrid, insightsList, card, put } from '../propulsion/common.js';
import { table } from '../../lib/tabbed.js';
import { fmtT } from './common.js';

const AU = 1.495978707e11;
const dBv = x => 10 * Math.log10(x);
const fmtRate = r => r >= 1e9 ? (r / 1e9).toFixed(2) + ' Gbit/s' : r >= 1e6 ? (r / 1e6).toFixed(2) + ' Mbit/s' : r >= 1e3 ? (r / 1e3).toFixed(2) + ' kbit/s' : r.toFixed(1) + ' bit/s';
const fmtDist = d => d >= 0.05 * AU ? (d / AU).toFixed(2) + ' AU' : d >= 1e9 ? (d / 1e3).toExponential(2) + ' km' : (d / 1e3).toFixed(0) + ' km';
const fmtBytes = b => b >= 8e9 ? (b / 8e9).toFixed(2) + ' GB' : b >= 8e6 ? (b / 8e6).toFixed(2) + ' MB' : (b / 8e3).toFixed(1) + ' kB';
const fromPreset = p => ({ pre: p.id, kind: p.kind, band: p.band, Pt: p.Pt, txMode: p.Dt ? 'dish' : 'gain', GtdB: p.Gt ? +dBv(p.Gt).toFixed(1) : 20, Dt: p.Dt || 1, rxMode: p.Dr ? 'dish' : 'gain', GrdB: p.Gr ? +dBv(p.Gr).toFixed(1) : 30, Dr: p.Dr || 3, Tsys: p.Tsys, Rb: p.Rb, code: p.code, alt: (p.h || 500e3) / 1000, elev: p.elev || 10, dkm: (p.d || 1e7) / 1000 });

export function linkTab({ keep = o => o } = {}) {
  const S = keep(fromPreset(X.LINK_PRESETS[0]));
  const controls = h('div'), main = h('div', { class: 'cf-main-inner' });
  const metrics = metricsGrid();
  const bCard = card('The budget', 'Every term in decibels, added down the page: EIRP minus path and other losses plus the receiver\'s G/T minus Boltzmann\'s constant gives C/N₀; subtracting the bit rate gives E_b/N₀, compared with what the modulation and coding need.');
  const bEl = h('div'); bCard.append(bEl);
  const mCard = card('Margin', 'Link margin against elevation (a low-orbit pass: range and atmosphere shrink as the satellite rises) or against distance (a deep-space probe: the signal falls as 1/d²). Links are usually designed with at least 3 dB.');
  const mp = new Plot(mCard, { xlabel: 'elevation (°)', ylabel: 'margin (dB)', xname: 'x', yname: 'margin', xfmt: v => v.toFixed(1), yfmt: v => v.toFixed(1) + ' dB', legendPos: 'above' });
  const pCard = card('Over a pass', 'Elevation and the highest data rate that keeps 3 dB of margin through an overhead pass, and through a pass that peaks at 30°. Adaptive coding and modulation follow the curve; a fixed-rate link only works while it is above that rate.');
  const pp = new Plot(pCard, { xlabel: 'time in the pass (min)', ylabel: 'data rate (bit/s)', xname: 't', yname: 'rate', logy: true, xfmt: v => v.toFixed(1) + ' min', yfmt: v => fmtRate(v), legendPos: 'above' });
  const eCard = card('Elevation over the pass', 'Height of the satellite above the station\'s horizon. A pass lasts a few minutes from low orbit; higher orbits give longer, slower passes.');
  const epl = new Plot(eCard, { xlabel: 'time in the pass (min)', ylabel: 'elevation (°)', xname: 't', yname: 'ε', xfmt: v => v.toFixed(1) + ' min', yfmt: v => v.toFixed(1) + '°', legendPos: 'above' });
  for (const p of [mp, pp, epl]) p.wrap.style.height = '250px';
  const insCard = card('Notes'); const insEl = h('div'); insCard.append(insEl);
  const passRow = h('div', { class: 'cf-grid2b' }, pCard, eCard);
  main.append(metrics.el, h('div', { class: 'cf-grid2b' }, bCard, mCard), passRow, insCard);

  const build = () => {
    const s0 = section('Mission');
    put(s0.body,
      boundSelect(S, 'pre', 'Example', X.LINK_PRESETS.map(p => ({ value: p.id, label: p.label })), v => { Object.assign(S, fromPreset(X.LINK_PRESETS.find(p => p.id === v))); build(); run(); }),
      boundSeg(S, 'kind', 'Geometry', [{ value: 'leo', label: 'Orbit over a station' }, { value: 'fixed', label: 'Fixed distance' }], () => { build(); run(); }),
      S.kind === 'leo' ? bound(S, 'alt', 'Orbit altitude', 200, 36000, { step: 10, log: true, digits: 0, unit: 'km', onInput: () => run() }) : null,
      S.kind === 'leo' ? bound(S, 'elev', 'Design elevation', 0, 90, { step: 1, digits: 0, unit: '°', onInput: () => run(), tip: 'The budget is worked at this elevation; 5–10° is a usual worst case.' }) : null,
      S.kind === 'fixed' ? bound(S, 'dkm', 'Distance', 100, 3e10, { step: 1, log: true, digits: 0, unit: 'km', onInput: () => run(), tip: 'Geostationary 36 000–42 000 km, the Moon 384 000 km, Mars 0.4–2.7 AU, Voyager 1 over 160 AU (1 AU = 1.496×10⁸ km).' }) : null,
      boundSelect(S, 'band', 'Frequency', Object.entries(X.BANDS).map(([value, b]) => ({ value, label: b.label })), () => run()));
    const s1 = section('Transmitter (spacecraft)');
    put(s1.body,
      bound(S, 'Pt', 'RF power', 0.05, 500, { step: 0.05, log: true, digits: 2, unit: 'W', onInput: () => run() }),
      boundSeg(S, 'txMode', 'Antenna', [{ value: 'gain', label: 'Gain' }, { value: 'dish', label: 'Dish' }], () => { build(); run(); }),
      S.txMode === 'gain' ? bound(S, 'GtdB', 'Antenna gain', -3, 50, { step: 0.5, digits: 1, unit: 'dBi', onInput: () => run(), tip: 'A dipole or patch is 2–6 dBi; a helix 10–15; dishes far more.' }) : bound(S, 'Dt', 'Dish diameter', 0.1, 10, { step: 0.05, log: true, digits: 2, unit: 'm', onInput: () => run() }));
    const s2 = section('Receiver (ground)');
    put(s2.body,
      boundSeg(S, 'rxMode', 'Antenna', [{ value: 'gain', label: 'Gain' }, { value: 'dish', label: 'Dish' }], () => { build(); run(); }),
      S.rxMode === 'gain' ? bound(S, 'GrdB', 'Antenna gain', -3, 80, { step: 0.5, digits: 1, unit: 'dBi', onInput: () => run() }) : bound(S, 'Dr', 'Dish diameter', 0.1, 70, { step: 0.05, log: true, digits: 2, unit: 'm', onInput: () => run() }),
      bound(S, 'Tsys', 'System noise temperature', 10, 3000, { step: 1, log: true, digits: 0, unit: 'K', onInput: () => run(), tip: 'Cryogenic deep-space receivers reach about 20 K; commercial X-band stations 100–200 K; UHF stations see 1000 K of galactic and man-made noise.' }));
    const s3 = section('Data');
    put(s3.body,
      bound(S, 'Rb', 'Data rate', 10, 2e9, { step: 1, log: true, digits: 0, unit: 'bit/s', onInput: () => run() }),
      boundSelect(S, 'code', 'Modulation and coding', Object.entries(X.CODES).map(([value, k]) => ({ value, label: `${k.label} (${k.EbN0} dB)` })), () => run()));
    controls.replaceChildren(s0.el, s1.el, s2.el, s3.el);
  };

  function run() {
    const c = n => cssVar(n), B = X.BANDS[S.band], f = B.f, code = X.CODES[S.code];
    const Gt = S.txMode === 'dish' ? X.dishGain(S.Dt, f) : 10 ** (S.GtdB / 10), Gr = S.rxMode === 'dish' ? X.dishGain(S.Dr, f) : 10 ** (S.GrdB / 10);
    const atmAt = el => S.kind === 'leo' ? B.atm / Math.max(0.1, Math.sin(Math.max(2, el) * Math.PI / 180)) * Math.sin(10 * Math.PI / 180) : B.atm;
    const linkAt = (d, el) => X.linkBudget({ f, Pt: S.Pt, Gt, Gr, Tsys: S.Tsys, Rb: S.Rb, d, EbN0req: code.EbN0, lossAtm: atmAt(el) });
    const d = S.kind === 'leo' ? X.slantRange(S.alt * 1000, S.elev) : S.dkm * 1000;
    const L = linkAt(d, S.kind === 'leo' ? S.elev : 90);
    const sg = v => (v >= 0 ? '+' : '−') + Math.abs(v).toFixed(1) + ' dB';
    bEl.replaceChildren(table(['Term', 'Value'], [
      ['Transmitter power', `${S.Pt} W = ${L.PtdB.toFixed(1)} dBW`], ['Transmit antenna gain', sg(L.GtdB)], ['Transmit line loss', sg(-1)],
      { cells: ['EIRP', L.EIRP.toFixed(1) + ' dBW'], hl: true },
      [`Free-space loss at ${fmtDist(d)}`, sg(-L.Ls)], ['Atmosphere, pointing, polarization', sg(-L.other)],
      ['Receive antenna gain', sg(L.GrdB)], ['Receive line loss', sg(-1)], [`Noise temperature ${S.Tsys} K`, sg(-dBv(S.Tsys))],
      { cells: ['G/T', L.GT.toFixed(1) + ' dB/K'], hl: true },
      ['Boltzmann\'s constant', '+228.6 dB'], { cells: ['C/N₀', L.CN0.toFixed(1) + ' dB·Hz'], hl: true },
      [`Data rate ${fmtRate(S.Rb)}`, sg(-dBv(S.Rb))], { cells: ['E_b/N₀', L.EbN0.toFixed(1) + ' dB'], hl: true },
      [`Required (${code.label})`, sg(-code.EbN0)], { cells: ['Margin', sg(L.margin)], hl: true },
    ]));
    if (S.kind === 'leo') {
      const els = []; for (let e = 0; e <= 90; e += 1) els.push(e);
      mp.setData({ series: [{ x: els, y: els.map(e => linkAt(X.slantRange(S.alt * 1000, e), e).margin), color: c('--hl'), width: 2.4, label: 'margin' }, { x: [S.elev], y: [L.margin], color: c('--text'), line: false, points: true, pointSize: 6, label: 'design point' }],
        hlines: [{ y: 3, color: c('--good'), dash: [5, 4], label: '3 dB', labelAt: 1, labelBelow: true }, { y: 0, color: c('--bad') }] });
      mp.setOpts({ xlabel: 'elevation (°)', logx: false, xfmt: v => v.toFixed(0) + '°' });
      passRow.style.display = '';
      const P90 = X.passGeometry(S.alt * 1000, 89.9, 5), P30 = X.passGeometry(S.alt * 1000, 30, 5);
      const rate = (P) => P.t.map((_, i) => linkAt(P.range[i], P.elev[i]).maxRate);
      const r90 = rate(P90), r30 = rate(P30);
      pp.setData({ series: [
        { x: P90.t.map(v => v / 60), y: r90, color: c('--hl'), width: 2.2, label: 'overhead pass' },
        ...(P30.t.length ? [{ x: P30.t.map(v => v / 60), y: r30, color: c('--upper'), width: 1.8, label: 'pass peaking at 30°' }] : []),
      ], hlines: [{ y: S.Rb, color: c('--text-3'), dash: [5, 4], label: 'fixed rate', labelAt: 1 }] });
      epl.setData({ series: [{ x: P90.t.map(v => v / 60), y: P90.elev, color: c('--hl'), width: 2.2, label: 'overhead' }, ...(P30.t.length ? [{ x: P30.t.map(v => v / 60), y: P30.elev, color: c('--upper'), width: 1.8, label: 'peak 30°' }] : [])] });
      const vol = (P, r) => { let fixed = 0, adapt = 0; for (let i = 1; i < P.t.length; i++) { const dt = P.t[i] - P.t[i - 1]; adapt += r[i] * dt; if (r[i] >= S.Rb) fixed += S.Rb * dt; } return { fixed, adapt }; };
      const v90 = vol(P90, r90);
      metrics.set([
        { k: 'Margin', v: sg(L.margin), s: `at ${S.elev}° elevation, ${fmtDist(d)}`, cls: L.margin >= 3 ? 'good' : L.margin >= 0 ? 'warn' : 'bad' },
        { k: 'EIRP', v: L.EIRP.toFixed(1) + ' dBW', s: `path loss ${L.Ls.toFixed(1)} dB` },
        { k: 'G/T', v: L.GT.toFixed(1) + ' dB/K', s: `C/N₀ ${L.CN0.toFixed(1)} dB·Hz` },
        { k: 'Best rate at 3 dB margin', v: fmtRate(L.maxRate), s: `at ${S.elev}°` },
        { k: 'Data per overhead pass', v: fmtBytes(v90.fixed), s: `${fmtT(P90.duration)} above 5°; adaptive ${fmtBytes(v90.adapt)}` },
      ]);
    } else {
      const ds = []; for (let k = 0; k <= 120; k++) ds.push(Math.max(1e5, S.dkm * 1000) * 10 ** (-3 + 5 * k / 120));
      mp.setData({ series: [{ x: ds.map(v => v / 1e3), y: ds.map(v => linkAt(v, 90).margin), color: c('--hl'), width: 2.4, label: 'margin' }, { x: [S.dkm], y: [L.margin], color: c('--text'), line: false, points: true, pointSize: 6, label: 'this distance' }],
        hlines: [{ y: 3, color: c('--good'), dash: [5, 4], label: '3 dB', labelAt: 1, labelBelow: true }, { y: 0, color: c('--bad') }] });
      mp.setOpts({ xlabel: 'distance (km)', logx: true, xfmt: v => fmtDist(v * 1000) });
      passRow.style.display = 'none';
      metrics.set([
        { k: 'Margin', v: sg(L.margin), s: `at ${fmtDist(d)}`, cls: L.margin >= 3 ? 'good' : L.margin >= 0 ? 'warn' : 'bad' },
        { k: 'EIRP', v: L.EIRP.toFixed(1) + ' dBW', s: `path loss ${L.Ls.toFixed(1)} dB` },
        { k: 'G/T', v: L.GT.toFixed(1) + ' dB/K', s: `C/N₀ ${L.CN0.toFixed(1)} dB·Hz` },
        { k: 'Best rate at 3 dB margin', v: fmtRate(L.maxRate), s: 'at this distance' },
        { k: 'Light time', v: fmtT(d / X.C_LIGHT), s: 'one way' },
      ]);
    }
    const I = [];
    if (L.margin < 0) I.push({ type: 'b', t: 'The link does not close', d: `Short by ${(-L.margin).toFixed(1)} dB. Every 3 dB is a factor of two: halve the data rate, double the power, or use a bigger antenna (gain grows as diameter²) or better coding.` });
    else if (L.margin < 3) I.push({ type: 'w', t: 'Thin margin', d: 'It closes, but rain, pointing errors and aging eat a few dB. Aim for at least 3 dB.' });
    const tx = S.txMode === 'dish' ? `the ${S.Dt} m dish's beam is ${X.beamwidth(S.Dt, f).toFixed(2)}° wide, so it must be pointed that well` : `a ${S.GtdB} dBi antenna spreads its power over a wide beam, which needs little pointing`;
    I.push({ type: 'i', t: 'Gain is focus', d: `Antenna gain concentrates power into a beam: G = η(πDf/c)², so doubling the dish or the frequency adds 6 dB. Here ${tx}. Higher bands get more gain from the same dish but suffer more from rain.` });
    if (S.pre === 'voyager') I.push({ type: 'i', t: 'Voyager at 160 AU', d: `Its 23 W transmitter arrives at Earth as about ${(10 ** ((L.EIRP - L.Ls - L.other + L.GrdB - 1) / 10) * 1e18).toFixed(2)} attowatts in a 70 m dish. It still works because the dish has 73 dB of gain, the receiver is cooled to about 20 K and the code needs only 2.5 dB per bit.` });
    if (S.kind === 'leo') I.push({ type: 'i', t: 'Range swings over a pass', d: `From ${S.alt} km the range goes from ${fmtDist(X.slantRange(S.alt * 1000, 5))} at 5° elevation to ${fmtDist(S.alt * 1000)} overhead, a ${(20 * Math.log10(X.slantRange(S.alt * 1000, 5) / (S.alt * 1000))).toFixed(1)} dB difference. Adaptive coding and modulation take advantage of it.` });
    insightsList(insEl, I);
  }
  build();
  return { controls, main, show() { run(); } };
}
