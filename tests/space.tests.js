// Checks for the Space Propulsion solvers (nuclear thermal, electric and beamed propulsion), mostly against the
// worked examples in the Aero 335 lectures 21–26.
import * as N from '../js/solvers/nuclear.js';
import * as E from '../js/solvers/electric.js';
import * as B from '../js/solvers/beamed.js';
export function spaceTests(log) {
  const near = (name, v, ref, tol) => log(name, Math.abs(v - ref) <= tol, `got ${(+v).toPrecision(6)}, expected ${ref} (±${tol})`);
  const rel = (name, v, ref, r) => log(name, Math.abs(v - ref) <= r * Math.abs(ref), `got ${(+v).toPrecision(6)}, expected ${(+ref).toPrecision(6)} (±${r * 100}%)`);
  log('space solvers load', true);
  const fin = o => Object.values(o).every(v => typeof v !== 'number' || Number.isFinite(v));

  // ---- nuclear thermal (lecture 21)
  near('L21: typical thermal reactor k = 1.00', N.sixFactor({ eps: 1.03, Lf: 0.97, p: 0.71, Lt: 0.99, f: 0.79, eta: 1.8 }).k, 0.99862, 1e-4);
  rel('L21: k = 1.001 for 1 s → ×21 916', N.population(1.001, { t: 1 }), 21916.7, 1e-3);
  rel('L21: k = 0.999 for 1 s → ×4.517e-5', N.population(0.999, { t: 1 }), 4.5173e-5, 1e-3);
  rel('L21: 190 MeV = 3.04e-11 J', N.USABLE_MEV * N.MEV, 3.04e-11, 1e-3);
  near('fission energy rows sum to 200 MeV', N.FISSION_ENERGY.reduce((a, r) => a + r.MeV, 0), 200, 0);
  const al = (T, p) => N.h2Dissociation(T, p).alpha;
  log('H₂ dissociation grows with T, falls with p', al(3500, 1e5) > al(3000, 1e5) && al(3000, 1e5) > al(3000, 1e6), `α(3500,1bar) ${al(3500, 1e5).toFixed(4)}, α(3000,1bar) ${al(3000, 1e5).toFixed(4)}, α(3000,10bar) ${al(3000, 1e6).toFixed(4)}`);
  const ntr = o => N.ntrPerformance({ Tc: 3000, pc: 40e5, eps: 100, F: 333e3, ...o });
  log('NTR: dissociation raises Isp at 3000 K', ntr({ dissociation: true }).IspVac > ntr({ dissociation: false }).IspVac, `${ntr({ dissociation: true }).IspVac.toFixed(1)} vs ${ntr({ dissociation: false }).IspVac.toFixed(1)} s`);
  const sc = ntr({ Tc: 2700 }).IspVac;
  log('NTR: Isp in the solid-core range at 2700 K, ε 100', sc > 780 && sc < 1000, `${sc.toFixed(1)} s`);
  log('nuclear: finite at extremes', [0.5, 1.5].every(k => Number.isFinite(N.population(k, { t: 1e-3 })))
    && [500, 3500].every(Tc => fin(N.ntrPerformance({ Tc, pc: 40e5, eps: 100, F: 1 }))), '');

  // ---- EP fundamentals (lecture 21)
  near('L21: F/P = 0.11 N/kW at η 0.6, uₑ 11 km/s', E.thrustPerPower(0.6, 11e3) * 1e3, 0.109, 0.001);
  const mo = { F: 0.1, eta: 0.6, alpha: 0.02, dt: 365 * 86400 }, opt = E.optimumUe(mo), tot = ue => E.systemMass({ ...mo, ue }).total;
  log('optimum uₑ minimises total mass', tot(opt) < tot(0.9 * opt) && tot(opt) < tot(1.1 * opt), `uₑ,opt ${opt.toFixed(0)} m/s`);
  rel('uₑ ↔ Isp round-trips', E.ueFromIsp(E.ispFromUe(31234)), 31234, 1e-12);
  rel('jet power = ½ F uₑ', E.jetPower(0.2, 30000), 3000, 1e-12);
  log('EP fundamentals: finite at extremes', [0.01, 1].every(eta => fin(E.systemMass({ F: 0.1, ue: 3e4, eta, alpha: 1e-3, dt: 86400 })))
    && Number.isFinite(E.optimumUe({ eta: 0.01, alpha: 1, dt: 86400 })), '');

  // ---- electrothermal (lectures 21–22)
  rel('L21: H₂ at 3000 K, cp 2e4 → uₑ ≈ 11 km/s', E.idealUe({ cp: 2e4, Tc: 3000 }), 10954, 0.01);
  rel('L22: 60 % dissociated H₂, ξ = 0 → 1.95e4 m/s', E.hydrogenUe({ T: 3000, dissoc: 0.6, xi: 0 }).ue, 1.95e4, 0.02);
  rel('L22: 60 % dissociated H₂, ξ = 1 → 1.10e4 m/s', E.hydrogenUe({ T: 3000, dissoc: 0.6, xi: 1 }).ue, 1.10e4, 0.02);
  near('L22: worked species fractions conserve atoms', E.hydrogenMix({ a2: 0.3, a1: 0.4, a2p: 0.3, a1p: 0.4 }).atomCheck, 1, 1e-12);
  near('L22: efficiency is the product of the three', E.efficiency({ etaF: 0.8, etaN: 0.9, etaH: 0.75 }), 0.54, 1e-12);
  const HZ = [[0, 1659, 229.4], [0.2, 1502, 226.9], [0.4, 1343, 225.4], [0.6, 1182, 223.6], [0.8, 1023, 220.9], [1, 863, 216.7]];
  for (const [x, T, Isp] of HZ) {
    const r = E.hydrazine(x);
    near(`L22: hydrazine x = ${x}, adiabatic T`, r.T, T, 5);
    near(`L22: hydrazine x = ${x}, table Isp`, r.IspTable, Isp, 1e-9);
    rel(`hydrazine x = ${x}: frozen-expansion Isp near the table`, r.Isp, Isp, 0.12);
  }
  const hzI = HZ.map(([x]) => E.hydrazine(x).Isp);
  log('L22: hydrazine Isp is best at x → 0 and falls with x', hzI.every((v, i) => i === 0 || v < hzI[i - 1]), hzI.map(v => v.toFixed(1)).join(' '));
  const xs = Array.from({ length: 21 }, (_, i) => i / 20), cs = xs.map(x => E.hydrazine(x).cstar), xm = xs[cs.indexOf(Math.max(...cs))];
  log('L22: hydrazine c* peaks near x ≈ 0.3', xm >= 0.2 && xm <= 0.4, `peak at x = ${xm}`);
  const Is = [800, 1200, 1600], lo = E.frozenEfficiencyCurve({ p: 0.01 * 101325, Isps: Is }), hi = E.frozenEfficiencyCurve({ p: 1 * 101325, Isps: Is });
  log('η̂_f falls with Isp and rises with pressure', lo[0] > lo[2] && hi.every((v, i) => v > lo[i]), `0.01 atm ${lo.map(v => v.toFixed(2))}, 1 atm ${hi.map(v => v.toFixed(2))}`);
  rel('L22: resistojet Isp = 2η P₀/(g₀F)', E.resistojetIsp({ etaHx: 0.8, P0: 500, F: 0.25 }), 2 * 0.8 * 500 / (9.80665 * 0.25), 1e-12);
  log('Schottky lowering raises emission', E.richardson({ T: 3000, phi: E.phiEff({ phiW: 4.5, E: 1e8 }) }) > E.richardson({ T: 3000, phi: 4.5 }), '');
  log('electrothermal: finite at extremes', [300, 5000].every(T => fin(E.hydrogenUe({ T, dissoc: 0.99, xi: 1 })))
    && [0, 1].every(x => fin(E.hydrazine(x))) && Number.isFinite(E.resistojetIsp({ etaHx: 0.8, P0: 0, F: 0.1 }))
    && E.frozenEfficiencyCurve({ p: 1, Isps: [100, 5000] }).every(v => Number.isFinite(v) || Number.isNaN(v)), '');

  const ep0 = E.etPerformance({ prop: 'H2', Tc: 3000, pc: 0.01 * 101325, P: 2000, etaH: 1, etaN: 1, xi: 0 });
  rel('ET performance: H₂ at 0.01 atm, 3000 K, equilibrium → L22 1.95e4 m/s', ep0.ue, 1.95e4, 0.05);
  const ep1 = E.etPerformance({ prop: 'N2H4', Tc: 2500, pc: 1e5, P: 2000, etaH: 0.85, etaN: 0.9, xi: 1, x: 0.4 });
  const bsum = Object.values(ep1.budget).reduce((a, b) => a + b, 0);
  near('ET performance: the energy budget adds up to the electrical power', bsum, 1, 1e-9);
  rel('ET performance: jet power = η P', 0.5 * ep1.F * ep1.ue, ep1.eta * 2000, 1e-9);
  log('ET performance: frozen flow grows with ξ', E.etPerformance({ prop: 'H2', Tc: 4000, pc: 1e5, P: 2000, etaH: 0.9, etaN: 0.9, xi: 1 }).budget.frozen
    > E.etPerformance({ prop: 'H2', Tc: 4000, pc: 1e5, P: 2000, etaH: 0.9, etaN: 0.9, xi: 0.2 }).budget.frozen, '');
  log('ET performance: finite at extremes', ['H2', 'He', 'Ar', 'NH3', 'N2H4'].every(prop => [300, 12000].every(Tc => fin(E.etPerformance({ prop, Tc, pc: 1e3, P: 1e-3, etaH: 0.05, etaN: 0.05, xi: 1, x: 1 })))), '');

  // ---- charged particles (lectures 23–24)
  rel('Xe at 3 eV: electron mean speed √(8kT/πm)', E.thermalSpeed({ T: 3 * E.QE / E.KB, m: E.ME }), 1.1592e6, 1e-3);
  rel('Xe at 3 eV: Xe⁺ mean speed √(8kT/πm)', E.thermalSpeed({ T: 3 * E.QE / E.KB, m: E.species('Xe+').m }), 2369.5, 1e-3);
  rel('Bohr: Lyman-α 121.6 nm', E.photon({ n1: 2, n2: 1 }).lambda, 121.6e-9, 2e-3);
  rel('Bohr: ground state −13.6 eV', E.bohrLevel(1) / E.QE, -13.6057, 1e-4);
  const xe = E.species('Xe+');
  rel('Larmor radius = u/Ω', E.larmor({ u: 1e4, q: xe.q, m: xe.m, B: 0.02 }), 1e4 / E.cyclotron({ q: xe.q, m: xe.m, B: 0.02 }), 1e-12);
  rel('cyclotron: electron at 0.02 T, Ω = eB/m', E.cyclotron({ q: E.QE, m: E.ME, B: 0.02 }), 3.5176e9, 1e-4);
  rel('exit speed √(2qΔφ/m): Xe⁺ through 1000 V', E.exitSpeed({ q: xe.q, m: xe.m, dphi: 1000 }), 38330, 2e-3);
  {
    const el = E.species('e'), B = 0.01, Om = E.cyclotron({ q: el.q, m: el.m, B }), dt = 2 * Math.PI / Om / 200;
    let st = { x: 0, y: 0, vx: 3e5, vy: 0 }; const v0 = 3e5;
    for (let i = 0; i < 1e4; i++) st = E.pushParticle(st, { q: el.q, m: el.m, E: [0, 0], B, dt });
    log('Boris pusher conserves speed with E = 0 over 10⁴ steps', Math.abs(Math.hypot(st.vx, st.vy) - v0) / v0 < 1e-10, '');
    st = { x: 0, y: 0, vx: 0, vy: 0 };
    const steps = 20 * 200;
    for (let i = 0; i < steps; i++) st = E.pushParticle(st, { q: el.q, m: el.m, E: [100, 0], B, dt });
    const drift = Math.hypot(st.x, st.y) / (steps * dt);
    rel('E×B drift recovered by the pusher', drift, E.exbDrift({ E: 100, B }), 1e-3);
  }
  rel('mean free path λ = 1/(nQ)', E.meanFreePath({ n: 1e19, Q: 1e-19 }), 1, 1e-12);
  log('particles: finite at extremes', fin({ a: E.larmor({ u: 1e4, q: xe.q, m: xe.m, B: 0 }), b: E.exbDrift({ E: 0, B: 0 }), c: E.exbDrift({ E: 1e5, B: 0 }),
    d: E.cyclotron({ q: xe.q, m: xe.m, B: 0 }), e: E.meanFreePath({ n: 0, Q: 1e-19 }), f: E.exitSpeed({ q: xe.q, m: xe.m, dphi: 0 }) })
    && fin(E.pushParticle({ x: 0, y: 0, vx: 0, vy: 0 }, { q: xe.q, m: xe.m, E: [0, 0], B: 0, dt: 1e-6 })), '');

  // ---- ion engines (lecture 23)
  {
    const q = E.ionEngine({ prop: 'Kr', Vb: 4000, Va: 0, xa: 2e-3, D: 0.25, F: 1 });
    rel('L23 quiz: ion velocity', q.ui, 96090.6, 1e-4);
    rel('L23 quiz: beam current', q.Jb, 12.0113, 1e-4);
    rel('L23 quiz: jet power', q.Pj, 48045.3, 1e-4);
    rel('L23 quiz: minimum beam area', q.Amin, 0.031765, 1e-4);
    rel('thrust density limit = (8ε₀/9)(Δϕ/xₐ)²', q.thrustDensityMax, 8 * E.EPS0 / 9 * (4000 / 2e-3) ** 2, 1e-12);
    rel('F ≤ (2πε₀/9)R²Δϕ² matches area form', q.Fmax, 2 * Math.PI * E.EPS0 / 9 * (0.25 / 2e-3) ** 2 * 4000 ** 2, 1e-9);
    near('Child–Langmuir ϕ(xₐ) = 0', E.clPotential({ dphi: 1000, xa: 1e-3, x: 1e-3 }), 0, 1e-9);
    near('Child–Langmuir ϕ(0) = Δϕ', E.clPotential({ dphi: 1000, xa: 1e-3, x: 0 }), 1000, 1e-9);
    const M = 83.6 * E.MU;
    rel('Child–Langmuir j_max = (4ε₀/9)√(2q/M)Δϕ^1.5/xₐ²', E.childLangmuir({ M, dphi: 4000, xa: 2e-3 }), 4 * E.EPS0 / 9 * Math.sqrt(2 * E.QE / M) * 4000 ** 1.5 / 4e-6, 1e-12);
    log('limited flag set when F > Fmax', !q.limited && E.ionEngine({ prop: 'Kr', Vb: 4000, Va: 0, xa: 2e-3, D: 0.1, F: 1 }).limited, '');
    const w = E.ionEngine({ prop: 'Xe', Vb: 1100, Va: -180, xa: 1e-3, D: 0.28, F: 0.092, mdot: 3.2e-6, Jd: 13, Vd: 25, Jn: 1.5, Vn: 15, Pmisc: 20 });
    log('ion engine: efficiencies between 0 and 1', [w.etaU, w.etaEl, w.eta].every(v => v > 0 && v <= 1), `η_u ${w.etaU.toFixed(3)}, η_el ${w.etaEl.toFixed(3)}`);
    log('ion engine: finite at extremes', fin(E.ionEngine({ prop: 'Xe', Vb: 100, Va: 0, xa: 0.2e-3, D: 0.05, F: 0 })) && fin(E.ionEngine({ prop: 'Ar', Vb: 5000, Va: -500, xa: 5e-3, D: 0.5, F: 2 })), '');
  }

  // ---- Hall thrusters and hollow cathodes (lecture 24)
  {
    const h = E.hall({ prop: 'Xe', Vd: 300, Jd: 4.5, phiC: 15, i: 0.2 });
    rel('Hall: η = (1−i)(1−|φc|/Vd)', h.eta, 0.8 * (1 - 15 / 300), 1e-12);
    rel('Hall: Pj = (1−i) Jd φa equals ½ F uᵢ', h.Pj, 0.5 * h.F * h.ui, 1e-9);
    rel('Hall: uᵢ = √(2⟨Z⟩qφa/M)', h.ui, Math.sqrt(2 * E.QE * 285 / (131.29 * E.MU)), 1e-9);
    const C = E.CATHODE_MATERIALS;
    log('LaB₆ emits less than BaO-W at 1500 K but survives hotter',
      E.richardsonCathode({ material: 'LaB6', T: 1500 }) < E.richardsonCathode({ material: 'BaOW', T: 1500 }) && C.LaB6.Tmax > C.BaOW.Tmax, '');
    rel('Richardson with φ_eff = φ₀ + αT: LaB₆ at 1700 K', E.richardsonCathode({ material: 'LaB6', T: 1700 }),
      0.5 * 120e4 * 1700 ** 2 * Math.exp(-(2.66 + 1.23e-4 * 1700) * E.QE / (E.KB * 1700)), 1e-9);
    log('hall: finite at extremes', fin(E.hall({ prop: 'Xe', Vd: 300, Jd: 4.5, phiC: 15, i: 1 })) && fin(E.hall({ prop: 'Kr', Vd: 15, Jd: 4.5, phiC: 15, i: 0.2 }))
      && fin(E.hall({ prop: 'Xe', Vd: 10, Jd: 0, phiC: 15, i: 0.2, Z: 2 })), '');
  }

  // ---- electromagnetic thrusters (lecture 25)
  {
    const p = E.maecker({ J: 20e3, ra: 0.05, rc: 0.01 });
    rel('Maecker parts sum to the total', p.blowCyl + p.blowCone + p.pump, p.F, 1e-12);
    rel('Maecker: F ∝ J²', E.maecker({ J: 40e3, ra: 0.05, rc: 0.01 }).F / p.F, 4, 1e-12);
    rel('Maecker pumping part = μJ²/8π', p.pump, E.MU0 * 20e3 ** 2 / (8 * Math.PI), 1e-12);
    rel('Maecker total = (μJ²/4π)(ln(ra/rc) + 3/4)', p.F, E.MU0 * 20e3 ** 2 / (4 * Math.PI) * (Math.log(5) + 0.75), 1e-12);
    rel('railgun F = LJB', E.railgun({ L: 0.1, J: 1e5, B: 2 }), 2e4, 1e-12);
    const l = E.lfa({ J: 20e3, ra: 0.05, rc: 0.01, mdot: 6e-3, V: 150 });
    rel('LFA: uₑ = F/ṁ and P = VJ', l.ue * 6e-3 + l.P, p.F + 150 * 20e3, 1e-12);
    rel('PPT: time-averaged thrust = impulse bit × rate', E.ppt({ Ibit: 1e-3, rate: 2 }).Fmean, 2e-3, 1e-12);
    const z = E.lfa({ J: 20e3, ra: 0.05, rc: 0.01, mdot: 0, V: 150 });
    log('electromagnetic: finite at extremes (ṁ → 0 leaves uₑ undefined, not Infinity)', !Number.isFinite(z.ue) && z.ue !== Infinity && Number.isFinite(z.F)
      && fin(E.maecker({ J: 0, ra: 0.05, rc: 0.05 })) && fin(E.lfa({ J: 1e6, ra: 0.5, rc: 0.001, mdot: 1, V: 1000 })), '');
  }

  // ---- beamed energy and sails (lecture 26)
  {
    rel('L26: mirror sail Cm = 6.67 nN/W', B.photonCm(1), 6.6713e-9, 1e-4);
    rel('L26: absorber Cm = 1/c', B.photonCm(0), 1 / B.C, 1e-12);
    rel('L26: 9.11 µN/m² at 1 AU', B.sail({ A: 1, reflect: 1, au: 1, sigma: 1 }).F, 9.113e-6, 1e-3);
    rel('sail thrust falls as 1/r²', B.sail({ A: 1, reflect: 1, au: 2, sigma: 1 }).F * 4, B.sail({ A: 1, reflect: 1, au: 1, sigma: 1 }).F, 1e-12);
    const w0 = 0.5, lambda = 1.06e-6, z0 = B.rayleigh({ w0, lambda });
    rel('Rayleigh range z₀ = πw₀²/λ', z0, Math.PI * w0 * w0 / lambda, 1e-12);
    rel('spot at z₀ is √2 w₀', B.spot({ w0, lambda, z: z0 }), Math.SQRT2 * w0, 1e-12);
    rel('far-field half-angle λ/(πw₀)', B.halfAngle({ w0, lambda }), lambda / (Math.PI * w0), 1e-12);
    const near_ = B.receivedFraction({ w0: 1, lambda, z: 1e3, R: 5 }), far = B.receivedFraction({ w0: 1, lambda, z: 1e12, R: 5 });
    log('received fraction → 1 near and → 0 far (Kp → 0, Kp → ∞)', near_.frac > 0.999999 && far.frac < 1e-6 && far.Kp > near_.Kp, `${near_.frac} ${far.frac}`);
    rel('far-field received fraction = 1 − exp(−2π²/Kp²) (lecture form)', B.receivedFraction({ w0: 1, lambda, z: 1e7, R: 2 }).farField, 1 - Math.exp(-2 * Math.PI ** 2 / (lambda * 1e7 / 2) ** 2), 1e-12);
    log('MagSail reflects protons only when r_L ≪ R', B.magsail({ B: 1e-5, R: 50e3 }).reflects && !B.magsail({ B: 1e-8, R: 50e3 }).reflects, '');
    rel('laser Isp = √(2kT/M)/g₀', B.laserIsp({ T: 2e4, M: 0.028 }), Math.sqrt(2 * 8.314462618 * 2e4 / 0.028) / 9.80665, 1e-6);
    log('beamed: finite at extremes', fin(B.receivedFraction({ w0: 1, lambda, z: 0, R: 5 })) && fin(B.receivedFraction({ w0: 1, lambda, z: 1e6, R: 0 }))
      && fin(B.spot({ w0: 1, lambda, z: 0 })) && fin(B.intensity({ P0: 1e6, w0: 1, lambda, r: 0, z: 0 })), '');
  }

  // ---- final-review fixes
  {
    const lg = N.populationLog10(1.22, { t: 1 });
    rel('neutron growth past 1e308 stays finite as log₁₀ (k = 1.22, τ = 1e-4 s)', lg, 1e4 * Math.log10(1.22), 1e-12);
    rel('log₁₀ growth agrees with k^(t/τ) where that is finite', 10 ** N.populationLog10(1.001, { t: 1 }), N.population(1.001, { t: 1 }), 1e-9);
    const nf = B.receivedFraction({ w0: 20, lambda: 1.06e-6, z: 1e3, R: 0.1 });
    log('received fraction uses the exact Gaussian share in the near field (w₀ 20 m, R 0.1 m → ≈ 5e-5)', nf.frac < 1e-3 && Math.abs(nf.frac - (1 - Math.exp(-2 * 0.01 / nf.w ** 2))) < 1e-12, String(nf.frac));
  }
}
