// Composite laminates by classical lamination theory: stacking sequence, ABD matrix, effective moduli, ply
// stresses in fiber axes, Tsai–Wu / Tsai–Hill / maximum-stress strength ratios, first-ply and last-ply failure by
// ply discount, and the stiffness of the laminate in every direction.
import { h, section, cssVar } from '../../lib/ui.js';
import { Plot } from '../../lib/plot.js';
import * as X from '../../solvers/materials.js';
import { bound, boundSeg, boundSelect, metricsGrid, insightsList, card, put, canvasBox } from '../propulsion/common.js';
import { table } from '../../lib/tabbed.js';

const LAYUPS = [
  { value: '[0/±45/90]s', label: 'Quasi-isotropic [0/±45/90]s' },
  { value: '[0_8]', label: 'Unidirectional [0₈]' },
  { value: '[0/90]2s', label: 'Cross-ply [0/90]2s' },
  { value: '[±45]2s', label: 'Angle-ply [±45]2s (shear web)' },
  { value: '[0_2/±45/0_2/90]s', label: 'Wing skin, 50/40/10' },
  { value: '[0/90]', label: 'Unsymmetric [0/90] (it warps)' },
  { value: '[30/-30/30/-30]', label: 'Antisymmetric angle-ply' },
];
const fmtG = v => (Math.abs(v) >= 100 ? v.toFixed(1) : v.toFixed(2));
const fmtLoad = v => (!isFinite(v) ? '∞' : v.toFixed(2) + '×');

export function laminateTab({ keep = o => o } = {}) {
  const S = keep({ ply: 't300', layup: '[0/±45/90]s', Nx: 200, Ny: 0, Nxy: 0, Mx: 0, My: 0, Mxy: 0, crit: 'tsaiwu', pick: 0 });
  const controls = h('div'), main = h('div', { class: 'cf-main-inner' });
  const metrics = metricsGrid();
  const stack = canvasBox('cf-chart', '300px');
  const stCard = card('The stack, ply by ply', 'Each ply as a band, top ply first, hatched with its fibers at the ply angle as seen from above (0° along x, the load direction), top ply first. Color shows how close each ply is to failing under the applied load (1/R, the failure index): green is far, red has failed. Click a ply to see its stresses.');
  stCard.append(stack.el);
  const zCard = card('Stress through the thickness', 'Laminate-axis stress σx in each ply at its top, middle and bottom. Stiff 0° plies carry most of an x load; stresses jump at ply boundaries because the plies have different stiffness, while strain is continuous.');
  const zp = new Plot(zCard, { xlabel: 'stress (MPa)', ylabel: 'z (mm), top at the top', xname: 'σ', yname: 'z', xfmt: v => v.toFixed(1) + ' MPa', yfmt: v => v.toFixed(3) + ' mm', legendPos: 'above', invertY: true });
  zp.wrap.style.height = '300px';
  const polar = canvasBox('cf-chart', '260px');
  const pCard = card('Stiffness in every direction', 'In-plane modulus E of the laminate when pulled at angle φ from x. A unidirectional ply is stiff only along its fibers; a quasi-isotropic layup is the same in every direction (a circle), at about a third of the fiber-direction stiffness.');
  pCard.append(polar.el);
  const tCard = card('Ply stresses and strength ratios', 'Stresses in each ply\'s own fiber axes (1 along the fibers, 2 across them) at its most critical point. R is the strength ratio: the factor on the applied load at which that ply fails by the chosen criterion.'); const tEl = h('div'); tCard.append(tEl);
  const fCard = card('Progressive failure', 'Ply-discount analysis: at each failure the failed ply loses its matrix stiffness (E₂, G₁₂) or, once fibers break, everything, and the load is raised again. The laminate keeps carrying load after the first ply cracks, until fibers break.'); const fEl = h('div'); fCard.append(fEl);
  const mCard = card('ABD matrix', 'N = A ε⁰ + B κ and M = B ε⁰ + D κ. A is in-plane stiffness (N/mm), D bending stiffness (N·mm), B couples them and is zero for a symmetric stack: an unsymmetric laminate bends or twists when pulled.'); const mEl = h('div'); mCard.append(mEl);
  const insCard = card('Notes'); const insEl = h('div'); insCard.append(insEl);
  main.append(metrics.el, h('div', { class: 'cf-grid2b' }, stCard, zCard), h('div', { class: 'cf-grid2b' }, pCard, insCard), tCard, h('div', { class: 'cf-grid2b' }, fCard, mCard));

  const lay = h('input', { class: 'text-input', value: S.layup, spellcheck: 'false', 'aria-label': 'Stacking sequence' });
  const layMsg = h('div', { class: 'hint' });
  lay.addEventListener('input', () => { S.layup = lay.value; run(); });
  const build = () => {
    const s0 = section('Laminate');
    lay.value = S.layup;
    put(s0.body,
      boundSelect(S, 'ply', 'Ply material', Object.entries(X.PLIES).map(([value, p]) => ({ value, label: p.label })), run),
      h('div', { class: 'field' }, h('div', { class: 'field-top' }, h('span', { class: 'field-label' }, 'Stacking sequence')), lay, layMsg),
      boundSelect({ v: '' }, 'v', 'Common layups', [{ value: '', label: 'Choose one…' }, ...LAYUPS], v => { if (v) { S.layup = v; S.pick = 0; build(); run(); } }),
      boundSeg(S, 'crit', 'Failure criterion', Object.entries(X.CRITERIA).map(([value, label]) => ({ value, label })), run));
    const s1 = section('Loads (per unit width)');
    put(s1.body,
      bound(S, 'Nx', 'Nx', -2000, 2000, { step: 1, digits: 0, unit: 'N/mm', onInput: run, tip: 'Force per unit width of the panel. 100 N/mm on a 1 mm laminate is a 100 MPa average stress.' }),
      bound(S, 'Ny', 'Ny', -2000, 2000, { step: 1, digits: 0, unit: 'N/mm', onInput: run }),
      bound(S, 'Nxy', 'Nxy (shear)', -1000, 1000, { step: 1, digits: 0, unit: 'N/mm', onInput: run }),
      bound(S, 'Mx', 'Mx', -500, 500, { step: 1, digits: 0, unit: 'N·mm/mm', onInput: run }),
      bound(S, 'My', 'My', -500, 500, { step: 1, digits: 0, unit: 'N·mm/mm', onInput: run }),
      bound(S, 'Mxy', 'Mxy (twist)', -500, 500, { step: 1, digits: 0, unit: 'N·mm/mm', onInput: run }));
    controls.replaceChildren(s0.el, s1.el);
  };

  let last = null;
  stack.cv.addEventListener('click', e => {
    if (!last) return;
    const r = stack.cv.getBoundingClientRect(), y = e.clientY - r.top;
    const i = last.hit(y);
    if (i >= 0) { S.pick = i; run(); }
  });

  function run() {
    const c = n => cssVar(n);
    const P = X.PLIES[S.ply], pr = X.parseLayup(S.layup);
    if (pr.error) { layMsg.textContent = pr.error; layMsg.style.color = c('--bad'); return; }
    layMsg.style.color = ''; layMsg.textContent = `${pr.angles.length} plies, top to bottom: ${pr.angles.join(', ')}`;
    const plies = pr.angles.map(a => ({ angle: a, mat: P, t: P.t }));
    const N = [S.Nx, S.Ny, S.Nxy], M = [S.Mx, S.My, S.Mxy];
    const loaded = N.some(v => v) || M.some(v => v);
    const an = X.analyzeLaminate(plies, N, M, S.crit);
    const L = an.L, ep = X.effectiveProps(L);
    const pf = loaded ? X.progressiveFailure(plies, N, M, S.crit) : { events: [], fpf: Infinity, lpf: Infinity };
    if (S.pick >= plies.length) S.pick = 0;
    const scale = Math.max(...L.A.flat().map(Math.abs));
    const sym = Math.max(...L.B.flat().map(Math.abs)) < 1e-6 * scale * L.h;
    const bal = Math.abs(L.A[0][2]) < 1e-6 * scale && Math.abs(L.A[1][2]) < 1e-6 * scale;

    // stack drawing
    stack.set(({ W, H, g }) => {
      const n = plies.length, gap = n > 24 ? 0 : 3;
      const top = 18, bot = H - 14, avail = bot - top;
      const ph = Math.max(4, Math.min(30, (avail - gap * (n - 1)) / n));
      const used = n * ph + (n - 1) * gap, y0 = top + (avail - used) / 2;
      const x0 = 64, x1 = W - 76;
      const rects = [];
      for (let i = 0; i < n; i++) {
        const p = an.plies[i], y = y0 + i * (ph + gap), fi = isFinite(p.R) && p.R > 0 ? 1 / p.R : 0;
        const col = fi >= 1 ? [214, 60, 60] : fi > 0.6 ? [235, 150, 50] : fi > 0.3 ? [220, 200, 70] : [80, 170, 110];
        const alpha = 0.25 + 0.5 * Math.min(1, fi);
        g.beginPath(); g.rect(x0, y, x1 - x0, ph);
        g.fillStyle = loaded ? `rgba(${col[0]},${col[1]},${col[2]},${alpha})` : c('--bg-sunk'); g.fill();
        // fibers hatched at the true ply angle, as seen from above (x to the right, y up the page)
        g.save(); g.clip();
        g.strokeStyle = c('--text-2'); g.globalAlpha = 0.6; g.lineWidth = 0.9;
        const th = p.angle * Math.PI / 180, dx = Math.cos(th), dy = -Math.sin(th), nx = -dy, ny = dx;
        const cx = (x0 + x1) / 2, cy = y + ph / 2, L2 = (x1 - x0), sp = 7;
        for (let k = -Math.ceil(L2 / sp); k <= Math.ceil(L2 / sp); k++) {
          const px = cx + k * sp * nx, py = cy + k * sp * ny;
          g.beginPath(); g.moveTo(px - dx * L2, py - dy * L2); g.lineTo(px + dx * L2, py + dy * L2); g.stroke();
        }
        g.restore();
        g.strokeStyle = i === S.pick ? c('--text') : c('--border-strong'); g.lineWidth = i === S.pick ? 2 : 1; g.strokeRect(x0, y, x1 - x0, ph);
        g.fillStyle = c('--text'); g.font = (ph >= 11 ? '11px ' : '9px ') + cssVar('--mono'); g.textAlign = 'right'; g.textBaseline = 'middle';
        if (ph >= 7 || i % 2 === 0) g.fillText(`${p.angle}°`, x0 - 8, y + ph / 2);
        g.textAlign = 'left';
        if (loaded && (ph >= 7 || i % 2 === 0)) g.fillText(isFinite(p.R) ? `R ${p.R.toFixed(2)}` : 'R ∞', x1 + 8, y + ph / 2);
        rects.push([y, y + ph + gap]);
      }
      g.fillStyle = c('--text-3'); g.font = '10.5px ' + cssVar('--font'); g.textAlign = 'left'; g.textBaseline = 'top';
      g.fillText('x (0°) →', x0, 2);
      last = { hit: yy => rects.findIndex(([a, b]) => yy >= a && yy < b) };
    });

    // through-thickness stress
    const zs = [], sx = [], sy = [], txy = [];
    an.plies.forEach(p => { for (const q of p.pts) { zs.push(q.z); sx.push(q.sxy[0]); sy.push(q.sxy[1]); txy.push(q.sxy[2]); } });   // consecutive plies join with a horizontal jump at their interface
    zp.setData({ series: [
      { x: sx, y: zs, color: c('--hl'), width: 2.2, label: 'σx' },
      { x: sy, y: zs, color: c('--upper'), width: 1.6, label: 'σy' },
      { x: txy, y: zs, color: c('--turb'), width: 1.6, dash: [4, 3], label: 'τxy' },
    ], hlines: L.zs.map(z => ({ y: z, color: c('--border'), dash: [2, 3], bound: false })) });

    // polar stiffness
    const Es = []; for (let d = 0; d <= 360; d += 3) Es.push(X.rotatedModulus(plies, d));
    const Emax = Math.max(P.E1, ...Es);
    polar.set(({ W, H, g }) => {
      const cx = W / 2, cy = H / 2 + 4, R = Math.min(W, H) / 2 - 22;
      g.strokeStyle = c('--border'); g.lineWidth = 1; g.font = '10px ' + cssVar('--font'); g.fillStyle = c('--text-3'); g.textAlign = 'left'; g.textBaseline = 'bottom';
      for (const f of [0.25, 0.5, 0.75, 1]) { g.beginPath(); g.arc(cx, cy, R * f, 0, 2 * Math.PI); g.stroke(); g.fillText((Emax * f).toFixed(0) + ' GPa', cx + 3, cy - R * f - 1); }
      g.beginPath(); g.moveTo(cx - R, cy); g.lineTo(cx + R, cy); g.moveTo(cx, cy - R); g.lineTo(cx, cy + R); g.stroke();
      g.textAlign = 'right'; g.textBaseline = 'middle'; g.fillText('φ = 0° (x)', cx + R + 2, cy - 8);
      // single ply for reference
      const one = []; for (let d = 0; d <= 360; d += 3) one.push(X.rotatedModulus([{ angle: 0, mat: P, t: P.t }], d));
      const path = (arr, col, w, dash) => { g.strokeStyle = col; g.lineWidth = w; g.setLineDash(dash || []); g.beginPath(); arr.forEach((E, i) => { const a = i * 3 * Math.PI / 180, r = E / Emax * R, x = cx + r * Math.cos(a), y = cy - r * Math.sin(a); i ? g.lineTo(x, y) : g.moveTo(x, y); }); g.stroke(); g.setLineDash([]); };
      path(one, c('--text-3'), 1.2, [4, 3]);
      path(Es, c('--hl'), 2.4);
      g.fillStyle = c('--text-2'); g.font = '11px ' + cssVar('--font'); g.textAlign = 'left'; g.textBaseline = 'top';
      g.fillText('— this laminate', 8, 6); g.fillStyle = c('--text-3'); g.fillText('- - one 0° ply', 8, 22);
    });

    // tables
    const modeTxt = m => (m === 'fiber' ? 'fiber' : 'matrix');
    tEl.replaceChildren(table(['Ply', 'angle', 'σ₁ MPa', 'σ₂ MPa', 'τ₁₂ MPa', 'R', 'mode'], an.plies.map((p, i) => {
      const w = p.pts.reduce((a, b) => (b.R < a.R ? b : a));
      return { cells: [String(i + 1), p.angle + '°', w.s12[0].toFixed(1), w.s12[1].toFixed(2), w.s12[2].toFixed(2), loaded && isFinite(p.R) ? p.R.toFixed(3) : '∞', loaded ? modeTxt(p.mode) : '—'], hl: i === S.pick || (loaded && Math.abs(p.R - an.R) < 1e-9 * an.R) };
    })));
    const seen = new Set();
    const evs = pf.events.filter(e => { const k = e.load.toFixed(4) + e.mode + e.angle; if (seen.has(k)) return false; seen.add(k); return true; });
    const firstFiber = evs.findIndex(e => e.mode === 'fiber');
    const shown = firstFiber >= 0 ? evs.slice(0, firstFiber + 1) : evs;
    fEl.replaceChildren(loaded && shown.length ? table(['Event', 'plies', 'mode', 'load factor'], shown.map((e, i) => {
      const count = pf.events.filter(x => Math.abs(x.load - e.load) < 1e-9 * e.load && x.mode === e.mode && x.angle === e.angle).length;
      return { cells: [i === 0 ? 'first-ply failure' : e.mode === 'fiber' ? 'fibers break (last-ply failure)' : 'next ply cracks', `${count} × ${e.angle}°`, e.mode === 'fiber' ? 'fiber' : 'matrix cracking', fmtLoad(e.load)], hl: i === 0 || e.mode === 'fiber' };
    })) : h('div', { class: 'hint' }, 'Apply a load to see the failure sequence.'));
    const fmtM = (Mx, d) => h('div', { class: 'table-wrap' }, h('table', { class: 'data' }, h('tbody', {}, ...Mx.map(r => h('tr', {}, ...r.map(v => h('td', {}, Math.abs(v) < 1e-9 * scale ? '0' : v.toExponential(3))))))));
    mEl.replaceChildren(h('div', { class: 'hint' }, 'A (N/mm)'), fmtM(L.A), h('div', { class: 'hint' }, 'B (N)'), fmtM(L.B), h('div', { class: 'hint' }, 'D (N·mm)'), fmtM(L.D));

    const mass = L.h / 1000 * P.rho;
    metrics.set([
      { k: 'Ex / Ey', v: `${fmtG(ep.Ex)} / ${fmtG(ep.Ey)} GPa`, s: `Gxy ${fmtG(ep.Gxy)} GPa` },
      { k: 'Poisson νxy', v: ep.nuxy.toFixed(3) },
      { k: 'Thickness', v: L.h.toFixed(3) + ' mm', s: `${plies.length} plies, ${mass.toFixed(2)} kg/m²` },
      { k: 'First-ply failure', v: loaded ? fmtLoad(pf.fpf) : '—', s: loaded && isFinite(pf.fpf) ? `Nx ≈ ${(S.Nx * pf.fpf).toFixed(0)} N/mm` : 'times the applied load', cls: loaded && pf.fpf < 1 ? 'bad' : '' },
      { k: 'Last-ply failure', v: loaded ? fmtLoad(pf.lpf) : '—', s: 'fibers break' , cls: loaded && pf.lpf < 1 ? 'bad' : '' },
      { k: 'Symmetric / balanced', v: `${sym ? 'yes' : 'no'} / ${bal ? 'yes' : 'no'}`, s: sym ? (bal ? 'no warping, no shear coupling' : 'pulling it shears it') : 'pulling it bends or twists it' },
    ]);

    const I = [];
    if (!sym) I.push({ type: 'w', t: 'Unsymmetric: B ≠ 0', d: `An in-plane load also curves the laminate (κx = ${(an.k[0] * 1000).toExponential(2)} /m). It also warps on cooling from the cure temperature, which is why real parts are almost always laid up symmetric about the midplane.` });
    if (sym && !bal) I.push({ type: 'i', t: 'Not balanced: A₁₆, A₂₆ ≠ 0', d: 'For every +θ ply there is no matching −θ ply, so pulling along x also shears the laminate. Aeroelastically tailored wings (the X-29) use this coupling on purpose.' });
    if (loaded && isFinite(pf.fpf) && isFinite(pf.lpf) && pf.lpf > pf.fpf * 1.05) I.push({ type: 'i', t: `It carries ${(pf.lpf / pf.fpf).toFixed(1)}× its first-ply failure load`, d: 'The first cracks are in the matrix of off-axis plies: they lower the stiffness but the fibers still carry the load. Many designs still limit strains to below first-ply failure (around 0.4–0.6% in compression after impact) because matrix cracks let moisture in and grow under fatigue.' });
    const pk = an.plies[S.pick];
    if (pk && loaded) { const w = pk.pts.reduce((a, b) => (b.R < a.R ? b : a)); I.push({ type: 'i', t: `Ply ${S.pick + 1} (${pk.angle}°)`, d: `In its fiber axes σ₁ = ${w.s12[0].toFixed(1)} MPa, σ₂ = ${w.s12[1].toFixed(2)} MPa, τ₁₂ = ${w.s12[2].toFixed(2)} MPa; strains ε₁ = ${(w.e12[0] * 100).toFixed(3)}%, ε₂ = ${(w.e12[1] * 100).toFixed(3)}%. Strength ratio ${isFinite(pk.R) ? pk.R.toFixed(2) : '∞'} by ${X.CRITERIA[S.crit]}.` }); }
    I.push({ type: 'i', t: 'Why not all 0° plies?', d: `A unidirectional ${P.label.split(' ')[0].toLowerCase()} laminate is ${fmtG(P.E1)} GPa along the fibers but only ${fmtG(P.E2)} GPa across them and fails across them at just ${P.Yt} MPa. Real loads come from more than one direction, so skins mix 0°, ±45° (for shear) and 90° plies, with at least about 10% in each direction.` });
    insightsList(insEl, I);
  }
  build();
  return { controls, main, show() { run(); } };
}
