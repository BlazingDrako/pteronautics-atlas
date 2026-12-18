// Electric propulsion (Aero 335 lectures 21–25): jet power, efficiency and system mass; electrothermal thrusters;
// charged particles in fields; ion engines; Hall thrusters; electromagnetic thrusters. No DOM.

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
