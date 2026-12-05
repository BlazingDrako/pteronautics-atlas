// Descent and landing: drogue and main parachutes (with reefing) bringing a capsule from high subsonic or supersonic
// speed down to the ground, the opening loads, terminal velocities, wind drift, and a final retro or powered burn.
import { h, section, cssVar } from '../../lib/ui.js';
import { Plot } from '../../lib/plot.js';
import * as X from '../../solvers/launch.js';
import { bound, boundSelect, boundToggle, metricsGrid, insightsList, card, put, canvasBox } from '../propulsion/common.js';
import { table } from '../../lib/tabbed.js';
import { player, timeline, idxAt, fmtT } from './common.js';

const CH_COL = ['--upper', '--good', '--turb'];
const fromPreset = p => ({ veh: p.id, m: p.m, wind: 0, retro: !!p.retro, ch: p.chutes.map(c => ({ at: c.at, atMach: c.atMach, D0: +c.D0.toFixed(1), n: c.n })) });

export function descentTab({ keep = o => o } = {}) {
  const S = keep(fromPreset(X.DESCENTS[0]));
  const controls = h('div'), main = h('div', { class: 'cf-main-inner' });
  const metrics = metricsGrid();
  const view = canvasBox('cf-chart', '320px');
  const play = h('button', { class: 'btn sm', type: 'button' });
  const readout = h('div', { class: 'hint', style: { fontFamily: 'var(--mono)', margin: '6px 0 0', overflowWrap: 'anywhere' } });
  const tl = timeline({ onScrub: f => { pl.playing = false; frac = f; hold = 0; draw(); } });
  const vCard = card('Coming down', 'The capsule against an altitude scale, with its canopies drawn to their current drag area. Reefed canopies open in stages; the opening shock is when an inflating canopy meets air still rushing past at speed.');
  vCard.append(h('div', { class: 'row', style: { gap: '8px', marginBottom: '6px' } }, play), view.el, tl.el, readout);
  const vhCard = card('Descent rate against altitude', 'The vehicle settles onto the terminal velocity of each configuration, √(2mg/ρC_DS), which falls as the air thickens near the ground. The dashed curves are those terminal speeds.');
  const vh = new Plot(vhCard, { xlabel: 'descent rate (m/s)', ylabel: 'altitude (km)', xname: 'v', yname: 'h', logx: true, xfmt: v => v.toFixed(1) + ' m/s', yfmt: v => v.toFixed(2) + ' km', legendPos: 'above' });
  const nCard = card('Loads', 'Sensed deceleration in g. Each spike is a canopy opening; reefing splits one large spike into two smaller ones.');
  const np = new Plot(nCard, { xlabel: 'time (s)', ylabel: 'load (g)', xname: 't', yname: 'n', xfmt: v => v.toFixed(1) + ' s', yfmt: v => v.toFixed(2) + ' g', legendPos: 'above' });
  const hCard = card('Altitude against time', 'Most of the time is spent under the mains, close to terminal velocity.');
  const hp = new Plot(hCard, { xlabel: 'time (s)', ylabel: 'altitude (km)', xname: 't', yname: 'h', xfmt: v => v.toFixed(0) + ' s', yfmt: v => v.toFixed(2) + ' km', legendPos: 'above' });
  for (const p of [vh, np, hp]) p.wrap.style.height = '250px';
  const eCard = card('Sequence'); const eEl = h('div'); eCard.append(eEl);
  const insCard = card('Notes'); const insEl = h('div'); insCard.append(insEl);
  main.append(metrics.el, h('div', { class: 'cf-grid2b' }, vCard, vhCard), h('div', { class: 'cf-grid2b' }, nCard, hCard), h('div', { class: 'cf-grid2b' }, eCard, insCard));

  const pre = () => X.DESCENTS.find(d => d.id === S.veh) || X.DESCENTS[0];
  const build = () => {
    const p = pre();
    const s0 = section('Vehicle');
    put(s0.body,
      boundSelect(S, 'veh', 'Vehicle', X.DESCENTS.map(d => ({ value: d.id, label: d.label })), () => { Object.assign(S, fromPreset(pre())); build(); run(); }),
      bound(S, 'm', 'Mass under the parachutes', p.m * 0.5, p.m * 1.6, { step: 10, digits: 0, unit: 'kg', onInput: () => run() }),
      bound(S, 'wind', 'Wind', -25, 25, { step: 0.5, digits: 1, unit: 'm/s', onInput: () => run(), tip: 'A steady horizontal wind. The capsule drifts with it under the parachutes and lands moving sideways.' }));
    const secs = p.chutes.map((c, k) => {
      const s = section(c.name.split(' (')[0]), o = S.ch[k];
      put(s.body,
        c.atMach !== undefined ? bound(o, 'atMach', 'Deploy at Mach', 0.5, 2.5, { step: 0.05, digits: 2, onInput: () => run() })
          : bound(o, 'at', 'Deploy at', 300, 12000, { step: 50, digits: 0, unit: 'm', onInput: () => run() }),
        bound(o, 'D0', 'Canopy diameter', 1, 60, { step: 0.1, digits: 1, unit: 'm', onInput: () => run() }),
        bound(o, 'n', 'Number of canopies', 1, 4, { step: 1, digits: 0, onInput: () => run(), tip: 'Clusters give redundancy: Apollo 15 landed safely on two of its three mains.' }));
      return s.el;
    });
    const sR = p.retro ? section('Final braking') : null;
    if (sR) put(sR.body, boundToggle(S, 'retro', p.retro.label, () => run()));
    controls.replaceChildren(s0.el, ...secs, ...(sR ? [sR.el] : []));
  };

  let R = null, frac = 0, hold = 0;
  function run() {
    const c = n => cssVar(n), p = pre(), P = X.PLANETS[p.planet];
    const chutes = p.chutes.map((ch, k) => ({ ...ch, ...S.ch[k], name: `${ch.name.split(' (')[0]} (${S.ch[k].n} × ${S.ch[k].D0} m)` }));
    R = X.descent({ ...p, m: S.m, wind: S.wind, chutes, retro: S.retro ? p.retro : null });
    const T = R.t, kmv = a => a.map(x => x / 1000);
    // terminal velocity for each configuration with the masses at that point
    const hs = []; for (let z = p.h0; z >= 0; z -= p.h0 / 80) hs.push(z);
    const conf = [{ label: 'capsule alone', S: p.CdA, col: '--text-3' }];
    let Sacc = p.CdA;
    chutes.forEach((ch, k) => { const Sc = ch.n * ch.Cd * Math.PI * ch.D0 ** 2 / 4; const prevCut = k > 0 && chutes[k - 1].cutAt !== undefined; Sacc = (prevCut ? p.CdA : Sacc) + Sc; conf.push({ label: ch.name.split(' (')[0], S: Sacc, col: CH_COL[k % CH_COL.length] }); });
    vh.setData({ series: [
      { x: R.vz.map(v => Math.max(0.3, v)), y: kmv(R.h), color: c('--hl'), width: 2.4, label: 'descent rate' },
      ...conf.map(cf => ({ x: hs.map(z => X.terminalVelocity(S.m, cf.S, z, P)), y: kmv(hs), color: c(cf.col), width: 1.3, dash: [5, 4], label: `terminal: ${cf.label}` })),
      { x: [Math.max(0.3, R.vz[0])], y: [p.h0 / 1000], color: c('--text'), line: false, points: true, pointSize: 5, noLegend: true, skipBounds: true },
    ] });
    vh.setOpts({ xlim: [0.5, Math.max(...R.vz) * 1.3], ylim: [0, p.h0 / 1000 * 1.03] });
    np.setData({ series: [{ x: T, y: R.n, color: c('--bad'), width: 1.8, label: 'load' }, { x: [0], y: [R.n[0]], color: c('--text'), line: false, points: true, pointSize: 5, noLegend: true, skipBounds: true }] });
    hp.setData({ series: [{ x: T, y: kmv(R.h), color: c('--hl'), width: 2.2, label: 'altitude' }, { x: [0], y: [p.h0 / 1000], color: c('--text'), line: false, points: true, pointSize: 5, noLegend: true, skipBounds: true }],
      vlines: R.events.map(e => ({ x: e.t, color: c('--text-3') })) });
    eEl.replaceChildren(table(['Time', 'Event', 'Altitude', 'Speed'], R.events.map(e => [fmtT(e.t), e.label, e.h >= 1000 ? (e.h / 1000).toFixed(2) + ' km' : e.h.toFixed(0) + ' m', e.V.toFixed(1) + ' m/s'])));
    const tv = R.touch.v, drop = tv * tv / (2 * X.G0);
    const peakCh = R.chutes.reduce((a, b) => b.peak > a.peak ? b : a, { peak: 0, name: '' });
    const sky = R.retro && R.retro.hTarget > 0 && R.retro.done;
    metrics.set([
      { k: sky ? 'Speed at the sky-crane height' : 'Touchdown speed', v: tv.toFixed(2) + ' m/s', s: sky ? `${R.retro.hTarget} m above the ground` : `like a drop from ${drop < 1 ? (drop * 100).toFixed(0) + ' cm' : drop.toFixed(2) + ' m'} on Earth`, cls: tv > 12 ? 'bad' : tv > 9 ? 'warn' : 'good' },
      { k: 'Peak load', v: R.nMax.toFixed(2) + ' g', s: peakCh.peak ? peakCh.name.split(' (')[0] + ' opening' : '' },
      { k: 'Descent time', v: fmtT(R.touch.t), s: `from ${(p.h0 / 1000).toFixed(1)} km` },
      { k: 'Wind drift', v: (Math.abs(R.touch.x) / 1000).toFixed(2) + ' km', s: S.wind ? `lands moving ${Math.abs(R.touch.vh).toFixed(1)} m/s sideways` : 'carried by its initial horizontal speed' },
      ...(R.retro ? [{ k: 'Braking propellant', v: R.retro.prop.toFixed(0) + ' kg', s: R.retro.tOn !== null ? `burn from ${fmtT(R.retro.tOn)}` : 'did not fire' }] : []),
    ]);
    const I = [];
    if (p.planet === 'mars') I.push({ type: 'i', t: 'A parachute only gets you so far on Mars', d: `With air about 1% as dense as Earth\'s, the ${chutes[0].D0} m parachute can only slow the lander to about ${X.terminalVelocity(S.m - 385, conf[1].S, 1600, P).toFixed(0)} m/s near the ground. The last ${(1600 / 1000).toFixed(1)} km is flown on rockets, and Curiosity was lowered on cables from a hovering descent stage so the engines would not dig up the ground under it.` });
    else I.push({ type: 'i', t: `Settles to ${X.terminalVelocity(S.m, conf[conf.length - 1].S, 0, P).toFixed(1)} m/s at sea level`, d: `Terminal velocity √(2mg/ρC_DS) with all mains open. Halving it needs four times the canopy area: parachute mass grows fast as landing speed falls, which is why capsules land in water (Apollo, Orion, Dragon) or fire rockets at the last moment (Soyuz).` });
    if (p.retro && !S.retro) I.push({ type: 'w', t: 'No braking burn', d: `Without the ${p.retro.label.toLowerCase()} it lands at ${tv.toFixed(1)} m/s.` });
    if (R.nMax > 8) I.push({ type: 'w', t: 'Hard opening', d: 'The opening load is high. Deploy lower and slower, reef the canopy (open it partly at first), or use drogues to slow the capsule before the mains.' });
    const tooLow = R.events.find(e => /deploy/.test(e.label) && e.h < 1000 && p.planet === 'earth');
    if (tooLow) I.push({ type: 'w', t: 'Deployed low', d: `${tooLow.label} at only ${tooLow.h.toFixed(0)} m. A canopy needs several seconds and a few hundred meters to fill and slow the capsule.` });
    if (S.wind) I.push({ type: 'i', t: 'Drift', d: `Under the mains the capsule moves with the air, drifting ${(Math.abs(R.touch.x) / 1000).toFixed(2)} km and landing with a ${Math.abs(R.touch.vh).toFixed(1)} m/s sideways speed. Soyuz lands on the steppe and can roll over in wind; capsules that land in water care less.` });
    insightsList(insEl, I);
    frac = 0; hold = 0;
    tl.setEvents(R.events.map(e => ({ f: e.t / R.touch.t, label: `${fmtT(e.t)} · ${e.label}` })));
    draw();
  }

  function draw() {
    if (!R) return;
    const p = pre(), T = R.t, tNow = frac * R.touch.t, i = idxAt(T, tNow);
    view.set(({ W, H, g }) => {
      const c = n => cssVar(n), top = 22, bot = H - 26, ax = 46, hMax = p.h0 * 1.02;
      const Y = z => bot - (bot - top) * Math.max(0, z) / hMax;
      // altitude scale
      g.strokeStyle = c('--border-strong'); g.lineWidth = 1; g.beginPath(); g.moveTo(ax, top); g.lineTo(ax, bot); g.stroke();
      g.fillStyle = c('--text-3'); g.font = '10px ' + c('--font'); g.textAlign = 'right'; g.textBaseline = 'middle';
      const stp = hMax > 8000 ? 2000 : 1000;
      for (let z = 0; z <= hMax; z += stp) { g.fillText(`${(z / 1000).toFixed(0)} km`, ax - 5, Y(z)); g.beginPath(); g.moveTo(ax, Y(z)); g.lineTo(ax + 4, Y(z)); g.stroke(); }
      // ground
      g.fillStyle = c('--bg-sunk'); g.fillRect(0, bot, W, H - bot); g.strokeStyle = c('--border-strong'); g.beginPath(); g.moveTo(0, bot); g.lineTo(W, bot); g.stroke();
      // deploy marks
      g.setLineDash([3, 4]); g.strokeStyle = c('--text-3');
      for (const e of R.events) { const y = Y(e.h); g.beginPath(); g.moveTo(ax, y); g.lineTo(W - 8, y); g.stroke(); }
      g.setLineDash([]);
      g.textAlign = 'right'; g.textBaseline = 'bottom'; g.fillStyle = c('--text-3');
      // events at nearly the same height share one label
      const groups = [];
      for (const e of R.events) { const y = Y(e.h), gp = groups.find(q => Math.abs(q.y - y) < 12); if (gp) gp.t.push(e.label.split(' (')[0] + (/ (deploy|released|start)$/.test(e.label) ? ' ' + e.label.split(' ').pop() : '')); else groups.push({ y, t: [e.label.split(' (')[0] + (/ (deploy|released|start)$/.test(e.label) ? ' ' + e.label.split(' ').pop() : '')] }); }
      const maxW = W - ax - 90;
      for (const q of groups) { let t = q.t.join(' · '); while (t.length > 4 && g.measureText(t).width > maxW) t = t.slice(0, -2); if (t !== q.t.join(' · ')) t = t.trimEnd() + '…'; g.fillText(t, W - 8, q.y - 2); }
      // the vehicle and its canopies
      const cx = ax + (W - ax) * 0.42, cy = Y(R.h[i]);
      const Sp = R.CdS[i] - (p.CdA || 0);
      if (Sp > 1) {
        const r = Math.min(70, 5 + 6 * Math.sqrt(Sp)), lineLen = Math.min(70, 16 + r * 0.9);
        g.strokeStyle = c('--text-3'); g.lineWidth = 0.8;
        g.beginPath(); g.moveTo(cx - 5, cy - 6); g.lineTo(cx - r * 0.8, cy - 6 - lineLen); g.moveTo(cx + 5, cy - 6); g.lineTo(cx + r * 0.8, cy - 6 - lineLen); g.stroke();
        g.fillStyle = c('--hl'); g.beginPath(); g.ellipse(cx, cy - 6 - lineLen, r, r * 0.55, 0, Math.PI, 2 * Math.PI); g.fill();
      }
      g.fillStyle = c('--text'); g.beginPath(); g.moveTo(cx - 9, cy + 5); g.lineTo(cx + 9, cy + 5); g.lineTo(cx + 4, cy - 6); g.lineTo(cx - 4, cy - 6); g.closePath(); g.fill();
      if (R.retro && R.retro.tOn !== null && tNow >= R.retro.tOn && i < T.length - 1) { g.fillStyle = c('--warn'); g.beginPath(); g.moveTo(cx - 5, cy + 6); g.lineTo(cx, cy + 16 + 6 * Math.random()); g.lineTo(cx + 5, cy + 6); g.fill(); }
      // wind arrow
      if (S.wind) { const d = Math.sign(S.wind), x = W - 70, y = top + 6; g.strokeStyle = c('--upper'); g.lineWidth = 1.6; g.beginPath(); g.moveTo(x - 18 * d, y); g.lineTo(x + 18 * d, y); g.lineTo(x + 12 * d, y - 4); g.moveTo(x + 18 * d, y); g.lineTo(x + 12 * d, y + 4); g.stroke(); g.fillStyle = c('--text-3'); g.textAlign = 'center'; g.textBaseline = 'top'; g.fillText(`wind ${Math.abs(S.wind)} m/s`, x, y + 6); }
    });
    readout.textContent = `t ${fmtT(tNow)} · h ${R.h[i] >= 1000 ? (R.h[i] / 1000).toFixed(2) + ' km' : R.h[i].toFixed(0) + ' m'} · descent ${R.vz[i].toFixed(1)} m/s · ${R.n[i].toFixed(2)} g`;
    tl.set(frac);
    for (const [pl, x, y] of [[vh, Math.max(0.3, R.vz[i]), R.h[i] / 1000], [np, T[i], R.n[i]], [hp, T[i], R.h[i] / 1000]]) { const s = pl.data.series[pl.data.series.length - 1]; if (s && s.noLegend) { s.x = [x]; s.y = [y]; pl.draw(); } }
  }

  const pl = player(play, { label: 'Play' });
  pl.onTick(dt => { if (!R) return; if (frac >= 1) { hold += dt; if (hold > 2) { frac = 0; hold = 0; } } else frac = Math.min(1, frac + dt / 14); draw(); });
  build();
  return { controls, main, show() { run(); pl.show(); }, hide() { pl.hide(); }, destroy() { pl.hide(); } };
}
