// Jet Engine Cycles module: tabbed tools sharing one layout (controls left, visuals right).
import { h } from '../../lib/ui.js';
import { session } from '../../lib/state.js';
import { toolShell } from '../../lib/deck.js';
import { concepts } from './learn.js';

const TABS = [
  { id: 'cycle', label: 'Cycle analysis', load: () => import('./cycleTab.js').then(m => m.cycleTab) },
  { id: 'trade', label: 'Trade studies', load: () => import('./tradeTab.js').then(m => m.tradeTab) },
  { id: 'stages', label: 'Stage calculators', load: () => import('./stagesTab.js').then(m => m.stagesTab) },
  { id: 'inlet', label: 'Inlets & shocks', load: () => import('./inletTab.js').then(m => m.inletTab) },
  { id: 'turbo', label: 'Turbomachinery', load: () => import('./turboTab.js').then(m => m.turboTab) },
  { id: 'blade', label: 'Blade design & cooling', load: () => import('./bladeTab.js').then(m => m.bladeTab) },
  { id: 'match', label: 'Component matching', load: () => import('./matchTab.js').then(m => m.matchTab) },
  { id: 'cea', label: 'Chemical equilibrium (CEA)', load: () => import('./ceaTab.js').then(m => m.ceaTab) },
];

export const propulsionModule = {
  id: 'turbine',
  title: 'Jet Engine Cycles',
  tabs: TABS.filter(t => t.load).map(t => ({ id: t.id, label: t.label })), concepts, conceptsTab: 'concepts',
  mount(root) {
    const D = toolShell(root, { title: 'Jet Engine Cycles', sub: 'Turbojets, turbofans, turboprops, ramjets and scramjets — station by station', concepts, cls: '', extra: null });
    const { controls, body, tabs } = D;
    const sess = session('turbine', { title: 'Jet Engine Cycles', tab: () => (D.inConcepts() ? 'concepts' : cur && cur.id) });
    D.bind(sess); sess.watch(root);
    const btns = {};
    let cur = null, token = 0;
    const cache = {};
    const setTab = async (id, params) => {
      const t = TABS.find(x => x.id === id) || TABS[0];
      for (const [k, b] of Object.entries(btns)) b.classList.toggle('on', k === t.id);
      const my = ++token;
      if (cur && cur.id !== t.id) { cur.inst.controls.remove(); cur.inst.main.remove(); cur.inst.hide && cur.inst.hide(); }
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
      const url = '#/turbine?tab=' + t.id;
      if (location.hash !== url && !D.inConcepts()) history.replaceState(null, '', url);
    };
    for (const t of TABS) {
      const b = h('button', { type: 'button', role: 'tab' }, t.label);
      b.addEventListener('click', () => setTab(t.id));
      tabs.append(b); btns[t.id] = b;
    }
    D.finishTabs();
    const q = new URLSearchParams(location.hash.split('?')[1] || '');
    setTab(q.get('tab') || 'cycle');
    this._cleanup = () => { token++; sess.dispose(); for (const k in cache) cache[k].destroy && cache[k].destroy(); };
  },
  unmount() { this._cleanup && this._cleanup(); },
};
