// Fracture mechanics and fatigue crack growth: stress intensity for through and edge cracks, the critical crack
// size from the fracture toughness (or net-section yield), Paris/Walker crack growth integrated to failure,
// damage-tolerance inspection intervals, and a plate where the crack grows cycle by cycle.
import { h, section, cssVar, icon } from '../../lib/ui.js';
import { Plot } from '../../lib/plot.js';
import * as X from '../../solvers/materials.js';
import { bound, boundSeg, boundSelect, metricsGrid, insightsList, card, put, canvasBox } from '../propulsion/common.js';

const fmtN = N => !isFinite(N) ? '∞' : N >= 1e6 ? (N / 1e6).toFixed(2) + ' M' : N >= 1e4 ? (N / 1e3).toFixed(1) + ' k' : N.toFixed(0);
const EX = [
  { id: 'fuselage', label: '2024-T3 fuselage skin, pressure cycles', o: { mat: 'al2024', geom: 'center', W: 500, B: 1.6, a0: 2, smax: 90, R: 0.05, aDet: 12, cpf: 1 } },
  { id: 'lug', label: '7075-T6 lug, edge crack', o: { mat: 'al7075', geom: 'edge', W: 40, B: 10, a0: 1.27, smax: 160, R: 0.1, aDet: 2.5, cpf: 5 } },
  { id: 'gear', label: '4340 landing-gear part, surface flaw', o: { mat: 'steel4340', geom: 'surface', W: 100, B: 20, a0: 0.5, smax: 600, R: 0, aDet: 1, cpf: 1 } },
  { id: 'disk', label: 'Ti-6Al-4V fan disk, center crack', o: { mat: 'ti64', geom: 'center', W: 120, B: 25, a0: 0.4, smax: 450, R: 0.1, aDet: 0.8, cpf: 1 } },
  { id: 'vessel', label: 'Steel pressure vessel wall', o: { mat: 'ferritic', geom: 'surface', W: 300, B: 50, a0: 3, smax: 200, R: 0, aDet: 6, cpf: 1 } },
];

export function crackTab({ keep = o => o } = {}) {
  const S = keep({ ex: 'fuselage', ...EX[0].o, law: 'walker', playing: true });
  let frac = 0;   // animation position as a fraction of the life
  const controls = h('div'), main = h('div', { class: 'cf-main-inner' });
  const metrics = metricsGrid();
  const view = canvasBox('cf-chart', '270px');
  const play = h('button', { class: 'btn sm', type: 'button' });
  const vCard = card('The cracked plate', 'Remote stress σ pulls on the plate. The glow at each crack tip is the plastic zone (enlarged when it is too small to see), sized by (K/σy)². The crack grows a little every cycle, slowly at first and then faster as K rises with its length, until K reaches the toughness or the remaining section yields.');
  const readout = h('div', { class: 'hint', style: { fontFamily: 'var(--mono)', margin: '6px 0 0', overflowWrap: 'anywhere' } });
  vCard.append(h('div', { class: 'row', style: { gap: '8px', marginBottom: '6px' } }, play), view.el, readout);
  const aCard = card('Crack length against cycles', 'Integrating da/dN from the initial flaw to the critical size. Most of the life is spent while the crack is small: half the cycles often take it less than a quarter of the way. Damage-tolerant design sets the inspection interval from the cycles between the smallest crack inspections can find and the critical crack.');
  const ap = new Plot(aCard, { xlabel: 'cycles', ylabel: 'crack length a (mm)', xname: 'N', yname: 'a', xfmt: v => fmtN(v), yfmt: v => v.toFixed(2) + ' mm', legendPos: 'above' });
  ap.wrap.style.height = '270px';
  const rCard = card('Crack growth rate', 'da/dN against ΔK on log axes. The straight line is the Paris region, da/dN = C ΔK^m. Below the threshold ΔK_th cracks do not grow; near K_c growth runs away. The dots trace this crack from its first cycle to failure.');
  const rp = new Plot(rCard, { xlabel: 'ΔK (MPa√m)', ylabel: 'da/dN (m/cycle)', xname: 'ΔK', yname: 'da/dN', logx: true, logy: true, xfmt: v => v.toFixed(2), yfmt: v => v.toExponential(2), legendPos: 'above' });
  rp.wrap.style.height = '260px';
  const kCard = card('Stress intensity against crack length', 'K = Y σ √(πa). Fracture happens when K_max reaches the fracture toughness; the geometry factor Y grows as the crack eats into a finite plate.');
  const kp = new Plot(kCard, { xlabel: 'crack length a (mm)', ylabel: 'K_max (MPa√m)', xname: 'a', yname: 'K', xfmt: v => v.toFixed(2) + ' mm', yfmt: v => v.toFixed(2), legendPos: 'above' });
  kp.wrap.style.height = '260px';
  const insCard = card('Notes'); const insEl = h('div'); insCard.append(insEl);
  main.append(metrics.el, h('div', { class: 'cf-grid2b' }, vCard, aCard), h('div', { class: 'cf-grid2b' }, rCard, kCard), insCard);

  const build = () => {
    const custom = () => { S.ex = 'custom'; };
    const s0 = section('Part');
    put(s0.body,
      boundSelect(S, 'ex', 'Example', [...EX.map(e => ({ value: e.id, label: e.label })), { value: 'custom', label: 'Custom' }], v => { const e = EX.find(x => x.id === v); if (e) Object.assign(S, e.o); frac = 0; build(); run(); }),
      boundSelect(S, 'mat', 'Material', Object.entries(X.FRACTURE_MATERIALS).map(([value, m]) => ({ value, label: `${m.label} (K_Ic ${m.KIc})` })), () => { custom(); run(); }),
      boundSelect(S, 'geom', 'Crack', Object.entries(X.CRACK_GEOMETRIES).map(([value, g]) => ({ value, label: g.label })), () => { custom(); run(); }),
      bound(S, 'W', 'Plate width W', 5, 2000, { step: 1, log: true, digits: 0, unit: 'mm', onInput: () => { custom(); run(); } }),
      bound(S, 'B', 'Thickness B', 0.5, 200, { step: 0.1, log: true, digits: 1, unit: 'mm', onInput: () => { custom(); run(); }, tip: 'Thin sheets fail in plane stress with a toughness well above K_Ic; thick sections reach the plane-strain value.' }));
    const s1 = section('Crack and loading');
    put(s1.body,
      bound(S, 'a0', 'Initial crack a₀', 0.05, 50, { step: 0.01, log: true, digits: 2, unit: 'mm', onInput: () => { custom(); frac = 0; run(); }, tip: 'For a center crack, a is the half-length. Damage-tolerance rules assume a flaw of 1.27 mm (0.05 in) at every hole even if none is found.' }),
      bound(S, 'smax', 'Maximum stress σmax', 5, 1200, { step: 1, digits: 0, unit: 'MPa', onInput: () => { custom(); run(); } }),
      bound(S, 'R', 'Stress ratio R = σmin/σmax', -1, 0.9, { step: 0.01, digits: 2, onInput: () => { custom(); run(); }, tip: 'Negative R includes compression, which closes the crack and is ignored for growth.' }),
      boundSeg(S, 'law', 'Growth law', [{ value: 'walker', label: 'Walker (R effect)' }, { value: 'paris', label: 'Paris' }], run, 'Walker\'s equation shifts the Paris line with R: the same ΔK grows a crack faster when the mean stress is higher.'));
    const s2 = section('Inspection');
    put(s2.body,
      bound(S, 'aDet', 'Detectable crack', 0.1, 50, { step: 0.05, log: true, digits: 2, unit: 'mm', onInput: () => { custom(); run(); }, tip: 'Smallest crack the inspection method finds reliably: about 0.5–1 mm with eddy current at a hole, 10–25 mm visually on a fuselage.' }),
      bound(S, 'cpf', 'Load cycles per flight', 1, 100, { step: 1, digits: 0, onInput: () => { custom(); run(); } }));
    controls.replaceChildren(s0.el, s1.el, s2.el);
  };

  let H = null, crit = null, mat = null, W = 0;
  function run() {
    const c = n => cssVar(n);
    mat = X.FRACTURE_MATERIALS[S.mat]; W = S.W / 1000;
    const a0 = Math.min(S.a0 / 1000, X.CRACK_GEOMETRIES[S.geom].aMax(W) * 0.9);
    H = X.crackGrowth({ geom: S.geom, W, a0, smax: S.smax, R: S.R, mat, law: S.law });
    crit = H.crit;
    const life = H.life, Kc = mat.KIc;
    const aD = S.aDet / 1000, Ndet = aD > a0 ? X.cyclesAt(H, aD) : 0;
    const interval = isFinite(life) && isFinite(Ndet) ? (life - Ndet) / 2 : NaN;
    // a–N
    const mm = v => v * 1000;
    ap.setData({ series: [
      { x: H.N, y: H.a.map(mm), color: c('--hl'), width: 2.4, label: 'crack length' },
      { x: [0], y: [mm(a0)], color: c('--bad'), line: false, points: true, pointSize: 5, label: 'now', skipBounds: true },
    ], hlines: [{ y: mm(crit.aFail), color: c('--bad'), label: `critical ${mm(crit.aFail).toFixed(1)} mm (${crit.mode === 'yield' ? 'net-section yield' : 'fracture'})`, labelAt: 0 },
      ...(aD > a0 && aD < crit.aFail ? [{ y: S.aDet, color: c('--good'), label: `detectable ${S.aDet} mm`, labelAt: 0, labelBelow: true }] : [])],
      vlines: isFinite(Ndet) && Ndet > 0 && isFinite(life) ? [{ x: Ndet, color: c('--good') }] : [] });
    ap.setOpts({ ylim: [0, mm(crit.aFail) * 1.08] });
    // da/dN–ΔK: the material line, threshold and this crack
    const ks = []; for (let k = 0.5; k <= Kc * 1.2; k *= 1.05) ks.push(k);
    rp.setData({ series: [
      { x: ks, y: ks.map(k => X.growthRate(k, Math.max(0, S.R), mat, S.law) || NaN), color: c('--text-3'), width: 1.4, dash: [5, 4], label: `${S.law === 'paris' ? 'Paris' : 'Walker'} line, R = ${Math.max(0, S.R).toFixed(2)}` },
      { x: H.dK, y: H.dadN.map(v => v || NaN), color: c('--hl'), width: 2.4, label: 'this crack' },
    ], vbands: [{ x0: 0.1, x1: mat.dKth * (S.law === 'paris' || S.R <= 0 ? 1 : (1 - S.R) ** (1 - mat.gamma)), color: c('--accent-soft') }] });
    rp.setOpts({ xlim: [1, Kc * 1.2], ylim: [1e-11, 1e-4] });
    // K–a
    const am = []; const aTop = Math.max(crit.aFail * 1.3, a0 * 2); const amax = Math.min(aTop, X.CRACK_GEOMETRIES[S.geom].aMax(W));
    for (let i = 0; i <= 200; i++) am.push(amax * i / 200);
    kp.setData({ series: [{ x: am.map(mm), y: am.map(a => X.stressIntensity(S.geom, a, W, S.smax)), color: c('--hl'), width: 2.4, label: 'K_max' },
      { x: [mm(a0)], y: [X.stressIntensity(S.geom, a0, W, S.smax)], color: c('--bad'), line: false, points: true, pointSize: 5, label: 'initial crack' }],
      hlines: [{ y: Kc, color: c('--bad'), label: `K_Ic ${Kc} MPa√m`, labelAt: 0 }] });

    const K0 = X.stressIntensity(S.geom, a0, W, S.smax), pz = X.plasticZone(K0, mat.Sy), Bps = X.planeStrainThickness(Kc, mat.Sy);
    metrics.set([
      { k: 'K at the initial crack', v: K0.toFixed(2) + ' MPa√m', s: `ΔK ${(K0 * (S.R >= 0 ? 1 - S.R : 1)).toFixed(2)}, K_Ic ${Kc}` },
      { k: 'Critical crack', v: (crit.aFail * 1000).toFixed(2) + ' mm', s: crit.mode === 'yield' ? 'remaining section yields first' : `fracture (net yield at ${(crit.aY * 1000).toFixed(1)} mm)` },
      { k: 'Life to failure', v: H.arrested ? 'no growth' : fmtN(life) + ' cycles', s: H.arrested ? 'ΔK below threshold' : `${fmtN(life / S.cpf)} flights` },
      { k: 'Inspection interval', v: isFinite(interval) && interval > 0 ? fmtN(interval / S.cpf) + ' flights' : '—', s: isFinite(interval) && interval > 0 ? `half of ${fmtN(life - Ndet)} cycles from ${S.aDet} mm` : (aD >= crit.aFail ? 'detectable crack is already critical' : '') , cls: aD >= crit.aFail ? 'bad' : '' },
      { k: 'Plastic zone at a₀', v: (pz.planeStress * 1000).toFixed(3) + ' mm', s: `plane strain ${(pz.planeStrain * 1000).toFixed(3)} mm` },
      { k: 'Plane-strain thickness', v: (Bps * 1000).toFixed(1) + ' mm', s: S.B / 1000 >= Bps ? 'this part qualifies: K_Ic applies' : 'thinner: plane stress, toughness higher' },
    ]);
    const L = [];
    if (H.arrested) L.push({ type: 'g', t: 'Below the threshold', d: `ΔK at the initial flaw is below ΔK_th ≈ ${mat.dKth} MPa√m, so this crack does not grow at all. Raising the stress or the initial size will start it.` });
    if (crit.aFail <= a0) L.push({ type: 'b', t: 'It fails on the first cycle', d: 'The initial crack is already at or past the critical size for this stress.' });
    const half = isFinite(life) ? X.crackAt(H, life / 2) : NaN;
    if (isFinite(half)) L.push({ type: 'i', t: `Halfway through its life the crack is only ${(half * 1000).toFixed(2)} mm`, d: `That is ${((half - a0) / (crit.aFail - a0) * 100).toFixed(0)}% of the way from ${(a0 * 1000).toFixed(2)} mm to ${(crit.aFail * 1000).toFixed(1)} mm. Growth rate rises as ΔK^${mat.m.toFixed(1)}, so the last few millimeters take very few cycles: inspections have to find cracks while they are small.` });
    L.push({ type: 'i', t: 'Leak before break', d: `A pressure vessel or fuselage is safest when a through crack leaks (and is noticed) before it is long enough to run. With K_Ic = ${Kc} MPa√m and σ = ${S.smax} MPa, a wide plate can hold a through crack of 2a ≈ ${(2 * (Kc / S.smax) ** 2 / Math.PI * 1000).toFixed(0)} mm.` });
    if (S.B / 1000 < Bps) L.push({ type: 'i', t: 'Thin sheet is tougher than K_Ic', d: 'In thin sheet the crack tip is in plane stress, the plastic zone is larger and the apparent toughness K_c can be two to three times K_Ic. Using K_Ic here is conservative. This is one reason fuselages use thin 2024-T3 skins with tear straps.' });
    if (S.ex === 'fuselage') L.push({ type: 'i', t: 'Comet and Aloha', d: 'The de Havilland Comet broke up in 1954 from fatigue cracks at window corners under pressurization cycles; Aloha 243 lost a section of roof in 1988 after multiple small cracks linked up along a lap joint. Both reshaped damage-tolerance rules: assume cracks, show they are found before they are critical.' });
    insightsList(insEl, L);
    draw();
  }

  function draw() {
    view.set(({ W: Wc, H: Hc, g }) => {
      if (!H) return;
      const c = n => cssVar(n);
      const life = isFinite(H.life) ? H.life : 0;
      const n = frac * life, a = life ? X.crackAt(H, n) : H.a[0];
      const geom = S.geom, Wm = W;
      const pw = Math.min(Wc - 60, (Hc - 60) * 1.6), ph = Math.min(Hc - 70, pw / 1.6), x0 = (Wc - pw) / 2, y0 = (Hc - ph) / 2 + 6, cy = y0 + ph / 2;
      // show the part of the plate around the crack, so a small crack in a wide panel is still visible
      const ac = crit.aFail;
      let u0 = 0, u1 = Wm;
      if (geom === 'center' || geom === 'infinite') { const half = Math.min(Wm / 2, Math.max(2.5 * ac, 4 * H.a[0])); u0 = Wm / 2 - half; u1 = Wm / 2 + half; }
      else if (geom === 'edge' || geom === 'surface') u1 = Math.min(Wm, Math.max(3 * ac, 6 * H.a[0]));
      const sc = pw / (u1 - u0), X0 = x0 - u0 * sc;
      // plate
      g.fillStyle = c('--bg-sunk'); g.strokeStyle = c('--border-strong'); g.lineWidth = 1.2;
      g.fillRect(x0, y0, pw, ph);
      // solid edges are free edges; dashed edges mean the plate carries on beyond the view
      const edge = (xa, ya, xb, yb, cut) => { g.setLineDash(cut ? [4, 4] : []); g.beginPath(); g.moveTo(xa, ya); g.lineTo(xb, yb); g.stroke(); };
      edge(x0, y0, x0 + pw, y0, false); edge(x0, y0 + ph, x0 + pw, y0 + ph, false);
      edge(x0, y0, x0, y0 + ph, u0 > 1e-9); edge(x0 + pw, y0, x0 + pw, y0 + ph, u1 < Wm - 1e-9); g.setLineDash([]);
      // load arrows
      g.strokeStyle = c('--text-2'); g.fillStyle = c('--text-2'); g.lineWidth = 1.3;
      for (let i = 0; i < 7; i++) {
        const x = x0 + pw * (i + 0.5) / 7;
        for (const [ya, yb] of [[y0 - 4, y0 - 22], [y0 + ph + 4, y0 + ph + 22]]) {
          g.beginPath(); g.moveTo(x, ya); g.lineTo(x, yb); g.stroke();
          const d = Math.sign(yb - ya); g.beginPath(); g.moveTo(x - 3.5, yb - 6 * d); g.lineTo(x, yb); g.lineTo(x + 3.5, yb - 6 * d); g.stroke();
        }
      }
      // crack segments (from, to) in plate coordinates (m from the left edge)
      const segs = geom === 'center' || geom === 'infinite' ? [[Wm / 2 - a, Wm / 2 + a, 'both']] : geom === 'double' ? [[0, a, 'right'], [Wm - a, Wm, 'left']] : [[0, a, 'right']];
      const Kn = X.stressIntensity(geom, Math.max(a, 1e-6), Wm, S.smax);
      const rp = X.plasticZone(Kn, mat.Sy).planeStress * sc;
      const tipR = Math.max(5, Math.min(60, rp * 1.0));
      const glow = (x) => {
        const gr = g.createRadialGradient(x, cy, 0, x, cy, tipR * 1.6);
        const hot = Math.min(1, Kn / mat.KIc);
        gr.addColorStop(0, `rgba(235, ${Math.round(180 - 120 * hot)}, 60, ${0.55 + 0.35 * hot})`); gr.addColorStop(1, 'rgba(235,120,60,0)');
        g.fillStyle = gr; g.beginPath(); g.arc(x, cy, tipR * 1.6, 0, 2 * Math.PI); g.fill();
      };
      for (const [f, t, side] of segs) {
        const xa = X0 + f * sc, xb = X0 + t * sc;
        if (side === 'both' || side === 'left') glow(xa);
        if (side === 'both' || side === 'right') glow(xb);
        // the crack opens slightly under load
        const open = Math.max(1, Math.min(5, (xb - xa) * 0.03));
        g.fillStyle = c('--text'); g.beginPath();
        g.moveTo(xa, cy);
        g.quadraticCurveTo((xa + xb) / 2, cy - open * 2, xb, cy);
        g.quadraticCurveTo((xa + xb) / 2, cy + open * 2, xa, cy);
        g.fill();
      }
      // critical length marks
      g.strokeStyle = c('--bad'); g.setLineDash([3, 3]); g.lineWidth = 1;
      const marks = geom === 'center' || geom === 'infinite' ? [Wm / 2 - ac, Wm / 2 + ac] : geom === 'double' ? [ac, Wm - ac] : [ac];
      for (const m of marks) { const x = X0 + m * sc; if (x >= x0 && x <= x0 + pw) { g.beginPath(); g.moveTo(x, cy - 26); g.lineTo(x, cy + 26); g.stroke(); } }
      g.setLineDash([]);
      const done = frac >= 1 && life;
      g.fillStyle = c('--text-3'); g.font = '10.5px ' + cssVar('--font'); g.textAlign = 'left'; g.textBaseline = 'bottom';
      g.fillText(u1 - u0 < Wm - 1e-9 ? `view ${((u1 - u0) * 1000).toFixed(0)} of ${(Wm * 1000).toFixed(0)} mm` : `width ${(Wm * 1000).toFixed(0)} mm`, x0 + 6, y0 + ph - 4);
      readout.replaceChildren(`σ = ${S.smax} MPa · N = ${fmtN(n)} cycles · a = ${(a * 1000).toFixed(2)} mm · K = ${Kn.toFixed(1)} MPa√m`,
        done ? h('b', { style: { color: c('--bad'), marginLeft: '6px' } }, crit.mode === 'yield' ? 'Remaining section yields' : 'Fracture: K reached K_Ic') : H.arrested ? h('b', { style: { color: c('--good'), marginLeft: '6px' } }, 'ΔK below threshold: no growth') : '',
        h('span', { style: { color: c('--bad'), marginLeft: '6px' } }, '┆ critical length'));
      // cursor on the a–N plot
      const cur = ap.data.series[1];
      if (cur) { cur.x = [n]; cur.y = [a * 1000]; ap.draw(); }
    });
  }

  let raf = null, last = 0, hold = 0, visible = false;
  const paintPlay = () => play.replaceChildren(icon(S.playing ? 'pause' : 'play', 14), S.playing ? ' Pause' : ' Grow the crack');
  play.addEventListener('click', () => { S.playing = !S.playing; if (S.playing && frac >= 1) frac = 0; paintPlay(); if (S.playing) loop(); });
  const loop = () => {
    cancelAnimationFrame(raf);
    const step = t => {
      if (!S.playing || !visible) return;
      const dt = last ? Math.min(0.05, (t - last) / 1000) : 0; last = t;
      if (frac >= 1) { hold += dt; if (hold > 1.6) { frac = 0; hold = 0; } }
      else frac = Math.min(1, frac + dt / 8);
      draw();
      raf = requestAnimationFrame(step);
    };
    last = 0; raf = requestAnimationFrame(step);
  };
  paintPlay();
  build();
  return {
    controls, main,
    show() { visible = true; run(); if (S.playing) loop(); },
    hide() { visible = false; cancelAnimationFrame(raf); },
    destroy() { visible = false; cancelAnimationFrame(raf); },
  };
}
