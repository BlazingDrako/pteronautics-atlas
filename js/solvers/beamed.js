// Beamed-energy and beamed-momentum propulsion (Aero 335 lecture 26): Gaussian beam spreading and the power a
// receiver catches, photon momentum and solar sails, charged-particle sails (MagSail), and laser-launch
// thermal rockets. DOM-free.

export const C = 2.99792458e8;          // speed of light (m/s)
export const G0 = 9.80665;
export const RU = 8.314462618;          // J/(mol·K)
const QE = 1.602176634e-19, MP = 1.67262192e-27;
export const SOLAR_CONSTANT = 1366;     // W/m² at 1 AU (lecture 26)

// Gaussian beams: Rayleigh range z₀ = πw₀²/λ, 1/e² radius w(z) = w₀√(1 + (z/z₀)²)
export const rayleigh = ({ w0, lambda }) => Math.PI * w0 * w0 / lambda;
export const spot = ({ w0, lambda, z }) => w0 * Math.sqrt(1 + (z / rayleigh({ w0, lambda })) ** 2);
export const halfAngle = ({ w0, lambda }) => lambda / (Math.PI * w0);
// I(r, z) = I₀ (w₀/w)² exp(−2r²/w²) with P₀ = (π/2) I₀ w₀²
export function intensity({ P0, w0, lambda, r, z }) {
  const w = spot({ w0, lambda, z }), I0 = 2 * P0 / (Math.PI * w0 * w0);
  return I0 * (w0 / w) ** 2 * Math.exp(-2 * r * r / (w * w));
}
// share of the beam a receiver of radius R catches at range z: P/P₀ = 1 − exp(−2R²/w²), exact at any range. The
// lecture's range parameter K_p = λz/(w₀R) gives the far-field form 1 − exp(−2π²/K_p²) (farField), which agrees
// once z ≫ z₀ but overstates the share in the near field
export function receivedFraction({ w0, lambda, z, R }) {
  const Kp = R > 0 ? lambda * z / (w0 * R) : Infinity;
  const farField = Kp === 0 ? 1 : Number.isFinite(Kp) ? 1 - Math.exp(-2 * Math.PI ** 2 / (Kp * Kp)) : 0;
  const w = spot({ w0, lambda, z }), frac = R > 0 ? 1 - Math.exp(-2 * R * R / (w * w)) : 0;
  return { Kp: Number.isFinite(Kp) ? Kp : 1e300, frac, farField, w };
}

// photon momentum per unit energy: 1/c absorbed, 2/c reflected; linear in reflectivity
export const photonCm = reflect => (1 + Math.min(Math.max(reflect, 0), 1)) / C;
// a flat sail facing the Sun at angle θ from the Sun line: F ≈ C_m I_s A cos²θ along the normal
export function sail({ A, reflect, au, sigma, theta = 0 }) {
  const Is = SOLAR_CONSTANT / (au * au), F = photonCm(reflect) * Is * A * Math.cos(theta) ** 2;
  return { Is, F, a: sigma > 0 && A > 0 ? F / (sigma * A) : 0 };
}
// MagSail: solar-wind ions turn back on a Larmor semicircle r_L = Mu/(qB); they reflect when r_L ≪ R
export const ION_MASS = { 'H+': MP, 'He++': 4.0026 * 1.66053907e-27 };
export function magsail({ B, R, ion = 'H+', u = 4e5 }) {
  const M = ION_MASS[ion] ?? MP, q = ion === 'He++' ? 2 * QE : QE, rL = B > 0 ? M * u / (q * B) : 1e300;
  return { rL, reflects: rL < R / 10, dp: 2 * M * u };
}
// laser-heated thermal rocket: Isp ≈ √(2kT/M)/g₀ (M in kg/mol); C_m·Isp·g₀/2 is the share of the laser power that
// becomes jet power, which cannot exceed 1
export const laserIsp = ({ T, M }) => Math.sqrt(2 * RU * T / M) / G0;
export const laserEfficiency = ({ Cm, Isp }) => Cm * Isp * G0 / 2;   // Cm in N/W

// representative published figures
export const SAIL_REFERENCE = [
  { name: 'IKAROS (JAXA, 2010)', A: 196, m: 310, reflect: 0.9, note: '14 m square polyimide sail, first interplanetary sail; spacecraft mass' },
  { name: 'NanoSail-D2 (NASA, 2010–11)', A: 10, m: 4, reflect: 0.9, note: '3U CubeSat, deorbit-sail demonstration' },
  { name: 'LightSail-2 (Planetary Society, 2019–22)', A: 32, m: 5, reflect: 0.9, note: 'raised its orbit by sunlight alone' },
];
export const LIGHTCRAFT = { name: 'Apollo Lightcraft', P: 150e3, m: 0.05, D: 0.122, note: '12.2 cm, 50 g, 150 kW CO₂ laser; air-breathing then Teflon-ablation rocket mode (flight tests 1998–2003)' };
