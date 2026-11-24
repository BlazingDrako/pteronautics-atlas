// Thermal balance: a single isothermal spacecraft through sunlight and eclipse, heated by the Sun, Earth's albedo and
// Earth's infrared and its own electronics, cooled by radiating to space, for hot and cold environments.
import { h, section, cssVar } from '../../lib/ui.js';
import { Plot } from '../../lib/plot.js';
import * as X from '../../solvers/spacecraft.js';
import { bound, boundSelect, metricsGrid, insightsList, card, put, canvasBox, heat, rgb } from '../propulsion/common.js';
import { table } from '../../lib/tabbed.js';
import { player, fmtT } from './common.js';

const C = T => (T - 273.15).toFixed(1) + ' °C';

export function thermalTab({ keep = o => o } = {}) {
  const S = keep({ alt: 500, beta: 0, coat: 'mli', D: 1, m: 100, Qint: 250 });
  const controls = h('div'), main = h('div', { class: 'cf-main-inner' });
  const metrics = metricsGrid();
  const view = canvasBox('cf-chart', '300px');
  const play = h('button', { class: 'btn sm', type: 'button' });
  const readout = h('div', { class: 'hint', style: { fontFamily: 'var(--mono)', margin: '6px 0 0', overflowWrap: 'anywhere' } });
  const vCard = card('Around the orbit', 'The orbit seen from above its plane, with sunlight from the left. With the Sun at β above the plane, the shadow behind Earth cuts a shorter arc out of the orbit, and above a critical β the satellite never enters it. The dot is colored by its temperature in the hot case.');
  vCard.append(h('div', { class: 'row', style: { gap: '8px', marginBottom: '6px' } }, play), view.el, readout);
  const tCard = card('Temperature over one orbit', 'After several orbits the temperature settles into a repeating cycle: it climbs in sunlight and drops in eclipse. Designers check both a hot case (solar maximum near perihelion, high albedo and Earth IR) and a cold case.');
  const tp = new Plot(tCard, { xlabel: 'time from orbit midnight (min)', ylabel: 'temperature (°C)', xname: 't', yname: 'T', xfmt: v => v.toFixed(1) + ' min', yfmt: v => v.toFixed(1) + ' °C', legendPos: 'above' });
  const qCard = card('Heat flows, hot case', 'Absorbed sunlight (α S A/4 on a sphere), albedo (sunlight reflected by Earth, strongest over the subsolar point), Earth\'s infrared (always there, absorbed with ε), internal power, and what the surface radiates away (ε σ A T⁴).');
  const qp = new Plot(qCard, { xlabel: 'time from orbit midnight (min)', ylabel: 'heat flow (W)', xname: 't', yname: 'Q', xfmt: v => v.toFixed(1) + ' min', yfmt: v => v.toFixed(0) + ' W', legendPos: 'above' });
  const bCard = card('Eclipse against the beta angle', 'The fraction of each orbit spent in shadow. Sun-synchronous dawn–dusk orbits sit near β = 90° and never see eclipse.');
  const bp = new Plot(bCard, { xlabel: 'β (°)', ylabel: 'eclipse (% of the orbit)', xname: 'β', yname: 'eclipse', xfmt: v => v.toFixed(1) + '°', yfmt: v => v.toFixed(1) + '%', legendPos: 'above' });
  for (const p of [tp, qp, bp]) p.wrap.style.height = '250px';
  const cCard = card('Coatings', 'The surface finish sets the temperature: what matters is the ratio of solar absorptance α to infrared emittance ε. White paint and mirrors (low α/ε) run cold; black paint and bare metal (high α/ε) run hot.');
  const cEl = h('div'); cCard.append(cEl);
  const insCard = card('Notes'); const insEl = h('div'); insCard.append(insEl);
  main.append(metrics.el, h('div', { class: 'cf-grid2b' }, vCard, tCard), h('div', { class: 'cf-grid2b' }, qCard, bCard), h('div', { class: 'cf-grid2b' }, cCard, insCard));

  const build = () => {
    const s0 = section('Orbit');
    put(s0.body,
      bound(S, 'alt', 'Altitude', 200, 36000, { step: 10, log: true, digits: 0, unit: 'km', onInput: () => run() }),
      bound(S, 'beta', 'Beta angle β', 0, 90, { step: 0.5, digits: 1, unit: '°', onInput: () => run(), tip: 'Angle between the Sun direction and the orbit plane. It drifts through the year as the orbit plane precesses and Earth goes round the Sun.' }));
    const s1 = section('Spacecraft');
    put(s1.body,
      boundSelect(S, 'coat', 'Surface', Object.entries(X.COATINGS).map(([value, k]) => ({ value, label: `${k.label} (α ${k.a}, ε ${k.e})` })), () => run()),
      bound(S, 'D', 'Diameter (sphere)', 0.1, 5, { step: 0.05, digits: 2, unit: 'm', onInput: () => run() }),
      bound(S, 'm', 'Mass', 1, 5000, { step: 1, log: true, digits: 0, unit: 'kg', onInput: () => run(), tip: 'Thermal mass, with the specific heat of aluminum (900 J/kg·K). More mass smooths out the orbit-to-orbit swings.' }),
      bound(S, 'Qint', 'Internal power', 0, 3000, { step: 1, digits: 0, unit: 'W', onInput: () => run(), tip: 'Electronics and heaters: nearly all electrical power ends up as heat.' }));
    controls.replaceChildren(s0.el, s1.el);
  };

  let Hc = null, Cc = null, frac = 0, hold = 0;
  function run() {
    const c = n => cssVar(n), k = X.COATINGS[S.coat];
    const base = { h: S.alt * 1000, beta: S.beta, D: S.D, alpha: k.a, eps: k.e, Qint: S.Qint, m: S.m, orbits: 8 };
    Hc = X.thermal({ ...base, ...X.THERMAL_CASES.hot }); Cc = X.thermal({ ...base, ...X.THERMAL_CASES.cold });
    const tm = Hc.t.map(v => v / 60), Cd = T => T - 273.15;
    // eclipse bands
    const bands = []; let st = null;
    Hc.shade.forEach((s, i) => { if (s && st === null) st = tm[i]; if (!s && st !== null) { bands.push({ x0: st, x1: tm[i], color: c('--accent-soft') }); st = null; } });
    if (st !== null) bands.push({ x0: st, x1: tm[tm.length - 1], color: c('--accent-soft') });
    tp.setData({ series: [
      { x: tm, y: Hc.T.map(Cd), color: c('--bad'), width: 2.2, label: 'hot case' },
      { x: tm, y: Cc.T.map(Cd), color: c('--upper'), width: 2.2, label: 'cold case' },
      { x: [0], y: [Cd(Hc.T[0])], color: c('--text'), line: false, points: true, pointSize: 5, noLegend: true, skipBounds: true },
    ], vbands: bands });
    qp.setData({ series: [
      { x: tm, y: Hc.sun, color: c('--warn'), width: 2, label: 'sunlight' },
      { x: tm, y: Hc.alb, color: c('--turb'), width: 1.6, label: 'albedo' },
      { x: tm, y: Hc.ir, color: c('--hl'), width: 1.6, label: 'Earth IR' },
      { x: tm, y: tm.map(() => S.Qint), color: c('--good'), width: 1.4, dash: [5, 3], label: 'internal' },
      { x: tm, y: Hc.emit, color: c('--upper'), width: 2, label: 'radiated' },
    ], vbands: bands });
    const bs = [], fe = []; for (let b = 0; b <= 90; b += 0.5) { bs.push(b); fe.push(X.eclipseFraction(S.alt * 1000, b) * 100); }
    const bstar = Math.asin(X.RE / (X.RE + S.alt * 1000)) * 180 / Math.PI;
    bp.setData({ series: [{ x: bs, y: fe, color: c('--upper'), width: 2.2, label: `${S.alt} km` }, { x: [S.beta], y: [X.eclipseFraction(S.alt * 1000, S.beta) * 100], color: c('--hl'), line: false, points: true, pointSize: 6, label: 'this orbit' }],
      vlines: [{ x: bstar, color: c('--text-3') }] });
    // coatings table (orbit-average equilibrium)
    cEl.replaceChildren(table(['Surface', 'α/ε', 'Hot', 'Cold'], Object.entries(X.COATINGS).map(([id, kk]) => {
      const hh = X.thermal({ ...base, alpha: kk.a, eps: kk.e, ...X.THERMAL_CASES.hot, orbits: 1, n: 180 }), cc = X.thermal({ ...base, alpha: kk.a, eps: kk.e, ...X.THERMAL_CASES.cold, orbits: 1, n: 180 });
      return { cells: [kk.label, (kk.a / kk.e).toFixed(2), C(hh.Teq), C(cc.Teq)], hl: id === S.coat };
    })), h('div', { class: 'hint', style: { marginTop: '6px' } }, 'Orbit-average equilibrium temperatures for this orbit, size and internal power.'));

    const P = Hc.P, Te = Hc.fe * P;
    metrics.set([
      { k: 'Hot case', v: C(Hc.Tmax), s: `swing ${(Hc.Tmax - Hc.Tmin).toFixed(1)} K over the orbit`, cls: Hc.Tmax > 273.15 + 50 ? 'bad' : '' },
      { k: 'Cold case', v: C(Cc.Tmin), s: `orbit average ${C(Cc.Teq)}`, cls: Cc.Tmin < 273.15 - 20 ? 'bad' : '' },
      { k: 'Eclipse', v: Te > 0 ? fmtT(Te) : 'none', s: `${(Hc.fe * 100).toFixed(1)}% of a ${fmtT(P)} orbit` },
      { k: 'Thermal time constant', v: fmtT(Hc.tau), s: Hc.tau > P ? 'longer than an orbit: small swings' : 'shorter than an orbit: big swings' },
      { k: 'Earth view factor', v: Hc.F.toFixed(3), s: 'sphere to Earth' },
    ]);
    const L = [];
    const okHot = Hc.Tmax < 273.15 + 40, okCold = Cc.Tmin > 273.15 - 10;
    if (okHot && okCold) L.push({ type: 'g', t: 'Inside a typical electronics range', d: 'Between about −10 °C and +40 °C in both cases, where most electronics and batteries are comfortable.' });
    if (!okHot) L.push({ type: 'w', t: 'Too hot in the hot case', d: `Peaks at ${C(Hc.Tmax)}. Use a whiter or more reflective surface (lower α/ε), or add a radiator: rejecting ${S.Qint} W at 20 °C needs about ${X.radiatorArea(S.Qint, 293.15, 0.9, 0).toFixed(2)} m² of white-painted radiator facing deep space.` });
    if (!okCold) L.push({ type: 'w', t: 'Too cold in the cold case', d: `Drops to ${C(Cc.Tmin)}. Wrap it in multilayer insulation, use a surface with a higher α/ε, or add heater power; heaters for the cold case are a standard line in the power budget.` });
    L.push({ type: 'i', t: 'α/ε sets the temperature', d: `For a sphere in full sunlight far from Earth, εσT⁴ = αS/4, so T = (α/ε · S/4σ)^¼: ${C((1 * X.SOLAR / (4 * X.SIGMA)) ** 0.25)} at α/ε = 1, whatever the size. Coatings with the same α/ε run at the same temperature; real spacecraft mix them and add insulation, heat pipes and louvers.` });
    if (Hc.fe === 0) L.push({ type: 'i', t: 'No eclipse', d: `Above β* = ${bstar.toFixed(1)}° the orbit never enters Earth\'s shadow: constant sunlight and power, but nowhere to cool off.` });
    insightsList(insEl, L);
    frac = 0; hold = 0;
    draw();
  }

  function draw() {
    if (!Hc) return;
    const n = Hc.t.length, i = Math.min(n - 1, Math.floor(frac * n));
    const phi = 2 * Math.PI * i / n - Math.PI;
    view.set(({ W, H, g }) => {
      const c = n => cssVar(n), cx = W / 2 + 20, cy = H / 2, sc = Math.min(W - 80, H - 40) / 2 / ((X.RE + S.alt * 1000) * 1.05);
      const Re = X.RE * sc, r = (X.RE + S.alt * 1000) * sc;
      // sunlight arrows from the left
      g.strokeStyle = c('--warn'); g.fillStyle = c('--warn'); g.lineWidth = 1.4;
      for (let k = 0; k < 4; k++) { const y = cy - r + (2 * r) * (k + 0.5) / 4; g.beginPath(); g.moveTo(6, y); g.lineTo(28, y); g.stroke(); g.beginPath(); g.moveTo(32, y); g.lineTo(25, y - 4); g.lineTo(25, y + 4); g.fill(); }
      g.font = '10.5px ' + c('--font'); g.textAlign = 'left'; g.textBaseline = 'top'; g.fillText(`Sun, β = ${S.beta}°`, 6, 6);
      // orbit, dark where it is in shadow
      g.lineWidth = 3;
      for (let k = 0; k < 360; k++) {
        const a0 = (k / 360) * 2 * Math.PI - Math.PI, a1 = ((k + 1) / 360) * 2 * Math.PI - Math.PI;
        g.strokeStyle = X.inShadow(S.alt * 1000, S.beta, (a0 + a1) / 2) ? c('--text-3') : c('--warn');
        g.globalAlpha = X.inShadow(S.alt * 1000, S.beta, (a0 + a1) / 2) ? 0.9 : 0.55;
        // orbit angle measured from the subsolar point (noon on the left, toward the Sun)
        g.beginPath(); g.arc(cx, cy, r, Math.PI + a0, Math.PI + a1); g.stroke();
      }
      g.globalAlpha = 1;
      // Earth, lit on the sunward side
      const gr = g.createLinearGradient(cx - Re, 0, cx + Re, 0);
      gr.addColorStop(0, c('--accent')); gr.addColorStop(0.5, c('--bg-sunk')); gr.addColorStop(1, c('--bg-sunk'));
      g.fillStyle = gr; g.beginPath(); g.arc(cx, cy, Re, 0, 2 * Math.PI); g.fill(); g.strokeStyle = c('--border-strong'); g.lineWidth = 1; g.stroke();
      // satellite
      const x = cx + r * Math.cos(Math.PI + phi), y = cy + r * Math.sin(Math.PI + phi);
      const Tn = (Hc.T[i] - (Cc.Tmin - 5)) / Math.max(1, Hc.Tmax + 5 - (Cc.Tmin - 5));
      g.fillStyle = rgb(heat(Tn)); g.strokeStyle = c('--text'); g.lineWidth = 1.2; g.beginPath(); g.arc(x, y, 7, 0, 2 * Math.PI); g.fill(); g.stroke();
      g.fillStyle = c('--text-3'); g.textAlign = 'right'; g.textBaseline = 'bottom'; g.fillText('gray: in Earth\'s shadow', W - 8, H - 6);
    });
    readout.textContent = `t ${fmtT(Hc.t[i])} from midnight · ${Hc.shade[i] ? 'in eclipse' : 'in sunlight'} · hot ${C(Hc.T[i])} · cold ${C(Cc.T[i])}`;
    const s = tp.data.series[2]; if (s) { s.x = [Hc.t[i] / 60]; s.y = [Hc.T[i] - 273.15]; tp.draw(); }
  }

  const pl = player(play, { label: 'Play' });
  pl.onTick(dt => { if (!Hc) return; frac = (frac + dt / 12) % 1; draw(); });
  build();
  return { controls, main, show() { run(); pl.show(); }, hide() { pl.hide(); } };
}
