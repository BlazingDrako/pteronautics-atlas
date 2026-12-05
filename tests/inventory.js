// Capability inventory: opens every tool, every tab and sub-tab, and every mode of every segmented control in the
// controls column, and lists what the user can reach there: inputs, options, toggles, buttons, readouts, concept
// cards, info tips, export buttons, headings and drawn views.
//
// The redesign must not remove any of these. `compare(baseline, current)` reports every item that the baseline has
// and the current build does not. Items are named by what the user sees (labels, aria-labels, titles), not by CSS
// classes, so a restyle keeps them; the few class selectors used to find things are all in SEL below.

export const SEL = {
  mainTabs: '.tabs[role=tablist]',            // the first one in a tool is its main tab bar
  subTabs: '.tabs',                          // any other .tabs bar is a set of sub-tabs
  controls: '.af-controls',                  // the controls column, where segmented modes are crawled
  // older ui.js markup, then the kit's (js/lib/kit.js)
  seg: '.seg, .k-seg',
  field: '.field, .k-field', fieldLabel: '.field-label, .k-label',
  toggle: 'label.toggle, label.k-switch-row', toggleLabel: '.tl, .k-label',
  readout: '.metric .k, .fs-stat .k, .fs-stat .l, .k-ro-l',
  concept: '.concept > summary',
  info: '.info',
  tip: '.tip',
  export: '.xp-btn',
  section: '.section, .k-panel', sectionTitle: '.section-head h3, .k-panel-title',
};

// Hard kinds must never disappear. Soft kinds (headings, number of drawn views) are reported but do not fail.
export const HARD = ['tab', 'subtab', 'control', 'option', 'readout', 'concept', 'tip', 'export'];

// Results that only appear once a live simulation reaches a state (the Sandbox's drag settles after t = 15, the
// Strouhal number once vortices shed), so whether a run catches them depends on timing. Reported, never failing.
export const TRANSIENT = {
  cfd: [/^readout: Strouhal St$/, /^tip: Mean drag coefficient/, /^tip: Shedding frequency/],
};

const sleep = ms => new Promise(r => setTimeout(r, ms));
const clean = s => String(s || '').replace(/\s+/g, ' ').trim();
// labels that carry a live value ("At 0.0 km") are named with the number replaced by #
const noNum = s => s.replace(/[−-]?\d+(?:[.,]\d+)?/g, '#');

function textOf(node) {
  if (!node) return '';
  const c = node.cloneNode(true);
  for (const x of c.querySelectorAll('.info, .swatch, .k-swatch, svg, .kbd, .k-kbd, .soon')) x.remove();
  // join text nodes with spaces, so "Title" + "Subtitle" in separate elements don't run together
  const parts = [], w = c.ownerDocument.createTreeWalker(c, 4);
  while (w.nextNode()) parts.push(w.currentNode.nodeValue);
  return clean(parts.join(' ')).replace(/ ([,.;:)])/g, '$1').replace(/\( /g, '(');
}

// wait until the document stops changing (or give up after `max` ms: live simulations never stop)
function settle(doc, { quiet = 250, max = 2500 } = {}) {
  return new Promise(resolve => {
    let t = null;
    const done = () => { obs.disconnect(); clearTimeout(t); clearTimeout(cap); resolve(); };
    const obs = new doc.defaultView.MutationObserver(() => { clearTimeout(t); t = setTimeout(done, quiet); });
    obs.observe(doc.body, { subtree: true, childList: true, characterData: true, attributes: true });
    t = setTimeout(done, quiet);
    const cap = setTimeout(done, max);
  });
}

function groupOf(el) {
  const own = clean(el.getAttribute('aria-label'));
  if (own) return own;
  const f = el.closest(SEL.field);
  if (f) { const l = textOf(f.querySelector(SEL.fieldLabel)); if (l) return l; }
  const s = el.closest(SEL.section);
  if (s) { const l = textOf(s.querySelector(SEL.sectionTitle)); if (l) return l; }
  // otherwise the nearest heading in an enclosing panel
  for (let a = el.parentElement, i = 0; a && i < 6; a = a.parentElement, i++) {
    const hd = a.querySelector('h3, h4');
    if (hd && !el.contains(hd)) return textOf(hd);
  }
  return '';
}

function controlName(el) {
  const aria = clean(el.getAttribute('aria-label'));
  if (el.closest(SEL.toggle)) return textOf(el.closest(SEL.toggle).querySelector(SEL.toggleLabel)) || aria;
  const f = el.closest(SEL.field);
  if ((el.matches('input, select, textarea')) && f) {
    const l = textOf(f.querySelector(SEL.fieldLabel));
    if (l) return l;
  }
  if (aria) return aria.replace(/ value$/, '');
  if (el.matches('button, a, [role=button]')) return textOf(el) || clean(el.title);
  if (el.id) { const lab = el.ownerDocument.querySelector(`label[for="${el.id}"]`); if (lab) return textOf(lab); }
  return clean(el.placeholder) || clean(el.title) || groupOf(el);
}

// Everything reachable in `root` right now, as a map of "kind: name" → count.
export async function scan(root, doc) {
  const items = new Map();
  const add = (kind, name, n = 1) => {
    name = clean(name); if (!name) return;
    const k = `${kind}: ${name}`;
    items.set(k, Math.max(items.get(k) || 0, 0) + n);
  };
  const mainBar = root.querySelector(SEL.mainTabs);
  for (const bar of root.querySelectorAll(SEL.subTabs)) if (bar !== mainBar) for (const b of bar.querySelectorAll('button')) add('subtab', textOf(b) || b.title);
  for (const seg of root.querySelectorAll(SEL.seg)) {
    const g = groupOf(seg);
    for (const b of seg.querySelectorAll('button')) add('option', (g ? g + ' › ' : '') + (textOf(b) || b.title || b.getAttribute('aria-label')));
  }
  for (const sel of root.querySelectorAll('select')) {
    const g = controlName(sel);
    add('control', g);
    for (const o of sel.options) add('option', (g ? g + ' › ' : '') + clean(o.textContent));
  }
  for (const el of root.querySelectorAll('input, textarea')) {
    if (el.type === 'hidden') continue;
    add('control', controlName(el), 0);
  }
  for (const el of root.querySelectorAll('button, a[href], [role=button]')) {
    if (mainBar && mainBar.contains(el)) continue;
    if (el.closest(SEL.seg) || el.closest(SEL.subTabs)) continue;
    if (el.matches(SEL.export)) { add('export', clean(el.getAttribute('aria-label')) || textOf(el)); continue; }
    if (el.matches(SEL.concept)) continue;
    add('control', controlName(el), 0);
  }
  for (const k of root.querySelectorAll(SEL.readout)) add('readout', noNum(textOf(k)), 0);
  for (const s of root.querySelectorAll(SEL.concept)) add('concept', textOf(s), 0);
  for (const h of root.querySelectorAll('h1, h2, h3, h4')) add('heading', noNum(textOf(h)), 0);
  // info tips: their text only exists while hovered, so hover each one
  const win = doc.defaultView;
  for (const i of root.querySelectorAll(SEL.info)) {
    i.dispatchEvent(new win.Event('mouseenter'));
    const tip = doc.querySelector(SEL.tip);
    if (tip) add('tip', tip.textContent.slice(0, 90), 0);
    i.dispatchEvent(new win.Event('mouseleave'));
  }
  // counts: zero-count adds above mean "present"; make every present item count at least 1
  for (const [k, v] of items) if (v === 0) items.set(k, 1);
  // exports count per plot; views are soft
  const views = root.querySelectorAll('canvas').length + root.querySelectorAll('svg:not(.info svg):not(button svg)').length;
  items.set('view: drawn views', views);
  return items;
}

function merge(into, from) { for (const [k, v] of from) into.set(k, Math.max(into.get(k) || 0, v)); }

// Click every mode of every segmented control in the controls column, scanning each, then put it back.
async function crawlModes(root, doc, items, log) {
  // controls may be rebuilt by a click (a mode switch re-renders the column), so look the buttons up again each time
  const ctl = () => root.querySelector(SEL.controls) || root;
  const btnsOf = si => { const seg = [...ctl().querySelectorAll(SEL.seg)][si]; return seg ? [...seg.querySelectorAll('button')] : []; };
  const isOn = b => b.classList.contains('on') || b.getAttribute('aria-selected') === 'true' || b.getAttribute('aria-pressed') === 'true';
  const nSegs = Math.min(8, ctl().querySelectorAll(SEL.seg).length);
  for (let si = 0; si < nSegs; si++) {
    const first = btnsOf(si);
    const origI = first.findIndex(isOn), n = first.length;
    for (let bi = 0; bi < n; bi++) {
      if (bi === origI) continue;
      const b = btnsOf(si)[bi];
      if (!b) continue;
      b.click(); await settle(doc);
      merge(items, await scan(root, doc));
    }
    const o = origI >= 0 ? btnsOf(si)[origI] : null;
    if (o) { o.click(); await settle(doc); }
  }
}

// Inventory of the whole app, loaded in `frame` (an iframe on ../index.html).
export async function inventory(frame, { only = null, log = () => { } } = {}) {
  const win = frame.contentWindow, doc = frame.contentDocument;
  const saved = {}; for (let i = 0; i < localStorage.length; i++) { const k = localStorage.key(i); saved[k] = localStorage.getItem(k); }
  const go = async hash => { win.location.hash = hash; await sleep(60); await settle(doc, { quiet: 400, max: 4000 }); };
  const out = { generated: new Date().toISOString(), app: {}, tools: {} };
  try {
    // every tool is listed from its defaults, not from whatever this browser last saved
    localStorage.clear();
    await go('#/');
    // the app's own controls: the bar along the top (search, theme, Tools) and the Tools menu, which lists every tool
    const nav = doc.querySelector('#tools-menu');
    const app = [...await scan(nav, doc), ...await scan(doc.querySelector('.gb-cluster'), doc)];
    const home = await scan(doc.querySelector('#view'), doc);
    out.app = Object.fromEntries([...app, ...home].sort());
    const tools = [...nav.querySelectorAll('[data-id]')].filter(a => !a.classList.contains('planned') && a.dataset.id !== 'home')
      .map(a => ({ id: a.dataset.id, title: textOf(a) }));
    for (const t of tools) {
      if (only && !only.includes(t.id)) continue;
      log(`${t.title}…`);
      await go('#/' + t.id);
      const view = doc.querySelector('#view');
      const bar = view.querySelector(SEL.mainTabs);
      const tabBtns = bar ? [...bar.querySelectorAll('button')] : [null];
      const tool = { title: t.title, tabs: {} };
      for (let i = 0; i < tabBtns.length; i++) {
        const b = bar ? [...view.querySelector(SEL.mainTabs).querySelectorAll('button')][i] : null;
        if (b) { b.click(); await sleep(60); await settle(doc, { quiet: 400, max: 4000 }); }
        const tabId = new URLSearchParams(win.location.hash.split('?')[1] || '').get('tab') || (b ? textOf(b) : 'main');
        const label = b ? textOf(b) : t.title;
        log(`${t.title} › ${label}`);
        const items = await scan(view, doc);
        await crawlModes(view, doc, items, log);
        // sub-tabs (Structures' views and tables, …)
        for (const sub of [...view.querySelectorAll(SEL.subTabs)].filter(x => x !== view.querySelector(SEL.mainTabs))) {
          for (const sb of [...sub.querySelectorAll('button')]) { if (!sb.isConnected) continue; sb.click(); await settle(doc); merge(items, await scan(view, doc)); }
          const first = sub.querySelector('button'); if (first && first.isConnected) { first.click(); await settle(doc); }
        }
        tool.tabs[tabId] = { label, items: Object.fromEntries([...items].sort()) };
        // views reached from a switch inside a tab rather than the tab bar (Airfoil Lab › Analyze › Supersonic)
        for (const vb of [...view.querySelectorAll('[data-view]')]) {
          if (!vb.isConnected || tool.tabs[vb.dataset.view]) continue;
          const vLabel = textOf(vb);
          vb.click(); await sleep(60); await settle(doc, { quiet: 400, max: 4000 });
          log(`${t.title} › ${vLabel}`);
          const vItems = await scan(view, doc);
          await crawlModes(view, doc, vItems, log);
          tool.tabs[vb.dataset.view] = { label: vLabel, items: Object.fromEntries([...vItems].sort()) };
          if (b && b.isConnected) { b.click(); await sleep(60); await settle(doc, { quiet: 400, max: 4000 }); }
        }
      }
      out.tools[t.id] = tool;
    }
  } finally {
    localStorage.clear();
    for (const [k, v] of Object.entries(saved)) localStorage.setItem(k, v);
  }
  return out;
}

// Every hard item in `base` that `cur` lacks, or has fewer of. Soft changes and additions are listed separately.
export function compare(base, cur) {
  const missing = [], soft = [], added = [];
  // an item that left one tab of a tool but is still in the tool as often as before (a concept card now in the
  // tool's Concepts view, say) has moved, not gone: reported, never failing
  const totals = tabs => { const t = {}; for (const tab of Object.values(tabs || {})) for (const [k, n] of Object.entries(tab.items)) t[k] = (t[k] || 0) + n; return t; };
  const diff = (where, a = {}, b = {}, tool = '', moved = () => false) => {
    const transient = k => (TRANSIENT[tool] || []).some(re => re.test(k));
    for (const [k, n] of Object.entries(a)) {
      const kind = k.split(':')[0], m = b[k] || 0;
      if (m >= n) continue;
      if (HARD.includes(kind) && !transient(k) && moved(k)) { soft.push({ where, item: k, had: n, has: m, moved: true }); continue; }
      (HARD.includes(kind) && !transient(k) ? missing : soft).push({ where, item: k, had: n, has: m });
    }
    for (const k of Object.keys(b)) if (!(k in a) && !transient(k)) added.push({ where, item: k });
  };
  diff('App', base.app, cur.app);
  for (const [id, tool] of Object.entries(base.tools)) {
    const ct = cur.tools[id];
    if (!ct) { if (!cur.partial) missing.push({ where: tool.title, item: 'tool: ' + tool.title, had: 1, has: 0 }); continue; }
    const bt = totals(tool.tabs), ctt = totals(ct.tabs), moved = k => (ctt[k] || 0) >= (bt[k] || 0);
    for (const [tid, tab] of Object.entries(tool.tabs)) {
      const where = `${tool.title} › ${tab.label}`;
      const cTab = ct.tabs[tid];
      if (!cTab) { missing.push({ where, item: 'tab: ' + tab.label, had: 1, has: 0 }); continue; }
      diff(where, tab.items, cTab.items, id, moved);
    }
  }
  return { missing, soft, added };
}
