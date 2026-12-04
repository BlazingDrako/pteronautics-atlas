// Guidance, Navigation & Control module: tabbed tools sharing the Flight & Atmosphere layout and aircraft state
// (perfShared.js), so the aircraft, flight condition and CG chosen in either module carry over to the other.
import { h } from '../../lib/ui.js';
import { session } from '../../lib/state.js';
import { toolShell } from '../../lib/deck.js';
import { perf, PERF0 } from '../flight/perfShared.js';
import { concepts } from './learn.js';
import { unitsControl } from '../flight/common.js';

// load: null marks a tab that is planned but not built yet (shown grayed out)
const TABS = [
  { id: 'loops', label: 'Control loops', load: () => import('./loopsTab.js').then(m => m.loopsTab) },
  { id: 'fbw', label: 'Augmentation & FBW', load: () => import('./fbwTab.js').then(m => m.fbwTab) },
  { id: 'autopilot', label: 'Autopilots', load: () => import('./autopilotTab.js').then(m => m.autopilotTab) },
  { id: 'nav', label: 'Navigation', load: () => import('./navTab.js').then(m => m.navTab) },
  { id: 'ins', label: 'INS & GNSS', load: () => import('./insTab.js').then(m => m.insTab) },
  { id: 'collab', label: 'Collaborative flight', load: () => import('./collabTab.js').then(m => m.collabTab) },
];

export const gncModule = {
  id: 'gnc',
  title: 'Guidance, Navigation & Control',
  tabs: TABS.filter(t => t.load).map(t => ({ id: t.id, label: t.label })), concepts, conceptsTab: 'concepts',
  mount(root) {
    const D = toolShell(root, { title: 'Guidance, Navigation & Control', sub: 'Feedback that flies the aircraft, finds where it is, and flies it as part of a team', concepts, cls: 'flt-mod', extra: h('div', { class: 'flt-units' }, unitsControl()) });
    const { controls, body, tabs } = D;
    const sess = session('gnc', { title: 'Guidance, Navigation & Control', tab: () => (D.inConcepts() ? 'concepts' : cur && cur.id) });
    D.bind(sess); sess.watch(root);
    sess.keep('aircraft', perf, { defaults: PERF0, skip: ['version'] }); perf.version++;
    const btns = {};
    let cur = null, token = 0;
    const cache = {};
    const live = TABS.filter(t => t.load);
    const setTab = async (id, params) => {
      const t = live.find(x => x.id === id) || live[0];
      for (const [k, b] of Object.entries(btns)) b.classList.toggle('on', k === t.id);
      const my = ++token;
      if (cur && cur.id !== t.id) { cur.inst.controls.remove(); cur.inst.main.remove(); }
      if (!cache[t.id]) {
        body.replaceChildren(h('div', { class: 'hint', style: { padding: '20px' } }, 'Loading…'));
        const fn = await t.load();
        if (my !== token) return;
        cache[t.id] = fn({ go: setTab, keep: (o, opt) => sess.keep(t.id, o, opt) });
      }
      if (my !== token) return;
      const inst = cache[t.id];
      controls.replaceChildren(inst.controls); body.replaceChildren(inst.main);
      cur = { id: t.id, inst };
      if (params && inst.load) inst.load(params);
      inst.show && inst.show();
      const url = '#/gnc?tab=' + t.id;
      if (location.hash !== url && !D.inConcepts()) history.replaceState(null, '', url);
    };
    for (const t of TABS) {
      const b = h('button', { type: 'button', role: 'tab', disabled: t.load ? null : '', title: t.load ? '' : 'Coming soon', style: t.load ? null : { opacity: 0.45, cursor: 'default' } }, t.label);
      if (t.load) b.addEventListener('click', () => setTab(t.id));
      tabs.append(b); btns[t.id] = b;
    }
    D.finishTabs();
    const q = new URLSearchParams(location.hash.split('?')[1] || '');
    setTab(q.get('tab') || 'loops');
    this._cleanup = () => { token++; sess.dispose(); for (const k in cache) cache[k].destroy && cache[k].destroy(); };
  },
  unmount() { this._cleanup && this._cleanup(); },
};
