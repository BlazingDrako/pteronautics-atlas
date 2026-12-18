// Electric propulsion (Aero 335 lectures 21–25): jet power, efficiency and system mass; electrothermal thrusters;
// charged particles in fields; ion engines; Hall thrusters; electromagnetic thrusters. No DOM.

import { SPECIES, Ru, hRT, sR, cpR } from './thermo.js';
import { h2Dissociation } from './nuclear.js';

// ---------- constants (lecture 23 quiz table) ----------
export const QE = 1.6022e-19;    // C
export const ME = 9.1094e-31;    // kg
export const MU = 1.6605e-27;    // kg (atomic mass unit)
export const EPS0 = 8.8542e-12;  // F/m
export const MU0 = 4e-7 * Math.PI;
export const KB = 1.3807e-23;    // J/K
export const G0 = 9.80665;

// propellant atomic or molecular weights (amu)
export const PROPELLANTS = { Xe: 131.29, Kr: 83.6, Ar: 39.95, H2: 2.016, He: 4.003, N2H4: 32.05, NH3: 17.03 };

// ---------- EP fundamentals (lecture 21) ----------
export const jetPower = (F, ue) => 0.5 * F * ue;
export const thrustPerPower = (eta, ue) => 2 * eta / ue;           // N/W
export const ueFromIsp = Isp => Isp * G0;
export const ispFromUe = ue => ue / G0;

// propellant Δm = FΔt/uₑ and power supply m_p = αP = αFuₑ/(2η)
export function systemMass({ F, ue, eta, alpha, dt }) {
  const mprop = F * dt / ue, mpower = alpha * F * ue / (2 * eta);
  return { mprop, mpower, total: mprop + mpower, P: F * ue / (2 * eta) };
}
// d/duₑ (Δm + m_p) = 0  →  uₑ,opt = √(2ηΔt/α)
export const optimumUe = ({ eta, alpha, dt }) => Math.sqrt(2 * eta * dt / alpha);

// devices placed on the jet-power map (representative values; lecture figures where it gives them)
export const EP_REFERENCE = [
  { name: 'MR-501B resistojet', F: 0.36, ue: 303 * G0, kind: 'ep' },
  { name: 'MR-5510 arcjet', F: 0.26, ue: 600 * G0, kind: 'ep' },
  { name: 'SPT-100 Hall', F: 0.083, ue: 1600 * G0, kind: 'ep' },
  { name: 'NSTAR ion (Dawn)', F: 0.092, ue: 3100 * G0, kind: 'ep' },
  { name: 'VASIMR VX-50', F: 0.5, ue: 5000 * G0, kind: 'ep' },
  { name: 'NERVA', F: 867e3, ue: 825 * G0, kind: 'nuclear' },
  { name: 'RS-25', F: 2.28e6, ue: 452 * G0, kind: 'chemical' },
  { name: 'Merlin 1D', F: 845e3, ue: 282 * G0, kind: 'chemical' },
  { name: 'Saturn V first stage', F: 34e6, ue: 263 * G0, kind: 'chemical' },
];

// ---------- electrothermal (lectures 21–22) ----------
export const idealUe = ({ cp, Tc }) => Math.sqrt(2 * cp * Tc);
export const idealUeGamma = ({ gamma, MW, Tc }) => Math.sqrt(2 * gamma / (gamma - 1) * Ru / MW * Tc);   // MW in kg/mol
export const efficiency = ({ etaF, etaN, etaH }) => etaF * etaN * etaH;

// species fractions of heated hydrogen per original molecule (L22 p7–12)
export function hydrogenMix({ a2, a1, a2p, a1p }) {
  return { alphaE: a2p + a1p, alphaP: 1 + 0.5 * a1 + a2p + 1.5 * a1p, atomCheck: a2 + a2p + 0.5 * a1 + 0.5 * a1p };
}

// L22 p19–20: chamber enthalpy of partly dissociated H₂ (molecules vibrationally excited, 9/2 kT) and the frozen
// part ξ of the dissociation energy left in the exhaust. dissoc = fraction of molecules dissociated.
export const ED_H2 = 4.48 * QE;                       // J per molecule
const N0_H2 = 1 / (PROPELLANTS.H2 * MU);              // molecules per kg
export function hydrogenUe({ T, dissoc, xi }) {
  const d = Math.min(Math.max(dissoc, 0), 1), a2 = 1 - d, a1 = 2 * d, kT = KB * T;
  const hc = N0_H2 * (a2 * 4.5 * kT + a1 * 2.5 * kT + 0.5 * a1 * ED_H2);
  const he = 0.5 * xi * a1 * N0_H2 * ED_H2;
  return { hc, he, ue: Math.sqrt(2 * Math.max(hc - he, 0)), alphaP: 1 + 0.5 * a1 };
}

// worst-case frozen-flow efficiency η̂_f = (h_c − h_e(ξ = 1))/h_c against Isp (L22 p21): for each Isp find the
// chamber temperature whose equilibrium exhaust speed gives it, with the equilibrium dissociation at that T and p.
export function frozenEfficiencyCurve({ p, Isps }) {
  const at = T => hydrogenUe({ T, dissoc: h2Dissociation(T, p).alpha, xi: 0 });
  const uMax = at(12000).ue;
  return Isps.map(Isp => {
    const ue = Isp * G0;
    if (!(ue > 0) || ue > uMax) return NaN;
    let lo = 50, hi = 12000;
    for (let i = 0; i < 80; i++) { const m = 0.5 * (lo + hi); if (at(m).ue < ue) lo = m; else hi = m; }
    const T = 0.5 * (lo + hi), r = hydrogenUe({ T, dissoc: h2Dissociation(T, p).alpha, xi: 1 });
    return (r.hc - r.he) / r.hc;
  });
}

// hydrazine N₂H₄ → 4/3(1−x) NH₃ + 1/3(1+2x) N₂ + 2x H₂ (L22 p25–29)
// adiabatic temperature from the lecture's enthalpy fits (kcal/mol, θ = T/1000 K)
const HFIT = { NH3: [-16.83, 12.35, 0.983], N2: [-2.83, 7.75, 0.183], H2: [-1.967, 6.60, 0.367] };
const H_N2H4 = 12;   // kcal/mol, liquid at 298 K
const MW_N2H4 = 32.045e-3;
// the lecture's table (p28) at p_e/p_c = 8 × 10⁻⁴: x, T_c, γ, MW (g/mol), Isp (s)
export const HYDRAZINE_TABLE = [
  [0, 1659, 1.330, 19.2, 229.4], [0.2, 1502, 1.336, 17.6, 226.9], [0.4, 1343, 1.342, 15.8, 225.4],
  [0.6, 1182, 1.348, 14.0, 223.6], [0.8, 1023, 1.354, 12.3, 220.9], [1, 863, 1.362, 10.67, 216.7],
];
const lerpTable = (x, col) => {
  const t = HYDRAZINE_TABLE, u = Math.min(Math.max(x, 0), 1) * 5, i = Math.min(4, Math.floor(u)), f = u - i;
  return t[i][col] + (t[i + 1][col] - t[i][col]) * f;
};
export function hydrazine(x, { pr = 8e-4 } = {}) {
  x = Math.min(Math.max(x, 0), 1);
  const n = { NH3: 4 / 3 * (1 - x), N2: (1 + 2 * x) / 3, H2: 2 * x }, N = n.NH3 + n.N2 + n.H2;
  const hfit = th => Object.keys(n).reduce((a, k) => a + n[k] * (HFIT[k][0] + th * (HFIT[k][1] + th * HFIT[k][2])), 0);
  let lo = 0.2, hi = 3;
  for (let i = 0; i < 60; i++) { const m = 0.5 * (lo + hi); if (hfit(m) < H_N2H4) lo = m; else hi = m; }
  const T = 500 * (lo + hi), MW = MW_N2H4 / N;
  // frozen expansion of that mixture to p_e/p_c with NASA thermo data
  const sum = f => Object.keys(n).reduce((a, k) => a + n[k] * f(SPECIES[k]), 0);
  const h = t => sum(sp => hRT(sp, t) * Ru * t), s = t => sum(sp => sR(sp, t) * Ru);
  const target = s(T) + N * Ru * Math.log(pr);
  let a = 50, b = T;
  for (let i = 0; i < 60; i++) { const m = 0.5 * (a + b); if (s(m) < target) a = m; else b = m; }
  const ue = Math.sqrt(2 * Math.max(h(T) - h(a), 0) / MW_N2H4);
  const cp = sum(sp => cpR(sp, T)) / N, gamma = cp / (cp - 1);
  const Gam = Math.sqrt(gamma) * (2 / (gamma + 1)) ** ((gamma + 1) / (2 * (gamma - 1)));
  const cstar = Math.sqrt(Ru / MW * T) / Gam;
  return { T, MW, gamma, ue, Isp: ue / G0, cstar, Te: a, moles: n,
    IspTable: lerpTable(x, 4), gammaTable: lerpTable(x, 2), MWTable: lerpTable(x, 3) / 1000 };
}

// hydrazine resistojet with a matched nozzle and negligible gas-generator enthalpy difference (L22 p34)
export const resistojetIsp = ({ etaHx, P0, F }) => 2 * etaHx * P0 / (G0 * F);

// thermionic emission (Richardson–Dushman, L22 p41): φ in eV, A/m²; Schottky-lowered work function
export const richardson = ({ T, phi, Ar = 60e4 }) => Ar * T * T * Math.exp(-phi * QE / (KB * T));
export const phiEff = ({ phiW, E }) => phiW - Math.sqrt(QE * Math.max(E, 0) / (4 * Math.PI * EPS0));

// regions of the electrical discharge V–I curve (L22 p40)
export const DISCHARGE_REGIONS = [
  { id: 'O–A', label: 'stray charge' }, { id: 'A–B', label: '1st Townsend (∝ outside ionization)' },
  { id: 'B–C', label: '2nd Townsend (cathode emission)' }, { id: 'C–D', label: 'sparking and breakdown (Paschen)' },
  { id: 'D–E', label: 'normal glow (constant j)' }, { id: 'F–G', label: 'glow-to-arc transition' },
  { id: 'G–H', label: 'arc (resistance falls)' },
];

// electrothermal devices quoted in the lectures (reference points)
export const ET_REFERENCE = [
  { name: 'MR-501B resistojet', type: 'resistojet', prop: 'N2H4', P: 500, F: 0.36, Isp: 303, note: 'hydrazine, ≤ 360 mN' },
  { name: 'MR-5510 arcjet', type: 'arcjet', prop: 'N2H4', P: 2000, F: 0.26, Isp: 600, note: '2 kW, ≤ 260 mN, ≥ 600 s; over 64 flown since 1994' },
  { name: 'VASIMR VX-50', type: 'rf', prop: 'Ar', P: 50000, F: 0.5, Isp: 5000, note: 'helicon + ion cyclotron heating, 4 000–10 000 s' },
];

// Electrothermal thruster performance from the chamber state (lectures 21–22). The gas is heated to T_c at p_c;
// any H₂ in it dissociates to equilibrium there, and a fraction ξ of that dissociation stays frozen in the exhaust.
// Ideal expansion turns h_c − h_e into kinetic energy; η_n then takes the nozzle's share. Input power P reaches the
// gas with efficiency η_h, so ṁ = η_h P / h_c and jet power = η_h η_f η_n P.
//   type: 'resistojet' | 'arcjet' | 'rf' (an arc or RF discharge fully decomposes N₂H₄ and NH₃ into N₂ + H₂)
const NA = 6.02214076e23;
function etMixture(prop, type, x) {
  const hot = type !== 'resistojet';
  if (prop === 'H2') return { H2: 1 };
  if (prop === 'He') return { He: 1 };
  if (prop === 'Ar') return { Ar: 1 };
  if (prop === 'NH3') return hot ? { N2: 0.5, H2: 1.5 } : { NH3: 1 };
  return hot ? { N2: 1, H2: 2 } : { NH3: 4 / 3 * (1 - x), N2: (1 + 2 * x) / 3, H2: 2 * x };   // N₂H₄, per mole
}
export function etPerformance({ prop = 'H2', type = 'arcjet', Tc, pc, P, etaH, etaN, xi, x = 0.4 }) {
  const T = Math.max(Tc, 300);
  let hc, he, alpha = 0, MW;
  if (prop === 'H2') {
    alpha = h2Dissociation(T, pc).alpha;
    const r = hydrogenUe({ T, dissoc: alpha, xi });
    hc = r.hc; he = r.he; MW = PROPELLANTS.H2 * 1e-3 / (1 + alpha);
  } else {
    const n = etMixture(prop, type, x), N = Object.values(n).reduce((a, b) => a + b, 0);
    const mass = Object.entries(n).reduce((a, [k, v]) => a + v * molarMassOf(k), 0);     // kg per "mole" of feed
    const sens = Object.entries(n).reduce((a, [k, v]) => {
      const sp = SPECIES[k];
      return a + v * Ru * (hRT(sp, T) * T - hRT(sp, 298.15) * 298.15 + cpR(sp, 298.15) * 298.15);
    }, 0);
    const xH2 = (n.H2 || 0) / N;
    if (xH2 > 0) alpha = h2Dissociation(T, Math.max(pc * xH2, 1)).alpha;
    const ediss = (n.H2 || 0) * alpha * ED_H2 * NA;                                         // J per "mole" of feed
    hc = (sens + ediss) / mass; he = xi * ediss / mass; MW = mass / (N + (n.H2 || 0) * alpha);
  }
  const etaF = hc > 0 ? (hc - he) / hc : 1;
  const ue = Math.sqrt(Math.max(etaN, 0) * 2 * Math.max(hc - he, 0));
  const mdot = hc > 0 ? Math.max(etaH * P, 0) / hc : 0, F = mdot * ue, eta = etaH * etaF * etaN;
  return { ue, Isp: ue / G0, F, mdot, etaF, eta, FP: P > 0 ? F / P : thrustPerPower(eta, ue), hc, he, alpha, MW,
    budget: { heatLoss: 1 - etaH, frozen: etaH * (1 - etaF), nozzle: etaH * etaF * (1 - etaN), jet: eta } };
}
const MOLAR = { H2: 2.01588e-3, He: 4.002602e-3, Ar: 39.948e-3, N2: 28.0134e-3, NH3: 17.0305e-3 };
const molarMassOf = k => MOLAR[k];

// ---------- charged particles (lectures 23–24) ----------
const SPECIES_ION = { 'H+': 1.00794, 'Ar+': 39.95, 'Kr+': 83.8, 'Xe+': 131.29 };
// a charged particle: 'e', 'H+', 'Ar+', 'Kr+', 'Xe+' or { A, Z } (mass number and charge number)
export function species(id) {
  if (id === 'e') return { m: ME, q: -QE, label: 'e⁻' };
  if (typeof id === 'object') {
    const A = Math.max(id.A, 1e-3), Z = id.Z || 1;
    return { m: A * MU - Z * ME, q: Z * QE, label: `A ${A}, Z ${Z}` };
  }
  const A = SPECIES_ION[id] ?? 131.29;
  return { m: A * MU - ME, q: QE, label: id.replace('+', '⁺') };
}
const TINY = 1e-30;
export const exitSpeed = ({ q, m, dphi }) => Math.sqrt(2 * Math.abs(q) * Math.max(dphi, 0) / m);
export const cyclotron = ({ q, m, B }) => Math.abs(q) * Math.abs(B) / m;
export const larmor = ({ u, q, m, B }) => Math.abs(u) / Math.max(cyclotron({ q, m, B }), TINY);
export const exbDrift = ({ E, B }) => Math.abs(E) / Math.max(Math.abs(B), 1e-12);
// one Boris step in the plane with B along +z (Birdsall & Langdon): exact gyration, second order in dt
export function pushParticle(st, { q, m, E, B, dt }) {
  const k = q * dt / (2 * m);
  let vx = st.vx + k * E[0], vy = st.vy + k * E[1];
  const t = k * B, s = 2 * t / (1 + t * t);
  const px = vx + vy * t, py = vy - vx * t;
  vx += py * s; vy -= px * s;
  vx += k * E[0]; vy += k * E[1];
  return { x: st.x + vx * dt, y: st.y + vy * dt, vx, vy };
}
export const meanFreePath = ({ n, Q }) => 1 / Math.max(n * Q, TINY);
export const collisionFreq = ({ n, Q, v }) => n * Q * v;
export const thermalSpeed = ({ T, m }) => Math.sqrt(8 * KB * Math.max(T, 0) / (Math.PI * m));
// hydrogen-like levels E_n = −R∞hc/n² and the photon of a transition n1 → n2
export const RYDBERG_EV = 13.605693;
const HC = 6.62607015e-34 * 299792458;
export const bohrLevel = n => -RYDBERG_EV * QE / (n * n);
export function photon({ n1, n2 }) {
  const E = Math.abs(bohrLevel(n2) - bohrLevel(n1));
  return { E, eV: E / QE, lambda: E > 0 ? HC / E : Infinity };
}

// ---------- ion engines (lecture 23) ----------
// space-charge-limited current density between two grids a gap xa apart with potential difference dphi
export const childLangmuir = ({ M, dphi, xa }) => 4 * EPS0 / 9 * Math.sqrt(2 * QE / M) * Math.max(dphi, 0) ** 1.5 / (xa * xa);
// the Child–Langmuir potential across the gap: ϕ = Δϕ at the screen grid (x = 0), 0 at the accel grid (x = xa)
export const clPotential = ({ dphi, xa, x }) => dphi * (1 - Math.min(Math.max(x / xa, 0), 1) ** (4 / 3));

// A gridded ion engine. Ions leave at u_i = √(2qV_b/M); the grids hold the full Δϕ = V_b + |V_a| across xa.
// Thrust F sets the ion flow; the beam area A_B = πD²/4 sets the space-charge limit on thrust.
// Power: beam J_B V_b, discharge J_d V_d, neutralizer J_n V_n and other losses P_misc.
export function ionEngine({ prop = 'Xe', Vb, Va = 0, xa, D, F, mdot = null, Jd = 0, Vd = 0, Jn = 0, Vn = 0, Pmisc = 0 }) {
  const M = (typeof prop === 'number' ? prop : PROPELLANTS[prop] ?? 131.29) * MU;
  const dphi = Vb + Math.abs(Va), ui = Math.sqrt(2 * QE * Math.max(Vb, 0) / M);
  const mdotIon = ui > 0 ? Math.max(F, 0) / ui : 0, Jb = mdotIon * QE / M, Pj = 0.5 * Math.max(F, 0) * ui;
  const AB = Math.PI * D * D / 4, thrustDensityMax = 8 * EPS0 / 9 * (dphi / xa) ** 2, Fmax = thrustDensityMax * AB;
  const R = D / xa, perveance = dphi > 0 ? Jb / dphi ** 1.5 : 0, perveanceScl = Math.PI * EPS0 / 9 * Math.sqrt(2 * QE / M) * R * R;
  const mtot = mdot && mdot > 0 ? Math.max(mdot, mdotIon) : mdotIon / 0.9;
  const etaU = mtot > 0 ? mdotIon / mtot : 0.9;
  const Pin = Jb * Vb + Jd * Vd + Jn * Vn + Pmisc, etaEl = Pin > 0 ? Jb * Vb / Pin : 0;
  return { ui, Isp: ui / G0, mdotIon, mdot: mtot, Jb, Pj, Pin, Fmax, thrustDensity: AB > 0 ? F / AB : 0, thrustDensityMax,
    Amin: Math.max(F, 0) / thrustDensityMax, AB, R, dphi, perveance, perveanceScl, jmax: childLangmuir({ M, dphi, xa }), j: AB > 0 ? Jb / AB : 0,
    etaU, etaEl, eta: etaU * etaEl, limited: F > Fmax, M };
}

// gridded ion engines (representative published values, not lecture figures unless noted)
export const ION_REFERENCE = [
  { name: 'NSTAR (Deep Space 1)', prop: 'Xe', D: 0.28, P: 2300, F: 0.092, Isp: 3100, Vb: 1100, note: '30 cm, 2.3 kW, 92 mN, 3100 s' },
  { name: 'Dawn (NSTAR-class ×3)', prop: 'Xe', D: 0.28, P: 2500, F: 0.091, Isp: 3100, Vb: 1100, note: '11 km/s total Δv; Vesta and Ceres' },
  { name: 'Hayabusa μ10', prop: 'Xe', D: 0.10, P: 350, F: 0.008, Isp: 3000, Vb: 1500, note: 'microwave discharge, 8 mN' },
  { name: 'Artemis RIT-10', prop: 'Xe', D: 0.10, P: 450, F: 0.015, Isp: 3000, Vb: 1200, note: 'RF ion engine, rescued Artemis to GEO' },
];

// ---------- Hall thrusters and hollow cathodes (lecture 24) ----------
// the anode floats at φ_a = V_d − |φ_c|; a fraction i of the discharge current is electrons reaching the anode
export function hall({ prop = 'Xe', Vd, Jd, phiC, i, Z = 1 }) {
  const M = (typeof prop === 'number' ? prop : PROPELLANTS[prop] ?? 131.29) * MU;
  const phiA = Math.max(Vd - Math.abs(phiC), 0), fi = 1 - Math.min(Math.max(i, 0), 1), J = Math.max(Jd, 0);
  const ui = Math.sqrt(2 * Z * QE * phiA / M), F = fi * J * Math.sqrt(2 * M * phiA / (Z * QE));
  const Pj = fi * J * phiA, P = J * Vd;
  return { phiA, ui, Isp: ui / G0, F, Pj, P, Jb: fi * J, eta: P > 0 ? Pj / P : 0, FP: P > 0 ? F / P : 0 };
}
// insert materials: φ_eff = φ₀ + αT (lecture 24 p36); Tmax a representative upper operating temperature
export const CATHODE_MATERIALS = {
  LaB6: { label: 'LaB₆', phi0: 2.66, alpha: 1.23e-4, Tmax: 2000, note: 'lanthanum hexaboride: robust against poisoning, runs hot' },
  BaOW: { label: 'BaO-W 411', phi0: 1.67, alpha: 2.82e-4, Tmax: 1400, note: 'tungsten impregnated with BaO, CaO, Al₂O₃: emits at lower temperature, sensitive to contamination' },
};
export function richardsonCathode({ material = 'LaB6', T, lambdaR = 0.5 }) {
  const m = CATHODE_MATERIALS[material] ?? CATHODE_MATERIALS.LaB6, phi = m.phi0 + m.alpha * T;
  return lambdaR * 120e4 * T * T * Math.exp(-phi * QE / (KB * Math.max(T, 1)));
}
// Hall thrusters (representative published values)
export const HALL_REFERENCE = [
  { name: 'SPT-100', channels: 1, P: 1350, F: 0.083, Isp: 1600, Vd: 300, note: 'Fakel; 1.35 kW, 83 mN, 1600 s; hundreds flown' },
  { name: 'NASA-173Mv1', channels: 1, P: 5000, F: 0.3, Isp: 2600, Vd: 600, note: 'research thruster, PEPL; high specific impulse' },
  { name: 'NASA-457', channels: 1, P: 50000, F: 2.3, Isp: 3000, Vd: 500, note: '50 kW class, 2.3 N' },
  { name: 'X2', channels: 2, P: 10000, F: 0.5, Isp: 2000, Vd: 300, note: 'first nested-channel Hall thruster, PEPL' },
  { name: 'X3', channels: 3, P: 100000, F: 5.4, Isp: 2650, Vd: 400, note: '100 kW class, three nested channels, 5.4 N' },
];

// ---------- electromagnetic thrusters (lecture 25) ----------
// force on a conductor of length L carrying J across a field B
export const railgun = ({ L, J, B }) => L * J * B;
// Maecker (1955) self-field thrust of a coaxial Lorentz force accelerator, in its three parts:
// cylindrical blowing (μJ²/4π)ln(r_a/r_c), conical-tip blowing (μJ²/4π)(1/4), pumping on the cathode face μJ²/8π
export function maecker({ J, ra, rc }) {
  const k = MU0 * J * J / (4 * Math.PI), blowCyl = k * Math.log(Math.max(ra / rc, 1)), blowCone = k / 4, pump = k / 2;
  return { blowCyl, blowCone, pump, F: blowCyl + blowCone + pump, k };
}
// the parabolic pressure rise on the cathode face, p − p₀ = (μJ²/4π²r_c²)[1 − (r/r_c)²]
export const pumpPressure = ({ J, rc, r }) => MU0 * J * J / (4 * Math.PI ** 2 * rc * rc) * (1 - Math.min(1, (r / rc) ** 2));
// a self-field LFA: thrust from Maecker, exhaust speed F/ṁ, power V·J at the arc voltage the user sets
export function lfa({ J, ra, rc, mdot, V }) {
  const m = maecker({ J, ra, rc }), ue = mdot > 0 ? m.F / mdot : NaN, P = V * J;
  return { ...m, ue, Isp: ue / G0, Pj: mdot > 0 ? 0.5 * m.F * ue : NaN, P, FP: P > 0 ? m.F / P : 0, eta: mdot > 0 && P > 0 ? 0.5 * m.F * ue / P : NaN };
}
// a pulsed device: the pulse repetition rate sets the time-averaged thrust
export const ppt = ({ Ibit, rate }) => ({ Fmean: Ibit * rate });
