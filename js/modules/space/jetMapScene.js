// The jet-power map (lecture 21): thrust against exhaust speed on log axes, with lines of constant jet power
// P_j = ½ F uₑ from watts to gigawatts. Electric thrusters sit bottom right (tiny thrust, fast exhaust), launch
// engines top left. The design is a point you drag; real devices are reference points.
import { Scene } from './scene.js';
import { cssVar } from '../../lib/ui.js';

const FX = [1e-3, 1e8], UX = [1e3, 1e6];   // thrust (N) and exhaust speed (m/s) ranges
const KIND = { ep: '--accent', nuclear: '--t-2', chemical: '--text-3' };
const KIND_LABEL = { chemical: 'chemical', nuclear: 'nuclear thermal', ep: 'electric' };
// where each device's label sits relative to its dot: [dx, dy, align], so the clustered thrusters stay legible
const AT = {
  'MR-501B resistojet': [0, -12, 'center'], 'MR-5510 arcjet': [-6, 14, 'right'], 'SPT-100 Hall': [0, 14, 'center'],
  'NSTAR ion (Dawn)': [8, 12, 'left'], 'VASIMR VX-50': [8, -8, 'left'], 'NERVA': [8, 0, 'left'], 'RS-25': [8, 0, 'left'],
  'Merlin 1D': [-8, 0, 'right'], 'Saturn V first stage': [8, 0, 'left'],
};

export class JetMapScene extends Scene {
  constructor() {
    super({ cls: 'sp-jetmap' });
    delete this.el.dataset.fill;   // a chart in its card, not the module's full-screen stage
    this.el.__setInsets = null;
    this.state = { F: 0.1, ue: 30000, refs: [] };
    this.onMoveFn = null;
    this.grip({
      hit: (x, y) => this.pt && Math.hypot(x - this.pt.x, y - this.pt.y) < 14,
      drag: ({ x, y }) => {
        const { F, ue } = this.inv(x, y);
        this.state.F = F; this.state.ue = ue; this.onMoveFn && this.onMoveFn(F, ue); this.draw();
      },
      title: 'Drag the design point: up for more thrust, right for faster exhaust (higher Isp)',
    });
  }
  onMove(fn) { this.onMoveFn = fn; }

  frame() {
    const b = this.box(20), padL = 64, padB = 44, padT = 10, padR = 16;
    return { x0: b.x + padL, y0: b.y + padT, w: b.w - padL - padR, h: b.h - padT - padB };
  }
  map(F, ue) {
    const f = this.f || this.frame();
    return { x: f.x0 + f.w * (Math.log10(ue) - 3) / 3, y: f.y0 + f.h * (1 - (Math.log10(F) + 3) / 11) };
  }
  inv(x, y) {
    const f = this.f, ue = 10 ** (3 + 3 * Math.max(0, Math.min(1, (x - f.x0) / f.w)));
    const F = 10 ** (-3 + 11 * Math.max(0, Math.min(1, 1 - (y - f.y0) / f.h)));
    return { F, ue };
  }

  paint(g) {
    const f = this.f = this.frame(), st = this.state;
    const ink2 = this.col('--text-2'), ink3 = this.col('--text-3'), line = this.col('--line'), lineS = this.col('--line-strong');
    const font = `${cssVar('--fs-label')} ${cssVar('--font')}`;
    g.save(); g.beginPath(); g.rect(f.x0, f.y0, f.w, f.h); g.clip();
    // constant jet-power lines, 5 W … 50 GW
    g.font = font; g.textBaseline = 'middle';
    for (let e = 0; e <= 10; e++) {
      const P = 5 * 10 ** e, a = this.map(2 * P / UX[0], UX[0]), b = this.map(2 * P / UX[1], UX[1]);
      g.strokeStyle = line; g.lineWidth = 1; g.beginPath(); g.moveTo(a.x, a.y); g.lineTo(b.x, b.y); g.stroke();
      const lab = P >= 1e9 ? P / 1e9 + ' GW' : P >= 1e6 ? P / 1e6 + ' MW' : P >= 1e3 ? P / 1e3 + ' kW' : P + ' W';
      // label where the line meets the right edge (or the top)
      let ue = UX[1], F = 2 * P / ue; if (F > FX[1]) { F = FX[1]; ue = 2 * P / F; }
      const q = this.map(F, ue); g.fillStyle = ink3; g.textAlign = 'right';
      if (q.y > f.y0 + 8 && q.y < f.y0 + f.h - 8) g.fillText(lab, q.x - 4, q.y - 8);
    }
    // the current jet-power line, highlighted
    const Pj = 0.5 * st.F * st.ue, a = this.map(2 * Pj / UX[0], UX[0]), b = this.map(2 * Pj / UX[1], UX[1]);
    g.strokeStyle = this.col('--accent'); g.globalAlpha = 0.45; g.lineWidth = 2; g.setLineDash([6, 4]);
    g.beginPath(); g.moveTo(a.x, a.y); g.lineTo(b.x, b.y); g.stroke(); g.setLineDash([]); g.globalAlpha = 1;
    // reference devices
    g.textAlign = 'left';
    for (const r of st.refs) {
      const p = this.map(r.F, r.ue); g.fillStyle = this.col(KIND[r.kind] || '--text-2');
      g.beginPath(); g.arc(p.x, p.y, 4.5, 0, 7); g.fill();
      const [dx, dy, al] = AT[r.name] || [8, 0, 'left'];
      g.fillStyle = ink2; g.textAlign = al; g.fillText(r.name, p.x + dx, p.y + dy);
    }
    g.restore();
    // axes
    g.strokeStyle = lineS; g.lineWidth = 1; g.strokeRect(f.x0, f.y0, f.w, f.h);
    g.fillStyle = ink3; g.font = font; g.textAlign = 'center'; g.textBaseline = 'top';
    for (let e = 3; e <= 6; e++) { const x = f.x0 + f.w * (e - 3) / 3; g.fillText('10' + sup(e), x, f.y0 + f.h + 6); }
    g.fillText('exhaust speed uₑ (m/s)', f.x0 + f.w / 2, f.y0 + f.h + 24);
    g.textAlign = 'right'; g.textBaseline = 'middle';
    for (let e = -3; e <= 8; e++) { const y = f.y0 + f.h * (1 - (e + 3) / 11); g.fillText('10' + sup(e), f.x0 - 6, y); }
    g.save(); g.translate(f.x0 - 50, f.y0 + f.h / 2); g.rotate(-Math.PI / 2); g.textAlign = 'center'; g.fillText('thrust F (N)', 0, 0); g.restore();
    // the design point
    const p = this.pt = this.map(st.F, st.ue);
    g.fillStyle = this.col('--accent'); g.strokeStyle = this.col('--bg'); g.lineWidth = 2;
    g.beginPath(); g.arc(p.x, p.y, this.drag ? 9 : 7.5, 0, 7); g.fill(); g.stroke();
    g.strokeStyle = this.col('--accent'); g.globalAlpha = 0.35; g.lineWidth = 6; g.beginPath(); g.arc(p.x, p.y, 13, 0, 7); g.stroke(); g.globalAlpha = 1;
    this.label(g, 'Your thruster', p.x - 14, p.y - 14, { align: 'right', color: '--text' });
    // colour key for the reference devices
    g.font = font; g.textBaseline = 'middle'; g.textAlign = 'right';
    let ky = f.y0 + 14;
    for (const k of ['chemical', 'nuclear', 'ep']) {
      g.fillStyle = ink2; g.fillText(KIND_LABEL[k], f.x0 + f.w - 22, ky);
      g.fillStyle = this.col(KIND[k]); g.beginPath(); g.arc(f.x0 + f.w - 12, ky, 4.5, 0, 7); g.fill();
      ky += 18;
    }
  }
}
const sup = e => String(e).split('').map(c => '⁻⁰¹²³⁴⁵⁶⁷⁸⁹'['-0123456789'.indexOf(c)]).join('');
