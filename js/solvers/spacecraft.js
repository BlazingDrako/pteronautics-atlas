// Spacecraft systems (no DOM): rigid-body attitude dynamics with Euler's equations and quaternions, energy
// dissipation, reaction-wheel slews with saturation, environmental disturbance torques and momentum management,
// eclipse geometry and the beta angle, single-node orbital thermal balance, solar-array and battery sizing with a
// state-of-charge simulation, and RF link budgets with slant range and pass geometry. SI units unless named otherwise.
import { earthDensity } from './launch.js';

export const MU = 3.986004418e14, RE = 6378137, SIGMA = 5.670374e-8, C_LIGHT = 299792458, K_BOLTZ_DB = -228.6;
export const SOLAR = 1361; // W/m², mean solar constant at 1 AU
const D2R = Math.PI / 180;
const clamp = (x, a, b) => Math.max(a, Math.min(b, x));
const dB = x => 10 * Math.log10(x);

// ================= vectors and quaternions =================
export const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
export const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
export const norm = a => Math.hypot(a[0], a[1], a[2]);
// q = [w, x, y, z], rotating body vectors into inertial: v_i = q v_b q*
export const qmul = (a, b) => [a[0] * b[0] - a[1] * b[1] - a[2] * b[2] - a[3] * b[3], a[0] * b[1] + a[1] * b[0] + a[2] * b[3] - a[3] * b[2], a[0] * b[2] - a[1] * b[3] + a[2] * b[0] + a[3] * b[1], a[0] * b[3] + a[1] * b[2] - a[2] * b[1] + a[3] * b[0]];
export const qconj = q => [q[0], -q[1], -q[2], -q[3]];
export const qnorm = q => { const n = Math.hypot(...q); return q.map(v => v / n); };
export const qrot = (q, v) => qmul(qmul(q, [0, ...v]), qconj(q)).slice(1);
export const qaxis = (axis, ang) => { const n = norm(axis) || 1, s = Math.sin(ang / 2); return [Math.cos(ang / 2), axis[0] / n * s, axis[1] / n * s, axis[2] / n * s]; };
export const qangle = q => 2 * Math.acos(clamp(Math.abs(q[0]), 0, 1));

// ================= torque-free motion and energy dissipation =================
// Euler's equations I ω̇ = −ω × Iω + T. The damper torque T = −c ω⊥ (ω⊥ the part of ω across H) removes kinetic
// energy while keeping |H|, as fuel slosh or a flexing antenna does: the body drifts to spin about its major axis.
export const ATTITUDE_PRESETS = [
  { id: 'major', label: 'Spin about the major axis (stable)', I: [80, 90, 140], w: [0.06, 0.02, 2.0], damper: 0, axis: 2 },
  { id: 'minor', label: 'Spin about the minor axis (stable if rigid)', I: [140, 150, 60], w: [0.04, 0.02, 2.0], damper: 0, axis: 2 },
  { id: 'explorer', label: 'Explorer 1: minor-axis spin with flexible antennas', I: [140, 150, 60], w: [0.02, 0.01, 2.0], damper: 0.6, axis: 2 },
  { id: 'inter', label: 'Spin about the intermediate axis (tumbles)', I: [60, 110, 140], w: [0.002, 1.5, 0.002], damper: 0, axis: 1 },
  { id: 'nutate', label: 'Major-axis spinner with a nutation damper', I: [80, 90, 140], w: [0.35, 0.25, 2.0], damper: 2.5, axis: 2 },
];
export function freeBody({ I, w, q0 = [1, 0, 0, 0], damper = 0, tEnd = 120, dt, every }) {
  const Iw = v => [I[0] * v[0], I[1] * v[1], I[2] * v[2]];
  const wmax = norm(w) || 1;
  dt = dt || Math.min(0.02, 0.02 / wmax);
  every = every || Math.max(1, Math.round(tEnd / dt / 1500));
  const f = (W) => {
    const H = Iw(W), gyro = cross(W, H);
    let T = [0, 0, 0];
    if (damper > 0) { const hn = norm(H) || 1, hh = H.map(v => v / hn), wp = dot(W, hh), wPerp = W.map((v, k) => v - wp * hh[k]); T = wPerp.map(v => -damper * v * Math.max(...I) / 100); }
    return [(T[0] - gyro[0]) / I[0], (T[1] - gyro[1]) / I[1], (T[2] - gyro[2]) / I[2]];
  };
  const qd = (q, W) => qmul(q, [0, ...W]).map(v => v / 2);
  let W = w.slice(), q = q0.slice(), t = 0;
  const out = { t: [], w: [], q: [], E: [], H: [], Hi: [] };
  const n = Math.ceil(tEnd / dt);
  for (let i = 0; i <= n; i++) {
    if (i % every === 0 || i === n) {
      const H = Iw(W);
      out.t.push(t); out.w.push(W.slice()); out.q.push(q.slice()); out.E.push(0.5 * dot(W, H)); out.H.push(norm(H)); out.Hi.push(qrot(q, H));
    }
    // RK4 on ω and q together
    const k1w = f(W), k1q = qd(q, W);
    const W2 = W.map((v, k) => v + dt / 2 * k1w[k]), q2 = q.map((v, k) => v + dt / 2 * k1q[k]);
    const k2w = f(W2), k2q = qd(q2, W2);
    const W3 = W.map((v, k) => v + dt / 2 * k2w[k]), q3 = q.map((v, k) => v + dt / 2 * k2q[k]);
    const k3w = f(W3), k3q = qd(q3, W3);
    const W4 = W.map((v, k) => v + dt * k3w[k]), q4 = q.map((v, k) => v + dt * k3q[k]);
    const k4w = f(W4), k4q = qd(q4, W4);
    W = W.map((v, k) => v + dt / 6 * (k1w[k] + 2 * k2w[k] + 2 * k3w[k] + k4w[k]));
    q = qnorm(q.map((v, k) => v + dt / 6 * (k1q[k] + 2 * k2q[k] + 2 * k3q[k] + k4q[k])));
    t += dt;
  }
  return out;
}
// body-frame nutation rate of an axisymmetric spinner (I1 = I2 = It about the spin axis with Is): λ = (Is − It)/It · ωs
export const nutationRate = (Is, It, ws) => (Is - It) / It * ws;
// angle between a body axis and the angular momentum (the nutation angle when it is the spin axis)
export function nutationAngle(q, Hi, axis = 2) {
  const b = [0, 0, 0]; b[axis] = 1;
  const a = qrot(q, b), hn = norm(Hi) || 1;
  return Math.acos(clamp(dot(a, Hi) / hn, -1, 1));
}

// ================= reaction-wheel slew =================
// Body with three wheels along its axes. I ω̇ = −ω × (Iω + h_w) + u + T_d, ḣ_w = −u. Rate-limited quaternion feedback:
// ω_cmd = −(K_p/K_d)·2 sgn(q_e0) q_e (capped at ω_max), u = K_d(ω_cmd − ω) + ω × (Iω + h_w), each wheel torque limited to
// T_max and stopped from spinning past h_max. Gains from a natural frequency ω_n and damping ζ: K_p = Iω_n², K_d = 2ζω_nI (2q_e ≈ the error angle).
export const SLEW_PRESETS = [
  { id: 'small', label: 'Small satellite (100 kg)', I: [8, 10, 12], Tmax: 0.02, hmax: 0.5, wmax: 1.5 },
  { id: 'cubesat', label: '6U CubeSat', I: [0.06, 0.08, 0.03], Tmax: 0.0015, hmax: 0.01, wmax: 3 },
  { id: 'eo', label: 'Earth-observation satellite (agile, 1 t)', I: [600, 800, 900], Tmax: 0.4, hmax: 15, wmax: 0.8 },
  { id: 'telescope', label: 'Space telescope (11 t, Hubble-like)', I: [36000, 86000, 93000], Tmax: 0.8, hmax: 260, wmax: 0.12 },
];
export function slew({ I, angle, axis = [0, 0, 1], wn = 0.1, zeta = 0.9, Tmax, hmax, wmax = 2, Td = [0, 0, 0], tEnd, dt }) {
  const Kp = I.map(v => v * wn * wn), Kd = I.map(v => 2 * zeta * wn * v);
  const qt = [1, 0, 0, 0], q0 = qaxis(axis, angle * D2R), wlim = wmax * D2R;
  tEnd = tEnd || Math.max(60, 3 * angle * D2R / Math.min(wlim, 1e9) + 12 / (zeta * wn));
  dt = dt || Math.min(0.05, 0.05 / wn);
  const ctrl = (q, W, hw) => {
    const qe = qmul(qconj(qt), q), s = qe[0] >= 0 ? 1 : -1, ev = [qe[1] * s, qe[2] * s, qe[3] * s];
    let wc = ev.map((v, k) => -(Kp[k] / Kd[k]) * 2 * v);
    const wn_ = norm(wc); if (wn_ > wlim) wc = wc.map(v => v * wlim / wn_);
    const Ht = [I[0] * W[0] + hw[0], I[1] * W[1] + hw[1], I[2] * W[2] + hw[2]], gy = cross(W, Ht);
    const u = [0, 1, 2].map(k => {
      let uk = clamp(Kd[k] * (wc[k] - W[k]) + gy[k], -Tmax, Tmax);
      if ((hw[k] >= hmax && -uk > 0) || (hw[k] <= -hmax && -uk < 0)) uk = 0;   // wheel at its speed limit
      return uk;
    });
    return u;
  };
  const f = (W, q, hw, u) => {
    const Ht = [I[0] * W[0] + hw[0], I[1] * W[1] + hw[1], I[2] * W[2] + hw[2]], gy = cross(W, Ht);
    return { dw: [0, 1, 2].map(k => (u[k] + Td[k] - gy[k]) / I[k]), dq: qmul(q, [0, ...W]).map(v => v / 2), dh: u.map(v => -v) };
  };
  let W = [0, 0, 0], q = q0.slice(), hw = [0, 0, 0], t = 0;
  const out = { t: [], err: [], rate: [], hw: [], u: [], q: [], Htot: [] };
  const n = Math.ceil(tEnd / dt), every = Math.max(1, Math.round(n / 1500));
  let settle = NaN, satT = 0, satH = 0;
  for (let i = 0; i <= n; i++) {
    const u = ctrl(q, W, hw);
    const err = qangle(qmul(qconj(qt), q)) / D2R;
    if (u.some(v => Math.abs(v) >= Tmax * 0.999)) satT += dt;
    if (hw.some(v => Math.abs(v) >= hmax * 0.999)) satH += dt;
    if (i % every === 0 || i === n) {
      out.t.push(t); out.err.push(err); out.rate.push(norm(W) / D2R); out.hw.push(hw.slice()); out.u.push(u.slice()); out.q.push(q.slice());
      out.Htot.push(qrot(q, [I[0] * W[0] + hw[0], I[1] * W[1] + hw[1], I[2] * W[2] + hw[2]]));
    }
    if (err > 0.1) settle = NaN; else if (isNaN(settle)) settle = t;
    // RK4 with the control held over the step
    const a = f(W, q, hw, u);
    const W2 = W.map((v, k) => v + dt / 2 * a.dw[k]), q2 = q.map((v, k) => v + dt / 2 * a.dq[k]), h2 = hw.map((v, k) => v + dt / 2 * a.dh[k]);
    const b = f(W2, q2, h2, u);
    const W3 = W.map((v, k) => v + dt / 2 * b.dw[k]), q3 = q.map((v, k) => v + dt / 2 * b.dq[k]), h3 = hw.map((v, k) => v + dt / 2 * b.dh[k]);
    const c = f(W3, q3, h3, u);
    const W4 = W.map((v, k) => v + dt * c.dw[k]), q4 = q.map((v, k) => v + dt * c.dq[k]), h4 = hw.map((v, k) => v + dt * c.dh[k]);
    const d = f(W4, q4, h4, u);
    W = W.map((v, k) => v + dt / 6 * (a.dw[k] + 2 * b.dw[k] + 2 * c.dw[k] + d.dw[k]));
    q = qnorm(q.map((v, k) => v + dt / 6 * (a.dq[k] + 2 * b.dq[k] + 2 * c.dq[k] + d.dq[k])));
    hw = hw.map((v, k) => v + dt / 6 * (a.dh[k] + 2 * b.dh[k] + 2 * c.dh[k] + d.dh[k]));
    t += dt;
  }
  const peakRate = Math.max(...out.rate), peakH = Math.max(...out.hw.map(v => Math.max(...v.map(Math.abs))));
  return { ...out, settle, peakRate, peakH, satT, satH, Kp, Kd, tEnd };
}
// Minimum slew time for a rest-to-rest bang-bang maneuver about one axis with torque T (no rate limit): 2√(θI/T)
export const bangBangTime = (theta, Iax, T) => 2 * Math.sqrt(theta * Iax / T);

// ================= disturbance torques =================
// Worst-case environmental torques in a circular orbit (SMAD): gravity gradient, solar pressure, aerodynamic, magnetic.
export const EARTH_DIPOLE = 7.8e15; // T·m³
export function disturbances({ h, Imax, Imin, theta = 10, A, offset, Cd = 2.2, refl = 0.6, incidence = 0, dipole = 0.5, polar = true, rhoScale = 1 }) {
  const r = RE + h, n = Math.sqrt(MU / r ** 3), P = 2 * Math.PI / n, v = Math.sqrt(MU / r);
  const gg = 3 * MU / (2 * r ** 3) * Math.abs(Imax - Imin) * Math.sin(2 * theta * D2R);
  const srp = SOLAR / C_LIGHT * A * (1 + refl) * Math.cos(incidence * D2R) * offset;
  const rho = earthDensity(h) * rhoScale;
  const aero = 0.5 * rho * v * v * Cd * A * offset;
  const B = EARTH_DIPOLE / r ** 3 * (polar ? 2 : 1);
  const mag = dipole * B;
  const secular = srp + aero + mag;                       // worst case: does not average out over an orbit
  const cyclic = gg;                                      // gravity gradient on an inertially fixed body: cyclic
  return { gg, srp, aero, mag, total: gg + srp + aero + mag, B, rho, P, n,
    Hcyclic: cyclic * P / 4 * 0.707, Hsecular: secular * P, dumpDipole: (secular + cyclic) / B };
}
// pitch libration frequency of a gravity-gradient stabilized satellite (axes: x along track, y orbit normal, z nadir)
export const ggPitchFreq = (Ix, Iy, Iz, n) => n * Math.sqrt(3 * Math.max(0, (Ix - Iz) / Iy));

// ================= eclipse and the beta angle =================
// Fraction of a circular orbit spent in Earth's (cylindrical) shadow, for sun angle β above the orbit plane
export function eclipseFraction(h, beta) {
  const r = RE + h, bstar = Math.asin(RE / r);
  if (Math.abs(beta * D2R) >= bstar) return 0;
  return Math.acos(Math.sqrt(h * h + 2 * RE * h) / (r * Math.cos(beta * D2R))) / Math.PI;
}
export const orbitPeriod = h => 2 * Math.PI * Math.sqrt((RE + h) ** 3 / MU);
// sunlit? at orbit angle φ from the subsolar point (noon) for beta β
export function inShadow(h, beta, phi) {
  const r = RE + h, cb = Math.cos(beta * D2R), x = cb * Math.cos(phi);   // component along the sun line
  return x < 0 && r * Math.sqrt(Math.max(0, 1 - x * x)) < RE;
}
// sphere-to-Earth view factor at height h
export const viewFactorEarth = h => { const s = RE / (RE + h); return (1 - Math.sqrt(1 - s * s)) / 2; };

// ================= thermal balance =================
export const COATINGS = {
  white: { label: 'White paint', a: 0.20, e: 0.90 },
  osr: { label: 'Optical solar reflector (mirror)', a: 0.08, e: 0.80 },
  black: { label: 'Black paint', a: 0.95, e: 0.88 },
  cells: { label: 'Solar cells', a: 0.90, e: 0.85 },
  mli: { label: 'Aluminized Kapton (MLI outer layer)', a: 0.40, e: 0.63 },
  alu: { label: 'Polished aluminum', a: 0.15, e: 0.05 },
  gold: { label: 'Gold foil', a: 0.25, e: 0.03 },
};
export const THERMAL_CASES = {
  hot: { label: 'Hot case', S: 1414, albedo: 0.35, qIR: 258 },
  cold: { label: 'Cold case', S: 1322, albedo: 0.25, qIR: 218 },
  mean: { label: 'Average', S: SOLAR, albedo: 0.30, qIR: 237 },
};
// Single isothermal sphere of diameter D: m c dT/dt = α S A/4 (sunlit) + α S a F A cos(subsolar) + ε qIR F A + Q_int − ε σ A T⁴
export function thermal({ h, beta, D, alpha, eps, Qint = 0, m, c = 900, S = SOLAR, albedo = 0.3, qIR = 237, orbits = 6, T0 = 280, n = 720 }) {
  const A = Math.PI * D * D, Ax = A / 4, F = viewFactorEarth(h), P = orbitPeriod(h), dt = P / n;
  const C = m * c, cb = Math.cos(beta * D2R);
  const flux = phi => {
    const shade = inShadow(h, beta, phi), sub = cb * Math.cos(phi);
    const sun = shade ? 0 : alpha * S * Ax, alb = alpha * S * albedo * F * A * Math.max(0, sub), ir = eps * qIR * F * A;
    return { sun, alb, ir, shade };
  };
  let T = T0;
  const out = { t: [], T: [], sun: [], alb: [], ir: [], emit: [], shade: [] };
  for (let k = 0; k < orbits * n; k++) {
    const phi = 2 * Math.PI * (k % n) / n - Math.PI;    // start at midnight
    const q = flux(phi), qin = q.sun + q.alb + q.ir + Qint;
    // implicit step on the radiation term (linearized)
    const e4 = eps * SIGMA * A;
    T = (C / dt * T + qin + 3 * e4 * T ** 4) / (C / dt + 4 * e4 * T ** 3);
    if (k >= (orbits - 1) * n) { out.t.push((k - (orbits - 1) * n) * dt); out.T.push(T); out.sun.push(q.sun); out.alb.push(q.alb); out.ir.push(q.ir); out.emit.push(e4 * T ** 4); out.shade.push(q.shade); }
  }
  // orbit-average equilibrium temperature
  let avg = 0; for (let k = 0; k < n; k++) { const q = flux(2 * Math.PI * k / n - Math.PI); avg += (q.sun + q.alb + q.ir + Qint) / n; }
  const Teq = (avg / (eps * SIGMA * A)) ** 0.25;
  return { ...out, Tmax: Math.max(...out.T), Tmin: Math.min(...out.T), Teq, P, F, A, fe: eclipseFraction(h, beta), avgIn: avg, tau: C / (4 * eps * SIGMA * A * Teq ** 3) };
}
// Radiator area to reject Q at temperature T, given absorbed environmental flux q_env (W/m²) on its face
export const radiatorArea = (Q, T, eps, qEnv = 0) => Q / (eps * SIGMA * T ** 4 - qEnv);

// ================= power =================
export const CELLS = {
  si: { label: 'Silicon (14%)', eta: 0.14, deg: 0.0375, kgm2: 2.3 },
  gaas: { label: 'Single-junction GaAs (18%)', eta: 0.18, deg: 0.0275, kgm2: 2.7 },
  tj: { label: 'Triple-junction GaAs (29%)', eta: 0.29, deg: 0.005, kgm2: 2.8 },
};
export const BATTERIES = {
  liion: { label: 'Lithium-ion (150 Wh/kg)', Whkg: 150, eff: 0.95 },
  nih2: { label: 'Nickel–hydrogen (50 Wh/kg)', Whkg: 50, eff: 0.85 },
  nicd: { label: 'Nickel–cadmium (30 Wh/kg)', Whkg: 30, eff: 0.8 },
};
// SMAD sizing: the array must supply the day load and recharge for the eclipse load, through path efficiencies
// X_e (via the battery) and X_d (direct). P_sa = (P_e T_e/X_e + P_d T_d/X_d)/T_d.
export function powerBudget({ h, beta, Pd, Pe, cell, life, cosInc = 1, Id = 0.77, Xe = 0.6, Xd = 0.8, DoD, battery, nBat = 1, ppt = true, S = SOLAR }) {
  const C = CELLS[cell] || cell, B = BATTERIES[battery] || battery;
  const P = orbitPeriod(h), fe = eclipseFraction(h, beta), Te = fe * P, Td = P - Te;
  const xe = ppt ? Xe : 0.65, xd = ppt ? Xd : 0.85;
  const Psa = (Pe * Te / xe + Pd * Td / xd) / Td;
  const P0 = C.eta * S, Pbol = P0 * Id * cosInc, Ld = (1 - C.deg) ** life, Peol = Pbol * Ld;
  const area = Psa / Peol, arrayMass = area * C.kgm2;
  const cycles = life * 365.25 * 86400 / P * (fe > 0 ? 1 : 0);
  const Wh = Te > 0 ? Pe * Te / 3600 / (DoD * nBat * 0.9) : 0, batMass = Wh / B.Whkg;
  return { P, fe, Te, Td, Psa, P0, Pbol, Peol, Ld, area, arrayMass, Wh, batMass, cycles, BOL: area * Pbol, EOL: area * Peol };
}
// Allowed depth of discharge for a cycle count (typical lithium-ion trend; NiH2 similar at a lower level)
export function allowedDoD(cycles, battery = 'liion') {
  const k = battery === 'liion' ? 1 : battery === 'nih2' ? 0.9 : 0.7;
  if (cycles <= 1000) return 0.8 * k;
  return clamp(k * (0.8 - 0.35 * Math.log10(cycles / 1000)), 0.1, 0.8);
}
// State of charge over a few orbits: array (sized area) against the load, battery charging at its efficiency
export function powerSim({ h, beta, Pd, Pe, area, Peol, Wh, eff = 0.95, orbits = 3, n = 600, Xd = 0.8, Xe = 0.6 }) {
  const P = orbitPeriod(h), dt = P / n, cap = Wh * 3600;
  let E = cap, minSoc = 1;
  const out = { t: [], soc: [], arr: [], load: [], bat: [], shade: [] };
  for (let k = 0; k < orbits * n; k++) {
    const phi = 2 * Math.PI * (k % n) / n - Math.PI, sh = inShadow(h, beta, phi);
    const arr = sh ? 0 : area * Peol * Xd, load = sh ? Pe : Pd;
    let bat = 0;                                 // + charging, − discharging (W at the battery)
    if (sh) bat = -load / 0.9;                   // discharge through a 90%-efficient regulator, as in the sizing
    else { const spare = arr - load; bat = spare > 0 ? Math.min(spare * eff, (cap - E) / dt) : spare; }
    E = clamp(E + bat * dt, 0, cap);
    const soc = cap > 0 ? E / cap : 1;
    if (k >= n) minSoc = Math.min(minSoc, soc);
    out.t.push(k * dt); out.soc.push(soc); out.arr.push(arr); out.load.push(load); out.bat.push(bat); out.shade.push(sh);
  }
  return { ...out, minSoc, P };
}

// ================= link budget =================
export const BANDS = {
  uhf: { label: 'UHF 437 MHz', f: 437e6, atm: 0.3 },
  s: { label: 'S band 2.2 GHz', f: 2.25e9, atm: 0.3 },
  x: { label: 'X band 8.4 GHz', f: 8.4e9, atm: 0.5 },
  ku: { label: 'Ku band 12 GHz', f: 12e9, atm: 1.5 },
  ka: { label: 'Ka band 26 GHz', f: 26e9, atm: 4 },
};
export const CODES = {
  bpsk: { label: 'BPSK, uncoded', EbN0: 9.6, rate: 1 },
  conv: { label: 'BPSK, convolutional r = ½', EbN0: 4.4, rate: 0.5 },
  rs: { label: 'BPSK, concatenated RS + conv.', EbN0: 2.5, rate: 0.44 },
  turbo: { label: 'Turbo / LDPC r = ½', EbN0: 1.0, rate: 0.5 },
  qpsk8: { label: '8PSK, LDPC r = ¾', EbN0: 4.8, rate: 0.75 },
};
export const dishGain = (D, f, eta = 0.55) => eta * (Math.PI * D * f / C_LIGHT) ** 2;
export const beamwidth = (D, f) => 70 * C_LIGHT / (f * D); // degrees, half-power
export const fspl = (d, f) => (4 * Math.PI * d * f / C_LIGHT) ** 2;
// slant range from a ground station to a satellite at height h seen at elevation ε
export function slantRange(h, elev) {
  const r = RE + h, e = elev * D2R;
  return Math.sqrt(r * r - (RE * Math.cos(e)) ** 2) - RE * Math.sin(e);
}
export function linkBudget({ f, Pt, Gt, Gr, Tsys, Rb, d, EbN0req, lossTx = 1, lossRx = 1, lossPoint = 0.5, lossAtm = 0.3, lossPol = 0.2 }) {
  const PtdB = dB(Pt), GtdB = dB(Gt), GrdB = dB(Gr), Ls = dB(fspl(d, f));
  const EIRP = PtdB - lossTx + GtdB;
  const GT = GrdB - lossRx - dB(Tsys);
  const other = lossPoint + lossAtm + lossPol;
  const CN0 = EIRP - Ls - other + GT - K_BOLTZ_DB;
  const EbN0 = CN0 - dB(Rb);
  return { PtdB, GtdB, GrdB, EIRP, Ls, GT, other, CN0, EbN0, margin: EbN0 - EbN0req, maxRate: 10 ** ((CN0 - EbN0req - 3) / 10) };
}
// Pass geometry over a station: the satellite's central angle from the station shrinks to λ_min (set by the maximum
// elevation) and grows again; Earth rotation is ignored. Returns time, elevation, range for elevations above εmin.
export function passGeometry(h, maxElev, minElev = 5, n = 300) {
  const r = RE + h, rho = RE / r;
  const lamOf = e => { e *= D2R; return Math.PI / 2 - e - Math.asin(rho * Math.cos(e)); };
  const lmin = lamOf(maxElev), lmax = lamOf(minElev);
  if (lmin >= lmax) return { t: [], elev: [], range: [], duration: 0 };
  const w = 2 * Math.PI / orbitPeriod(h);
  const half = Math.acos(Math.cos(lmax) / Math.cos(lmin)) / w;
  const out = { t: [], elev: [], range: [] };
  for (let i = 0; i <= n; i++) {
    const t = -half + 2 * half * i / n, lam = Math.acos(clamp(Math.cos(lmin) * Math.cos(w * t), -1, 1));
    const el = Math.atan2(Math.cos(lam) - rho, Math.sin(lam)) / D2R;
    out.t.push(t + half); out.elev.push(el); out.range.push(slantRange(h, el));
  }
  return { ...out, duration: 2 * half };
}
export const LINK_PRESETS = [
  { id: 'cubesat', label: 'CubeSat UHF to an amateur station', kind: 'leo', h: 500e3, band: 'uhf', Pt: 1, Dt: 0, Gt: 1.6, Dr: 0, Gr: 10 ** 1.4, Tsys: 1000, Rb: 9600, code: 'bpsk', elev: 10 },
  { id: 'eo', label: 'Earth observation, X band to a 7 m dish', kind: 'leo', h: 700e3, band: 'x', Pt: 10, Dt: 0, Gt: 10 ** 0.6, Dr: 7.3, Tsys: 150, Rb: 300e6, code: 'qpsk8', elev: 10 },
  { id: 'geo', label: 'GEO broadcast, Ku band to a 60 cm dish', kind: 'fixed', d: 38000e3, band: 'ku', Pt: 120, Dt: 2.5, Dr: 0.6, Tsys: 150, Rb: 40e6, code: 'qpsk8' },
  { id: 'mro', label: 'Mars orbiter, X band to a 34 m DSN dish', kind: 'fixed', d: 1.5 * 1.496e11, band: 'x', Pt: 100, Dt: 3, Dr: 34, Tsys: 30, Rb: 1e6, code: 'turbo' },
  { id: 'voyager', label: 'Voyager 1 at 160 AU to a 70 m DSN dish', kind: 'fixed', d: 160 * 1.496e11, band: 'x', Pt: 23, Dt: 3.7, Dr: 70, Tsys: 20, Rb: 160, code: 'rs' },
];
