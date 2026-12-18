// Checks for the Space Propulsion solvers (nuclear thermal, electric and beamed propulsion), mostly against the
// worked examples in the Aero 335 lectures 21–26.
import * as N from '../js/solvers/nuclear.js';
import * as E from '../js/solvers/electric.js';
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
}
