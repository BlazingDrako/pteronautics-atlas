// Checks for the Launch & Reentry solver: the atmosphere fit, launch azimuth and Earth's rotation, the ascent's Δv
// accounting (which must close exactly), payloads against published figures, entry against the Allen–Eggers closed
// form, Sutton–Graves heating, skip and the corridor, the heat shield against the semi-infinite conduction solution,
// and parachute descent against terminal velocity.
import * as L from '../js/solvers/launch.js';

export function launchTests(log) {
  const near = (name, v, ref, tol) => log(name, Math.abs(v - ref) <= tol, `got ${(+v).toPrecision(6)}, expected ${ref} (±${tol})`);
  const rel = (name, v, ref, r) => log(name, Math.abs(v - ref) <= r * Math.abs(ref), `got ${(+v).toPrecision(6)}, expected ${(+ref).toPrecision(6)} (±${r * 100}%)`);
  const D = Math.PI / 180;

  // ---- atmosphere and geometry
  rel('sea-level density 1.225 kg/m³', L.air(0).rho, 1.225, 1e-3);
  rel('Vallado fit at 400 km', L.earthDensity(400e3), 3.725e-12, 1e-9);
  const a85 = L.air(85999).rho, a86 = L.air(86001).rho;
  log('density continuous across 86 km (within 10%)', Math.abs(a86 / a85 - 1) < 0.1, `${a85.toExponential(3)} vs ${a86.toExponential(3)}`);
  rel('Mars surface density', L.air(0, 'mars').rho, L.MARS.rho0, 1e-12);
  near('launcher C_D interpolates (Mach 1.15)', L.launcherCd(1.15), 0.55, 1e-12);
  const az = L.launchAzimuth(28.5 * D, 28.5 * D);
  near('due east when inclination = latitude', az.az / D, 90, 1e-6);
  rel('ground speed at Cape Canaveral ωR cos φ', az.vSite, L.EARTH.w * L.EARTH.R * Math.cos(28.5 * D), 1e-12);
  log('inclination below latitude is unreachable', !L.launchAzimuth(45.9 * D, 28.5 * D).reachable, '');
  log('retrograde orbits fly against the rotation', L.launchAzimuth(34.7 * D, 97 * D).vrot < 0, String(L.launchAzimuth(34.7 * D, 97 * D).vrot));
  const rc = L.EARTH.R + 400e3, vc = Math.sqrt(L.EARTH.mu / rc), oc = L.orbitOf(0, rc, vc, 0);
  near('circular state: e = 0', oc.e, 0, 1e-9);
  near('circular state: periapsis height', oc.hp, 400e3, 1e-3);

  // ---- ascent
  const f9 = L.VEHICLES.find(v => v.id === 'f9'), base = { hTarget: 200e3, lat: 28.5, inc: 28.5 };
  for (const v of L.VEHICLES) {
    const r = L.ascent({ ...v, ...base });
    near(`${v.label}: Δv accounting closes`, r.closure, 0, 1e-3);
    log(`${v.label}: reaches a 200 km orbit`, r.status === 'orbit' && Math.abs(r.orbit.hp - 200e3) < 10e3 && Math.abs(r.orbit.ha - 200e3) < 10e3, `${r.status} ${(r.orbit.hp / 1e3).toFixed(1)} × ${(r.orbit.ha / 1e3).toFixed(1)} km`);
  }
  const rf = L.ascent({ ...f9, ...base });
  log('Falcon 9: gravity loss 1–2 km/s', rf.losses.gravity > 1000 && rf.losses.gravity < 2000, rf.losses.gravity.toFixed(0));
  log('Falcon 9: drag loss under 0.2 km/s', rf.losses.drag > 0 && rf.losses.drag < 200, rf.losses.drag.toFixed(0));
  log('Falcon 9: max-Q 20–40 kPa below 15 km', rf.qmax > 20e3 && rf.qmax < 40e3 && rf.hq < 15e3, `${(rf.qmax / 1e3).toFixed(1)} kPa at ${(rf.hq / 1e3).toFixed(1)} km`);
  rel('due-east launch gains about the in-plane ground speed', rf.losses.rotation, az.vrot, 0.08);
  log('Δv burned to reach a 200 km orbit is 8.5–10 km/s', rf.losses.ideal > 8500 && rf.losses.ideal < 10000, rf.losses.ideal.toFixed(0));
  const rr = L.ascent({ ...f9, hTarget: 200e3, lat: 34.7, inc: 97 });
  log('retrograde launch loses to the rotation', rr.losses.rotation < 0, rr.losses.rotation.toFixed(0));
  const mF9 = L.maxPayload({ ...f9, ...base }), mAt = L.maxPayload({ ...L.VEHICLES.find(v => v.id === 'atlas'), ...base });
  rel('Falcon 9 expendable LEO payload ≈ 22.8 t', mF9, 22800, 0.15);
  rel('Atlas V 401 LEO payload ≈ 9.8 t', mAt, 9800, 0.15);
  const mHi = L.maxPayload({ ...f9, ...base, hTarget: 800e3 });
  log('higher orbit, smaller payload', mHi < mF9, `${mHi.toFixed(0)} < ${mF9.toFixed(0)} kg`);
  const qOff = L.ascent({ ...f9, ...base, qLimit: 0 }), qOn = L.ascent({ ...f9, ...base, qLimit: 28 });
  log('throttling for max-Q holds the peak near the limit', qOn.qmax < qOff.qmax && qOn.qmax < 29.5e3 && qOn.status === 'orbit', `${(qOn.qmax / 1e3).toFixed(1)} vs ${(qOff.qmax / 1e3).toFixed(1)} kPa`);
  const hi = L.ascent({ ...f9, ...base, hTarget: 800e3, mPL: 8000 });
  log('800 km: transfer, coast and circularize into a circular orbit', hi.status === 'orbit' && hi.twoBurn && Math.abs(hi.orbit.hp - 800e3) < 10e3 && Math.abs(hi.orbit.ha - 800e3) < 10e3, `${(hi.orbit.hp / 1e3).toFixed(1)} × ${(hi.orbit.ha / 1e3).toFixed(1)} km`);
  near('800 km: Δv accounting closes through the coast', hi.closure, 0, 1e-3);

  // ---- entry against Allen–Eggers (straight path, exponential atmosphere, no gravity)
  const exp = { rho0: 1.225, H: 7200 }, ae = L.allenEggers({ V: 7000, gamma: -30, beta: 5000, ...exp, Rn: 0.1 });
  const st = L.entry({ planet: 'earth', V: 7000, gamma: -30, beta: 5000, LD: 0, Rn: 0.1, h0: 120e3, straight: true, atm: exp, radiative: false, dt: 0.02, vEnd: 10 });
  const i30 = st.h.findIndex(x => x < 30e3);
  rel('Allen–Eggers V(h) at 30 km', st.V[i30], ae.V(st.h[i30]), 1e-6);
  rel('Allen–Eggers peak deceleration V²sin γ/(2eHg)', st.peak.n, ae.nMax, 1e-3);
  near('Allen–Eggers height of peak deceleration (m)', st.peak.hn, ae.hn, 100);
  rel('Allen–Eggers peak Sutton–Graves heating', st.peak.q, ae.qMax, 1e-3);
  rel('speed at peak deceleration is V_E/√e', st.peak.Vn, ae.Vn, 2e-3);
  near('Sutton–Graves q = k√(ρ/Rn)V³', L.suttonGraves(1e-4, 7000, 1), 1.7415e-4 * Math.sqrt(1e-4) * 7000 ** 3, 1e-6);
  near('no radiative heating below 9 km/s', L.tauberSutton(1e-3, 8000, 1), 0, 0);
  log('radiative heating rises with nose radius', L.tauberSutton(3e-4, 11000, 2) > L.tauberSutton(3e-4, 11000, 0.5), '');
  // lift and bank
  const ap = L.ENTRY_VEHICLES.find(v => v.id === 'apollo');
  const lift = L.entry(ap), ball = L.entry({ ...ap, LD: 0 });
  log('lift lowers peak deceleration', lift.peak.n < ball.peak.n, `${lift.peak.n.toFixed(2)} < ${ball.peak.n.toFixed(2)} g`);
  log('lift raises the heat load', lift.heatLoad > ball.heatLoad, `${(lift.heatLoad / 1e6).toFixed(0)} > ${(ball.heatLoad / 1e6).toFixed(0)} MJ/m²`);
  log('lunar return too shallow with lift up skips out', L.entry({ ...ap, gamma: -4, bank: 0 }).status === 'skip', '');
  const sd = L.entry(L.ENTRY_VEHICLES.find(v => v.id === 'stardust')), pf = L.entry(L.ENTRY_VEHICLES.find(v => v.id === 'pathfinder'));
  log('Stardust peak deceleration 30–40 g (flight: about 34 g)', sd.peak.n > 30 && sd.peak.n < 40, sd.peak.n.toFixed(1));
  log('Pathfinder peak deceleration 13–18 g (flight: about 16 g)', pf.peak.n > 13 && pf.peak.n < 18, pf.peak.n.toFixed(1));
  log('a warhead reaches the ground at high speed', L.entry(L.ENTRY_VEHICLES.find(v => v.id === 'rv')).final.V > 1000, '');
  const cor = L.corridor({ ...ap, nLimit: 10, qLimit: 1e5, n: 24, gMin: -0.3, gMax: -12 });
  log('Apollo corridor: shallow edge above the steep edge', cor.over !== null && cor.under !== null && cor.under < cor.over, `${cor.over?.toFixed(2)} to ${cor.under?.toFixed(2)}°`);
  const eu = L.entry({ ...ap, gamma: cor.under });
  near('steep edge sits on the deceleration limit (g)', eu.peak.n, 10, 0.05);

  // ---- heat shield: constant flux on a thick slab = semi-infinite solid, ΔTs = 2q√(t/(πkρc))
  const slab = { rho: 1000, k: 10, cp: 1000, eps: 0, reusable: true, Tmax: 1e9 };
  const hs = L.heatShield({ q: [1e5, 1e5], tq: [0, 50], L0: 0.3, mat: slab, structure: { C: 1e9, Tlim: 1e9 }, soak: 0, T0: 300, N: 200, dt: 0.05 });
  rel('surface temperature under constant flux (semi-infinite solid)', hs.Ts[hs.Ts.length - 1] - 300, 2 * 1e5 * Math.sqrt(50 / (Math.PI * 10 * 1000 * 1000)), 0.02);
  const qAp = lift.qc.map((x, i) => x + lift.qr[i]), sz = { q: qAp, tq: lift.t, mat: 'avcoat', structure: 'al' };
  const Ls = L.sizeShield(sz), tb = Lx => L.heatShield({ ...sz, L0: Lx, dt: 0.5, N: 30 }).TbMax;
  log('sized shield keeps the bondline at or below 450 K', tb(Ls) <= 450 + 1e-6, tb(Ls).toFixed(1));
  log('10% thinner exceeds the limit', tb(Ls * 0.9) > 450, tb(Ls * 0.9).toFixed(1));
  log('Apollo AVCOAT shield 2–9 cm (flight: about 2–7 cm)', Ls > 0.02 && Ls < 0.09, (Ls * 1000).toFixed(1) + ' mm');
  const abl = L.heatShield({ ...sz, L0: 0.06 });
  log('ablator surface held at the ablation temperature', Math.abs(abl.TsMax - L.TPS.avcoat.Tabl) < 1, abl.TsMax.toFixed(1));
  log('ablator recedes', abl.recession > 0, (abl.recession * 1000).toFixed(2) + ' mm');

  // ---- descent
  const apd = L.DESCENTS.find(d => d.id === 'apollo'), dd = L.descent(apd);
  const S = apd.CdA + apd.chutes[1].n * apd.chutes[1].Cd * Math.PI * apd.chutes[1].D0 ** 2 / 4;
  rel('Apollo lands at the mains\' terminal velocity', dd.touch.v, L.terminalVelocity(apd.m, S, 0), 0.03);
  log('Apollo splashdown 8–9 m/s (flight: about 8.5 m/s)', dd.touch.v > 8 && dd.touch.v < 9, dd.touch.v.toFixed(2));
  near('terminal velocity √(2mg/ρC_DS)', L.terminalVelocity(1000, 100, 0), Math.sqrt(2 * 1000 * L.G0 / (L.air(0).rho * 100)), 1e-9);
  const so = L.descent(L.DESCENTS.find(d => d.id === 'soyuz'));
  log('Soyuz soft-landing engines slow it below 3 m/s', so.touch.v < 3, so.touch.v.toFixed(2));
  const ms = L.descent(L.DESCENTS.find(d => d.id === 'msl'));
  near('Curiosity: 0.75 m/s at the sky-crane height', ms.touch.v, 0.75, 0.1);
  log('Curiosity: powered descent uses 200–400 kg', ms.retro.prop > 200 && ms.retro.prop < 400, ms.retro.prop.toFixed(0));
  const reef = L.descent({ ...apd, chutes: apd.chutes.map(c => ({ ...c, reef: undefined })) });
  log('reefing lowers the main-chute opening load', dd.chutes[1].peak < reef.chutes[1].peak, `${dd.chutes[1].peak.toFixed(2)} < ${reef.chutes[1].peak.toFixed(2)} g`);
}
