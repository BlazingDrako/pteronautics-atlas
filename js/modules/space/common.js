// Shared helpers for the Space Propulsion views.
export { bound, boundSelect, boundToggle, boundSeg, metricsGrid, insightsList, card, put } from '../propulsion/common.js';
export { table } from '../../lib/tabbed.js';
export const G0 = 9.80665;

const PREFIX = [[1e9, 'G'], [1e6, 'M'], [1e3, 'k'], [1, ''], [1e-3, 'm'], [1e-6, 'µ'], [1e-9, 'n']];
// a number with an SI prefix on its unit ("—" when it is not finite): fmt(0.092, 'N') → "92.0 mN"
export function fmt(v, unit = '', digits = 3) {
  if (!Number.isFinite(v)) return '—';
  if (v === 0) return '0' + (unit ? ' ' + unit : '');
  if (!unit) return Math.abs(v) >= 1e5 || Math.abs(v) < 1e-3 ? v.toExponential(digits - 1) : (+v.toPrecision(digits)).toString();
  const a = Math.abs(v), p = PREFIX.find(([f]) => a >= f) || PREFIX[PREFIX.length - 1];
  return (+(v / p[0]).toPrecision(digits)).toString() + ' ' + p[1] + unit;
}
