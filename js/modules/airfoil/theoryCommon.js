// Shared layout for the Airfoil Lab's theory tabs (Thin airfoil, Joukowski, Vortex panels, Boundary layer):
// controls for the inputs dock, a main column that the tab hides when it is not open, and notes under it — the same
// contract as the Supersonic and Vehicle aero tabs. Concept cards live in the Airfoil Lab's Concepts view.
import { h } from '../../lib/ui.js';
import { insightsList } from '../compressible/common.js';

export function theoryShell() {
  const controls = h('div');
  const main = h('div', { style: { display: 'none', flexDirection: 'column', gap: 'var(--s3)' } });
  const side = h('div');
  const insEl = h('div');
  side.append(h('div', { class: 'side-section' }, h('h3', {}, 'What you\'re seeing'), insEl));
  return { controls, main, side, notes: list => insightsList(insEl, list) };
}
export const D = Math.PI / 180;
export const f3 = (v, d = 3) => isFinite(v) ? (Math.abs(v) < 1e-12 ? 0 : v).toFixed(d) : '—';
