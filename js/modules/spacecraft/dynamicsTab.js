// Attitude dynamics: a rigid body spinning freely by Euler's equations. Spin about the major or minor axis is stable,
// about the intermediate axis it tumbles; energy dissipation turns any spin into a major-axis spin (Explorer 1).
import { h, section, cssVar } from '../../lib/ui.js';
import { Plot } from '../../lib/plot.js';
import * as X from '../../solvers/spacecraft.js';
import { bound, boundSelect, metricsGrid, insightsList, card, put } from '../propulsion/common.js';
import { AttitudeView, boxFromInertia, player, fmtT } from './common.js';

const AX = ['x', 'y', 'z'];
const fromPreset = p => ({ pre: p.id, I1: p.I[0], I2: p.I[1], I3: p.I[2], spin: p.w[p.axis], wob: Math.hypot(...p.w.filter((_, k) => k !== p.axis)), axis: p.axis, damper: p.damper, tEnd: p.damper ? (p.id === 'explorer' ? 900 : 300) : 120 });

export function dynamicsTab({ keep = o => o } = {}) {
  const S = keep(fromPreset(X.ATTITUDE_PRESETS[0]));
  const controls = h('div'), main = h('div', { class: 'cf-main-inner' });
  const metrics = metricsGrid();
  const view = new AttitudeView({ height: '330px' });
  const play = h('button', { class: 'btn sm', type: 'button' });
  const readout = h('div', { class: 'hint', style: { fontFamily: 'var(--mono)', margin: '6px 0 0', overflowWrap: 'anywhere' } });
  const vCard = card('The spinning body', 'A box with the same principal moments of inertia, its body axes (x, y, z) and its angular momentum H (orange), which stays fixed in space when no torque acts. The trail is the path of the spin axis tip: a small circle is nutation (coning), a wandering curve is a tumble. Drag to turn the view.');
  vCard.append(h('div', { class: 'row', style: { gap: '8px', marginBottom: '6px' } }, play), view.el, readout);
  const wCard = card('Body rates', 'Angular velocity in body axes. For a stable spin the two small components trace a sinusoid at the body nutation rate; for an intermediate-axis spin they grow until the body flips.');
  const wp = new Plot(wCard, { xlabel: 'time (s)', ylabel: 'ω (rad/s)', xname: 't', yname: 'ω', xfmt: v => v.toFixed(1) + ' s', yfmt: v => v.toFixed(3) + ' rad/s', legendPos: 'above' });
  const nCard = card('Nutation angle and energy', 'The angle between the spin axis and H, and the share of the starting kinetic energy that has been dissipated. Without dissipation energy is conserved; a damper or flexing antenna bleeds it off while H stays fixed, pushing the body toward the lowest-energy state, a spin about its major axis.');
  const np = new Plot(nCard, { xlabel: 'time (s)', ylabel: 'nutation (°)  ·  energy lost (%)', xname: 't', yname: '', xfmt: v => v.toFixed(1) + ' s', yfmt: v => v.toFixed(2), legendPos: 'above' });
  const pCard = card('Polhode', 'The tip of H seen from the body, on the two axes across the spin axis. Stable spins circle the axis; the intermediate axis is a saddle where paths cross over to the other side.');
  const pp = new Plot(pCard, { xlabel: 'H across (first axis) / |H|', ylabel: 'H across (second axis) / |H|', xname: 'a', yname: 'b', xfmt: v => v.toFixed(3), yfmt: v => v.toFixed(3), legendPos: 'above', equal: true });
  for (const p of [wp, np, pp]) p.wrap.style.height = '260px';
  const insCard = card('Notes'); const insEl = h('div'); insCard.append(insEl);
  main.append(metrics.el, h('div', { class: 'cf-grid2b' }, vCard, wCard), h('div', { class: 'cf-grid2b' }, nCard, pCard), insCard);

  const build = () => {
    const s0 = section('Body');
    put(s0.body,
      boundSelect(S, 'pre', 'Example', X.ATTITUDE_PRESETS.map(p => ({ value: p.id, label: p.label })), v => { Object.assign(S, fromPreset(X.ATTITUDE_PRESETS.find(p => p.id === v))); build(); run(); }),
      bound(S, 'I1', 'I_x', 1, 300, { step: 1, digits: 0, unit: 'kg·m²', onInput: () => run() }),
      bound(S, 'I2', 'I_y', 1, 300, { step: 1, digits: 0, unit: 'kg·m²', onInput: () => run() }),
      bound(S, 'I3', 'I_z', 1, 300, { step: 1, digits: 0, unit: 'kg·m²', onInput: () => run(), tip: 'Principal moments of inertia. A real body needs each to be no larger than the sum of the other two.' }));
    const s1 = section('Spin');
    put(s1.body,
      boundSelect(S, 'axis', 'Spin about', AX.map((a, k) => ({ value: k, label: `body ${a} axis` })), v => { S.axis = +v; run(); }),
      bound(S, 'spin', 'Spin rate', 0.1, 6, { step: 0.05, digits: 2, unit: 'rad/s', onInput: () => run() }),
      bound(S, 'wob', 'Initial wobble', 0, 1, { step: 0.001, digits: 3, unit: 'rad/s', onInput: () => run(), tip: 'Angular velocity across the spin axis at the start: a small disturbance, such as a separation tip-off.' }),
      bound(S, 'damper', 'Energy dissipation', 0, 5, { step: 0.05, digits: 2, onInput: () => run(), tip: 'A damper, sloshing fuel or flexing antennas: internal motion that turns rotational energy into heat but cannot change the total angular momentum.' }),
      bound(S, 'tEnd', 'Simulated time', 10, 1500, { step: 10, digits: 0, unit: 's', onInput: () => run() }));
    controls.replaceChildren(s0.el, s1.el);
  };

  let R = null, frac = 0, hold = 0;
  function run() {
    const c = n => cssVar(n), I = [S.I1, S.I2, S.I3], ax = +S.axis;
    const others = [0, 1, 2].filter(k => k !== ax);
    const w = [0, 0, 0]; w[ax] = S.spin; w[others[0]] = S.wob * 0.8; w[others[1]] = S.wob * 0.6;
    R = X.freeBody({ I, w, damper: S.damper, tEnd: S.tEnd });
    const T = R.t, n = T.length - 1;
    R.nut = R.q.map((q, i) => X.nutationAngle(q, R.Hi[i], ax) * 180 / Math.PI);
    wp.setData({ series: AX.map((a, k) => ({ x: T, y: R.w.map(v => v[k]), color: c(['--hl', '--good', '--upper'][k]), width: k === ax ? 2.2 : 1.6, label: `ω_${a}` })).concat([{ x: [0], y: [R.w[0][ax]], color: c('--text'), line: false, points: true, pointSize: 5, noLegend: true, skipBounds: true }]) });
    np.setData({ series: [
      { x: T, y: R.nut, color: c('--warn'), width: 2.2, label: 'nutation angle (°)' },
      { x: T, y: R.E.map(e => (1 - e / R.E[0]) * 100), color: c('--upper'), width: 1.6, dash: [5, 3], label: 'energy dissipated (%)' },
    ] });
    np.setOpts({ ylim: [0, Math.max(1, ...R.nut, ...R.E.map(e => (1 - e / R.E[0]) * 100)) * 1.1] });
    // polhode: H in body axes across the spin axis
    const Hb = R.w.map(v => [I[0] * v[0], I[1] * v[1], I[2] * v[2]]);
    pp.setData({ series: [{ x: Hb.map((v, i) => v[others[0]] / R.H[i]), y: Hb.map((v, i) => v[others[1]] / R.H[i]), color: c('--hl'), width: 1.6, label: `H_${AX[others[0]]} and H_${AX[others[1]]} over |H|` },
      { x: [Hb[0][others[0]] / R.H[0]], y: [Hb[0][others[1]] / R.H[0]], color: c('--text'), line: false, points: true, pointSize: 5, noLegend: true, skipBounds: true }] });
    pp.setOpts({ xlabel: `H_${AX[others[0]]} / |H|`, ylabel: `H_${AX[others[1]]} / |H|` });

    const Is = I[ax], sorted = I.slice().sort((a, b) => a - b), kind = Is === sorted[2] ? 'major' : Is === sorted[0] ? 'minor' : 'intermediate';
    const It = (I[others[0]] + I[others[1]]) / 2, lam = X.nutationRate(Is, It, S.spin);
    const flipped = Math.max(...R.nut) > 60;
    const dE = (R.E[n] - R.E[0]) / R.E[0];
    const tri = I[0] <= I[1] + I[2] && I[1] <= I[0] + I[2] && I[2] <= I[0] + I[1];
    metrics.set([
      { k: 'Spin axis', v: `${kind} axis`, s: kind === 'intermediate' ? 'unstable' : kind === 'minor' && S.damper > 0 ? 'unstable with dissipation' : 'stable', cls: kind === 'intermediate' || (kind === 'minor' && S.damper > 0) ? 'bad' : 'good' },
      { k: 'Nutation', v: `${R.nut[0].toFixed(2)}° → ${R.nut[n].toFixed(2)}°`, s: `peak ${Math.max(...R.nut).toFixed(1)}°` },
      { k: 'Body nutation rate', v: kind === 'intermediate' ? '—' : `${Math.abs(lam).toFixed(3)} rad/s`, s: kind === 'intermediate' ? '' : `(I_s − I_t)/I_t · ω_s, period ${fmtT(2 * Math.PI / Math.abs(lam))}` },
      { k: 'Energy', v: S.damper ? (dE * 100).toFixed(1) + '%' : 'conserved', s: S.damper ? 'dissipated, |H| unchanged' : `numerical drift ${Math.abs(dE).toExponential(1)}` },
      { k: '|H|', v: R.H[0].toFixed(2) + ' N·m·s', s: `drift ${(Math.abs(R.H[n] / R.H[0] - 1) * 100).toExponential(1)}%` },
    ]);
    const L = [];
    if (!tri) L.push({ type: 'w', t: 'Not a physical body', d: 'Each principal moment must be no larger than the sum of the other two (the triangle inequality for inertia). The equations still run, but no real object has these values.' });
    if (kind === 'intermediate') L.push({ type: 'b', t: flipped ? 'It flips over' : 'Unstable', d: 'Spin about the intermediate axis is unstable: any small wobble grows exponentially, the body turns over, and then flips back, again and again. Cosmonaut Vladimir Dzhanibekov filmed a wing nut doing this on Salyut 7; it is also called the tennis-racket effect.' });
    if (kind === 'minor' && S.damper > 0) L.push({ type: 'b', t: 'Explorer 1\'s lesson', d: `A minor-axis spinner is stable only if it is perfectly rigid. Explorer 1 (1958) spun about its long axis, and its four whip antennas flexed and dissipated energy; within hours it was tumbling end over end. With |H| fixed, losing energy pushes the spin toward the axis of maximum inertia, where E = H²/(2I) is lowest. Here the nutation grows from ${R.nut[0].toFixed(1)}° to ${R.nut[n].toFixed(1)}°.` });
    if (kind === 'major' && S.damper > 0) L.push({ type: 'g', t: 'A nutation damper settles the spin', d: `About the major axis, dissipation works for you: the coning dies away (${R.nut[0].toFixed(1)}° → ${R.nut[n].toFixed(2)}°) and the body ends up spinning cleanly about H. Spin-stabilized satellites carry dampers for this.` });
    if (kind !== 'intermediate' && !S.damper) L.push({ type: 'i', t: 'Gyroscopic stiffness', d: `A spinning body holds its axis in space. With this spin the axis cones about H by ${Math.max(...R.nut).toFixed(2)}°, and the body sees the wobble circulate at ${Math.abs(lam).toFixed(3)} rad/s. Spin stabilization needs no sensors or actuators, which is why early satellites, upper-stage payloads and many probes spin.` });
    L.push({ type: 'i', t: 'Energy and momentum', d: 'Without external torque H is fixed in space and the energy E = ½ω·Iω is fixed too. Together they confine ω to the intersection of two ellipsoids (the polhode). With dissipation only E falls, and the only state at the lowest energy for a given |H| is a pure spin about the major axis.' });
    insightsList(insEl, L);
    frac = 0; hold = 0;
    draw();
  }

  function draw() {
    if (!R) return;
    const i = Math.min(R.t.length - 1, Math.round(frac * (R.t.length - 1))), ax = +S.axis;
    const tip = q => { const b = [0, 0, 0]; b[ax] = 1; return X.qrot(q, b); };
    const from = Math.max(0, i - 400);
    view.set({ q: R.q[i], size: boxFromInertia([S.I1, S.I2, S.I3]), H: R.Hi[i], trail: R.q.slice(from, i + 1).map(tip), caption: `trail: tip of the ${AX[ax]} axis · drag to turn` });
    readout.textContent = `t ${fmtT(R.t[i])} · ω (${R.w[i].map(v => v.toFixed(3)).join(', ')}) rad/s · nutation ${R.nut[i].toFixed(2)}°`;
    const s = wp.data.series[3]; if (s) { s.x = [R.t[i]]; s.y = [R.w[i][ax]]; wp.draw(); }
  }

  const pl = player(play, { label: 'Play' });
  pl.onTick(dt => { if (!R) return; if (frac >= 1) { hold += dt; if (hold > 1.5) { frac = 0; hold = 0; } } else frac = Math.min(1, frac + dt / 16); draw(); });
  build();
  return { controls, main, show() { run(); pl.show(); }, hide() { pl.hide(); }, destroy() { pl.hide(); view.destroy(); } };
}
