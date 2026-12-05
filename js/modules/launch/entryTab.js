// Reentry: a capsule, a winged orbiter or a warhead flown from the entry interface down through the atmosphere,
// with lift and bank, deceleration, stagnation heating, and the Allen–Eggers ballistic solution for comparison.
import { h, section, cssVar } from '../../lib/ui.js';
import { Plot } from '../../lib/plot.js';
import * as X from '../../solvers/launch.js';
import { bound, boundSeg, boundSelect, boundToggle, metricsGrid, insightsList, card, put, canvasBox } from '../propulsion/common.js';
import { drawArc, player, timeline, idxAt, fmtT, km, Wcm2 } from './common.js';

const EXP = { earth: { rho0: 1.225, H: 7200 }, mars: { rho0: X.MARS.rho0, H: X.MARS.H } };
export const presetOf = id => X.ENTRY_VEHICLES.find(v => v.id === id) || X.ENTRY_VEHICLES[0];
export const entryState = v => ({ veh: v.id, V: v.V, gamma: v.gamma, beta: v.beta, LD: v.LD, bank: v.bank, Rn: v.Rn });

// capsule (blunt face forward along the velocity) with a glow that grows with the heat flux
export function capsuleGlyph(g, x, y, ang, heat, winged) {
  const c = n => cssVar(n);
  if (heat > 0.02) {
    const r = 6 + 22 * heat, gr = g.createRadialGradient(x + Math.cos(ang) * 4, y + Math.sin(ang) * 4, 0, x, y, r);
    gr.addColorStop(0, `rgba(255, ${Math.round(220 - 120 * heat)}, 90, ${0.35 + 0.55 * heat})`); gr.addColorStop(1, 'rgba(255,120,60,0)');
    g.fillStyle = gr; g.beginPath(); g.arc(x, y, r, 0, 2 * Math.PI); g.fill();
  }
  g.save(); g.translate(x, y); g.rotate(ang);
  g.fillStyle = c('--text'); g.beginPath();
  if (winged) { g.moveTo(8, 0); g.lineTo(-7, -4.5); g.lineTo(-5, 0); g.lineTo(-7, 4.5); g.closePath(); }
  else { g.moveTo(4, -6); g.quadraticCurveTo(7, 0, 4, 6); g.lineTo(-6, 2.2); g.lineTo(-6, -2.2); g.closePath(); }
  g.fill(); g.restore();
}

export function entryTab({ keep = o => o } = {}) {
  const S = keep({ ...entryState(X.ENTRY_VEHICLES[0]), rad: true, exag: 'flat' });
  const controls = h('div'), main = h('div', { class: 'cf-main-inner' });
  const metrics = metricsGrid();
  const view = canvasBox('cf-chart', '300px');
  const play = h('button', { class: 'btn sm', type: 'button' });
  const readout = h('div', { class: 'hint', style: { fontFamily: 'var(--mono)', margin: '6px 0 0', overflowWrap: 'anywhere' } });
  const tl = timeline({ onScrub: f => { pl.playing = false; frac = f; hold = 0; draw(); } });
  const vCard = card('The entry', 'The path from the entry interface down through the atmosphere. The glow grows with the heat flux at the nose. Capsules cover 2000–4000 km of ground; the Shuttle, flying with L/D near 1, glided across most of the Pacific.');
  vCard.append(h('div', { class: 'row', style: { gap: '8px', marginBottom: '6px' } }, play), view.el, tl.el, readout);
  const hvCard = card('Altitude against speed', 'The vehicle loses almost no speed until it reaches the denser air below about 80 km, then sheds most of it within a few scale heights. The dashed curve is Allen and Eggers\' ballistic solution, V = V_E exp[−ρH/(2β sin γ)], for a straight-line path with no lift or gravity.');
  const hv = new Plot(hvCard, { xlabel: 'speed (km/s)', ylabel: 'altitude (km)', xname: 'V', yname: 'h', xfmt: v => v.toFixed(2) + ' km/s', yfmt: v => v.toFixed(1) + ' km', legendPos: 'above' });
  const nCard = card('Deceleration', 'Total aerodynamic load (drag and lift) in Earth g. For a ballistic entry the peak, V_E² sin γ/(2eHg), depends only on entry speed and angle; lift spreads the slowing over a longer time and lowers the peak.');
  const np = new Plot(nCard, { xlabel: 'time (s)', ylabel: 'deceleration (g)', xname: 't', yname: 'n', xfmt: v => v.toFixed(0) + ' s', yfmt: v => v.toFixed(2) + ' g', legendPos: 'above' });
  const qCard = card('Heating at the nose', 'Convective heating from Sutton–Graves, q̇ = k√(ρ/R_n)V³; radiation from the hot shock layer by Tauber and Sutton\'s correlation, which matters above about 10 km/s (lunar return and faster) and is an upper estimate for large noses.');
  const qp = new Plot(qCard, { xlabel: 'time (s)', ylabel: 'heat flux (W/cm²)', xname: 't', yname: 'q̇', xfmt: v => v.toFixed(0) + ' s', yfmt: v => v.toFixed(1) + ' W/cm²', legendPos: 'above' });
  const gCard = card('Flight-path angle', 'γ below zero is descending. Lift bends the path up: a lifting capsule levels off (or climbs briefly) after the first deceleration pulse, then sinks again as it slows. A rising curve that crosses zero high up is a skip.');
  const gp = new Plot(gCard, { xlabel: 'time (s)', ylabel: 'γ (°)', xname: 't', yname: 'γ', xfmt: v => v.toFixed(0) + ' s', yfmt: v => v.toFixed(2) + '°', legendPos: 'above' });
  for (const p of [hv, np, qp, gp]) p.wrap.style.height = '250px';
  const insCard = card('Notes'); const insEl = h('div'); insCard.append(insEl);
  main.append(metrics.el, h('div', { class: 'cf-grid2b' }, vCard, hvCard), h('div', { class: 'cf-grid2b' }, nCard, qCard), h('div', { class: 'cf-grid2b' }, gCard, insCard));

  const pre = () => presetOf(S.veh);
  const build = () => {
    const P = X.PLANETS[pre().planet];
    const s0 = section('Vehicle');
    put(s0.body,
      boundSelect(S, 'veh', 'Vehicle', X.ENTRY_VEHICLES.map(v => ({ value: v.id, label: v.label })), () => { Object.assign(S, entryState(pre())); build(); run(); }),
      bound(S, 'beta', 'Ballistic coefficient β', 20, 20000, { step: 1, log: true, digits: 0, unit: 'kg/m²', onInput: () => run(), tip: 'β = m/(C_D A). Capsules are 300–600 kg/m², small probes under 100, slender warheads 10 000 or more.' }),
      bound(S, 'LD', 'Lift-to-drag ratio L/D', 0, 1.5, { step: 0.01, digits: 2, onInput: () => run(), tip: 'A capsule trimmed at an angle of attack gives 0.25–0.35; the Shuttle about 1 at hypersonic speed.' }),
      bound(S, 'bank', 'Bank angle σ', 0, 180, { step: 1, digits: 0, unit: '°', onInput: () => run(), tip: '0° points all the lift up (away from the planet), 90° puts it sideways, 180° points it down. Capsules steer by rolling.' }),
      bound(S, 'Rn', 'Nose radius R_n', 0.01, 8, { step: 0.01, log: true, digits: 2, unit: 'm', onInput: () => run(), tip: 'Heating goes as 1/√R_n: the blunter the nose, the lower the peak flux. For a capsule this is the radius of the curved heat shield.' }));
    const s1 = section(`Entry at ${(P.ei / 1000).toFixed(0)} km`);
    put(s1.body,
      bound(S, 'V', 'Entry speed', 2000, 16000, { step: 10, digits: 0, unit: 'm/s', onInput: () => run(), tip: `Low Earth orbit gives about 7.6–7.8 km/s, a return from the Moon about 11, from a comet 12.9 (Stardust). Escape speed at Earth is 11.2 km/s.` }),
      bound(S, 'gamma', 'Flight-path angle γ', -60, -0.2, { step: 0.05, digits: 2, unit: '°', onInput: () => run(), tip: 'Negative is below the local horizon. Capsules from orbit enter at −1 to −3°, from the Moon at about −6.5°; probes and warheads much steeper.' }),
      boundToggle(S, 'rad', 'Include radiative heating', () => run(), 'Shock-layer radiation (Earth, above 9 km/s).'));
    const s2 = section('View');
    put(s2.body, boundSeg(S, 'exag', 'View', [{ value: 'flat', label: 'Unrolled' }, { value: 1, label: 'Curved, to scale' }], () => draw(), 'Unrolled lays the ground flat and stretches heights to fill the frame; to scale shows how thin the atmosphere is next to the curve of the planet.'));
    controls.replaceChildren(s0.el, s1.el, s2.el);
  };

  let R = null, AE = null, frac = 0, hold = 0;
  function run() {
    const c = n => cssVar(n), v = pre(), P = X.PLANETS[v.planet];
    R = X.entry({ planet: v.planet, V: S.V, gamma: S.gamma, beta: S.beta, LD: S.LD, bank: S.bank, Rn: S.Rn, radiative: S.rad });
    const ex = EXP[v.planet];
    AE = X.allenEggers({ V: S.V, gamma: S.gamma, beta: S.beta, rho0: ex.rho0, H: ex.H, Rn: S.Rn, k: P.kSG });
    const T = R.t, kmv = a => a.map(x => x / 1000);
    const hs = []; for (let hh = P.ei; hh >= 0; hh -= 500) hs.push(hh);
    hv.setData({ series: [
      { x: kmv(R.V), y: kmv(R.h), color: c('--hl'), width: 2.4, label: 'this entry' },
      { x: hs.map(hh => AE.V(hh) / 1000), y: kmv(hs), color: c('--text-3'), width: 1.4, dash: [6, 4], label: 'Allen–Eggers (ballistic)' },
      { x: [R.peak.Vn / 1000, R.peak.Vq / 1000], y: [R.peak.hn / 1000, R.peak.hq / 1000], color: c('--bad'), line: false, points: true, pointSize: 5, label: 'peak g, peak heating', extra: i => i ? 'peak heating' : 'peak deceleration' },
      { x: [S.V / 1000], y: [P.ei / 1000], color: c('--text'), line: false, points: true, pointSize: 5, noLegend: true, skipBounds: true },
    ] });
    hv.setOpts({ xlim: [0, S.V / 1000 * 1.04], ylim: [0, P.ei / 1000 * 1.05] });
    np.setData({ series: [
      { x: T, y: R.n, color: c('--bad'), width: 2.2, label: 'deceleration' },
      { x: [0], y: [0], color: c('--text'), line: false, points: true, pointSize: 5, noLegend: true, skipBounds: true },
    ], hlines: AE.nMax < 2.5 * R.peak.n ? [{ y: AE.nMax, color: c('--text-3'), dash: [6, 4], label: `ballistic, straight path: ${AE.nMax.toFixed(1)} g`, labelAt: 1, labelBelow: AE.nMax > R.peak.n * 0.85 }] : [] });
    np.setOpts({ ylim: [0, (AE.nMax < 2.5 * R.peak.n ? Math.max(R.peak.n, AE.nMax) : R.peak.n) * 1.12] });
    const w = a => a.map(x => x / 1e4);
    qp.setData({ series: [
      { x: T, y: w(R.qc.map((q, i) => q + R.qr[i])), color: c('--hl'), width: 2.4, label: 'total' },
      { x: T, y: w(R.qc), color: c('--warn'), width: 1.5, dash: [5, 3], label: 'convective' },
      ...(Math.max(...R.qr) > 0 ? [{ x: T, y: w(R.qr), color: c('--wake'), width: 1.5, dash: [2, 3], label: 'radiative' }] : []),
    ] });
    gp.setData({ series: [{ x: T, y: R.gamma, color: c('--upper'), width: 2.2, label: 'flight-path angle' }], hlines: [{ y: 0, color: c('--text-3') }] });

    const tEq = (R.peak.q / (0.85 * 5.670374e-8)) ** 0.25;
    const st = R.status;
    const out = st === 'landed' ? { v: 'Slowed to ' + (R.final.V < 300 ? 'subsonic' : `${R.final.V.toFixed(0)} m/s`), s: `at ${(R.final.h / 1000).toFixed(1)} km: parachute time`, cls: 'good' }
      : st === 'impact' ? { v: `Ground at ${(R.final.V / 1000).toFixed(2)} km/s`, s: 'it never slowed down', cls: v.id === 'rv' ? 'warn' : 'bad' }
      : st === 'skip' ? { v: 'Skipped out', s: `left the atmosphere at ${(R.final.V / 1000).toFixed(2)} km/s`, cls: 'bad' }
      : { v: 'Still flying', s: `after ${fmtT(R.duration)}`, cls: 'warn' };
    metrics.set([
      { k: 'Outcome', ...out },
      { k: 'Peak deceleration', v: R.peak.n.toFixed(2) + ' g', s: `at ${(R.peak.hn / 1000).toFixed(1)} km, ${(R.peak.Vn / 1000).toFixed(2)} km/s`, cls: R.peak.n > 15 ? 'bad' : R.peak.n > 10 ? 'warn' : '' },
      { k: 'Peak heating', v: Wcm2(R.peak.q), s: `at ${(R.peak.hq / 1000).toFixed(1)} km; surface ≈ ${tEq.toFixed(0)} K if it only reradiated` },
      { k: 'Heat load', v: (R.heatLoad / 1e6).toFixed(0) + ' MJ/m²', s: 'integral of the flux: sizes the heat shield' },
      { k: 'Ground range', v: (R.range / 1000).toFixed(0) + ' km', s: `${fmtT(R.duration)} from entry interface` },
      { k: 'Peak dynamic pressure', v: (Math.max(...R.qd) / 1000).toFixed(1) + ' kPa', s: '' },
    ]);
    const I = [];
    if (st === 'skip') I.push({ type: 'b', t: 'Too shallow: it skipped out', d: `With the lift pointing ${S.bank < 90 ? 'up' : 'down'} at σ = ${S.bank}°, the vehicle pulled out of the atmosphere before losing enough speed. ${S.V > Math.sqrt(P.mu / (P.R + P.ei)) * 1.01 ? 'Above orbital speed that means a long elliptic loop through space and a second entry, far off course and possibly after the crew\'s consumables run low.' : ''} Steepen the entry, or roll the lift down (bank toward 180°).` });
    if (S.LD === 0 || S.bank === 90) I.push({ type: 'i', t: `Allen–Eggers predicts ${AE.nMax.toFixed(1)} g, the simulation ${R.peak.n.toFixed(1)} g`, d: `The closed form assumes a straight path; gravity and the curving planet bend shallow entries downward, so the two agree only for steep, fast entries. Peak heating: ${Wcm2(AE.qMax)} predicted, ${Wcm2(R.peak.q)} simulated (convective ${Wcm2(Math.max(...R.qc))}).` });
    else I.push({ type: 'i', t: 'Lift spreads the deceleration out', d: `A ballistic entry at this speed and angle on a straight path would peak at ${AE.nMax.toFixed(1)} g. With L/D = ${S.LD} at σ = ${S.bank}°, the vertical lift L/D cos σ = ${(S.LD * Math.cos(S.bank * Math.PI / 180)).toFixed(2)} holds the vehicle in thinner air, so it peaks at ${R.peak.n.toFixed(1)} g, at the cost of a longer, hotter ride (more heat load).` });
    if (v.id === 'rv' || S.beta > 3000) I.push({ type: 'w', t: 'High β: it reaches the ground fast', d: 'A slender, heavy body hardly slows in the upper atmosphere and decelerates violently near the ground, where the air is dense. That is what a warhead wants (little time for wind to deflect it), but its nose sees thousands of W/cm², so it needs carbon-phenolic or carbon-carbon.' });
    if (v.planet === 'mars') I.push({ type: 'i', t: 'Mars air is thin', d: `The atmosphere is about 1% as dense as Earth\'s, so even a blunt, light capsule is still supersonic (${R.final.V.toFixed(0)} m/s) only ${(R.final.h / 1000).toFixed(1)} km above the ground. Landers open a supersonic parachute and still need rockets for the last kilometer.` });
    if (Math.max(...R.qr) > 0.2 * Math.max(...R.qc)) I.push({ type: 'w', t: 'Radiation from the shock layer is significant', d: `At ${(S.V / 1000).toFixed(1)} km/s the gas behind the bow shock is hot enough to glow; radiative heating peaks at ${Wcm2(Math.max(...R.qr))} here. It grows with nose radius, the opposite of convection, which limits how blunt a lunar-return capsule should be. Tauber–Sutton tends to overestimate it for noses of several meters.` });
    I.push({ type: 'i', t: 'Why blunt?', d: `Heating goes as 1/√R_n. Allen and Eggers' insight was that a blunt body stands a strong bow shock off its face, so most of the kinetic energy heats the air that flows around the vehicle rather than the vehicle itself. A pointed nose of 3 cm radius here would see ${Wcm2(R.peak.q * Math.sqrt(S.Rn / 0.03))}.` });
    insightsList(insEl, I);
    frac = 0; hold = 0;
    { const tot = R.qc.map((q, j) => q + R.qr[j]), imax = a => a.indexOf(Math.max(...a)); tl.setEvents([{ f: R.t[imax(R.n)] / R.duration, label: 'peak deceleration' }, { f: R.t[imax(tot)] / R.duration, label: 'peak heating' }]); }
    draw();
  }

  function draw() {
    if (!R) return;
    const T = R.t, tNow = frac * R.duration, i = idxAt(T, tNow), qpk = R.peak.q || 1;
    view.set(({ W, H, g }) => {
      const c = n => cssVar(n), P = R.planet;
      drawArc(g, W, H, { s: R.s, hgt: R.h, R: P.R, exag: S.exag === 'flat' ? 'flat' : +S.exag, cursor: i, atm: P.ei, label: `entry interface ${(P.ei / 1000).toFixed(0)} km`,
        color: k => { const q = (R.qc[k] + R.qr[k]) / qpk; return q > 0.5 ? c('--bad') : q > 0.1 ? c('--warn') : c('--hl'); },
        glyph: (g, x, y, ang) => capsuleGlyph(g, x, y, ang, (R.qc[i] + R.qr[i]) / qpk, presetOf(S.veh).id === 'shuttle') });
    });
    readout.textContent = `t ${fmtT(tNow)} · h ${km(R.h[i])} km · V ${(R.V[i] / 1000).toFixed(3)} km/s · Mach ${R.mach[i].toFixed(1)} · ${R.n[i].toFixed(2)} g · ${Wcm2(R.qc[i] + R.qr[i])}`;
    tl.set(frac);
    const a = hv.data.series[3]; if (a) { a.x = [R.V[i] / 1000]; a.y = [R.h[i] / 1000]; hv.draw(); }
    const b = np.data.series[1]; if (b) { b.x = [T[i]]; b.y = [R.n[i]]; np.draw(); }
  }

  const pl = player(play, { label: 'Fly it' });
  pl.onTick(dt => { if (!R) return; if (frac >= 1) { hold += dt; if (hold > 2) { frac = 0; hold = 0; } } else frac = Math.min(1, frac + dt / 10); draw(); });
  build();
  return { controls, main, show() { run(); pl.show(); }, hide() { pl.hide(); }, destroy() { pl.hide(); } };
}
