// The flight-deck shell every tool sits in (css/deck.css): a top bar with the tool's name, its saved-session
// toolbar and its views; an inputs dock beside the content (a pinned column, or stacked above it on narrow
// screens) with a Hide tile; and a Concepts view, last in the view bar, holding every concept card of the tool.
// Airfoil Lab builds its own richer version of the same layout (js/modules/airfoil/index.js).
//
//   const D = toolShell(root, { title, sub, concepts, cls, extra });
//     chapters: [{ title, sub, list }] instead of concepts groups the cards (one chapter per view);
//     controls: an existing element to use as the inputs column; dockTitle: its heading (default Inputs)
//   D.controls, D.body       — fill these per view, as before (.af-controls / .cf-body)
//   D.tabs                   — the view bar: append the tool's view buttons, then call D.finishTabs()
//   D.bind(sess)             — after session(): adds the toolbar and remembers the dock state
//   D.inConcepts()           — true while the Concepts view is open (tools skip their own URL update then)
import { h } from './ui.js';
import { tile } from './kit.js';

export function toolShell(root, { title, sub = '', concepts = [], chapters = null, cls = '', extra = null, controls = null, dockTitle = 'Inputs' }) {
  controls = controls || h('aside', { class: 'af-controls cf-controls' });
  chapters = chapters || [{ title: 'Concepts', sub: `Every concept card in ${title}`, list: concepts }];
  const nConcepts = chapters.reduce((n, c) => n + c.list.length, 0);
  const body = h('div', { class: 'cf-body' });
  const tabs = h('div', { class: 'tabs fd-views', role: 'tablist', 'aria-label': 'Views' });
  const top = h('header', { class: 'fd-top' },
    h('div', { class: 'fd-id' }, h('h2', { class: 'af-title' }, title), h('div', { class: 'af-sub' }, sub)), extra);

  let ui = { hidden: false };
  const hide = tile({ label: 'Hide', key: 'i', title: 'Hide or show the inputs', onClick: () => { ui.hidden = !ui.hidden; place(); } });
  const dock = h('aside', { class: 'fd-dock', 'aria-label': 'Inputs' }, h('div', { class: 'fd-dock-head' }, h('h3', {}, dockTitle), hide.el), controls);

  const conceptsView = h('div', { class: 'fd-concepts', hidden: true },
    ...chapters.filter(c => c.list.length).map(c => h('section', { class: 'fd-chapter' }, h('h2', {}, c.title), c.sub ? h('p', {}, c.sub) : null,
      h('div', { class: 'fd-chapter-grid' }, ...c.list.map(x => h('details', { class: 'concept', open: true }, h('summary', {}, x.title), h('div', { class: 'body', html: x.html })))))));
  const main = h('section', { class: 'fd-main' }, body, conceptsView);
  const grid = h('div', { class: 'fd-grid' }, dock, main);
  const deck = h('div', { class: ('fd af cf dock-pinned ' + cls).trim() }, top, h('div', { class: 'fd-scroll' }, grid));
  root.append(deck);
  new ResizeObserver(() => deck.style.setProperty('--fd-top-h', top.offsetHeight + 'px')).observe(top);

  // concepts: a view of its own, last in the bar
  let inConcepts = false, conceptsBtn = null, before = null;
  function place() {
    const narrow = deck.clientWidth < 900;
    deck.classList.toggle('dock-pinned', !narrow);
    deck.classList.toggle('dock-stack', narrow);
    deck.classList.toggle('dock-hidden', !!ui.hidden);
    hide.el.querySelector('.k-tile-l').textContent = ui.hidden ? 'Show' : 'Hide';
    dock.hidden = inConcepts || !controls.childElementCount;
    body.hidden = inConcepts; conceptsView.hidden = !inConcepts;
  }
  function showConcepts(on) {
    if (on === inConcepts) return;
    inConcepts = on;
    if (on) before = tabs.querySelector('button.on');
    for (const b of tabs.querySelectorAll('button')) {
      const sel = on ? b === conceptsBtn : b === before;
      if (b === conceptsBtn || on) { b.classList.toggle('on', sel); b.setAttribute('aria-selected', sel); }
    }
    place();
    if (on) {
      const url = location.hash.split('?')[0] + '?tab=concepts';
      if (location.hash !== url) history.replaceState(null, '', url);
      deck.querySelector('.fd-scroll').scrollTop = 0;
    }
  }
  // any other view button leaves the Concepts view (the tool's own handler then shows that view)
  tabs.addEventListener('click', e => { const b = e.target.closest('button'); if (b && b !== conceptsBtn) showConcepts(false); }, true);
  new MutationObserver(place).observe(controls, { childList: true });
  new ResizeObserver(() => { const n = deck.clientWidth < 900; if (n !== place.narrow) { place.narrow = n; place(); } }).observe(deck);

  return {
    deck, top, controls, body, tabs, dock,
    finishTabs() {
      for (const b of tabs.querySelectorAll('button')) b.setAttribute('role', 'tab');
      if (nConcepts) {
        conceptsBtn = h('button', { type: 'button', role: 'tab', class: 'fd-concepts-tab' }, 'Concepts');
        conceptsBtn.addEventListener('click', () => showConcepts(true));
        tabs.append(conceptsBtn);
      }
      if (tabs.childElementCount) top.append(tabs);   // a tool with one view and no concepts has no view bar
      if (new URLSearchParams(location.hash.split('?')[1] || '').get('tab') === 'concepts') setTimeout(() => showConcepts(true));
      place();
    },
    bind(sess) {
      top.insertBefore(sess.toolbar(), extra && extra.parentNode === top ? extra.nextSibling : null);
      ui = sess.keep('deck', { hidden: false });
      place();
    },
    inConcepts: () => inConcepts,
    showConcepts,
  };
}
