// Fatigue, fracture and composite laminates (no DOM).
// Units: fatigue and fracture stresses in MPa, crack lengths in m, K in MPa·√m, da/dN in m/cycle.
// Laminates: moduli in GPa (converted to MPa inside), strengths in MPa, ply thickness in mm, so A is in N/mm,
// B in N, D in N·mm, line loads N in N/mm and moments M in N·mm/mm.
import { solveSmall } from '../lib/linalg.js';

// ---------------------------------------------------------------- stress-life (S–N) ----------
// Each material: ultimate Su and yield Sy (MPa), and one long-life fatigue strength Sf at Nf cycles for polished,
// fully reversed rotating-beam specimens. Steels and titanium level off there (an endurance limit); aluminum and
// nickel alloys keep falling, so Sf is quoted at a cycle count instead. Approximate handbook values (Shigley,
// MIL-HDBK-5 / MMPDS, Dowling): good for learning, check a handbook before designing.
export const FATIGUE_MATERIALS = {
  steel1020: { label: 'Steel 1020, hot rolled', Su: 380, Sy: 210, Sf: 190, Nf: 1e6, endurance: true, kind: 'steel', E: 200e3 },
  steel4130: { label: 'Steel 4130, normalized', Su: 670, Sy: 435, Sf: 335, Nf: 1e6, endurance: true, kind: 'steel', E: 205e3 },
  steel4340: { label: 'Steel 4340, quenched & tempered', Su: 1172, Sy: 1103, Sf: 586, Nf: 1e6, endurance: true, kind: 'steel', E: 205e3 },
  al2024: { label: 'Aluminum 2024-T3', Su: 483, Sy: 345, Sf: 138, Nf: 5e8, endurance: false, kind: 'al', E: 73.1e3 },
  al6061: { label: 'Aluminum 6061-T6', Su: 310, Sy: 276, Sf: 96.5, Nf: 5e8, endurance: false, kind: 'al', E: 68.9e3 },
  al7075: { label: 'Aluminum 7075-T6', Su: 572, Sy: 503, Sf: 159, Nf: 5e8, endurance: false, kind: 'al', E: 71.7e3 },
  ti64: { label: 'Titanium Ti-6Al-4V', Su: 950, Sy: 880, Sf: 510, Nf: 1e7, endurance: true, kind: 'ti', E: 113.8e3 },
  in718: { label: 'Inconel 718, aged', Su: 1400, Sy: 1170, Sf: 600, Nf: 1e7, endurance: false, kind: 'ni', E: 200e3 },
};

// Fraction of Su reached at 10³ cycles (Shigley's f, about 0.9 below 490 MPa falling to 0.77 at 1400 MPa)
export function fAt1e3(Su) { const t = Math.max(0, Math.min(1, (Su - 490) / 910)); return 0.9 - 0.13 * t; }

// Marin factors (Shigley). Surface: ka = a·Su^b with Su in MPa.
export const SURFACES = {
  polished: { label: 'Mirror polished', a: 1, b: 0 },
  ground: { label: 'Ground', a: 1.58, b: -0.085 },
  machined: { label: 'Machined or cold drawn', a: 4.51, b: -0.265 },
  hotrolled: { label: 'Hot rolled', a: 57.7, b: -0.718 },
  forged: { label: 'As forged', a: 272, b: -0.995 },
};
export const LOADINGS = { bending: { label: 'Bending', kc: 1 }, axial: { label: 'Axial', kc: 0.85 }, torsion: { label: 'Torsion', kc: 0.59 } };
export const RELIABILITY = [[0.5, 1], [0.9, 0.897], [0.95, 0.868], [0.99, 0.814], [0.999, 0.753], [0.9999, 0.702]];

export function marin({ Su, surface = 'polished', d = 7.6, loading = 'bending', reliability = 0.5 }) {
  const s = SURFACES[surface] || SURFACES.polished;
  const ka = Math.min(1, s.a * Su ** s.b);
  // size factor for a round bar in bending or torsion (none for axial loading)
  let kb = 1;
  if (loading !== 'axial') kb = d <= 2.79 ? 1 : d <= 51 ? 1.24 * d ** -0.107 : 1.51 * Math.min(d, 254) ** -0.157;
  kb = Math.min(1, kb);
  const kc = (LOADINGS[loading] || LOADINGS.bending).kc;
  const ke = (RELIABILITY.find(r => Math.abs(r[0] - reliability) < 1e-9) || RELIABILITY[0])[1];
  return { ka, kb, kc, ke, k: ka * kb * kc * ke };
}

// Peterson's notch sensitivity q = 1/(1 + a/r) with the characteristic length a (mm)
export function notchSensitivity(mat, r) {
  const a = mat.kind === 'al' ? 0.51 : 0.0254 * (2070 / mat.Su) ** 1.8;
  const q = 1 / (1 + a / Math.max(r, 1e-6));
  return { a, q };
}
export const fatigueNotchFactor = (Kt, q) => 1 + q * (Kt - 1);

// The S–N curve of a material (fully reversed amplitude against cycles), with the Marin factor k phased in
// between 10³ cycles (no effect) and the long-life point (full effect), Shigley's way of modifying the curve.
export function snCurve(mat, { k = 1 } = {}) {
  const Su = mat.Su, f = fAt1e3(Su), S3 = f * Su;
  const b = Math.log10(mat.Sf / S3) / Math.log10(mat.Nf / 1e3);   // Basquin exponent (negative)
  const lgNf = Math.log10(mat.Nf);
  const kk = Math.min(1, k);
  const mod = N => kk ** Math.max(0, Math.min(1, (Math.log10(N) - 3) / (lgNf - 3)));
  const raw = N => Math.min(Su, S3 * (N / 1e3) ** b);
  const Sa = N => {
    if (!(N > 0)) return Su;
    if (mat.endurance && N >= mat.Nf) return mat.Sf * kk;
    return raw(N) * mod(N);
  };
  const Se = mat.endurance ? mat.Sf * kk : 0;
  // cycles to failure at a fully reversed amplitude (Infinity below the endurance limit)
  const life = Sar => {
    if (!(Sar > 0)) return Infinity;
    if (Sar >= Su) return 1;
    if (mat.endurance && Sar <= Se) return Infinity;
    let lo = 0, hi = 14;   // bisection in log10 N on the monotonically falling curve
    if (Sa(10 ** hi) > Sar) return 10 ** hi;
    for (let i = 0; i < 80; i++) { const m = (lo + hi) / 2; if (Sa(10 ** m) > Sar) lo = m; else hi = m; }
    return 10 ** ((lo + hi) / 2);
  };
  return { Sa, life, b, S3, f, Se, sfp: Su + 345, k: kk };
}

// Equivalent fully reversed amplitude for an amplitude sa and mean sm (MPa). Compressive means are treated as
// harmless (the usual conservative choice) except for SWT, which uses σmax directly.
export const MEAN_METHODS = {
  goodman: { label: 'Goodman', eq: 'σa/S_ar + σm/Su = 1' },
  gerber: { label: 'Gerber', eq: 'σa/S_ar + (σm/Su)² = 1' },
  soderberg: { label: 'Soderberg', eq: 'σa/S_ar + σm/Sy = 1' },
  morrow: { label: 'Morrow', eq: 'σa/S_ar + σm/σf′ = 1' },
  swt: { label: 'Smith–Watson–Topper', eq: 'S_ar = √(σmax·σa)' },
};
export function equivalentAmplitude(sa, sm, mat, method = 'goodman') {
  sa = Math.abs(sa);
  const Su = mat.Su, Sy = mat.Sy, sfp = mat.Su + 345;
  if (method === 'swt') { const smax = sm + sa; return smax > 0 ? Math.sqrt(smax * sa) : 0; }
  if (sm <= 0) return sa;
  const lim = method === 'soderberg' ? Sy : method === 'morrow' ? sfp : Su;
  if (sm >= lim) return Infinity;
  if (method === 'gerber') return sa / (1 - (sm / Su) ** 2);
  return sa / (1 - sm / lim);
}

// Safety factor at a target life: the factor n by which the whole loading (amplitude and mean together) can be
// scaled before the equivalent amplitude reaches the curve at that life. Also the static (Langer) yield factor.
export function fatigueSafety(sa, sm, mat, method, curve, Ntarget) {
  const S = Ntarget === Infinity ? (curve.Se || curve.Sa(1e9)) : curve.Sa(Ntarget);
  const g = n => equivalentAmplitude(n * sa, n * sm, mat, method) - S;
  let lo = 0, hi = 1;
  if (!(sa > 0 || sm > 0)) return { n: Infinity, nYield: Infinity, S };
  while (g(hi) < 0 && hi < 1e6) hi *= 2;
  for (let i = 0; i < 80; i++) { const m = (lo + hi) / 2; if (g(m) < 0) lo = m; else hi = m; }
  const nYield = mat.Sy / (Math.abs(sa) + Math.abs(sm));
  return { n: (lo + hi) / 2, nYield, S };
}

// Constant-life line on the Haigh diagram: allowable amplitude against mean for each method
export function haighLine(mat, method, S, sm) {
  const Su = mat.Su, Sy = mat.Sy, sfp = mat.Su + 345;
  if (sm <= 0 && method !== 'swt') return S;
  switch (method) {
    case 'goodman': return Math.max(0, S * (1 - sm / Su));
    case 'gerber': return Math.max(0, S * (1 - (sm / Su) ** 2));
    case 'soderberg': return Math.max(0, S * (1 - sm / Sy));
    case 'morrow': return Math.max(0, S * (1 - sm / sfp));
    case 'swt': { // σa(σa + σm) = S² → σa = (−σm + √(σm² + 4S²))/2
      return (-sm + Math.sqrt(sm * sm + 4 * S * S)) / 2;
    }
  }
  return S;
}

// ---------------------------------------------------------------- spectra, rainflow and Miner ----------
// Small seeded random generator so a given seed always draws the same history
export function rng(seed = 1) {
  let a = seed >>> 0;
  return () => { a |= 0; a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
}

// Stress histories (MPa) made of turning points.
//  gag:    ground–air–ground flights of a transport wing's lower skin: compression on the ground, a 1-g mean in the air
//          with gusts whose sizes fall off exponentially (many small, few large), then landing.
//  blocks: high–low (or low–high) blocks of constant amplitude.
//  random: narrow-band random loading about a mean.
export function loadHistory({ kind = 'gag', flights = 20, s1g = 100, gust = 0.25, gustsPerFlight = 30, ground = -0.25, seed = 7,
  sa1 = 200, n1 = 50, sa2 = 100, n2 = 500, sm = 0, order = 'hilo', rms = 60, nRandom = 400 } = {}) {
  const r = rng(seed), pts = [];
  if (kind === 'gag') {
    for (let f = 0; f < flights; f++) {
      pts.push(ground * s1g);
      for (let i = 0; i < gustsPerFlight; i++) {
        const amp = -Math.log(1 - r() * 0.999) * gust * s1g * 0.45;  // exponential gust sizes
        pts.push(s1g + amp, s1g - amp * (0.6 + 0.4 * r()));
      }
      pts.push(s1g);
    }
    pts.push(ground * s1g);
  } else if (kind === 'blocks') {
    const A = [[sa1, n1], [sa2, n2]], seq = order === 'hilo' ? A : A.slice().reverse();
    pts.push(sm);
    for (const [a, n] of seq) for (let i = 0; i < Math.round(n); i++) pts.push(sm + a, sm - a);
    pts.push(sm);
  } else {
    // sum of a few close frequencies gives a narrow-band signal; sampled at its peaks and valleys
    const w = [1, 1.07, 0.93, 1.13, 0.88].map(x => x * (0.9 + 0.2 * r())), ph = w.map(() => r() * 2 * Math.PI), amp = w.map(() => 0.5 + r());
    const norm = Math.sqrt(amp.reduce((s, a) => s + a * a / 2, 0));
    let prev = null, dir = 0;
    for (let i = 0; i < nRandom * 24; i++) {
      const t = i / 24 * 2 * Math.PI / 1;
      const v = sm + rms / norm * amp.reduce((s, a, k) => s + a * Math.sin(w[k] * t + ph[k]), 0);
      if (prev !== null) { const d = Math.sign(v - prev); if (d && d !== dir) { if (dir) pts.push(prev); dir = d; } }
      prev = v;
    }
    pts.push(prev);
  }
  return reversals(pts);
}

// Keep only the turning points (peaks and valleys)
export function reversals(x) {
  const out = [];
  for (const v of x) {
    if (!isFinite(v)) continue;
    if (out.length && v === out[out.length - 1]) continue;
    if (out.length >= 2) {
      const a = out[out.length - 2], b = out[out.length - 1];
      if ((b - a) * (v - b) > 0) { out[out.length - 1] = v; continue; }   // still going the same way
    }
    out.push(v);
  }
  return out;
}

// Rainflow counting (ASTM E1049-85 three-point method). Returns cycles { range, mean, count (1 or ½), from, to }.
export function rainflow(series) {
  const pts = reversals(series), st = [], out = [];
  for (const p of pts) {
    st.push(p);
    while (st.length >= 3) {
      const X = Math.abs(st[st.length - 1] - st[st.length - 2]), Y = Math.abs(st[st.length - 2] - st[st.length - 3]);
      if (X < Y) break;
      const a = st[st.length - 3], b = st[st.length - 2];
      if (st.length === 3) { out.push({ range: Y, mean: (a + b) / 2, count: 0.5, from: a, to: b }); st.shift(); }
      else { out.push({ range: Y, mean: (a + b) / 2, count: 1, from: a, to: b }); st.splice(st.length - 3, 2); }
    }
  }
  for (let i = 0; i + 1 < st.length; i++) out.push({ range: Math.abs(st[i + 1] - st[i]), mean: (st[i] + st[i + 1]) / 2, count: 0.5, from: st[i], to: st[i + 1] });
  return out;
}

// Palmgren–Miner damage of counted cycles with a mean-stress correction and a stress concentration Kf
export function minerDamage(cycles, mat, curve, method = 'goodman', Kf = 1) {
  let D = 0, n = 0;
  const rows = cycles.map(c => {
    const sa = Kf * c.range / 2, sm = Kf * c.mean;
    const sar = equivalentAmplitude(sa, sm, mat, method);
    const N = sar === Infinity ? 1 : curve.life(sar);
    const d = c.count / N;
    D += d; n += c.count;
    return { ...c, sa, sm, sar, N, d };
  });
  return { rows, D, cycles: n, repeats: D > 0 ? 1 / D : Infinity };
}

// ---------------------------------------------------------------- fracture mechanics ----------
// KIc plane-strain toughness (MPa√m), yield (MPa), Walker crack-growth constants da/dN = C [ΔK/(1−R)^(1−γ)]^m
// (m/cycle with ΔK in MPa√m), and the threshold ΔK_th below which cracks do not grow. Approximate values
// (Dowling Tables 8.1 and 11.2; Barsom & Rolfe for the steel families).
export const FRACTURE_MATERIALS = {
  al2024: { label: 'Aluminum 2024-T3', KIc: 34, Sy: 345, C: 1.42e-11, m: 3.59, gamma: 0.68, dKth: 2.5 },
  al7075: { label: 'Aluminum 7075-T6', KIc: 29, Sy: 503, C: 2.71e-11, m: 3.70, gamma: 0.64, dKth: 2.2 },
  ti64: { label: 'Titanium Ti-6Al-4V, annealed', KIc: 66, Sy: 925, C: 6.86e-12, m: 3.32, gamma: 0.5, dKth: 4 },
  steel4340: { label: 'Steel 4340, high strength', KIc: 59, Sy: 1503, C: 1.36e-10, m: 2.25, gamma: 0.42, dKth: 5 },
  ferritic: { label: 'Ferritic–pearlitic steel (A533-B)', KIc: 200, Sy: 345, C: 6.89e-12, m: 3.0, gamma: 0.5, dKth: 7 },
  ss304: { label: 'Stainless steel 304 (austenitic)', KIc: 200, Sy: 215, C: 5.6e-12, m: 3.25, gamma: 0.5, dKth: 6 },
};

// Geometry factors Y(a, W) with K = Y σ √(πa). Crack length a in m; W is the full plate width.
export const CRACK_GEOMETRIES = {
  center: { label: 'Center crack, length 2a, finite width', Y: (a, W) => { const x = Math.min(0.98, 2 * a / W); return Math.sqrt(1 / Math.cos(Math.PI * x / 2)); }, aMax: W => 0.49 * W, net: (a, W) => W / (W - 2 * a) },
  edge: { label: 'Single edge crack, finite width', Y: (a, W) => { const x = Math.min(0.6, a / W); return 1.12 - 0.231 * x + 10.55 * x ** 2 - 21.72 * x ** 3 + 30.39 * x ** 4; }, aMax: W => 0.6 * W, net: (a, W) => W / (W - a) },
  double: { label: 'Double edge cracks, finite width', Y: (a, W) => { const x = Math.min(0.95, 2 * a / W); return (1.122 - 0.561 * x - 0.205 * x ** 2 + 0.471 * x ** 3 - 0.190 * x ** 4) / Math.sqrt(1 - x); }, aMax: W => 0.475 * W, net: (a, W) => W / (W - 2 * a) },
  infinite: { label: 'Through crack in a wide plate (Y = 1)', Y: () => 1, aMax: W => 0.25 * W, net: () => 1 },
  surface: { label: 'Edge crack in a wide plate (Y = 1.12)', Y: () => 1.12, aMax: W => 0.25 * W, net: () => 1 },
};

export function stressIntensity(geom, a, W, s) { const G = CRACK_GEOMETRIES[geom]; return G.Y(a, W) * s * Math.sqrt(Math.PI * a); }

// Critical crack length where K reaches the toughness (bisection), and the net-section yield crack length
export function criticalCrack(geom, W, s, KIc, Sy) {
  const G = CRACK_GEOMETRIES[geom], aMax = G.aMax(W);
  const f = a => stressIntensity(geom, a, W, s) - KIc;
  let ac = aMax;
  if (f(aMax) > 0) {
    let lo = 1e-9, hi = aMax;
    if (f(lo) >= 0) ac = 0;
    else { for (let i = 0; i < 100; i++) { const m = Math.sqrt(lo * hi); if (f(m) < 0) lo = m; else hi = m; } ac = Math.sqrt(lo * hi); }
  }
  let aY = aMax;
  if (Sy && G.net(aMax, W) * s > Sy) {
    let lo = 0, hi = aMax;
    if (s >= Sy) aY = 0;
    else { for (let i = 0; i < 80; i++) { const m = (lo + hi) / 2; if (G.net(m, W) * s < Sy) lo = m; else hi = m; } aY = (lo + hi) / 2; }
  }
  return { ac, aY, aFail: Math.min(ac, aY), mode: aY < ac ? 'yield' : 'fracture' };
}

// Plastic zone ahead of the tip (Irwin): plane stress (1/π)(K/σy)² in total width, plane strain a third of it
export function plasticZone(K, Sy) { const r = (K / Sy) ** 2 / Math.PI; return { planeStress: r, planeStrain: r / 3 }; }
// Thickness for a valid plane-strain toughness test (ASTM E399): B ≥ 2.5 (KIc/σy)²
export const planeStrainThickness = (KIc, Sy) => 2.5 * (KIc / Sy) ** 2;

// Crack growth rate for a given ΔK and R (Paris when gamma = 1, Walker otherwise); compressive parts ignored
export function growthRate(dK, R, mat, law = 'walker') {
  if (!(dK > 0)) return 0;
  const g = law === 'paris' ? 1 : mat.gamma;
  const eff = R >= 0 ? dK / (1 - R) ** (1 - g) : dK;   // for R < 0, ΔK here is already Kmax
  if (eff < (mat.dKth || 0)) return 0;
  return mat.C * eff ** mat.m;
}

// Integrate crack growth from a0 to failure under constant-amplitude σmax, R. Returns the a–N history.
export function crackGrowth({ geom = 'center', W = 0.2, a0 = 0.002, smax = 100, R = 0.1, mat, law = 'walker', aEnd = null, steps = 600 }) {
  const smin = R * smax, dS = R >= 0 ? smax - smin : smax;   // compression closes the crack
  const crit = criticalCrack(geom, W, smax, mat.KIc, mat.Sy);
  const af = aEnd ? Math.min(aEnd, crit.aFail) : crit.aFail;
  const out = { a: [a0], N: [0], dK: [], dadN: [], Kmax: [], crit, af, arrested: false };
  if (!(af > a0)) { out.N = [0]; out.life = 0; return out; }
  const rate = a => growthRate(stressIntensity(geom, a, W, dS), R, mat, law);
  const r0 = rate(a0);
  out.dK.push(stressIntensity(geom, a0, W, dS)); out.dadN.push(r0); out.Kmax.push(stressIntensity(geom, a0, W, smax));
  if (r0 === 0) { out.arrested = true; out.life = Infinity; return out; }
  // steps evenly spaced in log a, each integrated with Simpson's rule on dN = da / (da/dN)
  const la0 = Math.log(a0), la1 = Math.log(af);
  let N = 0;
  for (let i = 1; i <= steps; i++) {
    const aL = Math.exp(la0 + (la1 - la0) * (i - 1) / steps), aR = Math.exp(la0 + (la1 - la0) * i / steps), aM = (aL + aR) / 2;
    const rL = rate(aL), rM = rate(aM), rR = rate(aR);
    if (!(rL > 0 && rM > 0 && rR > 0)) { out.arrested = true; break; }
    N += (aR - aL) / 6 * (1 / rL + 4 / rM + 1 / rR);
    out.a.push(aR); out.N.push(N);
    out.dK.push(stressIntensity(geom, aR, W, dS)); out.dadN.push(rR); out.Kmax.push(stressIntensity(geom, aR, W, smax));
  }
  out.life = out.arrested ? Infinity : N;
  return out;
}

// Closed-form Paris life for constant Y (m ≠ 2): N = 2 / [(m−2) C (YΔσ√π)^m] · (a0^(1−m/2) − af^(1−m/2))
export function parisLifeClosed(a0, af, dS, Y, C, m) {
  const k = C * (Y * dS * Math.sqrt(Math.PI)) ** m;
  if (Math.abs(m - 2) < 1e-9) return Math.log(af / a0) / k;
  return 2 / ((m - 2) * k) * (a0 ** (1 - m / 2) - af ** (1 - m / 2));
}

// Cycles at which the crack reaches a given length (interpolated on the a–N history)
export function cyclesAt(hist, a) {
  const A = hist.a, N = hist.N;
  if (a <= A[0]) return 0;
  for (let i = 1; i < A.length; i++) if (A[i] >= a) { const t = (a - A[i - 1]) / (A[i] - A[i - 1]); return N[i - 1] + t * (N[i] - N[i - 1]); }
  return NaN;
}
export function crackAt(hist, n) {
  const A = hist.a, N = hist.N;
  if (n <= 0) return A[0];
  for (let i = 1; i < N.length; i++) if (N[i] >= n) { const t = (n - N[i - 1]) / (N[i] - N[i - 1] || 1); return A[i - 1] + t * (A[i] - A[i - 1]); }
  return A[A.length - 1];
}

// ---------------------------------------------------------------- composite laminates ----------
// Unidirectional ply properties: E1, E2, G12 in GPa; strengths Xt, Xc, Yt, Yc, S in MPa; thickness t in mm.
// Classic values from Tsai & Hahn and Daniel & Ishai.
export const PLIES = {
  t300: { label: 'Carbon/epoxy T300/5208', E1: 181, E2: 10.3, G12: 7.17, nu12: 0.28, Xt: 1500, Xc: 1500, Yt: 40, Yc: 246, S: 68, t: 0.125, rho: 1600 },
  as4: { label: 'Carbon/epoxy AS4/3501-6', E1: 142, E2: 10.3, G12: 7.2, nu12: 0.27, Xt: 2280, Xc: 1440, Yt: 57, Yc: 228, S: 71, t: 0.125, rho: 1580 },
  im7: { label: 'Carbon/epoxy IM7/8552', E1: 161, E2: 11.4, G12: 5.17, nu12: 0.32, Xt: 2560, Xc: 1590, Yt: 73, Yc: 185, S: 90, t: 0.131, rho: 1570 },
  boron: { label: 'Boron/epoxy B(4)/5505', E1: 204, E2: 18.5, G12: 5.59, nu12: 0.23, Xt: 1260, Xc: 2500, Yt: 61, Yc: 202, S: 67, t: 0.125, rho: 2000 },
  kevlar: { label: 'Kevlar 49/epoxy', E1: 76, E2: 5.5, G12: 2.3, nu12: 0.34, Xt: 1400, Xc: 235, Yt: 12, Yc: 53, S: 34, t: 0.125, rho: 1460 },
  eglass: { label: 'E-glass/epoxy (Scotchply 1002)', E1: 38.6, E2: 8.27, G12: 4.14, nu12: 0.26, Xt: 1062, Xc: 610, Yt: 31, Yc: 118, S: 72, t: 0.125, rho: 1800 },
};

// Parse stacking-sequence notation: "[0/±45/90]s", "[0/90]2s", "[45/-45/0_2]", "0, 45, -45, 90", "[0₂/90]T".
// Returns angles in degrees from the top ply (z = −h/2) down, or { error }.
export function parseLayup(str) {
  let s = String(str || '').trim().replace(/\s+/g, '').replace(/−/g, '-').replace(/[₀-₉]/g, c => '_' + '₀₁₂₃₄₅₆₇₈₉'.indexOf(c));
  if (!s) return { error: 'Type a stacking sequence, for example [0/±45/90]s' };
  let sym = false, rep = 1;
  const m = s.match(/^\[(.*)\]([0-9]*)([sStT]?)$/);
  let body = s;
  if (m) { body = m[1]; rep = m[2] ? parseInt(m[2], 10) : 1; sym = /s/i.test(m[3]); }
  const toks = body.split(/[\/,;]/).filter(Boolean);
  if (!toks.length) return { error: 'No plies found' };
  const base = [];
  for (const tk of toks) {
    const q = tk.match(/^(±|\+-|∓|-\+)?(-?\+?[0-9.]+)°?(?:_([0-9]+))?$/);
    if (!q) return { error: `Can't read "${tk}"` };
    const v = parseFloat(q[2]), n = q[3] ? parseInt(q[3], 10) : 1;
    if (!isFinite(v) || Math.abs(v) > 180) return { error: `Angle out of range in "${tk}"` };
    const grp = q[1] === '±' || q[1] === '+-' ? [v, -v] : q[1] === '∓' || q[1] === '-+' ? [-v, v] : [v];
    for (let i = 0; i < n; i++) base.push(...grp);
  }
  let seq = [];
  for (let i = 0; i < rep; i++) seq.push(...base);
  if (sym) seq = [...seq, ...seq.slice().reverse()];
  if (seq.length > 200) return { error: 'More than 200 plies' };
  return { angles: seq };
}

// Reduced stiffness Q (MPa) of a ply in its material axes
export function plyQ(p) {
  const E1 = p.E1 * 1e3, E2 = p.E2 * 1e3, G12 = p.G12 * 1e3, n12 = p.nu12, n21 = n12 * E2 / E1, d = 1 - n12 * n21;
  return [[E1 / d, n12 * E2 / d, 0], [n12 * E2 / d, E2 / d, 0], [0, 0, G12]];
}
// Transformed reduced stiffness Q̄ at angle θ (degrees)
export function qBar(Q, th) {
  const c = Math.cos(th * Math.PI / 180), s = Math.sin(th * Math.PI / 180);
  const [Q11, Q12, Q22, Q66] = [Q[0][0], Q[0][1], Q[1][1], Q[2][2]];
  const c2 = c * c, s2 = s * s, c4 = c2 * c2, s4 = s2 * s2, cs = c * s;
  const Qb11 = Q11 * c4 + 2 * (Q12 + 2 * Q66) * s2 * c2 + Q22 * s4;
  const Qb22 = Q11 * s4 + 2 * (Q12 + 2 * Q66) * s2 * c2 + Q22 * c4;
  const Qb12 = (Q11 + Q22 - 4 * Q66) * s2 * c2 + Q12 * (s4 + c4);
  const Qb66 = (Q11 + Q22 - 2 * Q12 - 2 * Q66) * s2 * c2 + Q66 * (s4 + c4);
  const Qb16 = (Q11 - Q12 - 2 * Q66) * cs * c2 + (Q12 - Q22 + 2 * Q66) * cs * s2;
  const Qb26 = (Q11 - Q12 - 2 * Q66) * cs * s2 + (Q12 - Q22 + 2 * Q66) * cs * c2;
  return [[Qb11, Qb12, Qb16], [Qb12, Qb22, Qb26], [Qb16, Qb26, Qb66]];
}

// Strain transformation from laminate (x, y, γxy) to ply material axes (1, 2, γ12)
export function toMaterialStrain(e, th) {
  const c = Math.cos(th * Math.PI / 180), s = Math.sin(th * Math.PI / 180);
  const [ex, ey, gxy] = e;
  return [c * c * ex + s * s * ey + c * s * gxy, s * s * ex + c * c * ey - c * s * gxy, -2 * c * s * ex + 2 * c * s * ey + (c * c - s * s) * gxy];
}
export function toLaminateStress(sig, th) {
  const c = Math.cos(th * Math.PI / 180), s = Math.sin(th * Math.PI / 180);
  const [s1, s2, t12] = sig;
  return [c * c * s1 + s * s * s2 - 2 * c * s * t12, s * s * s1 + c * c * s2 + 2 * c * s * t12, c * s * s1 - c * s * s2 + (c * c - s * s) * t12];
}
const mul3 = (M, v) => M.map(r => r[0] * v[0] + r[1] * v[1] + r[2] * v[2]);

// ABD matrix. plies: [{ angle, mat (ply object), t (mm), degraded? }]. Ply 0 is the top (z = −h/2).
export function abd(plies) {
  const h = plies.reduce((s, p) => s + p.t, 0);
  const A = [[0, 0, 0], [0, 0, 0], [0, 0, 0]], B = [[0, 0, 0], [0, 0, 0], [0, 0, 0]], D = [[0, 0, 0], [0, 0, 0], [0, 0, 0]];
  let z0 = -h / 2;
  const zs = [z0];
  for (const p of plies) {
    const z1 = z0 + p.t, Qb = qBar(plyQ(p.eff || p.mat), p.angle);
    for (let i = 0; i < 3; i++) for (let j = 0; j < 3; j++) {
      A[i][j] += Qb[i][j] * (z1 - z0);
      B[i][j] += Qb[i][j] * (z1 * z1 - z0 * z0) / 2;
      D[i][j] += Qb[i][j] * (z1 ** 3 - z0 ** 3) / 3;
    }
    z0 = z1; zs.push(z0);
  }
  return { A, B, D, h, zs };
}

function inv3(M) {
  const cols = [[1, 0, 0], [0, 1, 0], [0, 0, 1]].map(e => solveSmall(M, e));
  return [0, 1, 2].map(i => [0, 1, 2].map(j => cols[j][i]));
}

// Effective in-plane engineering constants of the laminate (meaningful for symmetric laminates) in GPa
export function effectiveProps(L) {
  const a = inv3(L.A), h = L.h;
  return { Ex: 1 / (h * a[0][0]) / 1e3, Ey: 1 / (h * a[1][1]) / 1e3, Gxy: 1 / (h * a[2][2]) / 1e3, nuxy: -a[0][1] / a[0][0], nuyx: -a[0][1] / a[1][1],
    etaxs: a[0][2] / a[0][0], Exb: 12 / (h ** 3 * inv3(L.D)[0][0]) / 1e3 };
}

// Failure criteria: strength ratio R (load multiplier to failure) for ply stresses σ = [σ1, σ2, τ12] in MPa
export const CRITERIA = { tsaiwu: 'Tsai–Wu', tsaihill: 'Tsai–Hill', maxstress: 'Maximum stress' };
export function strengthRatio(sig, p, crit = 'tsaiwu') {
  const [s1, s2, t] = sig;
  const X1 = s1 >= 0 ? p.Xt : p.Xc, X2 = s2 >= 0 ? p.Yt : p.Yc;
  // ratios by each mode, used for the max-stress criterion and to name the mode for the others
  const r = { fiber: Math.abs(s1) > 0 ? X1 / Math.abs(s1) : Infinity, matrix: Math.abs(s2) > 0 ? X2 / Math.abs(s2) : Infinity, shear: Math.abs(t) > 0 ? p.S / Math.abs(t) : Infinity };
  let mode = r.fiber <= r.matrix && r.fiber <= r.shear ? 'fiber' : r.matrix <= r.shear ? 'matrix' : 'shear';
  let R;
  if (crit === 'maxstress') R = Math.min(r.fiber, r.matrix, r.shear);
  else if (crit === 'tsaihill') {
    const v = (s1 / X1) ** 2 - s1 * s2 / (X1 * X1) + (s2 / X2) ** 2 + (t / p.S) ** 2;
    R = v > 0 ? 1 / Math.sqrt(v) : Infinity;
  } else {
    const F1 = 1 / p.Xt - 1 / p.Xc, F2 = 1 / p.Yt - 1 / p.Yc, F11 = 1 / (p.Xt * p.Xc), F22 = 1 / (p.Yt * p.Yc), F66 = 1 / (p.S * p.S), F12 = -0.5 * Math.sqrt(F11 * F22);
    const a = F11 * s1 * s1 + F22 * s2 * s2 + F66 * t * t + 2 * F12 * s1 * s2, b = F1 * s1 + F2 * s2;
    if (a <= 1e-300) R = b > 0 ? 1 / b : Infinity;
    else R = (-b + Math.sqrt(b * b + 4 * a)) / (2 * a);
  }
  // a matrix crack is named as such when the fiber direction is far from its limit
  if (mode === 'shear') mode = 'matrix';
  return { R, mode, ratios: r };
}

// Solve the laminate under loads N = [Nx, Ny, Nxy] (N/mm) and M = [Mx, My, Mxy] (N·mm/mm), with an optional
// uniform temperature change ΔT (thermal strains need alpha1, alpha2 on the plies; omitted when absent).
export function analyzeLaminate(plies, N, M, crit = 'tsaiwu') {
  const L = abd(plies);
  const K = [...L.A.map((r, i) => [...r, ...L.B[i]]), ...L.B.map((r, i) => [...r, ...L.D[i]])];
  const x = solveSmall(K, [...N, ...M]);
  const e0 = x.slice(0, 3), k = x.slice(3);
  const res = plies.map((p, i) => {
    const pts = [L.zs[i], (L.zs[i] + L.zs[i + 1]) / 2, L.zs[i + 1]].map(z => {
      const e = [e0[0] + z * k[0], e0[1] + z * k[1], e0[2] + z * k[2]];
      const e12 = toMaterialStrain(e, p.angle);
      const s12 = mul3(plyQ(p.eff || p.mat), e12);
      const sxy = toLaminateStress(s12, p.angle);
      const f = strengthRatio(s12, p.mat, crit);
      return { z, e, e12, s12, sxy, ...f };
    });
    const worst = pts.reduce((a, b) => (b.R < a.R ? b : a));
    return { ...p, pts, R: worst.R, mode: worst.mode };
  });
  return { L, e0, k, plies: res, R: Math.min(...res.map(r => r.R)) };
}

// Progressive failure by ply discount: load to first-ply failure, knock down the failed ply (matrix: E2, G12;
// fiber: everything), re-analyze, and repeat until the laminate can carry no more. Returns the sequence of
// failure events with load factors relative to the applied load.
export function progressiveFailure(plies0, N, M, crit = 'tsaiwu', knock = 1e-3) {
  const plies = plies0.map(p => ({ ...p, eff: { ...p.mat }, state: 'intact' }));
  const events = [];
  let lam = 0;
  for (let it = 0; it < plies.length * 2 + 2; it++) {
    const r = analyzeLaminate(plies, N, M, crit);
    let worst = -1, Rmin = Infinity;
    r.plies.forEach((p, i) => { if (plies[i].state !== 'fiber' && p.R < Rmin) { Rmin = p.R; worst = i; } });
    if (worst < 0 || !isFinite(Rmin)) break;
    lam = Math.max(lam, Rmin);
    // every ply failing at this same load fails together
    const same = r.plies.map((q, i) => i).filter(i => plies[i].state !== 'fiber' && Math.abs(r.plies[i].R - Rmin) < 1e-6 * Rmin);
    for (const i of same) {
      const q = plies[i], md = r.plies[i].mode, st = md === 'fiber' || q.state === 'matrix' ? 'fiber' : 'matrix';
      q.state = st;
      if (st === 'matrix') q.eff = { ...q.eff, E2: q.mat.E2 * knock, G12: q.mat.G12 * knock, nu12: q.mat.nu12 * knock };
      else q.eff = { ...q.eff, E1: q.mat.E1 * knock, E2: q.mat.E2 * knock, G12: q.mat.G12 * knock, nu12: q.mat.nu12 * knock };
      events.push({ ply: i, angle: q.angle, mode: md === 'fiber' ? 'fiber' : 'matrix', state: st, load: lam });
    }
    if (plies.every(q => q.state === 'fiber')) break;
    // laminate can no longer carry the load in some direction: the stiffness matrix is close to singular
    const Lc = abd(plies), ref = abd(plies0).A[0][0];
    if (Lc.A[0][0] < ref * 1e-4 && Lc.A[1][1] < ref * 1e-4) break;
  }
  const fiber = events.find(e => e.mode === 'fiber');
  return { events, fpf: events.length ? events[0].load : Infinity, lpf: fiber ? fiber.load : events.length ? events[events.length - 1].load : Infinity };
}

// Effective Ex of the laminate when it is rotated by φ (its whole stack turned), for the polar stiffness plot
export function rotatedModulus(plies, phi) { return effectiveProps(abd(plies.map(p => ({ ...p, angle: p.angle - phi })))).Ex; }

// ---------------------------------------------------------------- material selection ----------
// ρ (kg/m³), E (GPa), σf (MPa: yield for metals and polymers, tensile strength for composites, wood and foams,
// flexural for ceramics). Approximate room-temperature values (Ashby; handbook data).
export const ASHBY = [
  { id: 'al7075', label: 'Aluminum 7075-T6', cls: 'metal', rho: 2810, E: 71.7, s: 503 },
  { id: 'al2024', label: 'Aluminum 2024-T3', cls: 'metal', rho: 2780, E: 73.1, s: 345 },
  { id: 'al2195', label: 'Aluminum–lithium 2195', cls: 'metal', rho: 2710, E: 76, s: 560 },
  { id: 'mg', label: 'Magnesium AZ31B', cls: 'metal', rho: 1770, E: 45, s: 200 },
  { id: 'ti64', label: 'Titanium Ti-6Al-4V', cls: 'metal', rho: 4430, E: 114, s: 880 },
  { id: 'st4340', label: 'Steel 4340', cls: 'metal', rho: 7850, E: 205, s: 1100 },
  { id: 'ss304', label: 'Stainless steel 304', cls: 'metal', rho: 8000, E: 193, s: 215 },
  { id: 'in718', label: 'Inconel 718', cls: 'metal', rho: 8190, E: 200, s: 1170 },
  { id: 'be', label: 'Beryllium', cls: 'metal', rho: 1850, E: 287, s: 240 },
  { id: 'cfrpud', label: 'CFRP, unidirectional (along fibers)', cls: 'composite', rho: 1600, E: 181, s: 1500 },
  { id: 'cfrpqi', label: 'CFRP, quasi-isotropic', cls: 'composite', rho: 1600, E: 55, s: 600 },
  { id: 'gfrpud', label: 'GFRP, unidirectional', cls: 'composite', rho: 1800, E: 38.6, s: 1062 },
  { id: 'gfrpqi', label: 'GFRP, quasi-isotropic', cls: 'composite', rho: 1900, E: 20, s: 250 },
  { id: 'kevlar', label: 'Kevlar/epoxy, unidirectional', cls: 'composite', rho: 1460, E: 76, s: 1400 },
  { id: 'epoxy', label: 'Epoxy', cls: 'polymer', rho: 1200, E: 3, s: 70 },
  { id: 'peek', label: 'PEEK', cls: 'polymer', rho: 1300, E: 3.6, s: 95 },
  { id: 'nylon', label: 'Nylon 6/6', cls: 'polymer', rho: 1140, E: 2.8, s: 70 },
  { id: 'ptfe', label: 'PTFE', cls: 'polymer', rho: 2200, E: 0.5, s: 20 },
  { id: 'alumina', label: 'Alumina', cls: 'ceramic', rho: 3900, E: 370, s: 300 },
  { id: 'sic', label: 'Silicon carbide', cls: 'ceramic', rho: 3150, E: 410, s: 400 },
  { id: 'glass', label: 'Soda-lime glass', cls: 'ceramic', rho: 2500, E: 70, s: 50 },
  { id: 'spruce', label: 'Sitka spruce (along grain)', cls: 'natural', rho: 450, E: 11, s: 70 },
  { id: 'balsa', label: 'Balsa (along grain)', cls: 'natural', rho: 150, E: 3.5, s: 20 },
  { id: 'bamboo', label: 'Bamboo', cls: 'natural', rho: 700, E: 17, s: 150 },
  { id: 'bone', label: 'Bone (cortical)', cls: 'natural', rho: 1900, E: 18, s: 120 },
  { id: 'rohacell', label: 'Rohacell 51 foam', cls: 'foam', rho: 52, E: 0.07, s: 1.9 },
  { id: 'pufoam', label: 'Polyurethane foam', cls: 'foam', rho: 100, E: 0.03, s: 1 },
];
// Performance indices: for a light tie, beam or panel limited by stiffness (E) or strength (σ)
export const INDICES = {
  E: { tie: { n: 1, label: 'E/ρ', why: 'Light, stiff tie (rod in tension)' }, beam: { n: 2, label: 'E^½/ρ', why: 'Light, stiff beam (size free)' }, panel: { n: 3, label: 'E^⅓/ρ', why: 'Light, stiff panel (thickness free)' } },
  s: { tie: { n: 1, label: 'σ/ρ', why: 'Light, strong tie' }, beam: { n: 1.5, label: 'σ^⅔/ρ', why: 'Light, strong beam' }, panel: { n: 2, label: 'σ^½/ρ', why: 'Light, strong panel' } },
};
export function ashbyIndex(m, prop, shape) { const n = INDICES[prop][shape].n; return m[prop] ** (1 / n) / m.rho; }
// Mass of a component, relative to a reference material, when its size is free and the index is fixed
export function relativeMass(m, ref, prop, shape) { return ashbyIndex(ref, prop, shape) / ashbyIndex(m, prop, shape); }
