// Heat shield: the entry's stagnation heat flux driven through a one-dimensional ablator onto the structure, with
// surface recession, the bondline temperature through the heat soak after landing, and the thinnest shield that
// keeps the structure below its limit.
import { h, section, cssVar } from '../../lib/ui.js';
import { Plot } from '../../lib/plot.js';
import * as X from '../../solvers/launch.js';
import { bound, boundSelect, boundToggle, metricsGrid, insightsList, card, put, canvasBox, heat, rgb } from '../propulsion/common.js';
import { presetOf, entryState } from './entryTab.js';
import { player, timeline, fmtT, Wcm2 } from './common.js';

const DEFAULT_MAT = { apollo: 'avcoat', orion: 'avcoat', soyuz: 'avcoat', shuttle: 'tile', stardust: 'pica', rv: 'cp', msl: 'pica', pathfinder: 'sla' };

export function shieldTab({ keep = o => o } = {}) {
  const S = keep({ ...entryState(X.ENTRY_VEHICLES[0]), mat: 'avcoat', L0: 65, structure: 'al', soak: 15, rad: true });
  const controls = h('div'), main = h('div', { class: 'cf-main-inner' });
  const metrics = metricsGrid();
  const view = canvasBox('cf-chart', '210px');
  const play = h('button', { class: 'btn sm', type: 'button' });
  const readout = h('div', { class: 'hint', style: { fontFamily: 'var(--mono)', margin: '6px 0 0', overflowWrap: 'anywhere' } });
  const tl = timeline({ onScrub: f => { pl.playing = false; frac = f; hold = 0; draw(); } });
  const vCard = card('Through the heat shield', 'A slice through the shield at the stagnation point, outer surface on the left, the bonded structure on the right, colored by temperature. The dashed outline is the original surface: the shield recedes as it ablates. Heat keeps soaking inward after the heating stops, so the structure is hottest well after landing.');
  vCard.append(h('div', { class: 'row', style: { gap: '8px', marginBottom: '6px' } }, play), view.el, tl.el, readout);
  const pCard = card('Temperature through the thickness', 'The profile at the moment shown above. The surface sits at the ablation temperature while the shield recedes; a few millimeters in, the material is still close to its starting temperature: a good ablator is a poor conductor.');
  const pp = new Plot(pCard, { xlabel: 'depth from the original surface (mm)', ylabel: 'temperature (K)', xname: 'depth', yname: 'T', xfmt: v => v.toFixed(1) + ' mm', yfmt: v => v.toFixed(0) + ' K', legendPos: 'above' });
  const tCard = card('Surface and bondline temperatures', 'The surface follows the heating within seconds; the bondline (where the shield is glued to the structure) lags by minutes. The limit is set by the adhesive and the structure, about 450–560 K for aluminum and composites.');
  const tp = new Plot(tCard, { xlabel: 'time (s)', ylabel: 'temperature (K)', xname: 't', yname: 'T', xfmt: v => v.toFixed(0) + ' s', yfmt: v => v.toFixed(0) + ' K', legendPos: 'above' });
  const qCard = card('Heat flux in, and how much is reradiated', 'The incoming stagnation flux from the entry and the part the hot surface radiates away (εσT⁴). The rest is conducted in, stored, or carried off by ablation.');
  const qp = new Plot(qCard, { xlabel: 'time (s)', ylabel: 'heat flux (W/cm²)', xname: 't', yname: 'q̇', xfmt: v => v.toFixed(0) + ' s', yfmt: v => v.toFixed(1) + ' W/cm²', legendPos: 'above' });
  for (const p of [pp, tp, qp]) p.wrap.style.height = '240px';
  const insCard = card('Notes'); const insEl = h('div'); insCard.append(insEl);
  main.append(metrics.el, h('div', { class: 'cf-grid2b' }, vCard, pCard), h('div', { class: 'cf-grid2b' }, tCard, qCard), insCard);

  const pre = () => presetOf(S.veh);
  let sized = null, autoSize = false;
  const build = () => {
    const sizeBtn = h('button', { class: 'btn sm', type: 'button' }, 'Use the thinnest safe shield');
    sizeBtn.addEventListener('click', () => { if (isFinite(sized)) { S.L0 = +(sized * 1000 * 1.0).toFixed(1); build(); run(); } });
    const s0 = section('Entry');
    put(s0.body,
      boundSelect(S, 'veh', 'Vehicle', X.ENTRY_VEHICLES.map(v => ({ value: v.id, label: v.label })), () => { Object.assign(S, entryState(pre())); S.mat = DEFAULT_MAT[S.veh] || 'pica'; autoSize = true; run(); build(); }),
      bound(S, 'V', 'Entry speed', 2000, 16000, { step: 10, digits: 0, unit: 'm/s', onInput: () => run() }),
      bound(S, 'gamma', 'Flight-path angle γ', -60, -0.2, { step: 0.05, digits: 2, unit: '°', onInput: () => run() }),
      boundToggle(S, 'rad', 'Include radiative heating', () => run()));
    const s1 = section('Shield');
    put(s1.body,
      boundSelect(S, 'mat', 'Material', Object.entries(X.TPS).map(([value, m]) => ({ value, label: m.label })), () => { autoSize = true; run(); build(); }, 'Changing the material or vehicle resets the thickness to the thinnest safe shield plus 20%.'),
      bound(S, 'L0', 'Thickness', 2, 150, { step: 0.5, log: true, digits: 1, unit: 'mm', onInput: () => run() }),
      h('div', { class: 'row', style: { margin: '2px 0 8px' } }, sizeBtn),
      boundSelect(S, 'structure', 'Structure behind it', Object.entries(X.STRUCTURES).map(([value, m]) => ({ value, label: `${m.label} (limit ${m.Tlim} K)` })), () => run()),
      bound(S, 'soak', 'Soak after the entry', 0, 60, { step: 1, digits: 0, unit: 'min', onInput: () => run(), tip: 'Time after the heating ends that heat keeps flowing inward. The structure is insulated behind, which is conservative.' }));
    controls.replaceChildren(s0.el, s1.el);
  };

  let E = null, Rr = null, frac = 0, hold = 0;
  function run() {
    const c = n => cssVar(n), v = pre(), M = X.TPS[S.mat], St = X.STRUCTURES[S.structure];
    E = X.entry({ planet: v.planet, V: S.V, gamma: S.gamma, beta: S.beta, LD: S.LD, bank: S.bank, Rn: S.Rn, radiative: S.rad });
    const q = E.qc.map((x, i) => x + E.qr[i]);
    const base = { q, tq: E.t, mat: S.mat, structure: S.structure, soak: S.soak * 60 };
    sized = X.sizeShield(base);
    if (autoSize && isFinite(sized)) S.L0 = Math.min(150, Math.max(2, +(sized * 1200).toFixed(1)));
    autoSize = false;
    Rr = X.heatShield({ ...base, L0: S.L0 / 1000 });
    const T = Rr.t, tE = Rr.tEntry;
    tp.setData({ series: [
      { x: T, y: Rr.Ts, color: c('--hl'), width: 2.2, label: 'surface' },
      { x: T, y: Rr.Tb, color: c('--upper'), width: 2.2, label: 'bondline' },
      { x: [0], y: [0], color: c('--text'), line: false, points: true, pointSize: 5, noLegend: true, skipBounds: true },
    ], hlines: [{ y: St.Tlim, color: c('--bad'), dash: [6, 4], label: `structure limit ${St.Tlim} K`, labelAt: 1 }, ...(M.Tabl ? [{ y: M.Tabl, color: c('--text-3'), dash: [3, 3], label: `ablation ${M.Tabl} K`, labelAt: 1, labelBelow: true }] : M.Tmax ? [{ y: M.Tmax, color: c('--warn'), dash: [3, 3], label: `reuse limit ${M.Tmax} K`, labelAt: 1, labelBelow: true }] : [])],
      vlines: [{ x: tE, color: c('--text-3') }] });
    tp.setOpts({ ylim: [200, Math.max(Rr.TsMax, St.Tlim, M.Tabl || M.Tmax || 0) * 1.08] });
    const tq = E.t, rr = Rr.Ts;
    const reradAt = tt => { let k = 0; while (k < T.length - 1 && T[k] < tt) k++; return M.eps * 5.670374e-8 * rr[k] ** 4; };
    qp.setData({ series: [
      { x: tq, y: q.map(x => x / 1e4), color: c('--hl'), width: 2.2, label: 'incoming' },
      { x: tq, y: tq.map(tt => reradAt(tt) / 1e4), color: c('--upper'), width: 1.6, dash: [5, 3], label: 'reradiated' },
    ] });
    pp.setOpts({ xlim: [0, S.L0], ylim: [200, Math.max(Rr.TsMax, St.Tlim) * 1.08] });

    const area = v.d ? Math.PI * v.d * v.d / 4 * 1.1 : 0;
    const ok = !Rr.burn && Rr.TbMax <= St.Tlim;
    metrics.set([
      { k: 'Peak heating', v: Wcm2(E.peak.q), s: `heat load ${(E.heatLoad / 1e6).toFixed(0)} MJ/m²` },
      { k: 'Peak surface', v: Rr.TsMax.toFixed(0) + ' K', s: Rr.overTemp ? `above the ${M.Tmax} K reuse limit` : M.Tabl ? (Rr.recession > 0 ? 'held at the ablation temperature' : 'never reached ablation') : '', cls: Rr.overTemp ? 'bad' : '' },
      { k: 'Recession', v: M.reusable ? 'none (reusable)' : (Rr.recession * 1000).toFixed(2) + ' mm', s: Rr.burn ? 'burned through' : M.reusable ? '' : `${(Rr.recession / (S.L0 / 1000) * 100).toFixed(0)}% of the thickness`, cls: Rr.burn ? 'bad' : '' },
      { k: 'Peak bondline', v: Rr.TbMax.toFixed(0) + ' K', s: Rr.burn ? 'shield gone' : `${fmtT(Rr.tTb - tE)} after the entry; limit ${St.Tlim} K`, cls: ok ? 'good' : 'bad' },
      { k: 'Thinnest safe shield', v: isFinite(sized) ? (sized * 1000).toFixed(1) + ' mm' : 'over 500 mm', s: isFinite(sized) ? `${(M.rho * sized).toFixed(1)} kg/m²` : 'pick a better material' },
      { k: 'This shield', v: `${(M.rho * S.L0 / 1000).toFixed(1)} kg/m²`, s: area ? `≈ ${(M.rho * S.L0 / 1000 * area).toFixed(0)} kg over ${area.toFixed(1)} m²` : '' },
    ]);
    const I = [];
    if (Rr.burn) I.push({ type: 'b', t: 'Burn-through', d: 'The surface receded through the whole shield before the heating ended. Make it thicker or use a material with a higher effective heat of ablation.' });
    else if (!ok) I.push({ type: 'b', t: 'The structure gets too hot', d: `The bondline peaks at ${Rr.TbMax.toFixed(0)} K, above the ${St.Tlim} K limit. ${isFinite(sized) ? `About ${(sized * 1000).toFixed(1)} mm of this material would keep it below.` : ''}` });
    else I.push({ type: 'g', t: 'The structure stays below its limit', d: `${(St.Tlim - Rr.TbMax).toFixed(0)} K of margin at the bondline. Real shields add margin for uncertainty in the heating (often 25–50%), for the hotter shoulder of the shield, and for manufacturing tolerances.` });
    if (M.reusable && Rr.overTemp) I.push({ type: 'w', t: 'Too hot for a reusable tile', d: `Silica tiles survive about ${M.Tmax} K repeatedly; this entry drives the surface to ${Rr.TsMax.toFixed(0)} K. The Shuttle\'s nose and wing leading edges, the hottest parts, used reinforced carbon-carbon instead.` });
    I.push({ type: 'i', t: 'Where the heat goes', d: `Of the ${(E.heatLoad / 1e6).toFixed(0)} MJ/m² arriving, most is reradiated by the hot surface. ${M.reusable ? 'A tile cannot ablate, so its low conductivity alone keeps the heat out.' : `Ablation carried off about ${(Rr.recession * M.rho * M.Heff / 1e6).toFixed(0)} MJ/m² (effective heat of ablation ${(M.Heff / 1e6).toFixed(0)} MJ/kg).`} The bondline heats up only after the heating stops because heat takes about L²/α ≈ ${fmtT((S.L0 / 1000) ** 2 / (M.k / (M.rho * M.cp)))} to diffuse through this thickness.` });
    I.push({ type: 'w', t: 'A simplified ablator', d: 'Real ablators char, pyrolyze and blow gas into the boundary layer, which cuts the convective heating; their properties change with temperature. Here all of that is lumped into a fixed ablation temperature and an effective heat of ablation, so treat the thickness as a first estimate.' });
    insightsList(insEl, I);
    frac = 0; hold = 0;
    tl.setEvents([{ f: Rr.tEntry / Rr.t[Rr.t.length - 1], label: 'end of the entry' }]);
    draw();
  }

  function draw() {
    if (!Rr || !Rr.prof.length) return;
    const c = n => cssVar(n), M = X.TPS[S.mat], L0 = S.L0 / 1000;
    const tEnd = Rr.t[Rr.t.length - 1], tNow = frac * tEnd;
    let k = 0; while (k < Rr.prof.length - 1 && Rr.prof[k + 1].t <= tNow) k++;
    const P = Rr.prof[k], N = P.T.length - 1, Tlo = 280, Thi = Math.max(M.Tabl || M.Tmax || 1500, Rr.TsMax);
    const tCol = T => rgb(heat((T - Tlo) / (Thi - Tlo)));
    view.set(({ W, H, g }) => {
      const x0 = 30, x1 = W - 70, y0 = 26, y1 = H - 34, sc = (x1 - x0) / L0, cut = (L0 - P.L) * sc;
      // removed material
      g.setLineDash([4, 4]); g.strokeStyle = c('--text-3'); g.lineWidth = 1; g.strokeRect(x0, y0, cut, y1 - y0); g.setLineDash([]);
      // shield, colored by temperature
      for (let i = 0; i < N; i++) {
        const xa = x0 + cut + i * P.L / N * sc, xb = x0 + cut + (i + 1) * P.L / N * sc;
        g.fillStyle = tCol((P.T[i] + P.T[i + 1]) / 2); g.fillRect(xa, y0, xb - xa + 0.6, y1 - y0);
      }
      // structure
      g.fillStyle = tCol(P.T[N]); g.fillRect(x1, y0, 16, y1 - y0);
      g.strokeStyle = c('--border-strong'); g.strokeRect(x1, y0, 16, y1 - y0);
      g.fillStyle = c('--text-2'); g.font = '10.5px ' + c('--font'); g.textAlign = 'center'; g.textBaseline = 'top';
      g.fillText('surface', x0 + cut, y1 + 6); g.fillText('structure', x1 + 8, y1 + 6);
      // incoming heat arrows scaled to the flux
      const qNow = (() => { let j = 0; while (j < Rr.t.length - 1 && Rr.t[j] < tNow) j++; return Rr.q[j]; })();
      const qn = Math.min(1, qNow / (E.peak.q || 1));
      if (qn > 0.01) {
        g.strokeStyle = c('--warn'); g.fillStyle = c('--warn'); g.lineWidth = 1 + 2.5 * qn;
        for (let j = 0; j < 4; j++) { const y = y0 + (y1 - y0) * (j + 0.5) / 4, xa = x0 + cut - 6 - 22 * qn; g.beginPath(); g.moveTo(xa - 6, y); g.lineTo(x0 + cut - 6, y); g.stroke(); g.beginPath(); g.moveTo(x0 + cut - 2, y); g.lineTo(x0 + cut - 9, y - 4); g.lineTo(x0 + cut - 9, y + 4); g.fill(); }
      }
      // color scale
      const gx = W - 40;
      for (let j = 0; j <= 40; j++) { g.fillStyle = rgb(heat(1 - j / 40)); g.fillRect(gx + 12, y0 + (y1 - y0) * j / 40, 8, (y1 - y0) / 40 + 1); }
      g.fillStyle = c('--text-3'); g.textAlign = 'right'; g.textBaseline = 'middle'; g.font = '9.5px ' + c('--font');
      g.fillText(Thi.toFixed(0) + ' K', W - 6, y0 - 10); g.fillText(Tlo + ' K', W - 6, y1 + 10);
    });
    // profile plot
    const xs = P.T.map((_, i) => ((L0 - P.L) + i * P.L / N) * 1000);
    pp.setData({ series: [{ x: xs, y: P.T, color: c('--hl'), width: 2.4, label: `t = ${fmtT(P.t)}` }],
      hlines: [{ y: X.STRUCTURES[S.structure].Tlim, color: c('--bad'), dash: [6, 4], label: 'structure limit', labelAt: 1 }],
      vbands: P.L < L0 ? [{ x0: 0, x1: (L0 - P.L) * 1000, color: c('--accent-soft') }] : [] });
    const cur = tp.data.series[2]; if (cur) { cur.x = [P.t]; cur.y = [P.T[N]]; tp.draw(); }
    readout.textContent = `t ${fmtT(P.t)}${P.t > Rr.tEntry ? ' (after the entry)' : ''} · surface ${P.T[0].toFixed(0)} K · bondline ${P.T[N].toFixed(0)} K · thickness ${(P.L * 1000).toFixed(2)} mm`;
    tl.set(frac);
  }

  const pl = player(play, { label: 'Play' });
  pl.onTick(dt => { if (!Rr) return; if (frac >= 1) { hold += dt; if (hold > 2) { frac = 0; hold = 0; } } else frac = Math.min(1, frac + dt / 12); draw(); });
  build();
  return { controls, main, show() { run(); pl.show(); }, hide() { pl.hide(); }, destroy() { pl.hide(); } };
}
