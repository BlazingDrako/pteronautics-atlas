// Electromagnetic thrusters (lecture 25): current through a plasma crossed with a magnetic field, its own or
// applied, pushes the whole plasma (ions and electrons) out. Thrust follows the current squared (Maecker), so the
// current, not the voltage, sets the thrust.
import { h, cssVar, section } from '../../lib/ui.js';
import * as E from '../../solvers/electric.js';
import { bound, boundSeg, metricsGrid, insightsList, card, put, table, fmt } from './common.js';
import { MpdScene } from './mpdScene.js';

const DEVICES = [{ value: 'lfa', label: 'Lorentz force accelerator' }, { value: 'railgun', label: 'Railgun' }, { value: 'ppt', label: 'Pulsed plasma' }];

export function emTab({ keep = o => o } = {}) {
  const S = keep({ device: 'lfa', J: 20e3, ra: 0.05, rc: 0.01, mdot: 6e-3, V: 150, L: 0.1, B: 1, Ibit: 1e-3, rate: 1 });
  const controls = h('div'), main = h('div', { class: 'cf-main-inner' });
  const metrics = metricsGrid();
  const scene = new MpdScene();
  const sCard = card('Electromagnetic thruster, working', 'Lorentz force accelerator: radial current from the anode to the cathode makes an azimuthal field (⊙ above the axis, ⊗ below); j × B blows the plasma downstream and pumps it onto the cathode tip, where the pressure rises in a parabola. Railgun: current through the armature across the field pushes it along the rails. Pulsed plasma: each pulse ablates the Teflon face and throws the puff out. Drag the current lead.');
  sCard.append(scene.el);
  let jCtl = null, iCtl = null;
  scene.onCurrent((v, k) => { S[k] = v; (k === 'J' ? jCtl : iCtl)?.set(v); run(); });
  const c1 = card('Where the thrust comes from (Maecker)', 'F = (μJ²/4π)[ln(r_a/r_c) + 3/4]: blowing on the gas between the electrodes (μJ²/4π)ln(r_a/r_c), blowing at the conical cathode tip (μJ²/4π)(1/4), and pumping, the pressure on the cathode face, μJ²/8π. Each part goes as J².');
  const bars = h('div', { class: 'sp-bars' }); c1.append(bars);
  const c2 = card('Electrostatic against electromagnetic', 'In an electrostatic thruster the voltage sets the exhaust speed and space charge caps the thrust density; in an electromagnetic one the current sets the thrust and the plasma stays neutral. Values update with the current inputs and the ion engine defaults.');
  const t2 = h('div'); c2.append(t2);
  const insCard = card('What the thruster tells you'); const insEl = h('div'); insCard.append(insEl);
  const lfaRow = h('div', { class: 'cf-grid2b' }, c1, c2);
  main.append(metrics.el, sCard, lfaRow, insCard);

  const build = () => {
    const s0 = section('Device');
    jCtl = bound(S, 'J', 'Current J', 1, 200, { log: true, digits: 1, unit: 'kA', scale: 1e3, onInput: run, tip: 'Self-field thrusters need kiloamperes to megaamperes: thrust goes as J².' });
    iCtl = bound(S, 'Ibit', 'Impulse bit', 0.01, 50, { log: true, digits: 3, unit: 'mN·s', scale: 1e-3, onInput: run, tip: 'Impulse delivered by one discharge.' });
    put(s0.body, boundSeg(S, 'device', 'Device', DEVICES, () => { build(); run(); }));
    if (S.device === 'lfa') put(s0.body, jCtl,
      bound(S, 'ra', 'Anode radius r_a', 1, 30, { step: 0.1, digits: 1, unit: 'cm', scale: 0.01, onInput: run }),
      bound(S, 'rc', 'Cathode radius r_c', 0.2, 10, { step: 0.1, digits: 1, unit: 'cm', scale: 0.01, onInput: run }),
      bound(S, 'mdot', 'Mass flow ṁ', 0.01, 100, { log: true, digits: 2, unit: 'g/s', scale: 1e-3, onInput: run }),
      bound(S, 'V', 'Arc voltage V', 10, 1000, { log: true, digits: 0, unit: 'V', onInput: run, tip: 'The arc voltage the thruster runs at; with J it sets the power drawn.' }));
    else if (S.device === 'railgun') put(s0.body, jCtl,
      bound(S, 'L', 'Armature length L', 0.01, 1, { step: 0.01, digits: 2, unit: 'm', onInput: run }),
      bound(S, 'B', 'Field B', 0.01, 10, { log: true, digits: 2, unit: 'T', onInput: run }));
    else put(s0.body, iCtl,
      bound(S, 'rate', 'Pulse rate', 0.1, 10, { log: true, digits: 2, unit: 'Hz', onInput: run, tip: 'The pulse repetition rate sets the time-averaged thrust.' }));
    controls.replaceChildren(s0.el);
  };

  function run() {
    const rc = Math.min(S.rc, S.ra * 0.95), capped = rc < S.rc;   // the cathode must fit inside the anode; the setting itself is kept
    lfaRow.hidden = S.device !== 'lfa';
    const l = E.lfa({ J: S.J, ra: S.ra, rc, mdot: S.mdot, V: S.V }), m = l;
    scene.set({ device: S.device, J: S.J, Ibit: S.Ibit, rate: S.rate, ra: S.ra, rc });
    const ref = E.maecker({ J: 50e3, ra: S.ra, rc }).F, scale = Math.max(ref, m.F) || 1;
    const bar = (label, v, cls) => h('div', { class: 'sp-bar' }, h('span', {}, label), h('i', { class: cls, style: { width: (100 * v / scale).toFixed(1) + '%' } }), h('b', { class: 'num' }, fmt(v, 'N')));
    bars.replaceChildren(bar('Cylindrical blowing', m.blowCyl, ''), bar('Conical blowing', m.blowCone, 'cool'), bar('Pumping (cathode face)', m.pump, 'warm'), bar('Total', m.F, m.F > ref ? 'hot' : ''),
      h('p', { class: 'hint' }, `Total ${fmt(m.F, 'N')} at ${(S.J / 1e3).toFixed(1)} kA; doubling the current would give ${fmt(4 * m.F, 'N')}. Bars are drawn against the thrust at 50 kA (${fmt(ref, 'N')}). Peak pressure on the cathode tip ${fmt(E.pumpPressure({ J: S.J, rc, r: 0 }), 'Pa')}.`));
    const ion = E.ionEngine({ prop: 'Xe', Vb: 1100, Va: 180, xa: 0.6e-3, D: 0.28, F: 0.092 });
    t2.replaceChildren(table(['', 'Ion engine (electrostatic)', 'LFA (electromagnetic)'], [
      ['What is accelerated', 'Ions only, then neutralized', 'The whole neutral plasma'],
      ['Sets exhaust speed', 'Voltage: √(2qV_b/M)', 'Current and flow: F/ṁ'],
      ['Sets thrust', 'Current × √voltage, capped by space charge', 'Current squared (Maecker)'],
      ['Example', `${fmt(ion.ui, 'm/s')}, ${fmt(0.092, 'N')}, ${fmt(ion.thrustDensity, 'N/m²')}`, `${fmt(l.ue, 'm/s')}, ${fmt(l.F, 'N')}, ${fmt(l.F / (Math.PI * S.ra ** 2), 'N/m²')}`],
      ['Power', '~2–5 kW', fmt(l.P, 'W')],
    ]));

    let F, ue = NaN, P = NaN;
    if (S.device === 'lfa') { F = l.F; ue = l.ue; P = l.P; }
    else if (S.device === 'railgun') F = E.railgun({ L: S.L, J: S.J, B: S.B });
    else F = E.ppt({ Ibit: S.Ibit, rate: S.rate }).Fmean;
    metrics.set([
      { k: S.device === 'ppt' ? 'Average thrust' : 'Thrust', v: fmt(F, 'N'), s: S.device === 'ppt' ? `${(S.Ibit * 1e3).toPrecision(3)} mN·s × ${S.rate.toPrecision(2)} Hz` : S.device === 'railgun' ? 'F = L J B' : 'Maecker' },
      { k: 'Exhaust speed', v: fmt(ue, 'm/s'), s: S.device === 'lfa' ? 'uₑ = F/ṁ' : 'needs a mass flow' },
      { k: 'Specific impulse', v: Number.isFinite(ue) ? (ue / E.G0).toFixed(0) + ' s' : '—', s: '' },
      { k: 'Power', v: fmt(P, 'W'), s: S.device === 'lfa' ? 'P = V J' : '' },
      { k: 'Thrust per power', v: Number.isFinite(P) && P > 0 ? (1e3 * F / P * 1e3).toPrecision(3) + ' mN/kW' : '—', s: S.device === 'lfa' && Number.isFinite(l.eta) ? `jet efficiency ${(100 * l.eta).toFixed(0)} %` : '', cls: S.device === 'lfa' && l.eta > 1 ? 'bad' : '' },
    ]);

    const L = [];
    if (S.device === 'lfa') {
      if (l.eta > 1) L.push({ type: 'b', t: 'More jet power than electrical power', d: `½Fuₑ = ${fmt(l.Pj, 'W')} exceeds V J = ${fmt(l.P, 'W')}: at this current the flow is too small for the arc voltage. Raise ṁ or the voltage — real self-field thrusters run where the arc voltage itself rises with J.` });
      L.push({ type: 'i', t: `Thrust ∝ J²: ${fmt(l.F, 'N')} at ${(S.J / 1e3).toFixed(1)} kA`, d: `The geometry enters only through ln(r_a/r_c) = ${Math.log(S.ra / rc).toFixed(2)}, so self-field thrusters only become useful at very high currents (tens of kA and megawatts).` });
      if (capped) L.push({ type: 'b', t: 'Cathode wider than the anode', d: `r_c = ${(S.rc * 100).toFixed(1)} cm does not fit inside r_a = ${(S.ra * 100).toFixed(1)} cm; the numbers use r_c = ${(rc * 100).toFixed(2)} cm (95% of r_a) until you narrow the cathode or widen the anode.` });
      L.push({ type: 'i', t: `Pumping is ${(100 * l.pump / l.F).toFixed(0)}% of the thrust`, d: 'The radial pinch piles pressure on the cathode tip in a parabola, p − p₀ = (μJ²/4π²r_c²)[1 − (r/r_c)²], which pushes on the cathode face.' });
    } else if (S.device === 'railgun') {
      L.push({ type: 'i', t: `${fmt(F, 'N')} on the armature`, d: 'The force on each charge, −q u × B, integrates to F = L J × B over the conductor. Large railguns store megajoules (the NSWC test gun: 10.64 MJ, 2520 m/s).' });
    } else {
      L.push({ type: 'i', t: `Average thrust ${fmt(F, 'N')}`, d: 'Each pulse breaks down the gap across the Teflon face, ablates a little propellant, and the arc\'s j × B throws it out. The pulse rate sets the average thrust: simple and solid-fed, but inefficient.' });
    }
    insightsList(insEl, L);
  }
  build();
  return { controls, main, show() { run(); }, destroy() { scene.destroy(); } };
}
