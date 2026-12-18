// Beamed energy and sails (lecture 26): leave the power plant (or the propellant) behind. A Gaussian beam spreads,
// so the receiver's share falls with range; photons carry momentum 1/c per joule absorbed, 2/c reflected, which a
// sail turns into a few micronewtons per square metre; a MagSail reflects the solar wind with a magnetic field.
import { h, cssVar, section } from '../../lib/ui.js';
import { Plot } from '../../lib/plot.js';
import * as B from '../../solvers/beamed.js';
import { bound, boundSeg, metricsGrid, insightsList, card, put, table, fmt } from './common.js';
import { BeamScene } from './beamScene.js';

const MODES = [{ value: 'beam', label: 'Beamed energy' }, { value: 'sail', label: 'Solar sail' }, { value: 'magsail', label: 'MagSail' }];
const fmtLen = m => (m >= 1e3 ? fmt(m, 'm') : m.toPrecision(3) + ' m');

export function beamedTab({ keep = o => o } = {}) {
  const S = keep({ mode: 'beam', P0: 1e6, lambda: 1.06e-6, w0: 1, z: 1e6, R: 5, A: 196, reflect: 0.9, au: 1, sigma: 0.016, theta: 0, B: 1e-5, Rloop: 50e3, Cm: 100, T: 2e4, M: 0.028 });
  const controls = h('div'), main = h('div', { class: 'cf-main-inner' });
  const metrics = metricsGrid();
  const scene = new BeamScene();
  const sCard = card('Beamed energy and momentum, working', 'Beamed energy: a Gaussian beam leaves its waist and spreads past the Rayleigh range z₀; the receiver catches the photons that land on it (lit). Drag the source edge to change the waist, the receiver to change the range. Solar sail: drag the sail to turn it; thrust is along its normal. MagSail: solar-wind protons turn back on Larmor semicircles when the loop\'s field makes r_L ≪ R.');
  sCard.append(scene.el);
  const ctl = {};
  for (const k of ['w0', 'z', 'theta']) scene.onChange(k, v => { S[k] = v; ctl[k]?.set(v); run(); });
  const cBeam = card('Power received against range', 'A receiver of radius R catches P/P₀ = 1 − exp(−2R²/w²) of the beam. Far beyond the Rayleigh range this becomes the lecture\'s 1 − exp(−2π²/K_p²) with the range parameter K_p = λz/(w₀R) (dashed), which overstates the share in the near field. Once the spot outgrows the receiver the share falls as 1/z².');
  const pBeam = new Plot(cBeam, { xlabel: 'range z (m)', ylabel: 'P / P₀', logx: true, xname: 'z', yname: 'P/P₀', xfmt: v => fmt(v, 'm'), yfmt: v => v.toFixed(3), legendPos: 'above' });
  pBeam.wrap.style.height = '240px';
  const cLaser = card('Laser launch: coupling against specific impulse', 'Laser-heated thermal rockets are judged by the coupling coefficient C_m = F/P_abs; their Isp ≈ √(2kT/M)/g₀ is easy to tailor. C_m·Isp·g₀/2 is the share of laser power that becomes jet power, so the two trade against each other along lines of constant efficiency.');
  const pLaser = new Plot(cLaser, { xlabel: 'Isp (s)', ylabel: 'C_m (N/MW)', logx: true, logy: true, xname: 'Isp', yname: 'C_m', xfmt: v => v.toFixed(0) + ' s', yfmt: v => v.toPrecision(3) + ' N/MW', legendPos: 'above' });
  pLaser.wrap.style.height = '240px';
  const cSail = card('Sail acceleration against distance from the Sun', 'Sunlight falls off as 1/r², so does sail thrust: I_s = 1366 W/m² / r² (r in AU). Acceleration = F/(σA) with σ the mass per unit sail area, spacecraft included.');
  const pSail = new Plot(cSail, { xlabel: 'distance from the Sun (AU)', ylabel: 'acceleration (m/s²)', logx: true, logy: true, xname: 'r', yname: 'a', xfmt: v => v.toPrecision(3) + ' AU', yfmt: v => v.toExponential(2) + ' m/s²', legendPos: 'above' });
  pSail.wrap.style.height = '240px';
  const cRef = card('Sails that have flown', 'Representative published figures; σ uses the whole spacecraft mass. Choose one to load it.');
  const tRef = h('div'); cRef.append(tRef);
  const cMag = card('Charged-particle sails', 'A charge in a field B turns on a semicircle of radius r_L = Mu/(qB) and leaves with its momentum reversed: an elastic bounce that gives the structure 2Mu. A MagSail\'s superconducting loop must make r_L ≪ R over a large region; M2P2 inflates the field with plasma instead of a large loop.');
  const tMag = h('div'); cMag.append(tMag);
  const insCard = card('What the numbers tell you'); const insEl = h('div'); insCard.append(insEl);
  const rows = { beam: h('div', { class: 'cf-grid2b' }, cBeam, cLaser), sail: h('div', { class: 'cf-grid2b' }, cSail, cRef), magsail: h('div', { class: 'cf-grid2b' }, cMag) };
  main.append(metrics.el, sCard, rows.beam, rows.sail, rows.magsail, insCard);

  const build = () => {
    const s0 = section('View');
    put(s0.body, boundSeg(S, 'mode', 'Mode', MODES, () => { build(); run(); }));
    const s1 = section(S.mode === 'beam' ? 'Beam' : S.mode === 'sail' ? 'Sail' : 'MagSail');
    if (S.mode === 'beam') {
      ctl.w0 = bound(S, 'w0', 'Beam waist w₀', 0.01, 20, { log: true, digits: 3, unit: 'm', onInput: run, tip: 'Radius of the beam at its narrowest, set by the transmitting optics. A wider waist spreads more slowly: half-angle λ/(πw₀).' });
      ctl.z = bound(S, 'z', 'Range z', 1, 1e7, { log: true, digits: 0, unit: 'km', scale: 1e3, onInput: run });
      put(s1.body,
        bound(S, 'P0', 'Beam power P₀', 1, 1e6, { log: true, digits: 3, unit: 'kW', scale: 1e3, onInput: run }),
        bound(S, 'lambda', 'Wavelength λ', 0.3, 1e5, { log: true, digits: 3, unit: 'µm', scale: 1e-6, onInput: run, tip: '1.06 µm Nd:YAG, 10.6 µm CO₂; microwaves are centimetres (10⁴ µm and up) and spread far faster.' }),
        ctl.w0, ctl.z,
        bound(S, 'R', 'Receiver radius R', 0.1, 100, { log: true, digits: 3, unit: 'm', onInput: run }));
      const s2 = section('Laser launch');
      put(s2.body,
        bound(S, 'Cm', 'Coupling C_m', 1, 1e4, { log: true, digits: 0, unit: 'N/MW', onInput: run }),
        bound(S, 'T', 'Heated gas temperature', 2000, 1e5, { log: true, digits: 0, unit: 'K', onInput: run }),
        bound(S, 'M', 'Propellant molar mass', 0.002, 0.2, { log: true, digits: 3, unit: 'kg/mol', onInput: run, tip: 'Air ≈ 0.029, hydrogen 0.002, ablated Teflon fragments heavier.' }));
      controls.replaceChildren(s0.el, s1.el, s2.el); return;
    }
    if (S.mode === 'sail') {
      ctl.theta = bound(S, 'theta', 'Sail angle θ', -80, 80, { step: 1, digits: 0, unit: '°', scale: Math.PI / 180, onInput: run, tip: 'Angle between the sail normal and the Sun line: tilting the sail steers the thrust but costs cos²θ.' });
      put(s1.body,
        bound(S, 'A', 'Sail area A', 1, 1e5, { log: true, digits: 1, unit: 'm²', onInput: run }),
        bound(S, 'reflect', 'Reflectivity', 0, 1, { step: 0.01, digits: 2, onInput: run, tip: '0 a perfect absorber (C_m = 1/c), 1 a perfect mirror (2/c).' }),
        bound(S, 'au', 'Distance from the Sun', 0.1, 40, { log: true, digits: 2, unit: 'AU', onInput: run }),
        bound(S, 'sigma', 'Mass per sail area σ', 1, 50000, { log: true, digits: 1, unit: 'g/m²', scale: 1e-3, onInput: run, tip: 'Sail film alone is a few g/m²; with the spacecraft, IKAROS was about 1.6 kg/m².' }),
        ctl.theta);
    } else {
      put(s1.body,
        bound(S, 'B', 'Field at the boundary B', 1, 1e6, { log: true, digits: 3, unit: 'nT', scale: 1e-9, onInput: run }),
        bound(S, 'Rloop', 'Loop radius R', 0.1, 1000, { log: true, digits: 3, unit: 'km', scale: 1e3, onInput: run }));
    }
    controls.replaceChildren(s0.el, s1.el);
  };

  function run() {
    const c = n => cssVar(n);
    for (const k in rows) rows[k].hidden = k !== S.mode;
    const z0 = B.rayleigh(S), rf = B.receivedFraction(S), sl = B.sail(S), mg = B.magsail({ B: S.B, R: S.Rloop });
    scene.set({ mode: S.mode, w0: S.w0, lambda: S.lambda, z: S.z, R: S.R, theta: S.theta, reflect: S.reflect, rL: mg.rL, Rloop: S.Rloop, reflects: mg.reflects });

    metrics.set([
      { k: 'Spot at receiver', v: fmtLen(rf.w), s: `half-angle ${fmt(B.halfAngle(S), 'rad')}` },
      { k: 'Power received', v: (100 * rf.frac).toPrecision(3) + ' %', s: `${fmt(rf.frac * S.P0, 'W')} · K_p = ${rf.Kp.toPrecision(3)}`, cls: rf.frac < 0.5 ? 'bad' : '' },
      { k: 'Sail thrust', v: fmt(sl.F, 'N'), s: `${(sl.F / S.A * 1e6).toPrecision(3)} µN/m²` },
      { k: 'Sail acceleration', v: sl.a.toExponential(2) + ' m/s²', s: `${(sl.a * 86400 * 365.25 / 1e3).toPrecision(3)} km/s per year` },
      { k: 'Rayleigh range', v: fmt(z0, 'm'), s: z0 > S.z ? 'receiver in the near field' : 'receiver in the far field' },
    ]);

    const L = [];
    if (S.mode === 'beam') {
      const zs = Array.from({ length: 90 }, (_, k) => 10 ** (3 + k * 7 / 89));
      pBeam.setData({ series: [
        { x: zs, y: zs.map(z => B.receivedFraction({ ...S, z }).frac), color: c('--accent'), width: 2.4, label: `w₀ ${S.w0.toPrecision(3)} m, R ${S.R.toPrecision(3)} m` },
        { x: zs, y: zs.map(z => B.receivedFraction({ ...S, z, w0: S.w0 * 3 }).frac), color: c('--text-3'), width: 1.6, dash: [6, 4], label: '3 × wider waist' },
        { x: zs, y: zs.map(z => B.receivedFraction({ ...S, z }).farField), color: c('--t-2'), width: 1.4, dash: [2, 3], label: 'far-field K_p form' },
        { x: [S.z], y: [rf.frac], color: rf.frac < 0.5 ? c('--hl') : c('--text'), line: false, points: true, pointSize: 6, noLegend: true },
      ], vlines: [{ x: z0, color: c('--text-3'), dash: [2, 4] }] });
      pBeam.setOpts({ ylim: [0, 1.05] });
      const isps = [100, 1e5], isp = B.laserIsp(S), eff = B.laserEfficiency({ Cm: S.Cm * 1e-6, Isp: isp });
      pLaser.setData({ series: [0.01, 0.1, 1].map((e, k) => ({ x: isps, y: isps.map(I => 2 * e / (I * B.G0) * 1e6), color: k === 2 ? c('--t-2') : c('--text-3'), width: k === 2 ? 2 : 1.2, dash: k === 2 ? null : [5, 4], label: `${100 * e}% of laser power to jet` }))
        .concat([{ x: [isp], y: [S.Cm], color: eff > 1 ? c('--hl') : c('--accent'), line: false, points: true, pointSize: 6, label: `your design: ${isp.toFixed(0)} s, ${S.Cm} N/MW` }]) });
      pLaser.setOpts({ ylim: [1, 1e5] });
      L.push(rf.frac > 0.9 ? { type: 'g', t: `The receiver catches ${(100 * rf.frac).toPrecision(3)}% of the beam`, d: `The spot (${fmtLen(rf.w)}) fits inside the ${S.R.toPrecision(3)} m receiver; K_p = ${rf.Kp.toPrecision(3)}.` }
        : { type: 'w', t: `Only ${(100 * rf.frac).toPrecision(3)}% reaches the receiver`, d: `The beam is ${fmtLen(rf.w)} across its 1/e² radius against a ${S.R.toPrecision(3)} m receiver. ${rf.w > S.R && B.rayleigh(S) > S.z ? 'Here the waist itself is wider than the receiver: narrow the waist or widen the receiver.' : 'A wider waist, a shorter wavelength or a bigger receiver all lower K_p = λz/(w₀R).'}` });
      if (eff > 1) L.push({ type: 'b', t: 'Impossible laser-launch design', d: `C_m × Isp × g₀/2 = ${eff.toFixed(2)}: more jet power than laser power. Raise the Isp or accept a lower coupling.` });
      else L.push({ type: 'i', t: `Laser launch: ${(100 * eff).toFixed(0)}% of the laser power becomes jet power`, d: `At ${S.T.toFixed(0)} K the Isp is ${isp.toFixed(0)} s. ${B.LIGHTCRAFT.name}: ${B.LIGHTCRAFT.note}.` });
    } else if (S.mode === 'sail') {
      const rs = Array.from({ length: 60 }, (_, k) => 10 ** (-1 + k * 2.6 / 59));
      pSail.setData({ series: [
        { x: rs, y: rs.map(au => B.sail({ ...S, au }).a), color: c('--accent'), width: 2.4, label: 'your sail' },
        ...B.SAIL_REFERENCE.map((r, k) => ({ x: rs, y: rs.map(au => B.sail({ A: r.A, reflect: r.reflect, au, sigma: r.m / r.A }).a), color: [c('--t-2'), c('--text-3'), c('--v-1')][k], width: 1.4, dash: [5, 4], label: r.name.split(' (')[0] })),
        { x: [S.au], y: [sl.a], color: c('--text'), line: false, points: true, pointSize: 6, noLegend: true },
      ] });
      tRef.replaceChildren(table(['Sail', 'Area', 'Mass', 'σ', 'a at 1 AU'], B.SAIL_REFERENCE.map(r => ({ cells: [h('button', { type: 'button', class: 'btn sm', title: r.note, onclick: () => { Object.assign(S, { A: r.A, sigma: r.m / r.A, reflect: r.reflect, au: 1 }); build(); run(); } }, r.name), r.A + ' m²', r.m + ' kg', (r.m / r.A * 1e3).toPrecision(3) + ' g/m²', B.sail({ A: r.A, reflect: r.reflect, au: 1, sigma: r.m / r.A }).a.toExponential(2) + ' m/s²'], hl: Math.abs(S.A - r.A) < 1e-9 }))));
      L.push({ type: 'i', t: `${(sl.F / S.A * 1e6).toPrecision(3)} µN per square metre`, d: `A perfect mirror at 1 AU gets C_m I_s = (2/c)(1366 W/m²) = 9.11 µN/m². Photon pressure is tiny but free and endless, so sails win on long missions with very light structures.` });
      if (Math.abs(S.theta) > 1.0) L.push({ type: 'w', t: 'Sail nearly edge-on', d: `At θ = ${(S.theta * 180 / Math.PI).toFixed(0)}° only ${(100 * Math.cos(S.theta) ** 2).toFixed(0)}% of the face-on thrust remains.` });
    } else {
      tMag.replaceChildren(table(['Quantity', 'Value'], [
        ['Solar-wind proton speed', '400 km/s'], ['Larmor radius r_L = Mu/(qB)', fmtLen(mg.rL)], ['Loop radius R', fmtLen(S.Rloop)],
        { cells: ['r_L / R', (mg.rL / S.Rloop).toPrecision(3)], hl: !mg.reflects }, ['Momentum given per proton', `2Mu = ${mg.dp.toExponential(2)} kg·m/s`],
      ]));
      L.push(mg.reflects ? { type: 'g', t: 'Protons reflect', d: `r_L = ${fmtLen(mg.rL)} is well under R = ${fmtLen(S.Rloop)}: each proton bounces elastically and hands the loop 2Mu.` }
        : { type: 'b', t: 'Protons pass through', d: `r_L = ${fmtLen(mg.rL)} is not much smaller than R: the field is too weak or the loop too small to turn the wind. Raise B or R (M2P2 inflates the field with plasma instead).` });
    }
    insightsList(insEl, L);
  }
  build();
  return { controls, main, show() { run(); }, destroy() { scene.destroy(); } };
}
