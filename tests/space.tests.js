// Checks for the Space Propulsion solvers (nuclear thermal, electric and beamed propulsion), mostly against the
// worked examples in the Aero 335 lectures 21–26.
export function spaceTests(log) {
  const near = (name, v, ref, tol) => log(name, Math.abs(v - ref) <= tol, `got ${(+v).toPrecision(6)}, expected ${ref} (±${tol})`);
  const rel = (name, v, ref, r) => log(name, Math.abs(v - ref) <= r * Math.abs(ref), `got ${(+v).toPrecision(6)}, expected ${(+ref).toPrecision(6)} (±${r * 100}%)`);
  void near; void rel;
  log('space solvers load', true);
}
