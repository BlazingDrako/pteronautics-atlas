// Launch and reentry (no DOM): a multistage ascent over a round rotating Earth with a gravity turn and closed-loop
// upper-stage guidance, the Δv lost to gravity, drag, steering and back pressure, planar entry with lift and
// bank, Allen–Eggers ballistic entry, Sutton–Graves and Tauber–Sutton stagnation heating, the entry corridor,
// a one-dimensional ablating heat shield, and parachute and retro-rocket descent to the ground.
// SI units throughout (m, s, kg, rad) unless a name says otherwise.
import { stdTP, geopotential, R_AIR, GAMMA } from './atmosphere.js';

export const G0 = 9.80665;
const D2R = Math.PI / 180, SIGMA = 5.670374e-8;
const clamp = (x, a, b) => Math.max(a, Math.min(b, x));

// ================= planets and atmospheres =================
// Sutton–Graves constant kSG (W/m² with ρ in kg/m³, Rn in m, V in m/s); entry interface height ei.
export const EARTH = { id: 'earth', label: 'Earth', mu: 3.986004418e14, R: 6378137, w: 7.2921159e-5, g0: 9.80665, ei: 122e3, kSG: 1.7415e-4 };
export const MARS = { id: 'mars', label: 'Mars', mu: 4.282837e13, R: 3396200, w: 7.088218e-5, g0: 3.711, ei: 125e3, kSG: 1.9027e-4, rho0: 0.020, H: 11100, p0: 636, a: 235 };
export const PLANETS = { earth: EARTH, mars: MARS };
const planetOf = p => (typeof p === 'string' ? PLANETS[p] : p) || EARTH;

// Exponential fit of the 1976 standard atmosphere to 1000 km (Vallado, Table 8-4): base height (km), ρ (kg/m³), H (km)
const VALLADO = [[0, 1.225, 7.249], [25, 3.899e-2, 6.349], [30, 1.774e-2, 6.682], [40, 3.972e-3, 7.554], [50, 1.057e-3, 8.382], [60, 3.206e-4, 7.714],
  [70, 8.770e-5, 6.549], [80, 1.905e-5, 5.799], [90, 3.396e-6, 5.382], [100, 5.297e-7, 5.877], [110, 9.661e-8, 7.263], [120, 2.438e-8, 9.473],
  [130, 8.484e-9, 12.636], [140, 3.845e-9, 16.149], [150, 2.070e-9, 22.523], [180, 5.464e-10, 29.740], [200, 2.789e-10, 37.105], [250, 7.248e-11, 45.546],
  [300, 2.418e-11, 53.628], [350, 9.518e-12, 53.298], [400, 3.725e-12, 58.515], [450, 1.585e-12, 60.828], [500, 6.967e-13, 63.822], [600, 1.454e-13, 71.835],
  [700, 3.614e-14, 88.667], [800, 1.170e-14, 124.64], [900, 5.245e-15, 181.05], [1000, 3.019e-15, 268.00]];
export function earthDensity(h) {
  const km = Math.max(0, h / 1000);
  let i = VALLADO.length - 1;
  while (i > 0 && VALLADO[i][0] > km) i--;
  const [h0, r0, H] = VALLADO[i];
  return r0 * Math.exp(-(km - h0) / H);
}
// density, pressure and speed of sound at height h. `model` 'std' uses the 1976 standard atmosphere below 86 km
// (and the exponential fit above); an object {rho0, H} is a pure exponential atmosphere (for checks).
export function air(h, planet = EARTH, model = 'std') {
  const P = planetOf(planet);
  if (model && typeof model === 'object') return { rho: model.rho0 * Math.exp(-h / model.H), p: 0, a: 300 };
  if (P.id === 'mars') { const f = Math.exp(-Math.max(0, h) / P.H); return { rho: P.rho0 * f, p: P.p0 * f, a: P.a }; }
  if (h < 86000) { const s = stdTP(geopotential(Math.max(0, h))); return { rho: s.p / (R_AIR * s.T), p: s.p, a: Math.sqrt(GAMMA * R_AIR * s.T) }; }
  return { rho: earthDensity(h), p: 0, a: 280 };
}

// ================= ascent =================
// Drag coefficient of a slender launcher against Mach (typical shape: transonic rise, supersonic fall-off)
const CD_LV = [[0, 0.30], [0.6, 0.30], [0.9, 0.40], [1.05, 0.55], [1.25, 0.55], [1.6, 0.46], [2.5, 0.36], [4, 0.28], [10, 0.24]];
export function launcherCd(M) {
  if (M <= CD_LV[0][0]) return CD_LV[0][1];
  for (let i = 1; i < CD_LV.length; i++) if (M <= CD_LV[i][0]) { const [m0, c0] = CD_LV[i - 1], [m1, c1] = CD_LV[i]; return c0 + (c1 - c0) * (M - m0) / (m1 - m0); }
  return CD_LV[CD_LV.length - 1][1];
}

// Vehicles: approximate public figures. F is vacuum thrust; Isp vacuum, IspSL at sea level (same mass flow).
export const VEHICLES = [
  { id: 'f9', label: 'Falcon 9 (expendable)', d: 3.66, fairing: 1900, mPL: 15000, kick: 7.6, qLimit: 32,
    stages: [{ name: 'First stage (9 Merlin 1D)', mp: 395700, ms: 25600, F: 8227e3, Isp: 311, IspSL: 282 },
      { name: 'Second stage (Merlin Vacuum)', mp: 92670, ms: 3900, F: 981e3, Isp: 348, IspSL: 348 }] },
  { id: 'atlas', label: 'Atlas V 401', d: 3.81, fairing: 2100, mPL: 8000, kick: 1.85, qLimit: 0,
    stages: [{ name: 'Common Core Booster (RD-180)', mp: 284089, ms: 21054, F: 4152e3, Isp: 338, IspSL: 311 },
      { name: 'Centaur (RL10)', mp: 20830, ms: 2316, F: 99.2e3, Isp: 450.5, IspSL: 450.5 }] },
  { id: 'saturn', label: 'Saturn V (to low Earth orbit)', d: 10.1, fairing: 4200, mPL: 120000, kick: 3.15, qLimit: 0,
    stages: [{ name: 'S-IC (5 F-1)', mp: 2077000, ms: 137000, F: 38850e3, Isp: 304, IspSL: 263 },
      { name: 'S-II (5 J-2)', mp: 444000, ms: 36000, F: 5165e3, Isp: 421, IspSL: 421 },
      { name: 'S-IVB (J-2)', mp: 109000, ms: 13300, F: 1033e3, Isp: 421, IspSL: 421 }] },
  { id: 'electron', label: 'Electron (small launcher)', d: 1.2, fairing: 50, mPL: 250, kick: 18.5, qLimit: 0,
    stages: [{ name: 'First stage (9 Rutherford)', mp: 9250, ms: 950, F: 234e3, Isp: 311, IspSL: 289 },
      { name: 'Second stage (Rutherford Vacuum)', mp: 2050, ms: 250, F: 25.8e3, Isp: 343, IspSL: 343 }] },
];
export const SITES = [
  { id: 'cape', label: 'Cape Canaveral, 28.5° N', lat: 28.5 },
  { id: 'baikonur', label: 'Baikonur, 45.9° N', lat: 45.9 },
  { id: 'kourou', label: 'Kourou, 5.2° N', lat: 5.2 },
  { id: 'vandenberg', label: 'Vandenberg, 34.7° N', lat: 34.7 },
  { id: 'mahia', label: 'Mahia, 39.3° S', lat: -39.3 },
];

// Launch azimuth for an orbit of inclination inc from latitude lat (both rad), and the part of the ground's speed
// that lies in the orbit plane. Unreachable when |inc| < |lat|: the azimuth is then due east and the plane tilts.
export function launchAzimuth(lat, inc, P = EARTH) {
  const sinAz = Math.cos(inc) / Math.cos(lat);
  const reachable = Math.abs(sinAz) <= 1 + 1e-12;
  const az = Math.asin(clamp(sinAz, -1, 1)), vSite = P.w * P.R * Math.cos(lat);
  return { az, reachable, vSite, vrot: vSite * Math.sin(az) };
}

// Orbit from a planar state: semi-major axis, eccentricity, periapsis and apoapsis heights
export function orbitOf(x, y, vx, vy, P = EARTH) {
  const r = Math.hypot(x, y), v2 = vx * vx + vy * vy, en = v2 / 2 - P.mu / r;
  const hz = x * vy - y * vx, a = -P.mu / (2 * en);
  const e = Math.sqrt(Math.max(0, 1 + 2 * en * hz * hz / (P.mu * P.mu)));
  const rp = hz * hz / P.mu / (1 + e), ra = a > 0 ? a * (1 + e) : Infinity;
  return { a, e, hp: rp - P.R, ha: ra - P.R, energy: en };
}

// Simulate an ascent. Phases: vertical rise, a pitch kick, a zero-lift gravity turn through the first stage, then
// closed-loop guidance on the upper stages that steers the vertical acceleration to arrive at the target radius
// with zero climb rate, cutting off when the orbit's energy reaches the target circular orbit.
// The Δv accounting is done relative to the rotating atmosphere, where it closes exactly:
//   |v_rel| at cutoff = ideal (vacuum) Δv − back-pressure − steering − drag − gravity losses,
// and the inertial speed in orbit is that plus what Earth's rotation contributes.
export function ascent(o) {
  const P = EARTH, mu = P.mu, R = P.R;
  const stages = o.stages, nS = stages.length;
  const A = Math.PI * o.d * o.d / 4, rt = R + o.hTarget, vcT = Math.sqrt(mu / rt);
  // high orbits: burn into a transfer ellipse from 200 km, coast to apogee, then circularize
  const r1 = R + Math.min(o.hTarget, o.hTarget > 300e3 ? 200e3 : o.hTarget), twoBurn = r1 < rt - 1;
  const a1 = (r1 + rt) / 2, v1 = Math.sqrt(mu * (2 / r1 - 1 / a1));
  const kick = (o.kick ?? 3) * D2R, kickV = o.kickV ?? 50, kickDur = o.kickDur ?? 10, coast = o.coast ?? 4;
  const fairingAlt = o.fairingAlt ?? 110e3, qLim = (o.qLimit || 0) * 1000, gLim = o.gLimit || 0, minThr = o.minThrottle ?? 0.55;
  const dt0 = o.dt ?? 0.25, tMax = o.tMax ?? 9000;
  const az = launchAzimuth((o.lat ?? 28.5) * D2R, (o.inc ?? 28.5) * D2R, P);
  const wp = az.vrot / R;                       // in-plane rotation rate of the atmosphere
  const pSL = 101325;
  const eng = stages.map(s => { const FSL = s.F * (s.IspSL ?? s.Isp) / s.Isp; return { Ae: (s.F - FSL) / pSL, mdot: s.F / (s.Isp * G0), c: s.Isp * G0 }; });
  // state: x, y, vx, vy (inertial, planet center at the origin, launch site at (0, R)), then loss integrals
  let S = [0, R, az.vrot, 0, 0, 0, 0, 0, 0];   // ..., ideal, pressure, steering, drag, gravity
  let t = 0, si = 0, mpRem = stages[0].mp, fairingOn = o.fairing > 0, phase = 'vertical', tKick = 0, coastUntil = 0, burning = true;
  let beta = null, done = false, status = 'running', dropped = 0, engineOff = false, tCut = 0;
  const events = [{ t: 0, label: 'Liftoff', h: 0 }];
  const structAbove = k => { let m = 0; for (let j = k + 1; j < nS; j++) m += stages[j].mp + stages[j].ms; return m; };
  const mass = () => o.mPL + (fairingOn ? o.fairing : 0) + (si < nS ? mpRem + stages[si].ms + structAbove(si) : 0);
  const rec = { t: [], h: [], s: [], v: [], vrel: [], q: [], mach: [], acc: [], m: [], stage: [], pitch: [], gamma: [], thr: [] };
  let qmax = 0, tq = 0, hq = 0, gmax = 0, mach1 = false;

  // acceleration and loss integrands at a state, with the control (direction u, throttle) held over the step
  const deriv = (X, m, ctl) => {
    const [x, y, vx, vy] = X, r = Math.hypot(x, y), rx = x / r, ry = y / r, ex = ry, ey = -rx;
    const h = r - R, at = air(h, P);
    const ux0 = vx - wp * r * ex, uy0 = vy - wp * r * ey, V = Math.hypot(ux0, uy0);
    const vh = V > 1e-6 ? [ux0 / V, uy0 / V] : [rx, ry];
    const cd = launcherCd(V / at.a), Dm = 0.5 * at.rho * V * V * cd * A / m;
    const gx = -mu * rx / (r * r), gy = -mu * ry / (r * r);
    let Fm = 0, FvacM = 0, ux = 0, uy = 0;
    if (ctl.on) {
      let ang = ctl.ang;                                   // thrust angle from the local vertical (towards downrange)
      if (ctl.follow) { const va = Math.atan2(vh[0] * ex + vh[1] * ey, vh[0] * rx + vh[1] * ry); ang = Math.max(ctl.ang, va); }
      ux = Math.cos(ang) * rx + Math.sin(ang) * ex; uy = Math.cos(ang) * ry + Math.sin(ang) * ey;
      const e = eng[si]; FvacM = ctl.thr * stages[si].F / m; Fm = Math.max(0, FvacM - ctl.thr * at.p * e.Ae / m);
    }
    const ax = gx - Dm * vh[0] + Fm * ux, ay = gy - Dm * vh[1] + Fm * uy;
    const udotv = ux * vh[0] + uy * vh[1];
    const gEff = (mu / (r * r) - wp * wp * r) * (vh[0] * rx + vh[1] * ry);
    return { d: [vx, vy, ax, ay, FvacM, FvacM - Fm, Fm * (1 - udotv), Dm, gEff], h, V, at, Dm, Fm, ux, uy, ex, ey, rx, ry, r, cd };
  };
  const rk4 = (X, m0, mdot, ctl, h) => {
    const add = (A0, k, f) => A0.map((v, i) => v + f * k[i]);
    const k1 = deriv(X, m0, ctl).d, k2 = deriv(add(X, k1, h / 2), m0 - mdot * h / 2, ctl).d;
    const k3 = deriv(add(X, k2, h / 2), m0 - mdot * h / 2, ctl).d, k4 = deriv(add(X, k3, h), m0 - mdot * h, ctl).d;
    return X.map((v, i) => v + h / 6 * (k1[i] + 2 * k2[i] + 2 * k3[i] + k4[i]));
  };
  // time to go for the guidance: the Δv still needed, spent through the remaining stages at full thrust
  const timeToGo = (m, vgo) => {
    let T = 0, mm = m;
    for (let k = si; k < nS; k++) {
      const e = eng[k], mpk = k === si ? mpRem : stages[k].mp, dvk = e.c * Math.log(mm / (mm - mpk));
      if (vgo <= dvk) return T + mm / e.mdot * (1 - Math.exp(-vgo / e.c));
      T += mpk / e.mdot + (k < nS - 1 ? coast : 0); vgo -= dvk; mm -= mpk + stages[k].ms;
    }
    return T + vgo / 10;
  };

  for (let iter = 0; iter < 200000 && !done; iter++) {
    const m = mass(), D0 = deriv(S, m, { on: false });
    const { h, V, at, rx, ry, ex, ey, r } = D0;
    const [x, y, vx, vy] = S;
    // phase logic
    if (phase === 'vertical' && V >= kickV) { phase = 'kick'; tKick = t; events.push({ t, label: 'Pitch kick', h }); }
    if (phase === 'kick' && t - tKick >= kickDur) phase = 'turn';
    if (burning && si >= 1 && (phase === 'vertical' || phase === 'kick' || phase === 'turn')) phase = 'guided';
    if (phase === 'coastApo' && t > tCut + 60 && vx * rx + vy * ry <= 0) { phase = 'circ'; engineOff = false; burning = true; events.push({ t, label: 'Circularization burn', h }); }
    if ((phase === 'vertical' || phase === 'kick' || phase === 'turn') && nS === 1 && h > 50e3 && D0.Dm < 0.05) phase = 'guided';
    const q = 0.5 * at.rho * V * V;
    if (fairingOn && h > fairingAlt) { fairingOn = false; events.push({ t, label: 'Fairing jettison', h }); }
    if (!mach1 && V / at.a >= 1) { mach1 = true; events.push({ t, label: 'Mach 1', h }); }
    // control
    let ctl = { on: false, ang: 0, follow: false, thr: 0 };
    if (burning) {
      let thr = 1;
      if (qLim > 0 && si === 0 && q > qLim * 0.9) thr = clamp(1 - 4 * (q - qLim * 0.9) / qLim, minThr, 1);
      if (gLim > 0) thr = Math.min(thr, Math.max(minThr, gLim * G0 * m / stages[si].F));
      if (phase === 'vertical') ctl = { on: true, ang: 0, thr };
      else if (phase === 'kick') ctl = { on: true, ang: kick * Math.min(1, (t - tKick) / kickDur), thr };
      else if (phase === 'turn') ctl = { on: true, ang: kick, follow: true, thr };
      else if (phase === 'circ') ctl = { on: true, ang: Math.atan2(vx * ex + vy * ey, vx * rx + vy * ry), thr };
      else {
        const vr = vx * rx + vy * ry, vt = vx * ex + vy * ey;
        const vgo = Math.hypot(v1 - vt, vr), T = timeToGo(m, vgo);
        const aCmd = T > 8 ? (6 * (r1 - r) - 4 * vr * T) / (T * T) : null;
        const FmNow = thr * stages[si].F / m;
        if (aCmd !== null || beta === null) { const need = (aCmd ?? 0) + mu / (r * r) - vt * vt / r; beta = Math.asin(clamp(need / FmNow, -0.6, 0.95)); }
        ctl = { on: true, ang: Math.PI / 2 - beta, thr };
      }
    } else if (!engineOff && t >= coastUntil && si < nS) { burning = true; events.push({ t, label: `${stages[si].name.split(' (')[0]} ignition`, h }); continue; }
    // record
    const Dc = deriv(S, m, ctl);
    rec.t.push(t); rec.h.push(h); rec.s.push(R * Math.atan2(x, y)); rec.v.push(Math.hypot(vx, vy)); rec.vrel.push(V); rec.q.push(q); rec.mach.push(V / at.a);
    const sx = Dc.d[2] + (mu * rx / (r * r)), sy = Dc.d[3] + (mu * ry / (r * r));
    const acc = Math.hypot(sx, sy) / G0; rec.acc.push(acc); rec.m.push(m); rec.stage.push(burning ? si : -1);
    const pitch = ctl.on ? Math.atan2(Dc.ux * rx + Dc.uy * ry, Dc.ux * ex + Dc.uy * ey) : NaN; rec.pitch.push(pitch / D2R);
    const vh = V > 1e-6 ? (((vx - wp * r * ex) * rx + (vy - wp * r * ey) * ry) / V) : 1; rec.gamma.push(Math.asin(clamp(vh, -1, 1)) / D2R);
    rec.thr.push(ctl.on ? ctl.thr : 0);
    if (q > qmax) { qmax = q; tq = t; hq = h; }
    if (acc > gmax) gmax = acc;
    if (t > 5 && h < -1) { status = 'crash'; break; }
    if (t > tMax) { status = 'timeout'; break; }
    // step
    const mdot = burning ? ctl.thr * eng[si].mdot : 0;
    let dt = dt0;
    if (burning && mdot * dt > mpRem) dt = mpRem / mdot;
    if (!burning) dt = engineOff ? 2 : Math.min(dt0, Math.max(1e-3, coastUntil - t));
    let Sn = rk4(S, m, mdot, ctl, dt);
    // cutoff on reaching the target orbit's energy (interpolated within the step)
    if (burning && (phase === 'guided' || phase === 'circ')) {
      const en = (X) => (X[2] * X[2] + X[3] * X[3]) / 2 - mu / Math.hypot(X[0], X[1]);
      const eT = -mu / (2 * (phase === 'guided' ? a1 : rt)), e0 = en(S), e1 = en(Sn);
      if (e1 >= eT) {
        const f = clamp((eT - e0) / (e1 - e0), 0, 1);
        Sn = rk4(S, m, mdot, ctl, dt * f); dt *= f;
        mpRem -= mdot * dt; t += dt; S = Sn;
        if (phase === 'guided' && twoBurn) { phase = 'coastApo'; engineOff = true; burning = false; tCut = t; events.push({ t, label: 'Engine cutoff: coast to apogee', h: Math.hypot(S[0], S[1]) - R }); continue; }
        events.push({ t, label: 'Orbit insertion (engine cutoff)', h: Math.hypot(S[0], S[1]) - R });
        status = 'orbit'; done = true; break;
      }
    }
    S = Sn; t += dt;
    if (burning) {
      mpRem -= mdot * dt;
      if (mpRem <= 1e-6) {
        const hh = Math.hypot(S[0], S[1]) - R;
        events.push({ t, label: `${stages[si].name.split(' (')[0]} burnout`, h: hh });
        dropped += stages[si].ms; si++; burning = false;
        if (si >= nS) { status = 'short'; done = true; break; }
        mpRem = stages[si].mp; coastUntil = t + coast;
        events.push({ t, label: 'Stage separation', h: hh });
      }
    }
  }
  // final state
  const [x, y, vx, vy, Lvac, Lp, Ls, Ld, Lg] = S;
  const r = Math.hypot(x, y), orb = orbitOf(x, y, vx, vy, P);
  const ex = y / r, ey = -x / r, vrelF = Math.hypot(vx - wp * r * ex, vy - wp * r * ey), vin = Math.hypot(vx, vy);
  rec.t.push(t); rec.h.push(r - R); rec.s.push(R * Math.atan2(x, y)); rec.v.push(vin); rec.vrel.push(vrelF); rec.q.push(0.5 * air(r - R, P).rho * vrelF ** 2);
  rec.mach.push(vrelF / air(r - R, P).a); rec.acc.push(rec.acc[rec.acc.length - 1] || 0); rec.m.push(mass()); rec.stage.push(rec.stage[rec.stage.length - 1]);
  rec.pitch.push(rec.pitch[rec.pitch.length - 1]); rec.gamma.push(rec.gamma[rec.gamma.length - 1]); rec.thr.push(0);
  if (status === 'short' && orb.hp > 120e3) status = 'low';
  events.push({ t: tq, label: `Max-Q (${(qmax / 1000).toFixed(1)} kPa)`, h: hq });
  events.sort((a, b) => a.t - b.t);
  const sLeft = si < nS ? si : nS - 1, e = eng[sLeft];
  const mNow = mass(), propLeft = si < nS ? mpRem : 0;
  const dvLeft = si < nS && propLeft > 0 ? e.c * Math.log(mNow / (mNow - propLeft)) : 0;
  return {
    ...rec, events, status, orbit: orb, t: rec.t, tEnd: t, qmax, tq, hq, gmax, az, vf: vin, vrelF,
    twoBurn, losses: { ideal: Lvac, pressure: Lp, steering: Ls, drag: Ld, gravity: Lg, rotation: vin - vrelF },
    closure: vrelF - (Lvac - Lp - Ls - Ld - Lg), propLeft, dvLeft, stageAtEnd: si, vcT,
    dvVacTotal: stages.reduce((a, s, k) => a + eng[k].c * Math.log((o.mPL + (o.fairing || 0) * (k === 0 ? 1 : 0) + s.mp + s.ms + structAbove(k)) / (o.mPL + (o.fairing || 0) * (k === 0 ? 1 : 0) + s.ms + structAbove(k))), 0),
  };
}
const reachedOrbit = (res, o) => res.status === 'orbit' && res.orbit.hp > o.hTarget - 25e3;

// Largest payload that still reaches the target orbit (bisection on the full simulation)
export function maxPayload(o) {
  const ok = m => reachedOrbit(ascent({ ...o, mPL: m, dt: 0.5 }), o);
  if (!ok(0)) return 0;
  let lo = 0, hi = Math.max(100, o.mPL || 1000);
  while (ok(hi) && hi < 5e6) { lo = hi; hi *= 2; }
  for (let i = 0; i < 22 && hi - lo > Math.max(1, lo * 2e-4); i++) { const mid = (lo + hi) / 2; if (ok(mid)) lo = mid; else hi = mid; }
  return lo;
}
// Pitch kick that leaves the most Δv in the tanks at orbit insertion (or the smallest shortfall)
export function bestKick(o) {
  const score = k => {
    const r = ascent({ ...o, kick: k, dt: 0.5 });
    if (reachedOrbit(r, o)) return r.dvLeft;
    const en = r.orbit.energy, eT = -EARTH.mu / (2 * (EARTH.R + o.hTarget));
    return -1000 - Math.max(0, eT - en) / Math.max(1000, r.vf) - (r.status === 'crash' ? 5000 : 0);
  };
  let best = 0.5, bs = -Infinity;
  for (let k = 0.5; k <= 25; k += 0.5) { const s = score(k); if (s > bs) { bs = s; best = k; } }
  let a = Math.max(0.1, best - 0.5), b = best + 0.5;
  const gr = (Math.sqrt(5) - 1) / 2;
  let c = b - gr * (b - a), d = a + gr * (b - a), fc = score(c), fd = score(d);
  for (let i = 0; i < 14; i++) {
    if (fc > fd) { b = d; d = c; fd = fc; c = b - gr * (b - a); fc = score(c); }
    else { a = c; c = d; fc = fd; d = a + gr * (b - a); fd = score(d); }
  }
  const k = (a + b) / 2;
  return score(k) >= bs ? k : best;
}

// ================= reentry =================
// Entry vehicles: mass m (kg), ballistic coefficient β = m/(Cd A) (kg/m²), hypersonic L/D, bank σ (deg), nose radius
// Rn (m), and a typical entry: speed V (m/s) and flight-path angle γ (deg) at the entry interface.
export const ENTRY_VEHICLES = [
  { id: 'apollo', label: 'Apollo command module (lunar return)', planet: 'earth', m: 5560, beta: 360, LD: 0.30, bank: 45, Rn: 4.69, V: 11000, gamma: -6.5, d: 3.9 },
  { id: 'orion', label: 'Orion (lunar return)', planet: 'earth', m: 9300, beta: 370, LD: 0.27, bank: 65, Rn: 6.04, V: 11000, gamma: -6.2, d: 5.0 },
  { id: 'soyuz', label: 'Soyuz descent module (from the ISS)', planet: 'earth', m: 2900, beta: 340, LD: 0.25, bank: 60, Rn: 2.24, V: 7600, gamma: -1.35, d: 2.2 },
  { id: 'shuttle', label: 'Space Shuttle orbiter', planet: 'earth', m: 90000, beta: 430, LD: 1.0, bank: 45, Rn: 1.0, V: 7800, gamma: -1.2, d: 0 },
  { id: 'stardust', label: 'Stardust sample capsule', planet: 'earth', m: 46, beta: 60, LD: 0, bank: 0, Rn: 0.23, V: 12900, gamma: -8.2, d: 0.81 },
  { id: 'rv', label: 'Ballistic missile warhead (slender cone)', planet: 'earth', m: 400, beta: 12000, LD: 0, bank: 0, Rn: 0.03, V: 7000, gamma: -25, d: 0.55 },
  { id: 'msl', label: 'Curiosity (Mars Science Laboratory)', planet: 'mars', m: 3300, beta: 135, LD: 0.24, bank: 60, Rn: 1.125, V: 5900, gamma: -15.5, d: 4.5 },
  { id: 'pathfinder', label: 'Mars Pathfinder (ballistic)', planet: 'mars', m: 585, beta: 63, LD: 0, bank: 0, Rn: 0.66, V: 7480, gamma: -14.06, d: 2.65 },
];

// Stagnation-point heating. Convective: Sutton–Graves q = k √(ρ/Rn) V³. Radiative (Earth, above 9 km/s):
// Tauber–Sutton q = C Rn^a ρ^b f(V), C = 4.736e4, b = 1.22, in W/cm².
const TS_V = [9.0, 9.25, 9.5, 9.75, 10, 10.25, 10.5, 10.75, 11, 11.5, 12, 12.5, 13, 13.5, 14, 14.5, 15, 15.5, 16];
const TS_F = [1.5, 4.3, 9.7, 19.5, 35, 55, 81, 115, 151, 238, 359, 495, 660, 850, 1065, 1313, 1550, 1780, 2040];
export const suttonGraves = (rho, V, Rn, P = EARTH) => planetOf(P).kSG * Math.sqrt(rho / Rn) * V ** 3;
export function tauberSutton(rho, V, Rn) {
  const vk = V / 1000;
  if (vk < TS_V[0] || rho <= 0) return 0;
  let f;
  if (vk >= TS_V[TS_V.length - 1]) f = TS_F[TS_F.length - 1];
  else { let i = 1; while (TS_V[i] < vk) i++; f = TS_F[i - 1] + (TS_F[i] - TS_F[i - 1]) * (vk - TS_V[i - 1]) / (TS_V[i] - TS_V[i - 1]); }
  const aMax = Rn <= 1 ? 1 : Rn <= 2 ? 0.6 : 0.5;
  const a = Math.min(aMax, 1.072e6 * V ** -1.88 * rho ** -0.325);
  return 4.736e4 * Rn ** a * rho ** 1.22 * f * 1e4; // W/m²
}

// Planar entry over a spherical, non-rotating planet:
//   dV/dt = −D/m − g sin γ,   dγ/dt = (L/m) cos σ / V − (g/V − V/r) cos γ,   dh/dt = V sin γ,   ds/dt = V cos γ R/r
// Options: straight (no gravity and no path curvature, as Allen–Eggers assume), atm (an exponential {rho0, H}).
export function entry(o) {
  const P = planetOf(o.planet), R = P.R, mu = P.mu;
  const beta = o.beta, LD = o.LD || 0, cb = Math.cos((o.bank || 0) * D2R), Rn = o.Rn || 1;
  const h0 = o.h0 ?? P.ei, straight = !!o.straight, model = o.atm || 'std', rad = o.radiative !== false && P.id === 'earth';
  const vEnd = o.vEnd ?? (P.id === 'mars' ? 450 : 250), tMax = o.tMax ?? 4000;
  let X = [o.V, (o.gamma) * D2R, h0, 0, 0];     // V, γ, h, s, heat load
  const f = (Y) => {
    const [V, g, h] = Y, r = R + h, a = air(h, P, model), Dm = 0.5 * a.rho * V * V / beta, Lm = LD * Dm;
    const gr = straight ? 0 : mu / (r * r);
    const qc = suttonGraves(a.rho, V, Rn, P), qr = rad ? tauberSutton(a.rho, V, Rn) : 0;
    const dg = straight ? 0 : (Lm * cb) / Math.max(V, 1) - (gr / Math.max(V, 1) - V / r) * Math.cos(g);
    return { d: [-Dm - gr * Math.sin(g), dg, V * Math.sin(g), V * Math.cos(g) * R / r, qc + qr], Dm, Lm, qc, qr, rho: a.rho, a: a.a };
  };
  const out = { t: [], h: [], V: [], gamma: [], s: [], n: [], qc: [], qr: [], qd: [], Q: [], mach: [] };
  let t = 0, status = 'running', pk = { n: 0, tn: 0, hn: 0, Vn: 0, q: 0, tq: 0, hq: 0, Vq: 0, qd: 0 }, minH = h0, entered = false;
  const push = (F) => {
    out.t.push(t); out.h.push(X[2]); out.V.push(X[0]); out.gamma.push(X[1] / D2R); out.s.push(X[3]); out.Q.push(X[4]);
    const n = Math.hypot(F.Dm, F.Lm) / G0, q = F.qc + F.qr, qd = 0.5 * F.rho * X[0] * X[0];
    out.n.push(n); out.qc.push(F.qc); out.qr.push(F.qr); out.qd.push(qd); out.mach.push(X[0] / F.a);
    if (n > pk.n) Object.assign(pk, { n, tn: t, hn: X[2], Vn: X[0] });
    if (q > pk.q) Object.assign(pk, { q, tq: t, hq: X[2], Vq: X[0] });
    if (qd > pk.qd) pk.qd = qd;
  };
  for (let i = 0; i < 400000; i++) {
    const F = f(X);
    push(F);
    if (X[2] <= 0) { status = 'impact'; break; }
    if (X[0] <= vEnd) { status = 'landed'; break; }
    if (X[2] < h0 - 5e3) entered = true;
    if (X[2] > h0 + 1 && X[1] > 0) { status = 'skip'; break; }
    if (t > tMax) { status = 'timeout'; break; }
    minH = Math.min(minH, X[2]);
    const acc = F.Dm * Math.max(1, Math.abs(LD));
    let dt = o.dt ?? (acc < 0.3 ? 2 : acc < 5 ? 0.5 : 0.2);
    // land exactly on the ground
    if (X[2] + F.d[2] * dt < 0 && F.d[2] < 0) dt = Math.max(1e-3, -X[2] / F.d[2]);
    const add = (A, k, s) => A.map((v, j) => v + s * k[j]);
    const k1 = F.d, k2 = f(add(X, k1, dt / 2)).d, k3 = f(add(X, k2, dt / 2)).d, k4 = f(add(X, k3, dt)).d;
    X = X.map((v, j) => v + dt / 6 * (k1[j] + 2 * k2[j] + 2 * k3[j] + k4[j]));
    t += dt;
  }
  return { ...out, status, peak: pk, Q: out.Q, heatLoad: X[4], range: X[3], duration: t, final: { V: X[0], h: X[2], gamma: X[1] / D2R }, minH, entered, planet: P };
}

// Allen–Eggers ballistic entry (exponential atmosphere, straight path, no gravity): speed against height and the
// peaks of deceleration and Sutton–Graves heating.
export function allenEggers({ V, gamma, beta, rho0 = 1.225, H = 7200, Rn = 1, k = EARTH.kSG, g0 = G0 }) {
  const s = Math.abs(Math.sin(gamma * D2R));
  return {
    V: hh => V * Math.exp(-rho0 * H * Math.exp(-hh / H) / (2 * beta * s)),
    nMax: V * V * s / (2 * Math.E * H * g0), hn: H * Math.log(rho0 * H / (beta * s)), Vn: V / Math.sqrt(Math.E),
    qMax: k * Math.sqrt(beta * s / (3 * H * Rn)) * V ** 3 * Math.exp(-0.5), hq: H * Math.log(3 * rho0 * H / (beta * s)), Vq: V * Math.exp(-1 / 6),
  };
}

// Entry corridor: sweep the entry angle; the shallow edge is where the vehicle stops skipping out (or is captured
// within the time limit), the steep edge where peak deceleration or heating reaches its limit.
export function corridor(o) {
  const run = g => entry({ ...o, gamma: g });
  const lo = o.gMin ?? -0.3, hi = o.gMax ?? -20, n = o.n ?? 40;
  const captured = r => r.status === 'landed' || r.status === 'impact';
  const safe = r => r.peak.n <= o.nLimit && r.peak.q <= o.qLimit * 1e4;
  const samples = [];
  for (let i = 0; i < n; i++) {
    const g = lo + (hi - lo) * i / (n - 1), r = run(g);
    samples.push({ gamma: g, n: r.peak.n, q: r.peak.q, Q: r.heatLoad, status: r.status, captured: captured(r), safe: safe(r), range: r.range, duration: r.duration });
  }
  const edge = (test, from = 1) => {
    // first sample index where test flips, then bisection between neighbours
    for (let i = Math.max(1, from); i < samples.length; i++) {
      const a = samples[i - 1], b = samples[i];
      if (test(a) !== test(b)) {
        let ga = a.gamma, gb = b.gamma; const ta = test(a);
        for (let k = 0; k < 24; k++) { const gm = (ga + gb) / 2, r = run(gm), s = { captured: captured(r), safe: safe(r), n: r.peak.n, q: r.peak.q }; if (test(s) === ta) ga = gm; else gb = gm; }
        return (ga + gb) / 2;
      }
    }
    return null;
  };
  const over = samples[0].captured ? lo : edge(s => s.captured);
  const first = Math.max(1, samples.findIndex(s => s.captured));
  const under = samples[samples.length - 1].safe ? null : edge(s => s.safe, first);
  let limitedBy = null;
  if (under !== null) { const r = run(under - 0.01); limitedBy = r.peak.n / o.nLimit >= r.peak.q / (o.qLimit * 1e4) ? 'g' : 'heat'; }
  return { samples, over, under, width: over !== null && under !== null ? Math.abs(under - over) : null, limitedBy };
}

// ================= heat shield =================
// Representative thermal-protection materials: density, conductivity, specific heat, ablation (surface) temperature,
// effective heat of ablation, emissivity. Real ablators char and pyrolyze; this lumps that into H_eff.
export const TPS = {
  pica: { label: 'PICA (Stardust, Curiosity, Dragon)', rho: 270, k: 0.25, cp: 1600, Tabl: 1800, Heff: 30e6, eps: 0.9 },
  avcoat: { label: 'AVCOAT (Apollo, Orion)', rho: 513, k: 0.35, cp: 1600, Tabl: 1700, Heff: 25e6, eps: 0.9 },
  sla: { label: 'SLA-561V (Viking, Pathfinder)', rho: 264, k: 0.07, cp: 1200, Tabl: 1500, Heff: 15e6, eps: 0.85 },
  cp: { label: 'Carbon phenolic (Galileo, warheads)', rho: 1450, k: 1.2, cp: 1300, Tabl: 2800, Heff: 40e6, eps: 0.9 },
  tile: { label: 'LI-900 silica tile (Shuttle, reusable)', rho: 144, k: 0.06, cp: 1000, Tmax: 1533, eps: 0.85, reusable: true },
};
export const STRUCTURES = {
  al: { label: 'Aluminum, 3 mm', C: 2700 * 900 * 0.003, Tlim: 450 },
  cfrp: { label: 'Carbon/epoxy honeycomb sandwich', C: 1600 * 1100 * 0.002, Tlim: 450 },
  ti: { label: 'Titanium, 2 mm', C: 4430 * 560 * 0.002, Tlim: 700 },
};

// One-dimensional heat shield: implicit conduction through the shield onto a lumped structure (insulated behind),
// surface heated by the entry's q(t), reradiating, and receding when the surface reaches the ablation temperature.
// After the entry the structure keeps soaking up heat for `soak` seconds while the surface radiates.
export function heatShield({ q, tq, L0, mat, structure, soak = 900, T0 = 290, N = 40, dt = 0.25, Tamb = 280, hConv = 8 }) {
  const M = typeof mat === 'string' ? TPS[mat] : mat, Sc = typeof structure === 'string' ? STRUCTURES[structure] : structure;
  const tEnd = tq[tq.length - 1] + soak;
  let L = L0, T = new Array(N + 1).fill(T0), recession = 0, t = 0, burn = false, j = 0;
  const qAt = tt => { if (tt > tq[tq.length - 1]) return 0; while (j < tq.length - 2 && tq[j + 1] < tt) j++; const u = (tt - tq[j]) / Math.max(1e-9, tq[j + 1] - tq[j]); return q[j] + (q[j + 1] - q[j]) * clamp(u, 0, 1); };
  const out = { t: [], Ts: [], Tb: [], q: [], L: [], prof: [] };
  let TsMax = T0, TbMax = T0, tTb = 0, profEvery = Math.max(1, Math.round(tEnd / 240 / dt)), step = 0;
  const solve = (qin, fixedSurface) => {
    const dx = L / N, a = new Array(N + 1).fill(0), b = new Array(N + 1).fill(0), c = new Array(N + 1).fill(0), d = new Array(N + 1).fill(0);
    const C = M.rho * M.cp * dx / dt, kd = M.k / dx;
    for (let i = 1; i < N; i++) { a[i] = -kd; b[i] = C + 2 * kd; c[i] = -kd; d[i] = C * T[i]; }
    if (fixedSurface !== null) { b[0] = 1; c[0] = 0; d[0] = fixedSurface; }
    else {
      const T3 = T[0] ** 3, er = M.eps * SIGMA, cool = t > tq[tq.length - 1] ? hConv : 0;
      b[0] = C / 2 + kd + 4 * er * T3 + cool; c[0] = -kd; d[0] = C / 2 * T[0] + qin + 3 * er * T3 * T[0] + er * Tamb ** 4 + cool * Tamb;
    }
    const Cb = C / 2 + Sc.C / dt; a[N] = -kd; b[N] = Cb + kd; d[N] = Cb * T[N];
    // Thomas algorithm
    for (let i = 1; i <= N; i++) { const w = a[i] / b[i - 1]; b[i] -= w * c[i - 1]; d[i] -= w * d[i - 1]; }
    const x = new Array(N + 1); x[N] = d[N] / b[N];
    for (let i = N - 1; i >= 0; i--) x[i] = (d[i] - c[i] * x[i + 1]) / b[i];
    return x;
  };
  while (t < tEnd - 1e-9) {
    const qin = qAt(t + dt);
    let Tn = solve(qin, null);
    if (!M.reusable && Tn[0] > M.Tabl) {
      Tn = solve(qin, M.Tabl);
      const dx = L / N, cond = M.k * (Tn[0] - Tn[1]) / dx + M.rho * M.cp * dx / 2 * (Tn[0] - T[0]) / dt;
      const excess = qin - M.eps * SIGMA * (M.Tabl ** 4 - Tamb ** 4) - cond;
      if (excess > 0) {
        const ds = excess * dt / (M.rho * M.Heff);
        recession += ds;
        const Lnew = L - ds;
        if (Lnew <= L0 * 0.02) { burn = true; L = L0 * 0.02; T = Tn; t += dt; break; }
        // remap onto the thinner shield, measuring position from the bondline
        const dxo = L / N, dxn = Lnew / N, Tm = new Array(N + 1);
        for (let i = 0; i <= N; i++) { const zb = Lnew - i * dxn, io = (L - zb) / dxo, i0 = Math.floor(io), u = io - i0; Tm[i] = i0 >= N ? Tn[N] : Tn[i0] + (Tn[i0 + 1] - Tn[i0]) * u; }
        Tm[0] = M.Tabl; Tn = Tm; L = Lnew;
      }
    }
    T = Tn; t += dt; step++;
    if (T[0] > TsMax) TsMax = T[0];
    if (T[N] > TbMax) { TbMax = T[N]; tTb = t; }
    if (step % 4 === 0) { out.t.push(t); out.Ts.push(T[0]); out.Tb.push(T[N]); out.q.push(qin); out.L.push(L); }
    if (step % profEvery === 0) out.prof.push({ t, L, T: T.slice() });
  }
  return { ...out, TsMax, TbMax, tTb, recession, Lend: L, burn, areal: M.rho * L0, tEntry: tq[tq.length - 1], overTemp: M.reusable && TsMax > M.Tmax, mat: M };
}
// Thinnest shield that keeps the bondline below the structure's limit
export function sizeShield(o) {
  const lim = (STRUCTURES[o.structure] || o.structure).Tlim, ok = L => { const r = heatShield({ ...o, L0: L, dt: 0.5, N: 30 }); return !r.burn && r.TbMax <= lim; };
  let lo = 1e-3, hi = 0.01;
  while (!ok(hi) && hi < 0.5) { lo = hi; hi *= 2; }
  if (hi >= 0.5 && !ok(hi)) return NaN;
  for (let i = 0; i < 30 && hi - lo > 5e-5; i++) { const m = (lo + hi) / 2; if (ok(m)) hi = m; else lo = m; }
  return hi;
}

// ================= descent and landing =================
// Parachute systems: canopies of nominal diameter D0 (m) and drag coefficient Cd, deployed at a height or Mach number,
// optionally reefed (opening first to `reef` of full drag area for `reefT` s); retro: a final braking burn.
export const DESCENTS = [
  { id: 'apollo', label: 'Apollo command module', planet: 'earth', m: 5560, CdA: 1.2 * 11.95, h0: 9500, V0: 160, gamma: -70,
    chutes: [{ name: 'Drogues (2 × 5.0 m)', n: 2, D0: 5.0, Cd: 0.55, at: 7300, fill: 2, cutAt: 3000 },
      { name: 'Mains (3 × 25.4 m)', n: 3, D0: 25.4, Cd: 0.80, at: 3000, fill: 3, reef: 0.10, reefT: 8 }] },
  { id: 'orion', label: 'Orion', planet: 'earth', m: 9000, CdA: 1.2 * 19.6, h0: 9500, V0: 170, gamma: -70,
    chutes: [{ name: 'Drogues (2 × 7.0 m)', n: 2, D0: 7.0, Cd: 0.55, at: 7600, fill: 2, cutAt: 2400, reef: 0.4, reefT: 10 },
      { name: 'Mains (3 × 35.4 m)', n: 3, D0: 35.4, Cd: 0.80, at: 2400, fill: 4, reef: 0.08, reefT: 10 }] },
  { id: 'soyuz', label: 'Soyuz descent module', planet: 'earth', m: 2900, CdA: 1.2 * 3.8, h0: 11000, V0: 220, gamma: -75,
    chutes: [{ name: 'Drogue (24 m²)', n: 1, D0: Math.sqrt(4 * 24 / Math.PI), Cd: 0.6, at: 9500, fill: 2, cutAt: 7500 },
      { name: 'Main (1000 m²)', n: 1, D0: Math.sqrt(4 * 1000 / Math.PI), Cd: 0.8, at: 7500, fill: 4, reef: 0.10, reefT: 6 }],
    retro: { F: 100e3, Isp: 200, vTarget: 1.5, hTarget: 0, label: 'Soft-landing engines' } },
  { id: 'msl', label: 'Curiosity at Mars (parachute, then sky crane)', planet: 'mars', m: 3260, CdA: 1.68 * 15.9, h0: 12000, V0: 420, gamma: -25,
    chutes: [{ name: 'Supersonic parachute (21.5 m)', n: 1, D0: 21.5, Cd: 0.62, atMach: 1.7, fill: 1, cutAt: 1600 }],
    drops: [{ label: 'Heat shield jettison', after: 20, dm: 385, newCdA: 1.3 * 15.9 }, { label: 'Backshell separation', atH: 1600, dm: 900, newCdA: 1.0 * 6 }],
    retro: { F: 25e3, Isp: 220, vTarget: 0.75, hTarget: 20, label: 'Powered descent (8 throttled engines)', fromDrop: 1 } },
];

// Descent on a flat planet with a constant horizontal wind. Returns the history, events and touchdown state.
export function descent(o) {
  const P = planetOf(o.planet), g = P.g0, dt0 = o.dt ?? 0.02;
  let x = 0, h = o.h0, vx = o.V0 * Math.cos(o.gamma * D2R), vz = o.V0 * Math.sin(o.gamma * D2R), m = o.m, CdA = o.CdA, t = 0;
  const wind = o.wind || 0;
  const chutes = (o.chutes || []).map(c => ({ ...c, S: c.n * c.Cd * Math.PI * c.D0 * c.D0 / 4, t0: null, cut: false, peak: 0 }));
  const drops = (o.drops || []).map(d => ({ ...d, done: false }));
  const retro = o.retro ? { ...o.retro, on: false, done: false, prop: 0, tOn: null } : null;
  const ev = [], out = { t: [], h: [], V: [], vz: [], x: [], n: [], CdS: [] };
  let nMax = 0, lastDeploy = null, chuteOpenT = null;
  const area = () => {
    let S = CdA;
    for (const c of chutes) {
      if (c.t0 === null || c.cut) continue;
      const tau = t - c.t0, f = c.reef ? (tau < c.fill ? c.reef * tau / c.fill : tau < c.fill + c.reefT ? c.reef : Math.min(1, c.reef + (1 - c.reef) * (tau - c.fill - c.reefT) / c.fill)) : Math.min(1, tau / c.fill);
      S += c.S * f;
    }
    return S;
  };
  const at0 = air(0, P);
  for (let i = 0; i < 2e6; i++) {
    const a = air(h, P), ux = vx - wind, V = Math.hypot(ux, vz), Mach = V / a.a;
    // events
    for (const c of chutes) {
      if (c.t0 === null && !c.cut && ((c.at !== undefined && h <= c.at) || (c.atMach !== undefined && Mach <= c.atMach))) { c.t0 = t; lastDeploy = c; ev.push({ t, h, label: c.name + ' deploy', V }); }
      if (c.t0 !== null && !c.cut && c.cutAt !== undefined && h <= c.cutAt) { c.cut = true; ev.push({ t, h, label: c.name + ' released', V }); }
    }
    for (const d of drops) if (!d.done && ((d.after !== undefined && chutes.some(c => c.t0 !== null) && t - Math.min(...chutes.filter(c => c.t0 !== null).map(c => c.t0)) >= d.after) || (d.atH !== undefined && h <= d.atH))) {
      d.done = true; m -= d.dm; if (d.newCdA !== undefined) CdA = d.newCdA; ev.push({ t, h, label: d.label, V });
    }
    const S = area(), rho = a.rho, Dm = 0.5 * rho * V * S / m;
    let ax = -Dm * ux, az = -Dm * vz - g, thrust = 0;
    // retro: start when braking at full thrust would bring the descent rate to the target at the target height
    if (retro && !retro.done && (retro.fromDrop === undefined || drops[retro.fromDrop].done)) {
      const aNet = retro.F / m - g;
      const need = (vz * vz - retro.vTarget ** 2) / (2 * Math.max(0.1, aNet));
      if (!retro.on && vz < -retro.vTarget && h - retro.hTarget <= need * 1.02) { retro.on = true; retro.tOn = t; ev.push({ t, h, label: retro.label + ' start', V }); }
      if (retro.on) {
        // full thrust until the descent rate is down to the target, then just enough to hold it
        const hold = -vz <= retro.vTarget + 1e-3;
        thrust = hold ? clamp(m * (g + Dm * vz) + m * 5 * (-vz - retro.vTarget), 0, retro.F) : retro.F;
        az += thrust / m;
        const md = thrust / (retro.Isp * G0); retro.prop += md * dt0; m -= md * dt0;
        if (retro.hTarget > 0 && h <= retro.hTarget) { retro.done = true; ev.push({ t, h, label: 'Rover lowered to the ground (sky crane)', V }); }
      }
    }
    const nNow = Math.hypot(ax, az + g) / G0;
    for (const c of chutes) if (c.t0 !== null && !c.cut && t - c.t0 < c.fill * 3 + (c.reefT || 0) + c.fill) c.peak = Math.max(c.peak, nNow);
    if (nNow > nMax) nMax = nNow;
    out.t.push(t); out.h.push(h); out.V.push(Math.hypot(vx, vz)); out.vz.push(-vz); out.x.push(x); out.n.push(nNow); out.CdS.push(S);
    if (h <= 0 || (retro && retro.done)) break;
    let dt = dt0;
    if (h + vz * dt < 0) dt = Math.max(1e-4, -h / vz);
    vx += ax * dt; vz += az * dt; x += vx * dt; h += vz * dt; t += dt;
  }
  const touch = { v: -vz, vh: vx - wind, t, x, m };
  const vTerm = hh => { const S = area(); return Math.sqrt(2 * m * g / (air(hh, P).rho * S)); };
  return { ...out, events: ev, touch, nMax, chutes: chutes.map(c => ({ name: c.name, S: c.S, peak: c.peak, deployed: c.t0 !== null })), retro, vTerm, planet: P, mEnd: m, rho0: at0.rho };
}
// Terminal descent speed under a drag area S (m²) at height h
export const terminalVelocity = (m, S, h, P = EARTH) => Math.sqrt(2 * m * planetOf(P).g0 / (air(h, P).rho * S));
