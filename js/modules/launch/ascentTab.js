// Ascent to orbit: a multistage launcher flown from the pad through a pitch kick and gravity turn, then guided into
// a circular orbit, with the Δv budget split into gravity, drag, steering and back-pressure losses.
import { h, section, cssVar } from '../../lib/ui.js';
import { Plot } from '../../lib/plot.js';
import * as X from '../../solvers/launch.js';
import { bound, boundSeg, boundSelect, boundToggle, metricsGrid, insightsList, card, put, canvasBox } from '../propulsion/common.js';
import { table } from '../../lib/tabbed.js';
import { drawArc, player, waterfall, idxAt, fmtT, km, timeline } from './common.js';

const STAGE_COL = ['--hl', '--upper', '--turb', '--wake'];

export function ascentTab({ keep = o => o } = {}) {
  const v0 = X.VEHICLES[0];
  const S = keep({ veh: v0.id, mPL: v0.mPL, hTarget: 200, site: 'cape', inc: 28.5, kick: v0.kick, kickV: 50, qOn: !!v0.qLimit, qLimit: v0.qLimit || 32, gOn: false, gLimit: 4.5, exag: 3 });
  const controls = h('div'), main = h('div', { class: 'cf-main-inner' });
  const metrics = metricsGrid();
  const view = canvasBox('cf-chart', '300px');
  const play = h('button', { class: 'btn sm', type: 'button' });
  const readout = h('div', { class: 'hint', style: { fontFamily: 'var(--mono)', margin: '6px 0 0', overflowWrap: 'anywhere' } });
  const tl = timeline({ onScrub: f => { pl.playing = false; frac = f; hold = 0; draw(); } });
  const vCard = card('The flight', 'The trajectory over the curved Earth, with heights exaggerated three times unless you choose to scale. Each stage has its own color; the shading is the atmosphere up to 100 km. The rocket climbs almost straight up, tips over, and spends most of its burn accelerating sideways: orbit is about speed, not height.');
  vCard.append(h('div', { class: 'row', style: { gap: '8px', marginBottom: '6px', flexWrap: 'wrap' } }, play), view.el, tl.el, readout);
  const spCard = card('Speed', 'Inertial speed (what orbit needs, about 7.8 km/s in low orbit) and speed relative to the air. They start 0.4 km/s apart at Cape Canaveral: the ground is already moving east with Earth\'s rotation.');
  const sp = new Plot(spCard, { xlabel: 'time (s)', ylabel: 'speed (km/s)', xname: 't', yname: 'v', xfmt: v => v.toFixed(0) + ' s', yfmt: v => v.toFixed(3) + ' km/s', legendPos: 'above' });
  const alCard = card('Altitude', 'Height above the surface. Upper-stage guidance arrives at the target height with zero climb rate just as the orbit\'s energy reaches the target.');
  const al = new Plot(alCard, { xlabel: 'time (s)', ylabel: 'altitude (km)', xname: 't', yname: 'h', xfmt: v => v.toFixed(0) + ' s', yfmt: v => v.toFixed(1) + ' km', legendPos: 'above' });
  const qCard = card('Dynamic pressure', 'q = ½ρv². It rises as the rocket speeds up and falls as the air thins: the peak, max-Q, is when the aerodynamic loads on the vehicle are highest, usually near Mach 1–1.5 at 10–15 km. Many launchers throttle down through it.');
  const qp = new Plot(qCard, { xlabel: 'time (s)', ylabel: 'q (kPa)', xname: 't', yname: 'q', xfmt: v => v.toFixed(0) + ' s', yfmt: v => v.toFixed(1) + ' kPa', legendPos: 'above' });
  const acCard = card('Acceleration and pitch', 'Sensed acceleration (thrust plus drag, in g) climbs through each stage as propellant burns off, then drops at staging. Pitch is the thrust direction above the local horizon: 90° on the pad, near 0° at orbit insertion.');
  const ac = new Plot(acCard, { xlabel: 'time (s)', ylabel: 'g  ·  pitch (°/10)', xname: 't', yname: '', xfmt: v => v.toFixed(0) + ' s', yfmt: v => v.toFixed(2), legendPos: 'above' });
  for (const p of [sp, al, qp, ac]) p.wrap.style.height = '240px';
  const bCard = card('Where the Δv goes', 'Ideal Δv is what the rocket equation gives in vacuum. Gravity loss is the thrust spent holding the rocket up while it climbs (∫g sin γ dt), drag loss ∫D/m dt, steering loss the thrust not pointed along the velocity, back-pressure loss the thrust the atmosphere takes off the engines at low altitude. What is left, plus Earth\'s rotation, is the orbital speed.');
  const bEl = h('div'); bCard.append(bEl);
  const eCard = card('Events'); const eEl = h('div'); eCard.append(eEl);
  const insCard = card('Notes'); const insEl = h('div'); insCard.append(insEl);
  main.append(metrics.el, h('div', { class: 'cf-grid2b' }, vCard, spCard), h('div', { class: 'cf-grid2b' }, alCard, qCard), h('div', { class: 'cf-grid2b' }, acCard, bCard), h('div', { class: 'cf-grid2b' }, eCard, insCard));

  const veh = () => X.VEHICLES.find(v => v.id === S.veh) || X.VEHICLES[0];
  const site = () => X.SITES.find(s => s.id === S.site) || X.SITES[0];
  const opts = (over = {}) => ({ ...veh(), mPL: S.mPL, hTarget: S.hTarget * 1000, lat: site().lat, inc: S.inc, kick: S.kick, kickV: S.kickV, qLimit: S.qOn ? S.qLimit : 0, gLimit: S.gOn ? S.gLimit : 0, ...over });
  let maxPL = null, busy = '';

  const build = () => {
    const s0 = section('Vehicle');
    const kickBtn = h('button', { class: 'btn sm', type: 'button' }, 'Find the best pitch kick');
    kickBtn.addEventListener('click', () => { busy = 'Searching pitch kicks…'; paintBusy(); setTimeout(() => { S.kick = +X.bestKick(opts()).toFixed(2); busy = ''; build(); run(); }, 20); });
    const plBtn = h('button', { class: 'btn sm', type: 'button' }, 'Load the maximum payload');
    plBtn.addEventListener('click', () => { busy = 'Finding the maximum payload…'; paintBusy(); setTimeout(() => { maxPL = X.maxPayload(opts()); S.mPL = Math.max(1, Math.floor(maxPL * 0.999)); busy = ''; build(); run(); }, 20); });
    put(s0.body,
      boundSelect(S, 'veh', 'Launcher', X.VEHICLES.map(v => ({ value: v.id, label: v.label })), v => { const p = veh(); S.mPL = p.mPL; S.kick = p.kick; S.qOn = !!p.qLimit; if (p.qLimit) S.qLimit = p.qLimit; maxPL = null; build(); run(); }),
      bound(S, 'mPL', 'Payload', 1, 250000, { step: 1, log: true, digits: 0, unit: 'kg', onInput: () => { run(); } }));
    const s1 = section('Target orbit');
    put(s1.body,
      bound(S, 'hTarget', 'Circular orbit height', 150, 1200, { step: 5, digits: 0, unit: 'km', onInput: () => { maxPL = null; run(); } }),
      boundSelect(S, 'site', 'Launch site', X.SITES.map(s => ({ value: s.id, label: s.label })), () => { if (S.inc < Math.abs(site().lat)) S.inc = Math.abs(site().lat); maxPL = null; build(); run(); }),
      bound(S, 'inc', 'Inclination', 0, 110, { step: 0.1, digits: 1, unit: '°', onInput: () => { maxPL = null; run(); }, tip: 'Launching due east gives the lowest inclination you can reach directly, equal to the site\'s latitude, and the most help from Earth\'s rotation. Higher inclinations aim north or south of east; above 90° (retrograde, sun-synchronous) the rocket flies against the rotation and has to make up the difference.' }));
    const s2 = section('Steering and throttle');
    put(s2.body,
      bound(S, 'kick', 'Pitch kick', 0.2, 25, { step: 0.05, digits: 2, unit: '°', onInput: () => { maxPL = null; run(); }, tip: 'After the vertical rise the rocket tips over by this angle, then lets gravity turn it with the nose along the airflow. Too small and it climbs too steeply and loses Δv to gravity; too large and it flattens out in thick air, or falls back.' }),
      bound(S, 'kickV', 'Start the kick at', 10, 150, { step: 1, digits: 0, unit: 'm/s', onInput: () => { maxPL = null; run(); } }),
      h('div', { class: 'row', style: { gap: '6px', flexWrap: 'wrap', margin: '4px 0 8px' } }, kickBtn, plBtn),
      boundToggle(S, 'qOn', 'Throttle down for max-Q', () => { maxPL = null; build(); run(); }, 'Hold dynamic pressure near a limit by throttling the first stage (Falcon 9 and the Shuttle do this).'),
      S.qOn ? bound(S, 'qLimit', 'q limit', 10, 60, { step: 0.5, digits: 1, unit: 'kPa', onInput: () => { maxPL = null; run(); } }) : null,
      boundToggle(S, 'gOn', 'Limit acceleration', () => { maxPL = null; build(); run(); }, 'Throttle back as propellant burns off so the crew or payload sees no more than this. Unlimited, acceleration peaks at the end of each stage.'),
      S.gOn ? bound(S, 'gLimit', 'Acceleration limit', 2, 8, { step: 0.1, digits: 1, unit: 'g', onInput: () => { maxPL = null; run(); } }) : null);
    const s3 = section('View');
    put(s3.body, boundSeg(S, 'exag', 'Height', [{ value: 1, label: 'To scale' }, { value: 3, label: '×3' }, { value: 10, label: '×10' }], () => draw()));
    controls.replaceChildren(s0.el, s1.el, s2.el, s3.el);
  };
  const paintBusy = () => { if (busy) readout.textContent = busy; };

  let R = null, frac = 0, hold = 0;
  function run() {
    const c = n => cssVar(n);
    const o = opts();
    R = X.ascent(o);
    const T = R.t, dur = R.tEnd;
    // event lines on the time plots
    const stEv = R.events.filter(e => /burnout|insertion/.test(e.label)).map(e => ({ x: e.t, color: c('--text-3') }));
    const kmv = a => a.map(v => v / 1000);
    sp.setData({ series: [
      { x: T, y: kmv(R.v), color: c('--hl'), width: 2.2, label: 'inertial' },
      { x: T, y: kmv(R.vrel), color: c('--upper'), width: 1.8, dash: [5, 3], label: 'relative to the air' },
      { x: [0], y: [0], color: c('--text'), line: false, points: true, pointSize: 5, noLegend: true, skipBounds: true },
    ], hlines: [{ y: R.vcT / 1000, color: c('--good'), label: `circular ${(R.vcT / 1000).toFixed(2)} km/s`, labelAt: 0, labelBelow: true }], vlines: stEv });
    al.setData({ series: [
      { x: T, y: kmv(R.h), color: c('--hl'), width: 2.2, label: 'altitude' },
      { x: [0], y: [0], color: c('--text'), line: false, points: true, pointSize: 5, noLegend: true, skipBounds: true },
    ], hlines: [{ y: S.hTarget, color: c('--good'), label: `target ${S.hTarget} km`, labelAt: 0, labelBelow: true }], vlines: stEv });
    al.setOpts({ ylim: [0, Math.max(S.hTarget, ...R.h.map(v => v / 1000)) * 1.1] });
    // q over the first part of the flight, where it matters
    const iq = Math.min(T.length - 1, idxAt(T, Math.min(dur, Math.max(R.tq * 3, 60))));
    qp.setData({ series: [
      { x: T.slice(0, iq), y: R.q.slice(0, iq).map(v => v / 1000), color: c('--hl'), width: 2.2, label: 'q' },
      { x: T.slice(0, iq), y: R.thr.slice(0, iq).map(v => v * R.qmax / 1000), color: c('--text-3'), width: 1.2, dash: [4, 3], label: 'throttle (scaled to max-Q)' },
    ], hlines: S.qOn ? [{ y: S.qLimit, color: c('--warn'), label: `limit ${S.qLimit} kPa`, labelAt: 1, labelBelow: true }] : [],
      vlines: [{ x: R.tq, color: c('--bad') }] });
    ac.setData({ series: [
      { x: T, y: R.acc, color: c('--bad'), width: 2, label: 'acceleration (g)' },
      { x: T, y: R.pitch.map(v => v / 10), color: c('--upper'), width: 1.6, label: 'pitch (°/10)' },
      { x: T, y: R.gamma.map(v => v / 10), color: c('--turb'), width: 1.4, dash: [5, 3], label: 'flight path (°/10)' },
    ], vlines: stEv });
    ac.setOpts({ ylim: [-1, Math.max(9.5, ...R.acc) * 1.05] });
    // Δv waterfall
    const Lx = R.losses;
    waterfall(bEl, [
      { label: 'Ideal Δv (vacuum rocket equation)', v: Lx.ideal, kind: 'total' },
      { label: R.twoBurn ? 'Gravity loss (including the climb to the target height)' : 'Gravity loss', v: Lx.gravity, kind: 'loss' },
      { label: 'Steering loss', v: Lx.steering, kind: 'loss' },
      { label: 'Drag loss', v: Lx.drag, kind: 'loss' },
      { label: 'Back-pressure loss', v: Lx.pressure, kind: 'loss' },
      { label: 'Earth\'s rotation', v: Lx.rotation, kind: Lx.rotation >= 0 ? 'gain' : 'loss' },
      { label: R.status === 'orbit' ? 'Orbital speed at insertion' : 'Speed at burnout', v: R.vf, kind: 'result' },
      ...(R.dvLeft > 1 ? [{ label: 'Still in the tanks (margin)', v: R.dvLeft, kind: 'total' }] : []),
    ], Lx.ideal + Math.max(0, Lx.rotation));
    eEl.replaceChildren(table(['Time', 'Event', 'Altitude'], R.events.map(e => [fmtT(e.t), e.label, (e.h / 1000).toFixed(1) + ' km'])));

    const orb = R.orbit, ok = R.status === 'orbit';
    const lost = Lx.gravity + Lx.drag + Lx.steering + Lx.pressure;
    const res = ok ? { v: `${(orb.hp / 1000).toFixed(0)} × ${(orb.ha / 1000).toFixed(0)} km`, s: `insertion at ${fmtT(R.tEnd)}`, cls: 'good' }
      : R.status === 'crash' ? { v: 'Fell back', s: `hit the ground at ${fmtT(R.tEnd)}`, cls: 'bad' }
      : R.status === 'low' ? { v: 'Low orbit only', s: `${(orb.hp / 1000).toFixed(0)} × ${(orb.ha / 1000).toFixed(0)} km`, cls: 'warn' }
      : { v: 'Did not reach orbit', s: `out of propellant ${(Math.max(0, R.vcT - R.vf) / 1000).toFixed(2)} km/s short`, cls: 'bad' };
    metrics.set([
      { k: 'Orbit', ...res },
      { k: 'Payload', v: `${S.mPL >= 1000 ? (S.mPL / 1000).toFixed(2) + ' t' : S.mPL.toFixed(0) + ' kg'}`, s: maxPL ? `maximum ${maxPL >= 1000 ? (maxPL / 1000).toFixed(2) + ' t' : maxPL.toFixed(0) + ' kg'}` : `${(S.mPL / R.m[0] * 100).toFixed(2)}% of lift-off mass` },
      { k: 'Ideal Δv', v: (Lx.ideal / 1000).toFixed(2) + ' km/s', s: `losses ${(lost / 1000).toFixed(2)} km/s` },
      { k: 'Max-Q', v: (R.qmax / 1000).toFixed(1) + ' kPa', s: `at ${fmtT(R.tq)}, ${(R.hq / 1000).toFixed(1)} km` },
      { k: 'Peak acceleration', v: R.gmax.toFixed(2) + ' g', s: `lift-off T/W ${(veh().stages[0].F * (veh().stages[0].IspSL / veh().stages[0].Isp) / (R.m[0] * X.G0)).toFixed(2)}` },
      { k: 'Margin', v: ok ? (R.dvLeft).toFixed(0) + ' m/s' : '—', s: ok ? `${(R.propLeft / 1000).toFixed(2)} t of propellant left` : '' },
    ]);
    const I = [];
    if (!R.az.reachable) I.push({ type: 'w', t: 'This inclination needs a plane change', d: `From ${Math.abs(site().lat)}° latitude the lowest inclination reachable directly is ${Math.abs(site().lat)}°. The simulation launches due east; reaching ${S.inc}° would take an extra plane-change burn later. This is why geostationary satellites launched from Baikonur need more Δv than from Kourou.` });
    else I.push({ type: 'i', t: `Launch azimuth ${(R.az.az / Math.PI * 180).toFixed(1)}° from north`, d: `The ground at this site moves east at ${R.az.vSite.toFixed(0)} m/s; ${Math.abs(R.az.vrot).toFixed(0)} m/s of that lies along the flight path and ${R.az.vrot >= 0 ? 'helps' : 'works against'} the launch. ${S.inc > 90 ? 'Retrograde orbits fly west, against the rotation, which costs payload.' : ''}` });
    if (R.status === 'crash') I.push({ type: 'b', t: 'The gravity turn collapsed', d: 'With this pitch kick the rocket turned over too early, while it was still slow, and gravity pulled the trajectory down before it could build speed. Try a smaller kick, or start it later.' });
    else if (Lx.gravity > 2000) I.push({ type: 'w', t: 'Gravity is taking a large share', d: `${(Lx.gravity / 1000).toFixed(2)} km/s is spent holding the rocket up. A larger pitch kick flattens the climb sooner; ${veh().stages[0].F / (R.m[0] * X.G0) < 1.35 ? 'a low lift-off thrust-to-weight ratio also makes gravity losses large.' : 'so does a long, slow upper-stage burn.'}` });
    if (Lx.steering > 600) I.push({ type: 'w', t: 'The upper stage is steering hard', d: `${(Lx.steering / 1000).toFixed(2)} km/s goes into thrust that is not along the velocity: the first stage left the upper stage on an awkward trajectory (too steep or too shallow) and guidance is pointing the engine well off the flight path to fix it. Try "Find the best pitch kick".` });
    I.push({ type: 'i', t: 'Why rockets tip over so early', d: 'Orbit at 200 km needs about 7.8 km/s sideways but only enough height to clear the air. Every second spent climbing vertically costs about 9.8 m/s of Δv to gravity; turning over early trades that loss against flying longer in thick air (drag and heating). The gravity turn keeps the nose along the airflow so the air loads stay small.' });
    if (R.twoBurn) I.push({ type: 'i', t: 'Up to a high orbit in two burns', d: `Climbing straight to ${S.hTarget} km under power would waste Δv holding the rocket up. Instead the upper stage burns into a transfer ellipse with its low point at 200 km and its high point at ${S.hTarget} km, coasts for ${fmtT(R.events.find(e => /Circularization/.test(e.label)).t - R.events.find(e => /coast/.test(e.label)).t)} to the top, and burns again to round the orbit off, as in a Hohmann transfer.` });
    if (S.qOn) I.push({ type: 'i', t: 'Throttling through max-Q', d: 'Holding q down lowers aerodynamic loads, so the structure can be lighter, at the price of a little more gravity loss.' });
    insightsList(insEl, I);
    frac = 0; hold = 0;
    tl.setEvents(R.events.map(e => ({ f: idxAt(R.t, e.t) / (R.t.length - 1), label: `${fmtT(e.t)} · ${e.label}` })));
    draw();
  }

  function draw() {
    if (!R) return;
    // step through samples rather than time, so a long coast to apogee does not rush the climb
    const T = R.t, i = Math.min(T.length - 1, Math.round(frac * (T.length - 1))), tNow = T[i];
    view.set(({ W, H, g }) => {
      const c = n => cssVar(n);
      const col = k => R.stage[k] < 0 ? c('--text-3') : c(STAGE_COL[R.stage[k] % STAGE_COL.length]);
      drawArc(g, W, H, { s: R.s, hgt: R.h, R: X.EARTH.R, exag: +S.exag, color: col, cursor: i,
        marks: R.events.map(e => ({ i: idxAt(T, e.t) })),
        glyph: (g, x, y) => {
          const p = (R.pitch[i] ?? 90) * Math.PI / 180, thr = R.stage[i] >= 0 && R.thr[i] > 0;
          // local horizon rotates with the downrange angle on screen
          const th = R.s[i] / X.EARTH.R, ang = -(p) + th;
          g.save(); g.translate(x, y); g.rotate(ang);
          if (thr) { g.fillStyle = c('--warn'); g.beginPath(); g.moveTo(-6, -2.6); g.lineTo(-16 - 4 * Math.random(), 0); g.lineTo(-6, 2.6); g.fill(); }
          g.fillStyle = c('--text'); g.beginPath(); g.moveTo(9, 0); g.lineTo(-6, -3.4); g.lineTo(-6, 3.4); g.closePath(); g.fill();
          g.restore();
        } });
      // legend of stages
      g.font = '10.5px ' + c('--font'); g.textBaseline = 'top'; g.textAlign = 'left';
      let lx = 8;
      veh().stages.forEach((st, k) => { const t = st.name.split(' (')[0]; g.fillStyle = c(STAGE_COL[k % STAGE_COL.length]); g.fillRect(lx, 9, 10, 3); g.fillStyle = c('--text-2'); g.fillText(t, lx + 14, 5); lx += 22 + g.measureText(t).width; });
    });
    const st = R.stage[i];
    if (!busy) readout.textContent = `t ${fmtT(tNow)} · h ${km(R.h[i])} km · v ${(R.v[i] / 1000).toFixed(3)} km/s · Mach ${R.mach[i] < 30 ? R.mach[i].toFixed(1) : '—'} · q ${(R.q[i] / 1000).toFixed(1)} kPa · ${R.acc[i].toFixed(2)} g · ${st >= 0 ? veh().stages[st].name.split(' (')[0] : 'coasting'}`;
    tl.set(frac);
    for (const [pl, y] of [[sp, R.v[i] / 1000], [al, R.h[i] / 1000]]) { const cur = pl.data.series[2] || pl.data.series[1]; if (cur && cur.noLegend) { cur.x = [T[i]]; cur.y = [y]; pl.draw(); } }
  }

  const pl = player(play, { label: 'Fly it' });
  pl.onTick(dt => {
    if (!R) return;
    if (frac >= 1) { hold += dt; if (hold > 2) { frac = 0; hold = 0; } }
    else frac = Math.min(1, frac + dt / 12);
    draw();
  });
  build();
  return {
    controls, main,
    show() { run(); pl.show(); },
    hide() { pl.hide(); },
    destroy() { pl.hide(); },
  };
}
