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
//
// The full-screen stage: like Airfoil Lab's Analyze, a view whose main picture is a scene (a flow field, a 3-D wing or
// orbit, an engine cut-away, a structure) shows it edge to edge under the top bar, with the inputs floating over its
// left edge as glass (Pin puts them back in a column), the scene's own title and toggles as a glass bar along the
// top, and the view's readouts as a short strip along the bottom (All numbers opens the rest). Charts and diagrams
// stay as ordinary cards: only renderers that can keep their picture clear of what floats over them opt in, by
// setting data-fill on their element and giving it __setInsets({ l, t, r, b }) (css px). The wrapper is built inside
// the view's own content, so a tool that keeps a view and shows it again gets it back as it was.
import { h } from './ui.js';
import { tile } from './kit.js';

export function toolShell(root, { title, sub = '', concepts = [], chapters = null, cls = '', extra = null, controls = null, dockTitle = 'Inputs', stage = true }) {
  controls = controls || h('aside', { class: 'af-controls cf-controls' });
  chapters = chapters || [{ title: 'Concepts', sub: `Every concept card in ${title}`, list: concepts }];
  const nConcepts = chapters.reduce((n, c) => n + c.list.length, 0);
  const body = h('div', { class: 'cf-body' });
  const tabs = h('div', { class: 'tabs fd-views', role: 'tablist', 'aria-label': 'Views' });
  const top = h('header', { class: 'fd-top' },
    h('div', { class: 'fd-id' }, h('h2', { class: 'af-title' }, title)), extra); // just the name: `sub` stays for search and the menus

  let ui = { hidden: false, pinned: false };
  const hide = tile({ label: 'Hide', key: 'i', title: 'Hide or show the inputs', onClick: () => { ui.hidden = !ui.hidden; place(); } });
  const pin = tile({ label: 'Pin', pressed: false, title: 'Pin the inputs beside the picture, or let them float over it', onClick: on => { ui.pinned = on; place(); } });
  const dock = h('aside', { class: 'fd-dock', 'aria-label': 'Inputs' }, h('div', { class: 'fd-dock-head' }, h('h3', {}, dockTitle), pin.el, hide.el), controls);

  const conceptsView = h('div', { class: 'fd-concepts', hidden: true },
    ...chapters.filter(c => c.list.length).map(c => h('section', { class: 'fd-chapter' }, h('h2', {}, c.title), c.sub ? h('p', {}, c.sub) : null,
      h('div', { class: 'fd-chapter-grid' }, ...c.list.map(x => h('details', { class: 'concept', open: true }, h('summary', {}, x.title), h('div', { class: 'body', html: x.html })))))));
  const main = h('section', { class: 'fd-main' }, body, conceptsView);
  const grid = h('div', { class: 'fd-grid' }, dock, main);
  const deck = h('div', { class: ('fd af cf dock-pinned ' + cls).trim() }, top, h('div', { class: 'fd-scroll' }, grid));
  root.append(deck);
  new ResizeObserver(() => deck.style.setProperty('--fd-top-h', top.offsetHeight + 'px')).observe(top);

  // ---- the full-screen stage around the current view's scene ----
  const sized = el => { const r = el.getBoundingClientRect(); return r.width > 160 && r.height > 100; };
  const childOf = (top, el) => { while (el && el.parentElement !== top) el = el.parentElement; return el; };
  const noScene = new WeakMap();
  function currentWrap() {
    if (!stage || inConcepts) return null;
    const top = body.childElementCount === 1 ? body.firstElementChild : body;
    if (!top) return null;
    let w = top.querySelector(':scope > .fd-hero');
    if (w) return w;
    // views with no scene are looked at again at most twice a second (live readouts change the page all the time)
    const now = performance.now();
    if (noScene.get(top) > now - 500) return null;
    const scene = [...top.querySelectorAll('[data-fill]')].find(sized);
    if (!scene) { noScene.set(top, now); return null; }
    const card = scene.closest('.plot-card, .card, .panel');
    const inCard = card && top.contains(card) ? card : null;
    // the readout row, if the view has one ahead of its scene
    const m = [...top.querySelectorAll('.metrics')].find(x => !x.closest('.plot-card, .card, .panel, .fd-dock') && (x.compareDocumentPosition(scene) & Node.DOCUMENT_POSITION_FOLLOWING));
    const anchor = childOf(top, m || inCard || scene);
    const vis = h('div', { class: 'fd-hero-vis' }), head = h('div', { class: 'fd-hero-head' });
    const allTile = tile({ label: 'All numbers', key: 'n', title: 'Show every number of this view', onClick: on => strip.classList.toggle('all', on) });
    const strip = h('div', { class: 'fd-hero-strip' });
    w = h('div', { class: 'fd-stagewrap fd-hero' }, vis, head, strip);
    top.insertBefore(w, anchor);
    // the scene's card gives its title and toggles to the bar along the top; the card itself is left empty
    if (inCard) { for (const c of [...inCard.children]) if (c !== scene && !c.contains(scene)) head.append(c); inCard.hidden = true; }
    vis.append(scene);
    // a scene may ask for its bar down the right side instead (wide stages with a square picture)
    if (scene.dataset.head === 'side') w.classList.add('fd-head-side');
    head.hidden = !head.childElementCount;
    if (m) strip.append(m, allTile.el); else strip.hidden = true;
    w.__fd = { vis, head, strip, scene, m, allTile };
    const ro = new ResizeObserver(() => fit(w)); ro.observe(head); ro.observe(strip); ro.observe(w);
    return w;
  }
  // tell the scene what floats over it, so it centres its picture in the open part of the stage
  function fit(w) {
    const F = w && w.__fd; if (!F || !w.isConnected) return;
    const gap = 12, W = w.getBoundingClientRect();
    const floating = dock.parentNode === w && !ui.hidden;
    const l = floating ? dock.getBoundingClientRect().right - W.left + gap : 0;
    const side = w.classList.contains('fd-head-side');
    const t = F.head.hidden || side ? 0 : F.head.getBoundingClientRect().bottom - W.top + gap;
    const r = !F.head.hidden && side ? W.right - F.head.getBoundingClientRect().left + gap : 0;
    const b = F.strip.hidden ? 0 : W.bottom - F.strip.getBoundingClientRect().top + gap;
    w.style.setProperty('--fill-l', l + 'px'); w.style.setProperty('--fill-t', t + 'px'); w.style.setProperty('--fill-b', b + 'px');
    // folded, the inputs leave a small card in the top-left corner: tool columns there start below it
    const folded = dock.parentNode === w && ui.hidden;
    w.style.setProperty('--dock-b', folded ? dock.getBoundingClientRect().bottom - W.top + gap + 'px' : '0px');
    if (F.m) { F.allTile.el.hidden = F.m.childElementCount <= 5; F.m.style.setProperty('--n', Math.max(1, F.m.childElementCount)); }
    const ins = { l, t, r, b };
    const k = JSON.stringify(ins);
    if (k !== F.k) { F.k = k; F.scene.__setInsets && F.scene.__setInsets(ins); }
  }

  // concepts: a view of its own, last in the bar
  let inConcepts = false, conceptsBtn = null, before = null;
  function place() {
    const narrow = deck.clientWidth < 900;
    const wrap = narrow ? null : currentWrap();
    const mode = narrow ? 'stack' : wrap && !ui.pinned ? 'float' : 'pinned';
    deck.classList.toggle('dock-float', mode === 'float');
    deck.classList.toggle('dock-pinned', mode === 'pinned');
    deck.classList.toggle('dock-stack', mode === 'stack');
    deck.classList.toggle('dock-hidden', !!ui.hidden);
    deck.classList.toggle('fd-staged', !!wrap);
    hide.el.querySelector('.k-tile-l').textContent = ui.hidden ? 'Show' : 'Hide';
    pin.el.hidden = !wrap; pin.set(!!ui.pinned);
    dock.hidden = inConcepts || !controls.childElementCount;
    body.hidden = inConcepts; conceptsView.hidden = !inConcepts;
    const home = mode === 'float' ? wrap : grid;
    if (dock.parentNode !== home) home.prepend(dock);
    if (wrap) requestAnimationFrame(() => fit(wrap));
  }
  // a view's content arrives after its button is pressed (and some views load lazily): look again once it settles
  let placing = 0;
  const replace = () => { if (placing) return; placing = requestAnimationFrame(() => { placing = 0; place(); }); };
  new MutationObserver(muts => { if (muts.some(m => [...m.addedNodes, ...m.removedNodes].some(n => n !== dock && n.nodeType === 1))) replace(); }).observe(body, { childList: true, subtree: true });
  new ResizeObserver(() => { deck.style.setProperty('--dock-vis-w', dock.offsetWidth + 'px'); const w = dock.closest('.fd-hero'); if (w) fit(w); }).observe(dock);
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
      ui = sess.keep('deck', { hidden: false, pinned: false });
      place();
    },
    inConcepts: () => inConcepts,
    showConcepts,
  };
}
