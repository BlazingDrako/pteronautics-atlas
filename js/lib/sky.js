// A sky strip: a narrow column on the edge of a stage, ground at the bottom and space at the top, with a marker you
// drag (or click, or move with the arrow keys) to set an altitude. The scale is square-root, so the lower atmosphere,
// where most of the change happens, gets most of the height. It is a second way in: the altitude slider stays in the
// inputs and both follow each other.
//
//   const sky = skyStrip({ max: 100, value: 0, unit: 'km', onInput: (v, final) => … });
//   stage.append(sky.el); sky.set(v);   // sky.el is absolutely placed on the stage's right edge (css/deck.css .sky-strip)
import { h } from './ui.js';

export function skyStrip({ max = 100, value = 0, unit = 'km', step = 0.1, label = 'Altitude', onInput = () => { } } = {}) {
  const marker = h('div', { class: 'sky-mark' }, h('span', { class: 'sky-ship', html: '<svg viewBox="0 0 12 18" width="12" height="18"><path d="M6 0c3 3 4 7 4 11l2 4H0l2-4c0-4 1-8 4-11z" fill="currentColor"/></svg>' }), h('b', {}));
  const ticks = h('div', { class: 'sky-ticks' });
  const el = h('div', { class: 'sky-strip', role: 'slider', tabindex: '0', 'aria-label': label, 'aria-valuemin': '0', 'aria-valuemax': String(max), title: `Drag the marker to set the ${label.toLowerCase()}` }, ticks, marker);
  for (const t of [0, 1, 5, 10, 20, 50, 100, 200, 500].filter(t => t <= max)) {
    ticks.append(h('span', { style: { bottom: `${Math.sqrt(t / max) * 100}%` } }, t + (t === 0 ? ' ' + unit : '')));
  }
  let v = value;
  const show = () => {
    marker.style.bottom = `${Math.sqrt(Math.max(0, v) / max) * 100}%`;
    marker.querySelector('b').textContent = `${v.toFixed(step < 1 ? 1 : 0)} ${unit}`;
    el.setAttribute('aria-valuenow', String(v));
  };
  const at = e => { const r = el.getBoundingClientRect(), f = Math.min(1, Math.max(0, (r.bottom - e.clientY) / r.height)); return Math.round(f * f * max / step) * step; };
  let drag = false;
  el.addEventListener('pointerdown', e => { drag = true; try { el.setPointerCapture(e.pointerId); } catch { } el.classList.add('on'); v = at(e); show(); onInput(v, false); e.preventDefault(); });
  el.addEventListener('pointermove', e => { if (!drag) return; v = at(e); show(); onInput(v, false); });
  const end = () => { if (!drag) return; drag = false; el.classList.remove('on'); onInput(v, true); };
  el.addEventListener('pointerup', end); el.addEventListener('pointercancel', end);
  el.addEventListener('keydown', e => {
    const d = { ArrowUp: 1, ArrowDown: -1, PageUp: 10, PageDown: -10 }[e.key];
    if (!d) return;
    e.preventDefault();
    v = Math.min(max, Math.max(0, v + d * Math.max(step, v < 10 ? 0.5 : 1))); show(); onInput(v, true);
  });
  show();
  return { el, set(x) { v = Math.min(max, Math.max(0, +x || 0)); show(); }, get: () => v };
}
