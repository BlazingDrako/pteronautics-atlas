// A tabbed module on the flight-deck shell (js/lib/deck.js: inputs dock, views, a Concepts view), shared by the
// modules that do not need a common store between tabs. Each tab is loaded on first use and is
// `fn({ go, keep }) => { controls, main, show?, hide?, load?, destroy? }`.
import { h } from './ui.js';
import { session } from './state.js';
import { toolShell } from './deck.js';

export function tabbedModule({ id, title, sub, tabs, concepts, chapters = null, cls = '' }) {
  return {
    id, title, concepts, conceptsTab: 'concepts',
    tabs: tabs.map(t => ({ id: t.id, label: t.label })),
    mount(root) {
      const D = toolShell(root, { title, sub, concepts, chapters, cls });
      const { controls, body, tabs: bar } = D;
      let cur = null, token = 0;
      const sess = session(id, { title, tab: () => (D.inConcepts() ? 'concepts' : cur && cur.id) });
      D.bind(sess); sess.watch(root);
      const btns = {}, cache = {};
      const setTab = async (tid, params) => {
        const t = tabs.find(x => x.id === tid) || tabs[0];
        for (const [k, b] of Object.entries(btns)) b.classList.toggle('on', k === t.id);
        const my = ++token;
        if (cur && cur.id !== t.id) { cur.inst.controls.remove(); cur.inst.main.remove(); cur.inst.hide && cur.inst.hide(); }
        if (!cache[t.id]) {
          body.replaceChildren(h('div', { class: 'hint', style: { padding: '20px' } }, 'Loading…'));
          const fn = await t.load();
          if (my !== token) return;
          cache[t.id] = fn({ go: x => setTab(x), keep: (o, opt) => sess.keep(t.id, o, opt) });
        }
        if (my !== token) return;
        const inst = cache[t.id];
        controls.replaceChildren(inst.controls); body.replaceChildren(inst.main);
        cur = { id: t.id, inst };
        if (params && inst.load) inst.load(params);
        inst.show && inst.show();
        const url = `#/${id}?tab=${t.id}`;
        if (location.hash !== url && !D.inConcepts()) history.replaceState(null, '', url);
      };
      for (const t of tabs) {
        const b = h('button', { type: 'button', role: 'tab' }, t.label);
        b.addEventListener('click', () => setTab(t.id));
        bar.append(b); btns[t.id] = b;
      }
      D.finishTabs();
      const q = new URLSearchParams(location.hash.split('?')[1] || '');
      if (tabs.length) setTab(q.get('tab') || tabs[0].id);
      this._cleanup = () => { token++; sess.dispose(); for (const k in cache) cache[k].destroy && cache[k].destroy(); };
    },
    unmount() { this._cleanup && this._cleanup(); },
  };
}

// Table helper: rows of cells, first column left-aligned.
export function table(head, rows) {
  return h('div', { class: 'table-wrap' }, h('table', { class: 'data' },
    h('thead', {}, h('tr', {}, ...head.map((x, i) => h('th', { style: i === 0 ? { textAlign: 'left' } : null }, x)))),
    h('tbody', {}, ...rows.map(r => h('tr', { class: r.hl ? 'hl' : null }, ...(r.cells || r).map((c, i) => h('td', { style: i === 0 ? { textAlign: 'left', fontFamily: 'var(--font)' } : null }, c)))))));
}
export const css = n => getComputedStyle(document.documentElement).getPropertyValue(n).trim();
