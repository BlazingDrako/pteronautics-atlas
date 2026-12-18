// Space Propulsion module: nuclear thermal, electric and beamed propulsion (Aero 335 lectures 21–26), each device
// drawn working on the stage.
import { tabbedModule } from '../../lib/tabbed.js';
import { chapters, concepts } from './learn.js';

const TABS = [
  { id: 'nuclear', label: 'Nuclear thermal', load: () => import('./nuclearTab.js').then(m => m.nuclearTab) },
];

export const spaceModule = tabbedModule({
  id: 'space', title: 'Space Propulsion',
  sub: 'Nuclear thermal, electric and beamed propulsion: from the fission chain and the arc to the ion grid, the Hall channel and the sail',
  tabs: TABS, concepts, chapters: chapters.filter(c => c.list.length), cls: 'sp-mod',
});
