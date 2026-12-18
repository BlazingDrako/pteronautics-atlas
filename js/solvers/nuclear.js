// Nuclear thermal rockets (Aero 335 lecture 21): fission energy, the six-factor neutron cycle and prompt
// criticality, reactor power, and the performance of a reactor-heated hydrogen rocket. No DOM.
import { SPECIES, Ru, P_REF, hRT, sR, cpR, G0 } from './thermo.js';
import { M_from_A } from './gasdyn.js';

// energy per kilogram of propellant or fuel (J/kg), lecture 21 p3
export const POWER_DENSITY = { storable: 6.23e6, cryo: 1.35e7, fission: 8.2e13 };

// where the 200 MeV of one U-235 fission goes (lecture 21 p5)
export const FISSION_ENERGY = [
  { label: 'Fission fragments (kinetic)', MeV: 166 },
  { label: 'Neutrons', MeV: 5 },
  { label: 'Prompt γ rays', MeV: 7 },
  { label: 'Fission-product γ rays', MeV: 7 },
  { label: 'β particles', MeV: 5 },
  { label: 'Neutrinos (escape)', MeV: 10 },
];
export const USABLE_MEV = 190;
export const MEV = 1.60e-13;

// thermal-reactor multiplication factor k = ε L_f p L_t f η = k∞ L
export function sixFactor({ eps, Lf, p, Lt, f, eta }) {
  const kInf = eps * p * f * eta, L = Lf * Lt;
  return { k: kInf * L, kInf, L };
}

// neutron population after time t: n/n₀ = k^(t/τ), τ the prompt generation time
export const population = (k, { tau = 1e-4, t }) => Math.exp((t / tau) * Math.log(Math.max(k, 1e-12)));

// the same as a power of ten, which stays finite long after k^(t/τ) overflows
export const populationLog10 = (k, { tau = 1e-4, t }) => (t / tau) * Math.log10(Math.max(k, 1e-12));

export function populationSeries(k, { tau = 1e-4, tEnd = 1, n = 200 } = {}) {
  const t = [], y = [];
  for (let i = 0; i <= n; i++) { const ti = tEnd * i / n; t.push(ti); y.push(population(k, { tau, t: ti })); }
  return { t, n: y };
}

// reactor power R_f = n⟨σ_f v⟩ N_T w, N_T = (ρ_f/m_f)·V fuel atoms (m_f the mass of one fuel atom)
export const reactorPower = ({ n, sigmaVf, V, rhoF, mF, w = USABLE_MEV * MEV }) => n * sigmaVf * (rhoF / mF) * V * w;

const H2 = SPECIES.H2, H = SPECIES.H;
const MW_H2 = 2.01588e-3, MW_H = 1.00794e-3;  // kg/mol

// equilibrium H₂ ⇌ 2H at T and p: K_p = x_H² p / (x_H₂ P_ref) = 4α²/(1−α²) · p/P_ref
export function h2Dissociation(T, p) {
  const dG = 2 * (hRT(H, T) - sR(H, T)) - (hRT(H2, T) - sR(H2, T));   // ΔG°/RT
  const K = Math.exp(-dG) * P_REF / p;
  const alpha = Math.sqrt(K / (K + 4));
  const xH = 2 * alpha / (1 + alpha), xH2 = (1 - alpha) / (1 + alpha);
  return { alpha, x: { H2: xH2, H: xH }, MW: xH2 * MW_H2 + xH * MW_H };
}

// a reactor-heated hydrogen rocket: chamber composition at (T_c, p_c), frozen expansion through area ratio ε.
// Dissociation lowers the molar mass at the same core temperature, which is why it helps an NTR.
export function ntrPerformance({ Tc, pc, eps, F, dissociation = true }) {
  const d = dissociation ? h2Dissociation(Tc, pc) : { alpha: 0, x: { H2: 1, H: 0 }, MW: MW_H2 };
  const cp = d.x.H2 * cpR(H2, Tc) + d.x.H * cpR(H, Tc);             // cp/R per mole of mixture
  const gamma = cp / (cp - 1), MW = d.MW, Rs = Ru / MW;
  const Me = M_from_A(Math.max(eps, 1.0001), gamma, true);
  const pr = (1 + 0.5 * (gamma - 1) * Me * Me) ** (-gamma / (gamma - 1));        // p_e/p_c
  const ue = Math.sqrt(2 * gamma / (gamma - 1) * Rs * Tc * (1 - pr ** ((gamma - 1) / gamma)));
  const Gam = Math.sqrt(gamma) * (2 / (gamma + 1)) ** ((gamma + 1) / (2 * (gamma - 1)));
  const cstar = Math.sqrt(Rs * Tc) / Gam;
  const CF = Gam * Math.sqrt(2 * gamma / (gamma - 1) * (1 - pr ** ((gamma - 1) / gamma))) + eps * pr;   // vacuum
  const IspVac = cstar * CF / G0, mdot = F / (cstar * CF), At = F / (CF * pc);
  // heat the reactor must add per kilogram: hot mixture at T_c from gaseous H₂ at 298 K
  const hMix = (d.x.H2 * hRT(H2, Tc) + d.x.H * hRT(H, Tc)) * Ru * Tc / MW;
  const h0 = hRT(H2, 298.15) * Ru * 298.15 / MW_H2;
  const P = mdot * (hMix - h0);
  return { ue, IspVac, cstar, CF, mdot, P, MW, gamma, alpha: d.alpha, pe: pr * pc, At };
}

// classes of NTR (lecture 21 p15–20); Isp in vacuum, s
export const CORES = {
  solid: { label: 'Solid core', IspVac: [825, 1000], FW: '3–5', Tmax: 3000, note: 'Hydrogen flows through channels in graphite or carbide fuel elements. NERVA and Timberwind; limited by the fuel\'s melting and erosion.' },
  particle: { label: 'Particle bed', IspVac: [1000, 1100], FW: '> 1 (high)', Tmax: 3200, note: 'Fuel as small coated particles held in a rotating or packed bed: huge surface area, light, compact (proposed).' },
  liquid: { label: 'Liquid core', IspVac: [1300, 1300], FW: '< 1', Tmax: 5000, note: 'Rotating rods press molten fuel against the walls and hydrogen bubbles through it. Complex, with fuel loss into the exhaust.' },
  gas: { label: 'Gas core', IspVac: [2300, 3000], FW: '< 1', Tmax: 20000, note: 'Uranium plasma heats hydrogen by radiation, in a transparent "light bulb" or an open vortex. Projected Isp above 2300 s; severe fuel loss.' },
};

// real and proposed engines as quoted in lecture 21 (reference points, not model outputs)
export const REFERENCE = [
  { name: 'NERVA', core: 'solid', F: 867e3, Isp: 825 },
  { name: 'Timberwind', core: 'solid', F: 655e3, Isp: 1000 },
  { name: 'Particle bed (proposed)', core: 'particle', F: null, Isp: 1000, note: '> 1000 s, F/W > 1' },
  { name: 'Liquid core', core: 'liquid', F: null, Isp: 1300 },
  { name: 'Gas core', core: 'gas', F: null, Isp: 2300, note: '> 2300 s projected' },
];
