// Shocks & Nozzles module: tabbed tools sharing one layout (controls left, visuals right).
import { h } from '../../lib/ui.js';
import { session } from '../../lib/state.js';
import { toolShell } from '../../lib/deck.js';
import { concepts } from './learn.js';

const TABS = [
  { id: 'calc', label: 'Calculator', load: () => import('./calcTab.js').then(m => m.calcTab) },
  { id: 'waves', label: 'Shocks & expansions', load: () => import('./wavesTab.js').then(m => m.wavesTab) },
  { id: 'nozzle', label: 'Nozzles & plumes', load: () => import('./nozzleTab.js').then(m => m.nozzleTab) },
  { id: 'tbm', label: 'θ–β–M chart', load: () => import('./tbmTab.js').then(m => m.tbmTab) },
  { id: 'tube', label: 'Shock tube', load: () => import('./tubeTab.js').then(m => m.tubeTab) },
  { id: 'linear', label: 'Linear theory', load: () => import('./linearTab.js').then(m => m.linearTab) },
];

export const compressibleModule = {
  id: 'compressible',
  title: 'Shocks & Nozzles',
  tabs: TABS.filter(t => t.load).map(t => ({ id: t.id, label: t.label })), concepts, conceptsTab: 'concepts',
  mount(root) {
    const D = toolShell(root, { title: 'Shocks & Nozzles', sub: 'Compressible flow: shocks, expansions, nozzles and jets', concepts, cls: '', extra: null });
    const { controls, body, tabs } = D;
    const sess = session('compressible', { title: 'Shocks & Nozzles', tab: () => (D.inConcepts() ? 'concepts' : cur && cur.id) });
    D.bind(sess); sess.watch(root);
    const btns = {};
    let cur = null, token = 0;
    const cache = {};
    const setTab = async (id, params) => {
      const t = TABS.find(x => x.id === id) || TABS[1];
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
      const url = '#/compressible?tab=' + t.id;
      if (location.hash !== url && !D.inConcepts()) history.replaceState(null, '', url);
    };
    for (const t of TABS) {
      const b = h('button', { type: 'button', role: 'tab' }, t.label);
      b.addEventListener('click', () => setTab(t.id));
      tabs.append(b); btns[t.id] = b;
    }
    D.finishTabs();
    const q = new URLSearchParams(location.hash.split('?')[1] || '');
    setTab(q.get('tab') || 'waves');
    this._cleanup = () => { token++; sess.dispose(); for (const k in cache) cache[k].destroy && cache[k].destroy(); };
  },
  unmount() { this._cleanup && this._cleanup(); },
};
