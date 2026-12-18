// EP fundamentals (lecture 21): where electric thrusters sit on the jet-power map, why their thrust is limited by
// power (F/P = 2η/uₑ), and why there is a best exhaust speed once the power supply's mass is counted.
import { h, cssVar, section } from '../../lib/ui.js';
import { Plot } from '../../lib/plot.js';
import * as E from '../../solvers/electric.js';
import { bound, metricsGrid, insightsList, card, put, fmt } from './common.js';
import { JetMapScene } from './jetMapScene.js';

export function epTab({ keep = o => o } = {}) {
  const S = keep({ F: 0.1, Isp: 3000, eta: 0.6, alpha: 0.02, days: 365 });
  const U = { get ue() { return S.Isp * E.G0; }, set ue(v) { S.Isp = v / E.G0; } };   // uₑ view of the same setting
  const controls = h('div'), main = h('div', { class: 'cf-main-inner' });
  const metrics = metricsGrid();
  const map = new JetMapScene();
  const mCard = card('The jet-power map', 'Thrust against exhaust speed on log axes. Each grey line is one jet power P_j = ½ F uₑ. Launch engines sit top left: enormous thrust, slow exhaust, gigawatts of jet power from chemistry. Electric thrusters sit bottom right: millinewtons at tens of km/s, from a few kilowatts of electricity. Drag your thruster to move it; the dashed line is its jet power. Device positions are representative.');
  mCard.append(map.el);
  const massCard = card('Propellant plus power supply: the best exhaust speed', 'For a mission of thrust F for time Δt, the propellant mass FΔt/uₑ falls as uₑ rises, but the power supply αP = αFuₑ/(2η) grows with it. Their sum has a minimum at uₑ,opt = √(2ηΔt/α). Drag along the chart to set the exhaust speed.');
  const mp = new Plot(massCard, { xlabel: 'exhaust speed uₑ (m/s)', ylabel: 'mass (kg)', logx: true, logy: true, xname: 'uₑ', yname: 'mass', xfmt: v => (v / 1000).toFixed(1) + ' km/s', yfmt: v => fmt(v, 'g').replace('g', ' g'), legendPos: 'above' });
  mp.wrap.style.height = '300px';
  const insCard = card('What the numbers say'); const insEl = h('div'); insCard.append(insEl);
  main.append(metrics.el, mCard, massCard, insCard);

  let ispCtl, ueCtl, fCtl;
  const sync = () => { ispCtl.set(S.Isp); ueCtl.set(U.ue); fCtl.set(S.F); run(); };
  map.onMove((F, ue) => { S.F = F; U.ue = ue; sync(); });

  // drag along the mass chart to set uₑ
  let dragging = false;
  const ueAt = e => {
    const r = mp.canvas.getBoundingClientRect(), { pl, iw } = mp.inner || {}, B = mp.B;
    if (!B || !iw) return null;
    const lx = B.x0 + (e.clientX - r.left - pl) / iw * (B.x1 - B.x0);
    return Math.min(1e6, Math.max(1e3, 10 ** lx));
  };
  mp.canvas.style.cursor = 'ew-resize';
  mp.canvas.addEventListener('pointerdown', e => { dragging = true; mp.canvas.setPointerCapture(e.pointerId); const v = ueAt(e); if (v) { U.ue = v; sync(); } });
  mp.canvas.addEventListener('pointermove', e => { if (!dragging) return; const v = ueAt(e); if (v) { U.ue = v; sync(); } });
  const stop = () => { dragging = false; };
  mp.canvas.addEventListener('pointerup', stop); mp.canvas.addEventListener('pointercancel', stop);

  const build = () => {
    const s0 = section('Thruster');
    fCtl = bound(S, 'F', 'Thrust', 1e-3, 1e8, { log: true, digits: 4, unit: 'N', onInput: run, format: v => fmt(v, 'N') });
    ispCtl = bound(S, 'Isp', 'Specific impulse', 100, 1e5, { log: true, digits: 0, unit: 's', onInput: () => { ueCtl.set(U.ue); run(); } });
    ueCtl = bound(U, 'ue', 'Exhaust speed', 1, 1000, { log: true, digits: 2, unit: 'km/s', scale: 1e3, onInput: () => { ispCtl.set(S.Isp); run(); }, tip: 'uₑ = g₀ Isp. Change either one; the other follows.' });
    put(s0.body, fCtl, ispCtl, ueCtl,
      bound(S, 'eta', 'Thruster efficiency η', 0.05, 1, { step: 0.01, digits: 2, onInput: run, tip: 'Jet power over input electrical power, η = P_j / P_in.' }));
    const s1 = section('Mission and power supply');
    put(s1.body,
      bound(S, 'alpha', 'Specific mass α', 1e-3, 1, { log: true, digits: 4, unit: 'kg/W', onInput: run, tip: 'Mass of the power supply (solar arrays or reactor, plus processing) per watt. Solar electric today: about 0.01–0.03 kg/W.' }),
      bound(S, 'days', 'Thrusting time Δt', 1, 3650, { log: true, digits: 0, unit: 'days', onInput: run }));
    controls.replaceChildren(s0.el, s1.el);
  };

  function run() {
    const c = n => cssVar(n), ue = U.ue, dt = S.days * 86400;
    const P = E.jetPower(S.F, ue), Pin = P / S.eta, FP = E.thrustPerPower(S.eta, ue);
    const sm = E.systemMass({ F: S.F, ue, eta: S.eta, alpha: S.alpha, dt });
    const opt = E.optimumUe({ eta: S.eta, alpha: S.alpha, dt }), smo = E.systemMass({ F: S.F, ue: opt, eta: S.eta, alpha: S.alpha, dt });
    map.set({ F: S.F, ue, refs: E.EP_REFERENCE });

    const xs = Array.from({ length: 160 }, (_, i) => 10 ** (3 + 3 * i / 159));
    const mm = xs.map(u => E.systemMass({ F: S.F, ue: u, eta: S.eta, alpha: S.alpha, dt }));
    mp.setData({
      series: [
        { x: xs, y: mm.map(m => m.mprop), color: c('--t-2'), width: 1.6, label: 'propellant FΔt/uₑ' },
        { x: xs, y: mm.map(m => m.mpower), color: c('--text-2'), width: 1.6, dash: [6, 4], label: 'power supply αFuₑ/2η' },
        { x: xs, y: mm.map(m => m.total), color: c('--accent'), width: 2.6, label: 'total' },
        { x: [opt], y: [smo.total], color: c('--text-2'), line: false, points: true, pointSize: 6, hollow: [true], label: `optimum, uₑ ${(opt / 1000).toFixed(1)} km/s` },
        { x: [ue], y: [sm.total], color: c('--accent'), line: false, points: true, pointSize: 6, label: 'your thruster' },
      ],
      vlines: [{ x: opt, color: c('--text-3'), dash: [4, 4] }],
    });
    mp.setOpts({ xlim: [1e3, 1e6] });

    const off = sm.total / smo.total;
    metrics.set([
      { k: 'Jet power', v: fmt(P, 'W'), s: 'P_j = ½ F uₑ' },
      { k: 'Input power', v: fmt(Pin, 'W'), s: `η = ${S.eta.toFixed(2)}` },
      { k: 'Thrust per power', v: (FP * 1e6).toPrecision(3) + ' mN/kW', s: 'F/P = 2η/uₑ' },
      { k: 'Total mass', v: fmt(sm.total * 1000, 'g'), s: `${fmt(sm.mprop * 1000, 'g')} propellant, ${fmt(sm.mpower * 1000, 'g')} power`, cls: off > 1.5 ? 'warn' : '' },
      { k: 'Optimum Isp', v: E.ispFromUe(opt).toFixed(0) + ' s', s: `uₑ,opt ${(opt / 1000).toFixed(1)} km/s` },
    ]);

    const L = [];
    L.push({ type: 'i', t: `${(FP * 1e6).toPrecision(3)} mN for every kilowatt`, d: `With power P the thrust is at most F = 2ηP/uₑ: doubling the exhaust speed halves the thrust you get for the same power. Lecture 21's example (η 0.6, uₑ 11 km/s) gives 0.11 N/kW, which is why electric thrusters push with millinewtons.` });
    if (off > 1.15) L.push({ type: 'w', t: `${((off - 1) * 100).toFixed(0)}% heavier than it needs to be`, d: `For this mission the propellant plus power-supply mass is least at Isp ${E.ispFromUe(opt).toFixed(0)} s. ${ue > opt ? 'Your exhaust is faster than that: you save propellant but carry too much power supply.' : 'Your exhaust is slower than that: the power supply is light but you burn too much propellant.'}` });
    else L.push({ type: 'g', t: 'Close to the optimum exhaust speed', d: 'Propellant and power-supply mass are nearly equal: at the optimum the two are exactly equal, which is a quick check on any EP mission design.' });
    if (Pin > 1e6 && S.F < 100) L.push({ type: 'w', t: `${fmt(Pin, 'W')} of electricity`, d: 'Solar arrays give tens of kilowatts; megawatts need a space reactor, and α rises with it.' });
    insightsList(insEl, L);
  }
  build();
  return { controls, main, show() { run(); }, destroy() { map.destroy(); } };
}
