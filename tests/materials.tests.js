// Checks for the Fatigue & Composites solver: S–N curves and Marin factors, mean-stress corrections, rainflow
// counting against the ASTM E1049 example, Miner's rule, stress intensity and crack growth against closed forms,
// and classical lamination theory against textbook laminates (Tsai & Hahn T300/5208).
import * as M from '../js/solvers/materials.js';

export function materialsTests(log) {
  const near = (name, v, ref, tol) => log(name, Math.abs(v - ref) <= tol, `got ${(+v).toPrecision(6)}, expected ${ref} (±${tol})`);
  const rel = (name, v, ref, r) => log(name, Math.abs(v - ref) <= r * Math.abs(ref), `got ${(+v).toPrecision(6)}, expected ${(+ref).toPrecision(6)} (±${r * 100}%)`);

  // ---- S–N curve
  const st = M.FATIGUE_MATERIALS.steel4130, cs = M.snCurve(st);
  rel('S–N passes through f·Su at 10³ cycles', cs.Sa(1e3), M.fAt1e3(st.Su) * st.Su, 1e-12);
  rel('S–N reaches the endurance limit at 10⁶ cycles', cs.Sa(1e6), st.Sf, 1e-12);
  near('steel: flat beyond the endurance limit', cs.Sa(1e9), st.Sf, 1e-9);
  log('steel: infinite life below the endurance limit', cs.life(st.Sf * 0.99) === Infinity, String(cs.life(st.Sf * 0.99)));
  rel('life inverts the curve', cs.life(cs.Sa(3.7e4)), 3.7e4, 1e-6);
  const al = M.FATIGUE_MATERIALS.al7075, ca = M.snCurve(al);
  rel('aluminum: Sf at 5×10⁸ cycles', ca.Sa(5e8), al.Sf, 1e-12);
  log('aluminum: no endurance limit (finite life at half of Sf)', isFinite(ca.life(al.Sf * 0.5)), String(ca.life(al.Sf * 0.5)));
  const mk = M.marin({ Su: 670, surface: 'machined', d: 25, loading: 'bending', reliability: 0.99 });
  near('Marin k_a, machined, Su 670 MPa (Shigley: 4.51·670^−0.265)', mk.ka, 4.51 * 670 ** -0.265, 1e-12);
  near('Marin k_b, 25 mm bar (Shigley: 1.24·25^−0.107)', mk.kb, 1.24 * 25 ** -0.107, 1e-12);
  near('Marin k_e at 99% reliability = 0.814', mk.ke, 0.814, 1e-12);
  const cm = M.snCurve(st, { k: mk.k });
  rel('Marin factors scale the endurance limit', cm.Se, st.Sf * mk.k, 1e-12);
  near('Marin factors leave 10³ cycles unchanged', cm.Sa(1e3), cs.Sa(1e3), 1e-9);
  near('K_f = 1 + q(K_t − 1)', M.fatigueNotchFactor(3, 0.8), 2.6, 1e-12);

  // ---- mean stress
  near('Goodman: σa/(1 − σm/Su)', M.equivalentAmplitude(100, 200, st, 'goodman'), 100 / (1 - 200 / 670), 1e-9);
  near('Gerber: σa/(1 − (σm/Su)²)', M.equivalentAmplitude(100, 200, st, 'gerber'), 100 / (1 - (200 / 670) ** 2), 1e-9);
  near('SWT: √(σmax·σa)', M.equivalentAmplitude(100, 200, st, 'swt'), Math.sqrt(300 * 100), 1e-9);
  near('compressive mean ignored by Goodman', M.equivalentAmplitude(100, -200, st, 'goodman'), 100, 1e-12);
  const sf = M.fatigueSafety(150, 100, st, 'goodman', cs, Infinity);
  near('Goodman safety factor 1/(σa/Se + σm/Su)', sf.n, 1 / (150 / 335 + 100 / 670), 1e-6);
  const sg = M.fatigueSafety(150, 100, st, 'gerber', cs, Infinity), Se = 335, Su = 670;
  near('Gerber safety factor (Shigley closed form)', sg.n, Su ** 2 / (2 * 100 ** 2) * (150 / Se) * (-1 + Math.sqrt(1 + (2 * 100 * Se / (Su * 150)) ** 2)), 1e-6);
  near('Haigh line hits Su at zero amplitude (Goodman)', M.haighLine(st, 'goodman', 300, st.Su), 0, 1e-9);

  // ---- rainflow (ASTM E1049-85, Table X1.1 example) and Miner
  const rf = M.rainflow([-2, 1, -3, 5, -1, 3, -4, 4, -2]);
  const tally = {}; for (const c of rf) tally[c.range] = (tally[c.range] || 0) + c.count;
  log('ASTM E1049 rainflow: ranges 3, 4, 6, 8, 9 counted ½, 1½, ½, 1, ½', tally[3] === 0.5 && tally[4] === 1.5 && tally[6] === 0.5 && tally[8] === 1 && tally[9] === 0.5 && Object.keys(tally).length === 5, JSON.stringify(tally));
  const blk = M.rainflow(M.loadHistory({ kind: 'blocks', sa1: 200, n1: 10, sa2: 100, n2: 30, sm: 0 }));
  near('two blocks count 40 cycles (plus residual half cycles at the ends and the block change)', blk.reduce((s, c) => s + c.count, 0), 40, 0.5);
  // Miner's sum by hand, allowing for the residual half cycles three-point rainflow leaves at the ends
  const dm = M.minerDamage(blk, al, ca, 'goodman', 1), D0 = 10 / ca.life(200) + 30 / ca.life(100);
  near('Miner sum = n₁/N₁ + n₂/N₂ (within one residual half cycle)', dm.D, D0, 0.5 / ca.life(200));
  log('reversals keep only turning points', JSON.stringify(M.reversals([0, 1, 2, 1, 1, 0, 3])) === '[0,2,0,3]', JSON.stringify(M.reversals([0, 1, 2, 1, 1, 0, 3])));

  // ---- fracture
  const fm = M.FRACTURE_MATERIALS.al2024;
  near('K = σ√(πa) for a wide plate', M.stressIntensity('infinite', 0.01, 1, 100), 100 * Math.sqrt(Math.PI * 0.01), 1e-12);
  near('center crack: Feddersen secant factor at 2a/W = 0.5', M.CRACK_GEOMETRIES.center.Y(0.05, 0.2), Math.sqrt(1 / Math.cos(Math.PI / 4)), 1e-12);
  near('edge crack: Y → 1.12 for a short crack', M.CRACK_GEOMETRIES.edge.Y(1e-6, 1), 1.12, 1e-4);
  near('edge crack: Tada Y at a/W = 0.5 is 2.83', M.CRACK_GEOMETRIES.edge.Y(0.5, 1), 2.83, 0.01);
  const cc = M.criticalCrack('infinite', 1, 100, 34, 345);
  rel('critical crack a_c = (1/π)(K_Ic/σ)²', cc.ac, (34 / 100) ** 2 / Math.PI, 1e-6);
  const cw = M.criticalCrack('center', 0.2, 100, 34, 345);
  log('finite width shortens the critical crack', cw.ac < cc.ac, `${(cw.ac * 1000).toFixed(2)} < ${(cc.ac * 1000).toFixed(2)} mm`);
  near('net-section yield crack: σW/(W − 2a) = σy', 0.2 * 100 / (0.2 - 2 * cw.aY), 345, 1e-6);
  near('ASTM E399 plane-strain thickness 2.5(K/σy)²', M.planeStrainThickness(30, 300), 0.025, 1e-12);
  const g = M.crackGrowth({ geom: 'infinite', W: 10, a0: 0.001, smax: 100, R: 0, mat: { ...fm, dKth: 0 }, law: 'paris', aEnd: 0.02 });
  rel('Paris integration matches the closed form (Y = 1)', g.life, M.parisLifeClosed(0.001, 0.02, 100, 1, fm.C, fm.m), 1e-6);
  const g2 = M.crackGrowth({ geom: 'infinite', W: 10, a0: 0.001, smax: 100, R: 0.5, mat: { ...fm, dKth: 0 }, law: 'walker', aEnd: 0.02 });
  rel('Walker at R = 0.5 equals Paris with ΔK/(1−R)^(1−γ)', g2.life, M.parisLifeClosed(0.001, 0.02, 50 / 0.5 ** (1 - fm.gamma), 1, fm.C, fm.m), 1e-6);
  const g3 = M.crackGrowth({ geom: 'infinite', W: 10, a0: 0.0001, smax: 10, R: 0, mat: fm });
  log('no growth below the threshold ΔK', g3.arrested && g3.life === Infinity, `ΔK = ${M.stressIntensity('infinite', 0.0001, 10, 10).toFixed(3)}`);
  near('crackAt inverts cyclesAt', M.crackAt(g, M.cyclesAt(g, 0.005)), 0.005, 1e-7);

  // ---- laminates
  const P = M.PLIES.t300, lam = s => M.parseLayup(s).angles.map(a => ({ angle: a, mat: P, t: P.t }));
  log('layup notation [0/±45/90]s', M.parseLayup('[0/±45/90]s').angles.join() === '0,45,-45,90,90,-45,45,0', M.parseLayup('[0/±45/90]s').angles.join());
  log('layup notation [0_2/90]2s and subscripts', M.parseLayup('[0_2/90]2s').angles.length === 12 && M.parseLayup('[0₂/90]').angles.join() === '0,0,90', M.parseLayup('[0_2/90]2s').angles.join());
  log('layup notation rejects nonsense', !!M.parseLayup('[0/abc]').error, JSON.stringify(M.parseLayup('[0/abc]')));
  const ud = M.effectiveProps(M.abd(lam('[0_4]')));
  near('unidirectional laminate: Ex = E1', ud.Ex, P.E1, 1e-9);
  near('unidirectional laminate: Ey = E2', ud.Ey, P.E2, 1e-9);
  near('unidirectional laminate: νxy = ν12', ud.nuxy, P.nu12, 1e-12);
  const Q = M.plyQ(P), d = 1 - P.nu12 * P.nu12 * P.E2 / P.E1;
  near('Q11 = E1/(1 − ν12ν21) (Tsai & Hahn: 181.8 GPa)', Q[0][0] / 1e3, P.E1 / d, 1e-9);
  const q90 = M.qBar(Q, 90);
  near('Q̄ at 90° swaps Q11 and Q22', q90[0][0], Q[1][1], 1e-6);
  const qi = M.effectiveProps(M.abd(lam('[0/±45/90]s')));
  near('quasi-isotropic: Ex = Ey', qi.Ex, qi.Ey, 1e-9);
  near('quasi-isotropic: G = E/2(1+ν)', qi.Gxy, qi.Ex / (2 * (1 + qi.nuxy)), 1e-6);
  rel('quasi-isotropic T300/5208: Ex ≈ 69.7 GPa (Tsai & Hahn)', qi.Ex, 69.7, 0.005);
  let maxDev = 0; for (let p = 0; p < 180; p += 7.5) maxDev = Math.max(maxDev, Math.abs(M.rotatedModulus(lam('[0/±45/90]s'), p) - qi.Ex));
  near('quasi-isotropic: same Ex in every direction', maxDev, 0, 1e-6);
  const Lsym = M.abd(lam('[0/±45/90]s')), Lun = M.abd(lam('[0/90]'));
  near('symmetric laminate: B = 0', Math.max(...Lsym.B.flat().map(Math.abs)), 0, 1e-6);
  log('unsymmetric [0/90]: B ≠ 0', Math.abs(Lun.B[0][0]) > 1, `B11 = ${Lun.B[0][0].toFixed(2)} N`);
  near('balanced laminate: A16 = 0', M.abd(lam('[±30]s')).A[0][2], 0, 1e-6);
  rel('D11 of a UD plate = Q11 h³/12', M.abd(lam('[0_4]')).D[0][0], Q[0][0] * 0.5 ** 3 / 12, 1e-12);
  const udR = M.analyzeLaminate(lam('[0_4]'), [100, 0, 0], [0, 0, 0]);
  rel('UD in fiber tension fails at X_t (any criterion)', udR.R * 100 / 0.5, P.Xt, 1e-9);
  const u90 = M.analyzeLaminate(lam('[90_4]'), [10, 0, 0], [0, 0, 0], 'maxstress');
  rel('90° plies under x tension fail at Y_t', u90.R * 10 / 0.5, P.Yt, 1e-9);
  const ush = M.analyzeLaminate(lam('[0_4]'), [0, 0, 10], [0, 0, 0], 'tsaiwu');
  rel('pure in-plane shear on UD fails at S (Tsai–Wu)', ush.R * 10 / 0.5, P.S, 1e-9);
  const pf = M.progressiveFailure(lam('[0/±45/90]s'), [100, 0, 0], [0, 0, 0]);
  log('quasi-isotropic in tension: 90° plies crack first', pf.events[0].angle === 90 && pf.events[0].mode === 'matrix', JSON.stringify(pf.events[0]));
  log('last-ply failure above first-ply failure', pf.lpf > pf.fpf * 1.2, `FPF ${pf.fpf.toFixed(2)}, LPF ${pf.lpf.toFixed(2)}`);
  const bend = M.analyzeLaminate(lam('[0_4]'), [0, 0, 0], [10, 0, 0]);
  near('pure bending: stress antisymmetric through the thickness', bend.plies[0].pts[0].sxy[0] + bend.plies[3].pts[2].sxy[0], 0, 1e-6);
  rel('pure bending: σ = 6M/h² on a UD plate', Math.abs(bend.plies[0].pts[0].sxy[0]), 6 * 10 / 0.5 ** 2, 1e-9);

  // ---- material selection
  const a = M.ASHBY.find(m => m.id === 'al7075'), s = M.ASHBY.find(m => m.id === 'st4340');
  rel('tie: steel and aluminum have similar E/ρ', M.relativeMass(s, a, 'E', 'tie'), (a.E / a.rho) / (s.E / s.rho), 1e-12);
  log('beam: aluminum beats steel on E^½/ρ', M.ashbyIndex(a, 'E', 'beam') > M.ashbyIndex(s, 'E', 'beam'), '');
}
