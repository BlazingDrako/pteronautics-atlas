// Space Propulsion module: nuclear thermal, electric and beamed propulsion (Aero 335 lectures 21–26), each device
// drawn working on the stage.
import { tabbedModule } from '../../lib/tabbed.js';
import { chapters, concepts } from './learn.js';

const TABS = [
  { id: 'nuclear', label: 'Nuclear thermal', load: () => import('./nuclearTab.js').then(m => m.nuclearTab) },
  { id: 'ep', label: 'EP fundamentals', load: () => import('./epTab.js').then(m => m.epTab) },
  { id: 'thermal', label: 'Electrothermal', load: () => import('./thermalTab.js').then(m => m.thermalTab) },
  { id: 'particles', label: 'Charged particles', load: () => import('./particlesTab.js').then(m => m.particlesTab) },
  { id: 'ion', label: 'Ion engines', load: () => import('./ionTab.js').then(m => m.ionTab) },
  { id: 'hall', label: 'Hall thrusters', load: () => import('./hallTab.js').then(m => m.hallTab) },
  { id: 'em', label: 'Electromagnetic', load: () => import('./emTab.js').then(m => m.emTab) },
  { id: 'beamed', label: 'Beamed & sails', load: () => import('./beamedTab.js').then(m => m.beamedTab) },
];

export const spaceModule = tabbedModule({
  id: 'space', title: 'Space Propulsion',
  sub: 'Nuclear thermal, electric and beamed propulsion: from the fission chain and the arc to the ion grid, the Hall channel and the sail',
  tabs: TABS, concepts, chapters: chapters.filter(c => c.list.length), cls: 'sp-mod',
});
