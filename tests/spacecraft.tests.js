// Checks for the Spacecraft Systems solver: quaternion algebra, conservation of energy and momentum in torque-free
// motion, the nutation rate, intermediate-axis instability and the major-axis rule, reaction-wheel slews (settling,
// limits, total momentum), disturbance torques, eclipse geometry, the radiative equilibrium of a sphere, power
// sizing against SMAD's formula, and the link budget against Friis and the Voyager link.
import * as X from '../js/solvers/spacecraft.js';

export function spacecraftTests(log) {
  const near = (name, v, ref, tol) => log(name, Math.abs(v - ref) <= tol, `got ${(+v).toPrecision(6)}, expected ${ref} (±${tol})`);
  const rel = (name, v, ref, r) => log(name, Math.abs(v - ref) <= r * Math.abs(ref), `got ${(+v).toPrecision(6)}, expected ${(+ref).toPrecision(6)} (±${r * 100}%)`);
  const D = Math.PI / 180;

  // ---- quaternions
  const q90 = X.qaxis([0, 0, 1], Math.PI / 2), v = X.qrot(q90, [1, 0, 0]);
  log('90° about z turns x into y', Math.abs(v[0]) < 1e-12 && Math.abs(v[1] - 1) < 1e-12, v.map(x => x.toFixed(6)).join(', '));
  near('quaternion angle recovers the rotation', X.qangle(X.qaxis([1, 2, 3], 1.234)) , 1.234, 1e-12);
  near('q ⊗ q* is the identity', X.qmul(q90, X.qconj(q90))[0], 1, 1e-15);

  // ---- torque-free motion
  const maj = X.freeBody({ I: [80, 90, 140], w: [0.06, 0.02, 2], tEnd: 120 }), n = maj.t.length - 1;
  rel('energy conserved without torque', maj.E[n], maj.E[0], 1e-8);
  rel('|H| conserved without torque', maj.H[n], maj.H[0], 1e-8);
  const Hd = Math.hypot(...maj.Hi[n].map((x, k) => x - maj.Hi[0][k])) / maj.H[0];
  log('H fixed in inertial space', Hd < 1e-7, Hd.toExponential(2));
  log('major-axis spin stays near its axis', Math.max(...maj.q.map((q, i) => X.nutationAngle(q, maj.Hi[i], 2))) < 3 * D, '');
  // nutation rate of an axisymmetric body: the transverse rate rotates at λ = (Is − It)/It ωs
  const ax = X.freeBody({ I: [100, 100, 160], w: [0.05, 0, 2], tEnd: 30, dt: 0.002, every: 1 });
  const lam = X.nutationRate(160, 100, 2), k = Math.round(Math.PI / lam / 0.002);
  near('nutation rate (I_s − I_t)/I_t ω_s: ω_x reverses after π/λ', ax.w[k][0], -0.05, 2e-4);
  const inter = X.freeBody({ I: [60, 110, 140], w: [0.002, 1.5, 0.002], tEnd: 120 });
  log('intermediate-axis spin flips', Math.max(...inter.q.map((q, i) => X.nutationAngle(q, inter.Hi[i], 1))) > 150 * D, '');
  const exp1 = X.freeBody({ I: [140, 150, 60], w: [0.02, 0.01, 2], damper: 0.6, tEnd: 900 }), ne = exp1.t.length - 1;
  log('Explorer 1: dissipation turns a minor-axis spin into a flat spin', X.nutationAngle(exp1.q[ne], exp1.Hi[ne], 2) > 70 * D, (X.nutationAngle(exp1.q[ne], exp1.Hi[ne], 2) / D).toFixed(1) + '°');
  rel('dissipation keeps |H|', exp1.H[ne], exp1.H[0], 1e-6);
  log('dissipation lowers the energy', exp1.E[ne] < exp1.E[0] * 0.9, '');
  const damp = X.freeBody({ I: [80, 90, 140], w: [0.35, 0.25, 2], damper: 2.5, tEnd: 300 }), nd = damp.t.length - 1;
  log('a nutation damper settles a major-axis spinner', X.nutationAngle(damp.q[nd], damp.Hi[nd], 2) < 0.2 * D, (X.nutationAngle(damp.q[nd], damp.Hi[nd], 2) / D).toFixed(3) + '°');

  // ---- slews
  const sp = X.SLEW_PRESETS[0], sl = X.slew({ ...sp, angle: 60, axis: [1, 1, 0], wn: 0.15, zeta: 0.9 });
  log('60° slew settles within 0.1°', isFinite(sl.settle) && sl.err[sl.err.length - 1] < 0.01, `${sl.settle.toFixed(1)} s`);
  log('slew respects the rate limit', sl.peakRate <= sp.wmax * 1.02, sl.peakRate.toFixed(3));
  log('wheel torque never exceeds its limit', sl.u.every(u => u.every(x => Math.abs(x) <= sp.Tmax + 1e-12)), '');
  log('body + wheel momentum stays zero (no external torque)', Math.max(...sl.Htot.map(h => X.norm(h))) < 1e-9, Math.max(...sl.Htot.map(h => X.norm(h))).toExponential(2));
  log('slew is slower than the bang–bang bound', sl.settle > X.bangBangTime(60 * D, (8 + 10) / 2, sp.Tmax), '');
  const small = X.slew({ I: [10, 10, 10], angle: 1, axis: [0, 0, 1], wn: 0.2, zeta: 1, Tmax: 1, hmax: 10, wmax: 10, tEnd: 60, dt: 0.01 });
  const pct = small.err.findIndex(e => e < 0.01 * 1) ;
  log('small slew behaves like a linear second-order loop (1% by 6.6/ω_n)', small.t[pct] < 6.64 / 0.2 * 1.15 && small.t[pct] > 6.64 / 0.2 * 0.85, small.t[pct].toFixed(2) + ' s');
  const sat = X.slew({ I: [600, 800, 900], angle: 90, axis: [0, 0, 1], wn: 0.15, zeta: 0.9, Tmax: 0.4, hmax: 5, wmax: 2 });
  log('a small wheel set saturates and stays at its limit (within one step, 1%)', sat.peakH <= 5 * 1.01 && sat.satH > 0, sat.peakH.toFixed(3));

  // ---- disturbances
  const d = X.disturbances({ h: 500e3, Imax: 12, Imin: 8, theta: 10, A: 1.5, offset: 0.1, dipole: 0.5 });
  const r = X.RE + 500e3;
  rel('gravity gradient 3μ/(2r³)ΔI sin 2θ', d.gg, 3 * X.MU / (2 * r ** 3) * 4 * Math.sin(20 * D), 1e-12);
  rel('solar pressure (S/c)A(1 + q)Δ', d.srp, 1361 / 299792458 * 1.5 * 1.6 * 0.1, 1e-12);
  rel('field at 500 km over the pole ≈ 2M/r³', d.B, 2 * 7.8e15 / r ** 3, 1e-12);
  near('gravity-gradient pitch frequency √3·n for a thin rod (I_z = 0)', X.ggPitchFreq(1, 1, 0, 1), Math.sqrt(3), 1e-12);

  // ---- eclipse and thermal
  near('eclipse fraction at 400 km, β = 0 (0.390)', X.eclipseFraction(400e3, 0), 0.3901, 5e-4);
  near('no eclipse above β* = arcsin(R/r)', X.eclipseFraction(400e3, Math.asin(X.RE / (X.RE + 400e3)) / D + 0.1), 0, 0);
  log('eclipse shortens as β grows', X.eclipseFraction(600e3, 40) < X.eclipseFraction(600e3, 0), '');
  rel('GEO eclipse at equinox ≈ 69.4 min', X.eclipseFraction(35786e3, 0) * X.orbitPeriod(35786e3) / 60, 69.4, 0.01);
  const far = X.thermal({ h: 1e10, beta: 0, D: 1, alpha: 0.5, eps: 0.5, m: 10, orbits: 1, n: 4000 });
  rel('sphere far from Earth: T = (α/ε · S/4σ)^¼', far.Teq, (X.SOLAR / (4 * X.SIGMA)) ** 0.25, 2e-3);
  near('view factor sphere to Earth tends to ½ at the surface', X.viewFactorEarth(1), 0.5, 1e-3);
  const tr = X.thermal({ h: 500e3, beta: 0, D: 1, alpha: 0.4, eps: 0.63, Qint: 250, m: 100, orbits: 10 });
  log('transient cycles about the orbit-average equilibrium', tr.Tmin < tr.Teq + 1 && tr.Tmax > tr.Teq - 1, `${tr.Tmin.toFixed(1)} < ${tr.Teq.toFixed(1)} < ${tr.Tmax.toFixed(1)} K`);
  const light = X.thermal({ h: 500e3, beta: 0, D: 1, alpha: 0.4, eps: 0.63, Qint: 250, m: 10, orbits: 10 });
  log('less thermal mass, larger swing', light.Tmax - light.Tmin > tr.Tmax - tr.Tmin, '');
  rel('radiator area Q/(εσT⁴)', X.radiatorArea(100, 300, 0.9), 100 / (0.9 * X.SIGMA * 300 ** 4), 1e-12);

  // ---- power
  const pb = X.powerBudget({ h: 500e3, beta: 0, Pd: 400, Pe: 300, cell: 'tj', life: 5, DoD: 0.3, battery: 'liion' });
  rel('SMAD array power (P_e T_e/X_e + P_d T_d/X_d)/T_d', pb.Psa, (300 * pb.Te / 0.6 + 400 * pb.Td / 0.8) / pb.Td, 1e-12);
  rel('end-of-life output ηS·I_d·(1 − d)^L', pb.Peol, 0.29 * 1361 * 0.77 * (1 - 0.005) ** 5, 1e-12);
  rel('battery capacity P_e T_e/(DoD · 0.9)', pb.Wh, 300 * pb.Te / 3600 / (0.3 * 0.9), 1e-12);
  const sim = X.powerSim({ h: 500e3, beta: 0, Pd: 400, Pe: 300, area: pb.area, Peol: pb.Peol, Wh: pb.Wh });
  near('simulated depth of discharge matches the sizing', 1 - sim.minSoc, 0.3, 0.01);
  log('allowed DoD falls with cycle count', X.allowedDoD(30000) < X.allowedDoD(3000) && X.allowedDoD(500) === 0.8, '');

  // ---- link
  const f = 8.4e9;
  rel('free-space loss (4πdf/c)²', X.fspl(1e6, f), (4 * Math.PI * 1e6 * f / 299792458) ** 2, 1e-12);
  rel('dish gain η(πDf/c)²', X.dishGain(1, f, 0.55), 0.55 * (Math.PI * f / 299792458) ** 2, 1e-12);
  near('slant range straight up is the altitude', X.slantRange(500e3, 90), 500e3, 1e-6);
  rel('slant range at the horizon √((R+h)² − R²)', X.slantRange(500e3, 0), Math.sqrt((X.RE + 500e3) ** 2 - X.RE ** 2), 1e-9);
  const L = X.linkBudget({ f, Pt: 23, Gt: X.dishGain(3.7, f), Gr: X.dishGain(70, f), Tsys: 20, Rb: 160, d: 160 * 1.495978707e11, EbN0req: 2.5 });
  near('Voyager 1 high-gain antenna ≈ 47.7 dBi', L.GtdB, 47.7, 0.2);
  near('path loss at 160 AU, X band ≈ 318.5 dB', L.Ls, 318.5, 0.1);
  log('Voyager\'s 160 bit/s link closes', L.margin > 0, L.margin.toFixed(2) + ' dB');
  const a = X.linkBudget({ f, Pt: 10, Gt: 2, Gr: 1000, Tsys: 200, Rb: 1e6, d: 1e6, EbN0req: 4 }), b = X.linkBudget({ f, Pt: 10, Gt: 2, Gr: 1000, Tsys: 200, Rb: 1e6, d: 2e6, EbN0req: 4 });
  near('doubling the range costs 6.02 dB', a.EbN0 - b.EbN0, 20 * Math.log10(2), 1e-9);
  const p = X.passGeometry(500e3, 89.9, 5);
  log('overhead pass from 500 km lasts 8–11 minutes above 5°', p.duration > 480 && p.duration < 660, (p.duration / 60).toFixed(2) + ' min');
  near('pass peaks at the requested elevation', Math.max(...p.elev), 89.9, 0.1);
}
