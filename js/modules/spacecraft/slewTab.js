// Pointing with reaction wheels: a rate-limited quaternion-feedback slew, with the wheels' torque and momentum limits,
// and the environmental disturbance torques that fill the wheels up and set how often they must be unloaded.
import { h, section, cssVar } from '../../lib/ui.js';
import { Plot } from '../../lib/plot.js';
import * as X from '../../solvers/spacecraft.js';
import { bound, boundSelect, boundToggle, metricsGrid, insightsList, card, put } from '../propulsion/common.js';
import { table } from '../../lib/tabbed.js';
import { AttitudeView, boxFromInertia, player, fmtT } from './common.js';

const AXES = { x: [1, 0, 0], y: [0, 1, 0], z: [0, 0, 1], xy: [1, 1, 0], xyz: [1, 1, 1] };
const fromPreset = p => ({ pre: p.id, I1: p.I[0], I2: p.I[1], I3: p.I[2], Tmax: p.Tmax * 1000, hmax: p.hmax, wmax: p.wmax });
const sci = v => v === 0 ? '0' : Math.abs(v) >= 0.01 && Math.abs(v) < 1000 ? v.toPrecision(3) : v.toExponential(2);

export function slewTab({ keep = o => o } = {}) {
  const S = keep({ ...fromPreset(X.SLEW_PRESETS[0]), angle: 60, axis: 'xy', wn: 0.15, zeta: 0.9, dOn: false,
    alt: 500, area: 1.5, offset: 0.1, dipole: 0.5, theta: 10, cdA: 2.2 });
  const controls = h('div'), main = h('div', { class: 'cf-main-inner' });
  const metrics = metricsGrid();
  const view = new AttitudeView({ height: '320px' });
  const play = h('button', { class: 'btn sm', type: 'button' });
  const readout = h('div', { class: 'hint', style: { fontFamily: 'var(--mono)', margin: '6px 0 0', overflowWrap: 'anywhere' } });
  const vCard = card('The slew', 'The spacecraft turns from its starting attitude to the target (dashed outline) about the shortest axis, the eigenaxis. The orange arrow is the total angular momentum of the body and its wheels, which the wheels only move around inside the spacecraft: without external torque it stays at zero.');
  vCard.append(h('div', { class: 'row', style: { gap: '8px', marginBottom: '6px' } }, play), view.el, readout);
  const eCard = card('Pointing error', 'Angle to the target, on a log scale. A large slew accelerates, coasts at the rate limit, and brakes; the last fraction of a degree is the closed loop settling.');
  const ep = new Plot(eCard, { xlabel: 'time (s)', ylabel: 'error (°)', xname: 't', yname: 'error', logy: true, xfmt: v => v.toFixed(1) + ' s', yfmt: v => v.toPrecision(3) + '°', legendPos: 'above' });
  const rCard = card('Body rate', 'Rate of rotation. Flat tops are the rate limit (or the wheels running out of momentum).');
  const rp = new Plot(rCard, { xlabel: 'time (s)', ylabel: 'rate (°/s)', xname: 't', yname: 'ω', xfmt: v => v.toFixed(1) + ' s', yfmt: v => v.toFixed(3) + '°/s', legendPos: 'above' });
  const hCard = card('Wheel momentum', 'Each wheel spins up opposite to the body to turn it, then spins back down to stop it. A wheel that reaches its maximum speed can no longer push: the body coasts until it can.');
  const hp = new Plot(hCard, { xlabel: 'time (s)', ylabel: 'h (N·m·s)', xname: 't', yname: 'h', xfmt: v => v.toFixed(1) + ' s', yfmt: v => v.toPrecision(3) + ' N·m·s', legendPos: 'above' });
  const uCard = card('Wheel torque', 'Torque each wheel applies to the body, limited by the motor. Bang–coast–bang is the fastest a torque-limited slew can be.');
  const up = new Plot(uCard, { xlabel: 'time (s)', ylabel: 'torque (mN·m)', xname: 't', yname: 'u', xfmt: v => v.toFixed(1) + ' s', yfmt: v => v.toPrecision(3) + ' mN·m', legendPos: 'above' });
  for (const p of [ep, rp, hp, up]) p.wrap.style.height = '230px';
  const dCard = card('Disturbance torques and momentum management', 'Worst-case environmental torques in a circular orbit (SMAD). Gravity gradient on an inertially pointed body is cyclic and mostly averages out over an orbit; solar pressure, drag and the residual magnetic dipole can accumulate. The wheels store that momentum until magnetorquers or thrusters unload it.');
  const dEl = h('div'); dCard.append(dEl);
  const insCard = card('Notes'); const insEl = h('div'); insCard.append(insEl);
  main.append(metrics.el, h('div', { class: 'cf-grid2b' }, vCard, eCard), h('div', { class: 'cf-grid2b' }, rCard, hCard), h('div', { class: 'cf-grid2b' }, uCard, dCard), insCard);

  const build = () => {
    const s0 = section('Spacecraft and wheels');
    put(s0.body,
      boundSelect(S, 'pre', 'Spacecraft', X.SLEW_PRESETS.map(p => ({ value: p.id, label: p.label })), v => { Object.assign(S, fromPreset(X.SLEW_PRESETS.find(p => p.id === v))); build(); run(); }),
      bound(S, 'I1', 'I_x', 0.01, 1e5, { step: 0.01, log: true, digits: 2, unit: 'kg·m²', onInput: () => run() }),
      bound(S, 'I2', 'I_y', 0.01, 1e5, { step: 0.01, log: true, digits: 2, unit: 'kg·m²', onInput: () => run() }),
      bound(S, 'I3', 'I_z', 0.01, 1e5, { step: 0.01, log: true, digits: 2, unit: 'kg·m²', onInput: () => run() }),
      bound(S, 'Tmax', 'Wheel torque limit', 0.1, 2000, { step: 0.1, log: true, digits: 1, unit: 'mN·m', onInput: () => run() }),
      bound(S, 'hmax', 'Wheel momentum limit', 0.001, 500, { step: 0.001, log: true, digits: 3, unit: 'N·m·s', onInput: () => run(), tip: 'Set by the wheel\'s inertia and top speed (typically 4000–6000 rpm).' }));
    const s1 = section('Maneuver');
    put(s1.body,
      bound(S, 'angle', 'Slew angle', 1, 180, { step: 1, digits: 0, unit: '°', onInput: () => run() }),
      boundSelect(S, 'axis', 'About', [{ value: 'x', label: 'body x' }, { value: 'y', label: 'body y' }, { value: 'z', label: 'body z' }, { value: 'xy', label: 'between x and y' }, { value: 'xyz', label: 'the x = y = z diagonal' }], () => run()),
      bound(S, 'wmax', 'Rate limit', 0.01, 10, { step: 0.01, log: true, digits: 2, unit: '°/s', onInput: () => run() }),
      bound(S, 'wn', 'Loop bandwidth ω_n', 0.01, 1, { step: 0.005, log: true, digits: 3, unit: 'rad/s', onInput: () => run(), tip: 'Higher bandwidth settles faster but asks for more torque and excites flexible appendages; real loops stay well below the first structural mode.' }),
      bound(S, 'zeta', 'Damping ζ', 0.2, 2, { step: 0.05, digits: 2, onInput: () => run() }),
      boundToggle(S, 'dOn', 'Apply the disturbance torque during the slew', () => run(), 'Adds the worst-case secular disturbance below as a constant body torque.'));
    const s2 = section('Orbit and disturbances');
    put(s2.body,
      bound(S, 'alt', 'Altitude', 200, 36000, { step: 10, log: true, digits: 0, unit: 'km', onInput: () => run() }),
      bound(S, 'area', 'Projected area', 0.01, 100, { step: 0.01, log: true, digits: 2, unit: 'm²', onInput: () => run() }),
      bound(S, 'offset', 'Center of pressure to center of mass', 0.001, 2, { step: 0.001, log: true, digits: 3, unit: 'm', onInput: () => run() }),
      bound(S, 'dipole', 'Residual magnetic dipole', 0.001, 20, { step: 0.001, log: true, digits: 3, unit: 'A·m²', onInput: () => run() }),
      bound(S, 'theta', 'Off-nadir angle (gravity gradient)', 0, 45, { step: 0.5, digits: 1, unit: '°', onInput: () => run() }));
    controls.replaceChildren(s0.el, s1.el, s2.el);
  };

  let R = null, Dd = null, frac = 0, hold = 0;
  function run() {
    const c = n => cssVar(n), I = [S.I1, S.I2, S.I3];
    Dd = X.disturbances({ h: S.alt * 1000, Imax: Math.max(...I), Imin: Math.min(...I), theta: S.theta, A: S.area, offset: S.offset, dipole: S.dipole });
    const sec = Dd.srp + Dd.aero + Dd.mag, ax = AXES[S.axis], axn = X.norm(ax);
    const Td = S.dOn ? [sec / Math.SQRT2, sec / Math.SQRT2, 0] : [0, 0, 0];
    R = X.slew({ I, angle: S.angle, axis: ax, wn: S.wn, zeta: S.zeta, Tmax: S.Tmax / 1000, hmax: S.hmax, wmax: S.wmax, Td });
    const T = R.t, cols = ['--hl', '--good', '--upper'];
    ep.setData({ series: [{ x: T, y: R.err.map(v => Math.max(1e-4, v)), color: c('--hl'), width: 2.2, label: 'pointing error' }, { x: [0], y: [S.angle], color: c('--text'), line: false, points: true, pointSize: 5, noLegend: true, skipBounds: true }],
      hlines: [{ y: 0.1, color: c('--good'), dash: [5, 4], label: '0.1° settled', labelAt: 1, labelBelow: true }] });
    ep.setOpts({ ylim: [1e-4, S.angle * 2] });
    rp.setData({ series: [{ x: T, y: R.rate, color: c('--upper'), width: 2.2, label: 'body rate' }], hlines: [{ y: S.wmax, color: c('--text-3'), dash: [5, 4], label: 'rate limit', labelAt: 1 }] });
    hp.setData({ series: ['x', 'y', 'z'].map((a, k) => ({ x: T, y: R.hw.map(v => v[k]), color: c(cols[k]), width: 1.8, label: `wheel ${a}` })),
      hlines: [{ y: S.hmax, color: c('--bad'), dash: [5, 4], label: 'limit', labelAt: 1, labelBelow: true }, { y: -S.hmax, color: c('--bad'), dash: [5, 4] }] });
    up.setData({ series: ['x', 'y', 'z'].map((a, k) => ({ x: T, y: R.u.map(v => v[k] * 1000), color: c(cols[k]), width: 1.6, label: `wheel ${a}` })),
      hlines: [{ y: S.Tmax, color: c('--bad'), dash: [5, 4] }, { y: -S.Tmax, color: c('--bad'), dash: [5, 4] }] });
    // disturbance table
    const rows = [['Gravity gradient', Dd.gg, 'cyclic'], ['Solar radiation pressure', Dd.srp, 'secular'], ['Aerodynamic drag', Dd.aero, 'secular'], ['Magnetic (residual dipole)', Dd.mag, 'secular']];
    const P = Dd.P, perOrbit = Dd.Hsecular, dumpOrbits = S.hmax / Math.max(1e-30, perOrbit);
    dEl.replaceChildren(table(['Source', 'Torque (N·m)', 'Kind'], [...rows.map(r => [r[0], sci(r[1]), r[2]]), { cells: ['Total', sci(Dd.total), ''], hl: true }]),
      h('div', { class: 'hint', style: { marginTop: '8px', overflowWrap: 'anywhere' } }, `Momentum gathered per ${fmtT(P)} orbit: ${sci(perOrbit)} N·m·s secular, ${sci(Dd.Hcyclic)} N·m·s cyclic. The wheels (${S.hmax} N·m·s) fill in about ${dumpOrbits > 1000 ? '1000+' : dumpOrbits.toFixed(1)} orbits. Magnetorquers of about ${sci(Dd.dumpDipole)} A·m² can cancel the torque in the ${(Dd.B * 1e6).toFixed(1)} µT field.`));

    const ang = S.angle * Math.PI / 180, Iax = (I[0] * ax[0] ** 2 + I[1] * ax[1] ** 2 + I[2] * ax[2] ** 2) / axn ** 2;
    const bb = X.bangBangTime(ang, Iax, S.Tmax / 1000);
    metrics.set([
      { k: 'Settled (0.1°)', v: isFinite(R.settle) ? fmtT(R.settle) : 'not within ' + fmtT(R.tEnd), s: `fastest possible ${fmtT(bb)} (bang–bang, no rate limit)`, cls: isFinite(R.settle) ? '' : 'bad' },
      { k: 'Peak rate', v: R.peakRate.toFixed(3) + '°/s', s: `limit ${S.wmax}°/s` },
      { k: 'Peak wheel momentum', v: R.peakH.toPrecision(3) + ' N·m·s', s: `${(R.peakH / S.hmax * 100).toFixed(0)}% of the limit`, cls: R.satH > 0 ? 'warn' : '' },
      { k: 'Time at a limit', v: `${fmtT(R.satT)} torque`, s: `${fmtT(R.satH)} at full wheel speed` },
      { k: 'Disturbance', v: sci(Dd.total) + ' N·m', s: `largest: ${rows.reduce((a, b) => b[1] > a[1] ? b : a)[0].toLowerCase()}` },
    ]);
    const L = [];
    const wSat = S.hmax / Iax * 180 / Math.PI;
    if (R.satH > 0) L.push({ type: 'w', t: 'The wheels ran out of momentum', d: `To turn at ${S.wmax}°/s about this axis the body needs I·ω = ${(Iax * S.wmax * Math.PI / 180).toPrecision(3)} N·m·s, more than one wheel set can absorb (${S.hmax} N·m·s, enough for about ${wSat.toPrecision(3)}°/s). The body coasts until the controller can brake. Agile imaging satellites use control-moment gyros, which store far more momentum, for exactly this reason.` });
    if (R.satT > 0.3 * (isFinite(R.settle) ? R.settle : R.tEnd)) L.push({ type: 'i', t: 'Torque-limited', d: `The wheels spend ${fmtT(R.satT)} at full torque. A torque-limited rest-to-rest slew cannot beat 2√(θI/T) = ${fmtT(bb)}; bigger wheels or a lighter spacecraft are the only ways to slew faster.` });
    if (!isFinite(R.settle)) L.push({ type: 'b', t: 'Not settled', d: 'The error did not stay under 0.1°. Raise the damping, the bandwidth or the wheel limits, or switch off the disturbance.' });
    if (S.dOn) L.push({ type: 'i', t: 'A steady disturbance fills the wheels', d: 'With a constant external torque the controller holds attitude by letting a wheel spin up steadily; the total momentum (orange arrow) grows. It must be unloaded before the wheel reaches its limit.' });
    if (S.alt < 450) L.push({ type: 'w', t: 'Drag dominates low down', d: `At ${S.alt} km the air density is ${Dd.rho.toExponential(2)} kg/m³ and drag is the largest disturbance; it also rises tenfold when solar activity is high.` });
    if (S.alt > 20000) L.push({ type: 'i', t: 'High orbits: solar pressure', d: 'Far from Earth the field and the air fade away and solar radiation pressure is what the wheels fight. Geostationary satellites trim their solar arrays and add flaps to balance it.' });
    L.push({ type: 'i', t: 'Why quaternions', d: 'Attitude is stored as a unit quaternion q = (cos θ/2, ê sin θ/2): four numbers with no singularities, unlike Euler angles which lose a degree of freedom at gimbal lock. The error quaternion between the current and target attitudes directly gives the eigenaxis and angle to turn.' });
    const n = Dd.n, wl = X.ggPitchFreq(I[0], I[1], I[2], n);
    if (wl > 0) L.push({ type: 'i', t: 'Gravity-gradient stabilization', d: `Pointed with its z axis at nadir and x along track, this body would rock in pitch at ${(wl / n).toFixed(2)} times the orbital rate (ω = n√(3(I_x − I_z)/I_y)), stable if the smallest inertia is along the nadir axis. Long booms make this passive pointing good to a few degrees.` });
    insightsList(insEl, L);
    frac = 0; hold = 0;
    draw();
  }

  function draw() {
    if (!R) return;
    const i = Math.min(R.t.length - 1, Math.round(frac * (R.t.length - 1)));
    view.set({ q: R.q[i], ghost: [1, 0, 0, 0], size: boxFromInertia([S.I1, S.I2, S.I3]), H: X.norm(R.Htot[i]) > 1e-3 * S.hmax ? R.Htot[i] : null, caption: 'dashed: target attitude · drag to turn' });
    readout.textContent = `t ${fmtT(R.t[i])} · error ${R.err[i].toPrecision(3)}° · rate ${R.rate[i].toFixed(3)}°/s · wheels (${R.hw[i].map(v => v.toPrecision(2)).join(', ')}) N·m·s`;
    const s = ep.data.series[1]; if (s) { s.x = [R.t[i]]; s.y = [Math.max(1e-4, R.err[i])]; ep.draw(); }
  }

  const pl = player(play, { label: 'Play' });
  pl.onTick(dt => { if (!R) return; if (frac >= 1) { hold += dt; if (hold > 1.5) { frac = 0; hold = 0; } } else frac = Math.min(1, frac + dt / 10); draw(); });
  build();
  return { controls, main, show() { run(); pl.show(); }, hide() { pl.hide(); }, destroy() { pl.hide(); view.destroy(); } };
}
