// Scene: the base for every Space Propulsion stage picture. It takes part in the deck's full-screen stage
// (js/lib/deck.js): it says it fills the stage, hears what floats over it (insets) and keeps its drawing in the
// part left clear. It sizes from its container, animates only while on screen, holds still for reduced motion
// (redrawing on input only), re-reads theme colours, and gives subclasses a simple grip (drag handle) API.
// Subclasses override paint(g, box, t) and draw with colours from col('--token') or the kit's ramps.
import { h, cssVar } from '../../lib/ui.js';

export class Scene {
  constructor({ cls = '' } = {}) {
    this.el = h('div', { class: ('stage cf-stage sp-stage ' + cls).trim() });
    this.cv = h('canvas'); this.el.append(this.cv);
    this.tip = h('div', { class: 'readout' }); this.tip.style.display = 'none'; this.el.append(this.tip);
    this.legend = h('div', { class: 'legend' }); this.el.append(this.legend);
    this.g = this.cv.getContext('2d');
    this.state = {}; this.ins = { l: 0, t: 0, r: 0, b: 0 }; this.t = 0; this.dt = 0; this.visible = false;
    this.grips = []; this.drag = null; this.colors = {}; this.animated = false; this.raf = null;
    this.reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
    this.el.dataset.fill = '';
    this.el.__setInsets = ins => { this.ins = { l: 0, t: 0, r: 0, b: 0, ...ins }; this.draw(); };
    this.ro = new ResizeObserver(() => this.draw()); this.ro.observe(this.el);
    this.onTheme = () => { this.colors = {}; this.draw(); };
    addEventListener('themechange', this.onTheme);
    // the loop stops while the page is hidden; start it again when the page comes back
    this.onVis = () => { if (!document.hidden) this.loop(); };
    document.addEventListener('visibilitychange', this.onVis);
    this.io = new IntersectionObserver(es => { this.visible = es.some(e => e.isIntersecting); if (this.visible) this.loop(); });
    this.io.observe(this.el);
    this.bindPointer();
  }

  // merge new state and redraw
  set(patch = {}) { Object.assign(this.state, patch); if (this.reduce && this.animated) this.settle(); this.draw(); }

  // reduced motion: no animation, but a frozen frame two seconds in, so moving particles still show
  settle() { for (let k = 0; k < 40; k++) this.step(0.05); }

  // a theme colour, cached until the theme changes
  col(name) { return this.colors[name] || (this.colors[name] = cssVar(name)); }

  // a theme colour as [r, g, b], for drawing it with an alpha
  rgbOf(name) {
    const c = this.col(name);
    if (c.startsWith('#')) { const n = parseInt(c.slice(1, 7), 16); return [n >> 16 & 255, n >> 8 & 255, n & 255]; }
    return (c.match(/[\d.]+/g) || [128, 128, 128]).slice(0, 3).map(Number);
  }

  // the stage minus what floats over it, with a margin: the rectangle a scene centres its drawing in (css px)
  box(margin = 16) {
    const W = this.el.clientWidth, H = this.el.clientHeight, i = this.ins;
    const x = i.l + margin, y = i.t + margin;
    return { x, y, w: Math.max(40, W - i.l - i.r - 2 * margin), h: Math.max(40, H - i.t - i.b - 2 * margin), W, H };
  }

  draw() {
    const W = this.el.clientWidth, H = this.el.clientHeight;
    if (!W || !H) return;
    const dpr = Math.min(2, devicePixelRatio || 1);
    if (this.cv.width !== Math.round(W * dpr) || this.cv.height !== Math.round(H * dpr)) {
      this.cv.width = Math.round(W * dpr); this.cv.height = Math.round(H * dpr);
      this.cv.style.width = W + 'px'; this.cv.style.height = H + 'px';
    }
    const g = this.g;
    g.setTransform(dpr, 0, 0, dpr, 0, 0);
    g.clearRect(0, 0, W, H);
    this.paint(g, this.box(), this.t);
  }

  // subclasses draw here
  paint() {}

  // advance per frame (subclasses move particles here; dt in seconds, capped)
  step() {}

  animate(on = true) { this.animated = on; if (on && this.reduce) this.settle(); if (on) this.loop(); }

  loop() {
    if (this.raf || this.reduce || !this.animated) return;
    let last = null;
    const frame = ts => {
      this.raf = null;
      if (!this.visible || document.hidden || !this.el.isConnected || !this.animated) return;
      const s = ts / 1000; this.dt = last === null ? 0 : Math.min(0.05, s - last); last = s;
      this.t += this.dt; this.step(this.dt); this.draw();
      this.raf = requestAnimationFrame(frame);
    };
    this.raf = requestAnimationFrame(frame);
  }

  // a drag handle on the picture: hit(x, y) → bool; drag({ x, y, dx, dy }) while held; title is the hover hint
  grip({ hit, drag, title = '' }) { this.grips.push({ hit, drag, title }); }

  bindPointer() {
    const pos = e => { const r = this.cv.getBoundingClientRect(); return { x: e.clientX - r.left, y: e.clientY - r.top }; };
    this.cv.addEventListener('pointerdown', e => {
      const p = pos(e), gr = this.grips.find(q => q.hit(p.x, p.y));
      if (!gr) return;
      this.drag = { gr, x0: p.x, y0: p.y };
      this.cv.setPointerCapture(e.pointerId); e.preventDefault();
    });
    this.cv.addEventListener('pointermove', e => {
      const p = pos(e);
      if (this.drag) { this.drag.gr.drag({ x: p.x, y: p.y, dx: p.x - this.drag.x0, dy: p.y - this.drag.y0 }); return; }
      const gr = this.grips.find(q => q.hit(p.x, p.y));
      this.cv.style.cursor = gr ? 'grab' : '';
      this.cv.title = gr ? gr.title : '';
    });
    const up = () => { this.drag = null; };
    this.cv.addEventListener('pointerup', up); this.cv.addEventListener('pointercancel', up);
  }

  // label a part of the picture: small text in the label colour, with an optional leader line to (tx, ty)
  label(g, text, x, y, { tx = null, ty = null, align = 'left', color = '--text-2' } = {}) {
    g.save();
    g.font = `500 ${cssVar('--fs-label')} ${cssVar('--font')}`;
    g.fillStyle = this.col(color); g.strokeStyle = this.col('--line-strong'); g.lineWidth = 1;
    if (tx !== null) { g.beginPath(); g.moveTo(tx, ty); g.lineTo(x, y + 3); g.stroke(); }
    g.textAlign = align; g.textBaseline = 'bottom';
    g.fillText(text, x, y);
    g.restore();
  }

  destroy() {
    this.animated = false; this.io.disconnect(); this.ro.disconnect();
    removeEventListener('themechange', this.onTheme);
    document.removeEventListener('visibilitychange', this.onVis);
    if (this.raf) cancelAnimationFrame(this.raf);
  }
}
