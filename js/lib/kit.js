// The flight-deck control kit: the one slider, switch, segmented bar, number field, readout tile, status pill,
// tile button and panel that every Atlas tool uses. Styles are in css/kit.css and read only css/tokens.css.
//
// Rules the kit enforces (see docs/development.md, "Control kit"):
// - every action has a visible control; a keyboard shortcut is only ever a second way to press a tile, and the key
//   is printed on it;
// - a value next to a slider is itself a control: drag it sideways to scrub (Shift for fine), click it to type;
// - labels are the same words the old controls used, so the capability inventory still finds every one.
import { h, info, parseNum } from './ui.js';

const reduced = () => matchMedia('(prefers-reduced-motion: reduce)').matches;
const clamp = (v, a, b) => Math.min(Math.max(v, a), b);
// large values read as 3.00M or 450k (and parseNum reads them back); tiny ones in exponent form
const defaultFmt = digits => v => {
  const a = Math.abs(v), d = Math.max(digits, 2);
  if (a >= 1e6) return (v / 1e6).toFixed(d) + 'M';
  if (a >= 1e5) return (v / 1e3).toFixed(Math.max(0, d - 2)) + 'k';
  if (v !== 0 && a < 1e-3) return (+v).toExponential(Math.max(1, digits - 1));
  return (+v).toFixed(digits);
};

function labelEl(text, tip) {
  return h('span', { class: 'k-label' }, text, tip ? info(tip) : null);
}

// ---- keyboard shortcuts: always a second way to press a visible tile ----
const bindings = [];
let listening = false;
function onKey(e) {
  if (e.metaKey || e.ctrlKey || e.altKey) return;
  const t = e.target;
  if (t && (t.isContentEditable || /^(INPUT|TEXTAREA|SELECT)$/.test(t.tagName))) return;
  for (let i = bindings.length - 1; i >= 0; i--) {
    const b = bindings[i];
    if (!b.el.isConnected) { bindings.splice(i, 1); continue; }
    if (b.key.toLowerCase() === e.key.toLowerCase() && !b.el.closest('[hidden], [inert]')) { e.preventDefault(); b.fn(e); return; }
  }
}
// Bind `key` to `fn` for as long as `el` (the visible tile that does the same thing) is in the page.
export function shortcut(key, el, fn) {
  if (!listening) { addEventListener('keydown', onKey); listening = true; }
  bindings.push({ key, el, fn });
  el.setAttribute('aria-keyshortcuts', key.length === 1 ? key.toUpperCase() : key);
}

// ---- scrubbable value: drag sideways to change, click to type ----
function scrubbable(wrap, input, { get, set, span, step }) {
  let x0 = null, v0 = 0, moved = false;
  wrap.addEventListener('pointerdown', e => {
    if (document.activeElement === input || e.button !== 0) return;
    x0 = e.clientX; v0 = get(); moved = false;
    wrap.setPointerCapture(e.pointerId); e.preventDefault();
  });
  wrap.addEventListener('pointermove', e => {
    if (x0 === null) return;
    const dx = e.clientX - x0;
    if (!moved && Math.abs(dx) < 3) return;
    moved = true; wrap.classList.add('scrubbing');
    let v = v0 + dx / 240 * span() * (e.shiftKey ? 0.1 : 1);
    const st = step(); if (st) v = Math.round(v / st) * st;
    set(v, false);
  });
  const end = () => {
    if (x0 === null) return;
    x0 = null; wrap.classList.remove('scrubbing');
    if (moved) set(get(), true); else { input.focus(); input.select(); }
  };
  wrap.addEventListener('pointerup', end);
  wrap.addEventListener('pointercancel', end);
}

function numberInput(opts, getValue, setValue) {
  const fmt = opts.format || defaultFmt(opts.digits ?? 2);
  const input = h('input', { class: 'k-num', type: 'text', inputmode: 'decimal', 'aria-label': opts.label + ' value', spellcheck: 'false' });
  const wrap = h('span', { class: 'k-value', title: 'Drag sideways to change, click to type' }, input, opts.unit ? h('span', { class: 'k-unit' }, opts.unit) : null);
  const show = () => { if (document.activeElement !== input) input.value = fmt(getValue()); };
  const commit = () => { const v = parseNum(input.value); if (isFinite(v)) setValue(v, true); else show(); };
  input.addEventListener('change', commit);
  input.addEventListener('keydown', e => {
    if (e.key === 'Enter') { commit(); input.blur(); }
    else if (e.key === 'Escape') { show(); input.blur(); }
  });
  input.addEventListener('blur', show);
  return { wrap, input, show };
}

// ---- slider: label, scrubbable value with unit, range ----
// opts: { label, value, min, max, step, digits, format, unit, log, info, hint, onInput, onChange }
export function slider(opts) {
  const { min, max, log = false } = opts;
  const step = opts.step ?? (max - min) / 200;
  const toPos = v => log ? (Math.log10(v) - Math.log10(min)) / (Math.log10(max) - Math.log10(min)) * 1000 : v;
  const fromPos = p => log ? 10 ** (Math.log10(min) + (p / 1000) * (Math.log10(max) - Math.log10(min))) : p;
  const range = h('input', { class: 'k-range', type: 'range', min: log ? 0 : min, max: log ? 1000 : max, step: log ? 1 : step, 'aria-label': opts.label });
  let value = opts.value;
  const num = numberInput(opts, () => value, (v, final) => set(v, true, final));
  const set = (v, fire = false, final = false) => {
    if (!isFinite(v)) return;
    if (log) v = Math.max(v, Number.MIN_VALUE);
    value = v;
    range.value = toPos(clamp(v, min, max));
    range.style.setProperty('--fill', (log ? range.value / 10 : (range.value - min) / (max - min) * 100) + '%');
    num.show();
    if (fire) { opts.onInput && opts.onInput(v); if (final) opts.onChange && opts.onChange(v); }
  };
  range.addEventListener('input', () => {
    let v = fromPos(+range.value);
    if (log) { const e = 10 ** Math.floor(Math.log10(v)); v = Math.round(v / e * 100) / 100 * e; }
    set(v, true);
  });
  range.addEventListener('change', () => opts.onChange && opts.onChange(value));
  scrubbable(num.wrap, num.input, {
    get: () => value,
    set: (v, final) => set(clamp(v, min, max), true, final),
    span: () => max - min,
    step: () => (log ? 0 : step),
  });
  const el = h('div', { class: 'k-field' },
    h('div', { class: 'k-top' }, labelEl(opts.label, opts.info), num.wrap), range,
    opts.hint ? h('div', { class: 'k-hint' }, opts.hint) : null);
  set(value);
  return { el, set: v => set(v), get: () => value, range, num: num.input };
}

// ---- number field: label, scrubbable value, unit (no track) ----
// opts: { label, value, min, max, step, digits, format, unit, info, hint, onChange }
export function number(opts) {
  const min = opts.min ?? -Infinity, max = opts.max ?? Infinity;
  let value = opts.value;
  const num = numberInput(opts, () => value, (v, final) => set(v, true, final));
  const set = (v, fire = false, final = true) => {
    if (!isFinite(v)) return;
    value = clamp(v, min, max); num.show();
    if (fire) { opts.onInput && opts.onInput(value); if (final) opts.onChange && opts.onChange(value); }
  };
  const span = isFinite(max - min) ? max - min : Math.max(1, Math.abs(value) * 2);
  scrubbable(num.wrap, num.input, { get: () => value, set: (v, final) => set(v, true, final), span: () => span, step: () => opts.step || 0 });
  const el = h('div', { class: 'k-field k-field-num' },
    h('div', { class: 'k-top' }, labelEl(opts.label, opts.info), num.wrap),
    opts.hint ? h('div', { class: 'k-hint' }, opts.hint) : null);
  set(value);
  return { el, set: v => set(v), get: () => value, num: num.input };
}

// ---- switch ----
export function toggle(label, checked, onChange, { tip = null, swatch = null, key = null } = {}) {
  const input = h('input', { class: 'k-switch', type: 'checkbox', role: 'switch' });
  input.checked = !!checked;
  input.addEventListener('change', () => onChange && onChange(input.checked));
  const el = h('label', { class: 'k-switch-row' },
    h('span', { class: 'k-label' }, swatch ? h('span', { class: 'k-swatch', style: { background: swatch } }) : null, label, tip ? info(tip) : null),
    key ? h('kbd', { class: 'k-kbd' }, key.toUpperCase()) : null, input);
  if (key) shortcut(key, input, () => { input.checked = !input.checked; input.dispatchEvent(new Event('change')); });
  return { el, set: v => { input.checked = !!v; }, get: () => input.checked, input };
}

// ---- segmented choice ----
// options: [{ value, label, title?, key? }]
export function segmented(options, value, onChange, { label = null } = {}) {
  const el = h('div', { class: 'k-seg', role: 'group', 'aria-label': label || undefined });
  const btns = options.map(o => {
    const b = h('button', { type: 'button', title: o.title || null, 'aria-pressed': 'false' }, o.label, o.key ? h('kbd', { class: 'k-kbd' }, o.key.toUpperCase()) : null);
    const pick = () => { set(o.value); onChange && onChange(o.value); };
    b.addEventListener('click', pick);
    if (o.key) shortcut(o.key, b, pick);
    el.append(b);
    return [o.value, b];
  });
  const set = v => { for (const [ov, b] of btns) { b.classList.toggle('on', ov === v); b.setAttribute('aria-pressed', String(ov === v)); } };
  set(value);
  return { el, set };
}

// ---- tile: a visible button for an action or a panel; its shortcut is printed on it ----
// { label, icon (an element), key, pressed (true/false for a toggle tile, null for an action), title, onClick }
export function tile({ label, icon = null, key = null, pressed = null, title = null, onClick }) {
  const b = h('button', { type: 'button', class: 'k-tile', title: title || null },
    icon, h('span', { class: 'k-tile-l' }, label), key ? h('kbd', { class: 'k-kbd' }, key.length === 1 ? key.toUpperCase() : key) : null);
  let on = pressed;
  const paint = () => { if (on !== null) b.setAttribute('aria-pressed', String(!!on)); };
  b.addEventListener('click', e => { if (on !== null) { on = !on; paint(); } onClick && onClick(on, e); });
  if (key) shortcut(key, b, () => b.click());
  paint();
  return { el: b, set: v => { on = !!v; paint(); }, get: () => on };
}

// ---- readout tile: label, value with unit, a bar for where it sits in its range, change since last set ----
// { label, unit, digits, format, range: [lo, hi], limits: { min, max } (outside → coral), info }
export function readout({ label, unit = '', digits = 2, format = null, range = null, limits = null, info: tip = null }) {
  const fmt = format || defaultFmt(digits);
  const b = h('b', {}, '–');
  const d = h('span', { class: 'k-ro-d' });
  const el = h('div', { class: 'k-ro' },
    h('span', { class: 'k-ro-l' }, label, tip ? info(tip) : null),
    h('span', { class: 'k-ro-v' }, b, unit ? h('span', { class: 'k-unit' }, unit) : null), d);
  let cur = null, raf = 0, dt = 0;
  const set = (v, { sub = null } = {}) => {
    if (v === null || v === undefined || (typeof v === 'number' && !isFinite(v))) { b.textContent = '–'; cur = null; return; }
    if (typeof v !== 'number') { b.textContent = v; cur = null; return; }
    const from = cur; cur = v;
    if (range) el.style.setProperty('--p', clamp((v - range[0]) / (range[1] - range[0]), 0, 1) * 100 + '%');
    const out = limits && ((limits.max !== undefined && v > limits.max) || (limits.min !== undefined && v < limits.min));
    el.classList.toggle('alert', !!out);
    if (sub !== null) d.textContent = sub;
    else if (from !== null && fmt(from) !== fmt(v)) {
      const dv = v - from; d.textContent = (dv > 0 ? '+' : '−') + fmt(Math.abs(dv));
      d.dataset.dir = dv > 0 ? 'up' : 'down'; clearTimeout(dt); dt = setTimeout(() => { d.textContent = ''; }, 2000);
    }
    cancelAnimationFrame(raf);
    if (from === null || reduced()) { b.textContent = fmt(v); return; }
    const t0 = performance.now();
    const step = t => { const k = Math.min(1, (t - t0) / 250), e = 1 - (1 - k) ** 3; b.textContent = fmt(from + (v - from) * e); if (k < 1) raf = requestAnimationFrame(step); };
    raf = requestAnimationFrame(step);
  };
  el.style.setProperty('--p', '0%');
  if (!range) el.classList.add('no-bar');
  return { el, set };
}

// A row of readouts, ending (optionally) with a tile that opens every other number.
export function strip(readouts, more = null) {
  return h('div', { class: 'k-strip' }, ...readouts.map(r => r.el || r), more ? (more.el || more) : null);
}

// ---- status pill: good | warn | bad | busy | idle ----
export function status(text = '', state = 'idle') {
  const el = h('span', { class: 'k-status', 'data-state': state, role: 'status' }, text);
  return { el, set: (t, s = state) => { el.textContent = t; el.dataset.state = state = s; } };
}

// ---- panel: a titled group of controls (glass when it floats over the stage) ----
export function panel(title, { glass = false, collapsible = false, collapsed = false, right = null } = {}) {
  const body = h('div', { class: 'k-panel-body' });
  // a div acting as a button, so controls passed in `right` are never nested inside a <button>
  const head = h('div', { class: 'k-panel-head' + (collapsible ? ' toggles' : ''), role: collapsible ? 'button' : null, tabindex: collapsible ? 0 : null, 'aria-expanded': collapsible ? String(!collapsed) : null },
    h('h3', { class: 'k-panel-title' }, title), right);
  const el = h('section', { class: 'k-panel' + (glass ? ' glass' : '') + (collapsed ? ' collapsed' : '') }, head, body);
  if (collapsible) {
    const flip = () => { const c = el.classList.toggle('collapsed'); head.setAttribute('aria-expanded', String(!c)); };
    head.addEventListener('click', e => { if (right && right.contains(e.target)) return; flip(); });
    head.addEventListener('keydown', e => { if ((e.key === 'Enter' || e.key === ' ') && e.target === head) { e.preventDefault(); flip(); } });
  }
  return { el, body };
}

// ---- drop-in replacements for ui.js `section` and `field`, so a tool moves to the kit by changing its import ----
export function section(title, { collapsible = false, collapsed = false, right = null } = {}) {
  const p = panel(title, { collapsible, collapsed, right });
  return { el: p.el, body: p.body };
}
export function field(label, control, tip, hint) {
  return h('div', { class: 'k-field' },
    h('div', { class: 'k-top' }, labelEl(label, tip)),
    control, hint ? h('div', { class: 'k-hint' }, hint) : null);
}

// ---- physics colour ramps (read from tokens, so they follow the theme and the skins) ----
const rampCache = {};
addEventListener('themechange', () => { for (const k in rampCache) delete rampCache[k]; });
function stops(names) {
  const key = names.join();
  if (rampCache[key]) return rampCache[key];
  const cs = getComputedStyle(document.documentElement);
  const probe = document.createElement('canvas').getContext('2d');
  return (rampCache[key] = names.map(n => {
    probe.fillStyle = 'black'; probe.fillStyle = cs.getPropertyValue(n).trim() || 'black';
    const c = probe.fillStyle; // normalised to #rrggbb or rgba()
    if (c[0] === '#') return [1, 3, 5].map(i => parseInt(c.slice(i, i + 2), 16));
    return c.match(/[\d.]+/g).slice(0, 3).map(Number);
  }));
}
function sample(names, t) {
  const s = stops(names), x = clamp(t, 0, 1) * (s.length - 1), i = Math.min(s.length - 2, Math.floor(x)), f = x - i;
  return s[i].map((a, j) => Math.round(a + (s[i + 1][j] - a) * f));
}
// pressure: t in [-1, 1], suction (−) to compression (+); temperature and speed: t in [0, 1]
export const ramps = {
  pressure: t => sample(['--p-neg', '--p-mid', '--p-pos'], (clamp(t, -1, 1) + 1) / 2),
  temperature: t => sample(['--t-0', '--t-1', '--t-2', '--t-3'], t),
  speed: t => sample(['--v-0', '--v-1', '--v-2'], t),
};
export const rgb = ([r, g, b], a = 1) => a === 1 ? `rgb(${r},${g},${b})` : `rgba(${r},${g},${b},${a})`;
