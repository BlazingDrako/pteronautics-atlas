// Pteronautics Atlas shell: navigation, routing, theming. Modules register in `modules` below.
import './lib/rename.js'; // must stay first: moves settings saved under the old AeroStudio name
import { h, icon } from './lib/ui.js';
import { airfoilModule } from './modules/airfoil/index.js';
import { compressibleModule } from './modules/compressible/index.js';
import { propulsionModule } from './modules/propulsion/index.js';
import { structuresModule } from './modules/structures/index.js';
import { formulasModule } from './modules/formulas/index.js';
import { cfdModule } from './modules/cfd/index.js';
import { flightModule } from './modules/flight/index.js';
import { gncModule } from './modules/gnc/index.js';
import { rocketModule } from './modules/rocket/index.js';
import { spaceModule } from './modules/space/index.js';
import { orbitsModule } from './modules/orbits/index.js';
import { wingsModule } from './modules/wings/index.js';
import { cyclesModule } from './modules/cycles/index.js';
import { heatModule } from './modules/heat/index.js';
import { rotorsModule } from './modules/rotors/index.js';
import { materialsModule } from './modules/materials/index.js';
import { launchModule } from './modules/launch/index.js';
import { spacecraftModule } from './modules/spacecraft/index.js';
import { runFlight } from './lib/homeScenes.js';
import { watchViews } from './lib/export.js';
import { initSearch, openSearch, searchShortcut } from './lib/search.js';
import { loadSkin, setSkin, currentSkin, toggleSkinMenu, initEggs, flyby } from './lib/eggs.js';

// Each module: { id, title, icon, group, status: 'live' | 'planned', blurb, features, mount(root), unmount() }
const modules = [
  { ...airfoilModule, icon: 'airfoil', group: 'Aerodynamics', status: 'live',
    blurb: 'Viscous airfoil analysis with live flow visualization: pressure, streamlines, boundary layer, transition and stall, plus vehicle aerodynamics in real units.',
    features: ['Panel method + boundary layer (XFOIL-class), with lift and drag forces', 'NACA 4/5-digit or your own coordinates, flaps and polar sweeps', 'Supersonic sections and vehicle aero, from F1 cars to fighters'] },
  { ...wingsModule, icon: 'wing', group: 'Aerodynamics', status: 'live',
    blurb: 'From airfoil to whole wing: see lift spread across the span, tip vortices roll up and induced drag appear, and how sweep, taper and twist decide where a wing stalls first.',
    features: ['Vortex-lattice and lifting-line solvers, with section polars from the Airfoil Lab', 'Planform, sweep, taper, twist, dihedral and winglets', 'Spanwise lift, induced drag, downwash at the tail, ground effect and tip stall'] },
  { ...compressibleModule, icon: 'shock', group: 'Aerodynamics', status: 'live',
    blurb: 'Shocks, expansion fans and nozzles you can see: watch a shock move through a nozzle as back pressure drops, and Mach diamonds form in the plume.',
    features: ['Step-by-step calculator: isentropic, shocks, Prandtl–Meyer, Fanno, Rayleigh', 'Nine flow scenarios with a schlieren view, plus a shock tube', 'Conical, bell and MOC nozzles and the θ–β–M chart'] },
  { ...cfdModule, icon: 'wind', group: 'Aerodynamics', status: 'live',
    blurb: 'Real-time 2-D viscous flow on your GPU: vortex streets, stalling wings, jets and cavities. Draw obstacles and drag them through the fluid, then compare with potential flow and the exact viscous solutions.',
    features: ['Lattice-Boltzmann solver with a turbulence model, 12 scenes', 'Potential flow from sources, vortices and doublets or a typed F(z), with images and Kutta–Joukowski lift', 'Exact viscous flows: Couette, pipe and Stokes\' problems'] },
  { ...cyclesModule, icon: 'thermo', group: 'Propulsion', status: 'live',
    blurb: 'The engines behind the engines: Otto and Diesel piston cycles in a running cylinder, Brayton gas turbines with regeneration and reheat, pulse cycles, and the gas properties that set them.',
    features: ['Otto and Diesel cycles with imep, shaft power, superchargers and turbochargers', 'Brayton cycles: optimum pressure ratio, back-work ratio, regenerator, intercooling and reheat', 'Humphrey pulse cycle, γ from degrees of freedom, mixtures and real-gas Z'] },
  { ...rocketModule, icon: 'flame', group: 'Propulsion', status: 'live',
    blurb: 'Design a liquid rocket engine from a thrust requirement, feed it with turbopumps, burn a solid grain back layer by layer, and stage a launcher: from the chemistry in the chamber to the flight.',
    features: ['Sizing, Isp and thrust compared with Merlin, RS-25, Raptor and more', 'Altitude and aerospikes, propellants, cooling, feed cycles and turbopumps', 'Solid motors with grain burnback, staging and vertical flight'] },
  { ...spaceModule, icon: 'atom', group: 'Propulsion', status: 'live',
    blurb: 'Watch a nuclear thermal rocket heat hydrogen, ions stream through a grid, a Hall thruster\'s electrons circle the channel and a sail ride on light: the engines beyond chemistry, from Aero 335.',
    features: ['Nuclear thermal rockets: the neutron chain, core types, Isp and thrust', 'Resistojets, arcjets, ion engines, Hall and electromagnetic thrusters', 'Beamed energy, solar sails and MagSails'] },
  { ...propulsionModule, icon: 'nozzle', group: 'Propulsion', status: 'live',
    blurb: 'Turbojets, turbofans, turboprops, ramjets and scramjets station by station, with an animated cut-away, a T–s diagram and design trade studies.',
    features: ['Cycle analysis with ideal, two-γ or real-gas models', 'Inlet shock systems, stage calculators and turbomachinery', 'Chemical equilibrium (CEA method) for flames and rocket Isp'] },
  { ...heatModule, icon: 'wave', group: 'Propulsion', status: 'live',
    blurb: 'How heat gets through walls, into flows and across space: layered walls and insulation, convection correlations for plates, cylinders and pipes, and radiation from the Planck spectrum to radiation shields.',
    features: ['Plane, cylindrical and spherical walls with a thermal-resistance network', 'Nusselt correlations, fluid properties and the Reynolds analogy', 'Planck spectrum, gray enclosures, shields, view factors and radiative equilibrium'] },
  { ...rotorsModule, icon: 'rotor', group: 'Propulsion', status: 'live',
    blurb: 'Propellers, helicopter rotors and drones by momentum and blade element theory: see the flow through the disk, why blades are twisted, and how a rotor autorotates.',
    features: ['Blade element momentum theory: C_T, C_P and efficiency maps vs advance ratio', 'Actuator disk and propulsive efficiency from propellers to rockets', 'Helicopter power curve, autorotation and multirotor endurance'] },
  { ...structuresModule, icon: 'beam', group: 'Structures', status: 'live',
    blurb: 'Draw a beam, truss or frame and get its free-body diagram, reactions, shear and moment diagrams, deflection and stress, step by step.',
    features: ['Statics with determinacy, friction and tipping checks', 'Stiffness-method 2-D and 3-D frames, trusses and 2-D finite elements', 'Sections, Mohr\'s circle, vibration modes and buckling'] },
  { ...materialsModule, icon: 'crack', group: 'Structures', status: 'live',
    blurb: 'How aerospace structures wear out and what they are made of: watch a crack grow cycle by cycle, count a flight\'s load cycles, and build a composite laminate ply by ply.',
    features: ['S–N curves, Marin factors, notches, mean-stress corrections and rainflow counting with Miner\'s rule', 'Fracture toughness, critical cracks, Paris/Walker crack growth and inspection intervals', 'Laminate theory with Tsai–Wu failure ply by ply, and Ashby material selection'] },
  { ...flightModule, icon: 'plane', group: 'Flight', status: 'live',
    blurb: 'The air an aircraft flies through and what it can do in it: performance, the flight envelope and stability, for five aircraft from a sailplane to a fighter.',
    features: ['Standard atmosphere, airspeeds and Dryden turbulence', 'Climb, range, takeoff, landing, turns and the V–n diagram', 'Trim, root loci and the five dynamic modes, animated'] },
  { ...gncModule, icon: 'target', group: 'Flight', status: 'live', navTitle: 'Guidance & Navigation',
    blurb: 'Feedback that flies the aircraft: design control loops, then fly augmented and fly-by-wire aircraft, autopilots, navigation and formations.',
    features: ['Bode, Nyquist and a draggable root locus; dampers and fly-by-wire', 'Autopilots on a flight display; great circles, VOR, DME and ILS', 'INS/GNSS Kalman filter and collaborative formation flight'] },
  { ...orbitsModule, icon: 'globe', group: 'Flight', status: 'live',
    blurb: 'Two-body orbits, transfers and Δv budgets in an interactive 3D view, from the shape of a single orbit to a full mission plan.',
    features: ['The six orbital elements in 3D, with the satellite moving by Kepler\'s equation', 'Hohmann, bi-elliptic and plane-change transfers, animated', 'Ground tracks with J2 drift, and Δv budgets from the pad to Mars'] },
  { ...launchModule, icon: 'rocket', group: 'Flight', status: 'live',
    blurb: 'Get to orbit and back: fly a launcher\'s gravity turn through max-Q into orbit, then bring a capsule home through the heat of reentry and down on its parachutes.',
    features: ['Gravity-turn ascent with upper-stage guidance, max-Q and every Δv loss', 'Lifting entry, Allen–Eggers, stagnation heating and the entry corridor', 'Ablative heat shields, parachutes and powered landing on Mars'] },
  { ...spacecraftModule, icon: 'satellite', group: 'Flight', status: 'live',
    blurb: 'What keeps a satellite working: watch a spinning body flip, slew it with reaction wheels, keep it warm through eclipse, size its solar array and battery, and close its radio link.',
    features: ['Euler\'s equations, spin stability, nutation and reaction-wheel slews', 'Disturbance torques, eclipse and orbital thermal balance', 'Solar array, battery and link budgets from CubeSats to Voyager'] },
  { ...formulasModule, icon: 'book', group: 'Reference', status: 'live',
    blurb: 'Over 100 aerospace formulas you can solve for any variable, with a live plot, unit switching and a plain-language explanation of each.',
    features: ['Solve for any variable, with every solution shown', 'Atmosphere and aero through propulsion, structures and orbits', 'Assumptions, typical values and links into the full tools'] },
];

const view = document.getElementById('view');
let current = null;

// The logo: a soaring pterodactyl seen from above, outlined over a faint wash of the accent,
// with a diamond vane at the tip of its tail. Drawn inline (not as an <img>) so its colors come
// from the theme variables and it follows light/dark and the secret themes. Same drawing as assets/favicon.svg.
const BRAND_SVG = `<svg viewBox="0 4 100 100" aria-hidden="true">
<path class="bm-fill" d="M50 10 L54 24 L53 36 C62 35 70 33 78 31 C86 36 92 44 96 54 C80 52 68 56 60 66 L56 76 L50 70 L44 76 L40 66 C32 56 20 52 4 54 C8 44 14 36 22 31 C30 33 38 35 47 36 L46 24 Z"/>
<path class="bm-line" d="M50 10 L54 24 L53 36 C62 35 70 33 78 31 C86 36 92 44 96 54 C80 52 68 56 60 66 L56 76 L50 70 L44 76 L40 66 C32 56 20 52 4 54 C8 44 14 36 22 31 C30 33 38 35 47 36 L46 24 Z"/>
<path class="bm-line" d="M50 72 L50 84"/>
<path class="bm-flame" d="M50 82 L54 89 L50 97 L46 89 Z"/></svg>`;
function brandMark() {
  // a plain click is just the link home; shift-click stays on the page (no new window) and sends something across it
  const el = h('span', { class: 'brand-mark', onclick: e => { if (e.shiftKey) { e.preventDefault(); flyby(e); } } });
  el.innerHTML = BRAND_SVG;
  return el;
}

// The bar along the top of every page (there is no sidebar): the logo (home), search, theme and the Tools menu, a
// panel dropping from the Tools button with every tool by discipline. On Home the bar floats over the flight
// (.hf-top); in a tool its pieces join the tool's own title bar (.fd-top), so the tool keeps its full height.
const G = (() => {
  const themeBtn = h('button', { class: 'gb-btn gb-icon', type: 'button' });
  const paintTheme = () => {
    const dark = resolvedTheme() === 'dark';
    themeBtn.replaceChildren(icon(dark ? 'sun' : 'moon'));
    themeBtn.title = (dark ? 'Light theme' : 'Dark theme') + ' (shift-click for more)';
    themeBtn.setAttribute('aria-label', dark ? 'Light theme' : 'Dark theme');
  };
  // shift-click opens the secret themes; a plain click leaves any secret theme and flips light/dark
  themeBtn.addEventListener('click', e => {
    if (e.shiftKey) { toggleSkinMenu(themeBtn, id => { setSkin(id); applyTheme(); paintTheme(); }); return; }
    if (currentSkin()) { setSkin(''); setTheme('light'); } else setTheme(resolvedTheme() === 'dark' ? 'light' : 'dark');
    paintTheme();
  });
  const searchBtn = h('button', { class: 'gb-btn gb-search', type: 'button', title: `Search modules, concepts and formulas (${searchShortcut()})` }, icon('search', 16), h('span', {}, 'Search'), h('span', { class: 'kbd' }, searchShortcut()));
  searchBtn.addEventListener('click', () => openSearch());
  const toolsBtn = h('button', { class: 'gb-btn gb-tools', id: 'tools-btn', type: 'button', 'aria-expanded': 'false', 'aria-controls': 'tools-menu', 'aria-haspopup': 'true' }, h('span', {}, 'Tools'), icon('menu', 18));
  const groups = [...new Set(modules.map(m => m.group))];
  const menu = h('div', { class: 'gb-menu', id: 'tools-menu', role: 'dialog', 'aria-label': 'All tools', hidden: true },
    h('div', { class: 'gb-menu-grid' }, ...groups.map((g, k) => h('section', { class: 'gb-menu-col' },
      h('h3', {}, h('span', { class: 'gb-n' }, String(k + 1).padStart(2, '0')), g),
      ...modules.filter(m => m.group === g).map(m => m.status === 'live'
        ? h('a', { href: '#/' + m.id, 'data-id': m.id, title: m.title }, icon(m.icon, 18), h('span', {}, m.navTitle || m.title))
        : h('span', { class: 'soon planned', 'data-id': m.id, title: m.title + ' (coming soon)' }, icon(m.icon, 18), h('span', {}, (m.navTitle || m.title) + ' · soon')))))),
    h('div', { class: 'gb-menu-foot' }, h('a', { href: '#/', 'data-id': 'home' }, icon('home', 16), h('span', {}, 'Home')), h('span', { class: 'gb-credit' }, 'Made by Andrew Aguiar')));
  document.body.append(menu);
  const place = () => { const r = toolsBtn.getBoundingClientRect(); menu.style.top = r.bottom + 8 + 'px'; menu.style.right = Math.max(8, innerWidth - r.right) + 'px'; };
  const outside = e => { if (!menu.contains(e.target) && !toolsBtn.contains(e.target)) setMenu(false); };
  const esc = e => { if (e.key === 'Escape') { e.preventDefault(); setMenu(false, true); } };
  function setMenu(open, refocus) {
    if (open === !menu.hidden) return;
    menu.hidden = !open; toolsBtn.setAttribute('aria-expanded', String(open));
    if (open) { place(); addEventListener('pointerdown', outside, true); addEventListener('keydown', esc, true); addEventListener('resize', place); (menu.querySelector('a.active') || menu.querySelector('a'))?.focus(); }
    else { removeEventListener('pointerdown', outside, true); removeEventListener('keydown', esc, true); removeEventListener('resize', place); if (refocus) toolsBtn.focus(); }
  }
  toolsBtn.addEventListener('click', () => setMenu(menu.hidden));
  menu.addEventListener('click', e => { if (e.target.closest('a')) setMenu(false); });
  const cluster = h('div', { class: 'gb-cluster' }, searchBtn, themeBtn, toolsBtn);
  const brand = () => h('a', { class: 'gb-brand', href: '#/', title: 'Pteronautics Atlas: Home' }, brandMark(), h('span', { class: 'gb-name' }, 'Pteronautics'), h('span', { class: 'gb-sub' }, 'Atlas'));
  const markActive = id => { for (const a of menu.querySelectorAll('[data-id]')) { const on = a.dataset.id === id; a.classList.toggle('active', on); if (on) a.setAttribute('aria-current', 'page'); else a.removeAttribute('aria-current'); } };
  paintTheme(); addEventListener('themechange', paintTheme);
  return { cluster, brand, setMenu, markActive, menu };
})();

// a tool's title bar gets the logo at its left and search, theme and Tools at its right
function attachBar() {
  if (!current) return;
  const top = view.querySelector('.fd-top');
  if (top) {
    if (!top.querySelector(':scope > .gb-brand')) top.prepend(G.brand());
    if (G.cluster.parentNode !== top) top.append(G.cluster);
    return;
  }
  // a page without the flight-deck shell (a planned tool) gets the bar on its own
  if (!view.querySelector(':scope > .gb-bar')) view.prepend(h('header', { class: 'gb-bar' }, G.brand(), h('div', { class: 'grow' }), G.cluster));
}
new MutationObserver(attachBar).observe(view, { childList: true });

function resolvedTheme() {
  if (currentSkin()) return 'dark'; // the secret themes are all drawn on top of dark mode
  const t = document.documentElement.dataset.theme;
  if (t === 'light' || t === 'dark') return t;
  return matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light';
}
function setTheme(t) {
  document.documentElement.dataset.theme = t;
  try { localStorage.setItem('pteronautics-theme', t); } catch { }
  applyTheme();
}
function applyTheme() {
  document.documentElement.dataset.resolvedTheme = resolvedTheme();
  dispatchEvent(new Event('themechange'));
}

function route() {
  const id = (location.hash.replace(/^#\/?/, '') || 'home').split('?')[0];
  G.setMenu(false); G.markActive(id);
  if (current && current.unmount) current.unmount();
  if (homeCleanup) { homeCleanup(); homeCleanup = null; }
  view.replaceChildren();
  scrollTo(0, 0);
  const m = modules.find(m => m.id === id);
  document.body.classList.toggle('on-home', !m);
  if (!m) { current = null; renderHome(); return; }
  current = m;
  document.title = `${m.title} — Pteronautics Atlas`;
  if (m.status === 'live') m.mount(view);
  else renderPlanned(m);
  attachBar();
}

function renderHome() {
  document.title = 'Pteronautics Atlas: Free Aerospace Engineering Tools in Your Browser';
  const live = modules.filter(m => m.status === 'live'), planned = modules.filter(m => m.status !== 'live');
  const groups = [...new Set(modules.map(m => m.group))];
  const pad = n => String(n).padStart(2, '0');
  // scroll a stop to the middle of its pinned stretch, where its scene is held
  // Home scrolls the window itself (a scrolling box inside the page misses wheel turns over the fixed words);
  // stop k sits at u = k, two screens of scrolling apart, starting from the very top
  const go = sel => {
    const k = [...view.querySelectorAll('.hf-sec')].findIndex(s => '#' + s.id === sel); if (k < 0) return;
    scrollTo({ top: k * 2 * innerHeight, behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' });
  };
  // a tool: a button with its icon and name; its one-line description is the tooltip
  const toolLink = m => m.status === 'live'
    ? h('a', { class: 'hf-tool', href: '#/' + m.id, title: m.blurb }, h('span', { class: 'hf-tool-ic' }, icon(m.icon, 20)), h('span', { class: 'hf-tool-name' }, m.title), icon('arrow-right', 16))
    : h('div', { class: 'hf-tool soon', title: m.blurb }, h('span', { class: 'hf-tool-ic' }, icon(m.icon, 20)), h('span', { class: 'hf-tool-name' }, m.title), h('span', { class: 'tag' }, 'Soon'));
  const sec = (attrs, ...kids) => h('section', attrs, h('div', { class: 'hf-sec-in' }, ...kids));

  // the shared bar floats over the flight
  const bar = h('header', { class: 'hf-top' }, G.brand(), h('div', { class: 'grow' }), G.cluster);

  // the stops of the flight: the hero, one per discipline, and orbit at the end
  const stops = [{ id: 'hf-0', label: 'Liftoff' }, ...groups.map((g, k) => ({ id: 'hf-' + (k + 1), label: (BANDS[g] || {}).short || g })), { id: 'hf-' + (groups.length + 1), label: 'Orbit' }];
  const hero = sec({ class: 'hf-sec hf-hero', id: 'hf-0' },
    h('span', { class: 'hf-kicker' }, `${live.length} tools · free · runs in your browser`),
    h('h1', {}, 'Aerospace engineering ', h('span', { class: 'accent' }, 'you can see.')),
    h('p', { class: 'hf-lede' }, 'Professional-grade aerospace analysis, with a live picture for every concept.'),
    h('div', { class: 'hf-actions' },
      h('a', { class: 'hf-cta primary', href: '#/airfoil' }, 'Open Airfoil Lab', icon('arrow-right', 16)),
      (() => { const b = h('button', { class: 'hf-cta', type: 'button' }, 'Begin the flight'); b.addEventListener('click', () => go('#hf-1')); return b; })()));
  const band = (g, k) => {
    const meta = BANDS[g] || { line: '' }, list = modules.filter(m => m.group === g);
    return sec({ class: 'hf-sec', id: 'hf-' + (k + 1) },
      h('span', { class: 'hf-kicker' }, `${pad(k + 1)} / ${pad(groups.length)} · ${list.length} ${list.length === 1 ? 'tool' : 'tools'}`),
      h('h2', {}, g), h('p', { class: 'hf-lede' }, meta.line),
      h('div', { class: 'hf-tool-list' }, ...list.map(toolLink)));
  };
  const orbit = sec({ class: 'hf-sec hf-end', id: stops[stops.length - 1].id },
    h('span', { class: 'hf-kicker' }, 'Orbit insertion'),
    h('h2', {}, 'Nominal orbit.'),
    h('p', { class: 'hf-lede' }, 'Free, open source, and every tool runs in your browser.'),
    h('div', { class: 'hf-actions' },
      (() => { const b = h('button', { class: 'hf-cta primary', type: 'button' }, 'All tools', icon('menu', 16)); b.addEventListener('click', e => { e.stopPropagation(); G.setMenu(true); }); return b; })(),
      (() => { const b = h('button', { class: 'hf-cta', type: 'button' }, 'Back to liftoff'); b.addEventListener('click', () => go('#hf-0')); return b; })()),
    h('footer', { class: 'home-credit' }, 'Made by Andrew Aguiar'));

  // telemetry along the bottom, as on a launch webcast: the clock, altitude and speed climb with the page
  const tT = h('b', {}, 'T+ 00:00:00'), tAlt = h('b', {}, '0'), tVel = h('b', {}, '0.00');
  const dots = stops.map((s, k) => { const b = h('button', { class: 'hf-dot', type: 'button', title: s.label, 'aria-label': 'Go to ' + s.label }, h('i', {}), h('span', {}, s.label)); b.addEventListener('click', () => go('#' + s.id)); return b; });
  const fill = h('div', { class: 'hf-track-fill' });
  const telem = h('div', { class: 'hf-telem', 'aria-hidden': 'false' },
    h('div', { class: 'hf-readout' }, h('span', {}, 'Mission clock'), tT),
    h('div', { class: 'hf-stages' }, h('div', { class: 'hf-track' }, fill), ...dots),
    h('div', { class: 'hf-readout' }, h('span', {}, 'Altitude'), h('div', {}, tAlt, h('small', {}, ' km'))),
    h('div', { class: 'hf-readout' }, h('span', {}, 'Speed'), h('div', {}, tVel, h('small', {}, ' km/s'))));

  const sky = h('canvas', { class: 'hf-sky', 'aria-hidden': 'true' });
  const home = h('div', { class: 'home hf' }, sky, bar,
    h('main', { class: 'hf-flight' }, hero, ...groups.map(band), orbit), telem);
  view.append(home);

  // u: where the flight is, as a continuous number (1.5 = halfway from the first discipline to the second); it moves
  // from the first pixel of scrolling, two screens per stop
  const secs = [...home.querySelectorAll('.hf-sec')];
  const getU = () => Math.max(0, Math.min(secs.length - 1, scrollY / (2 * innerHeight)));
  const curve = (u, ys) => { const k = Math.min(ys.length - 2, Math.floor(u)), f = Math.min(1, u - k); return ys[k] + (ys[k + 1] - ys[k]) * f; };
  const n = stops.length - 1, at = (u, ys) => curve(u / n * (ys.length - 1), ys);
  const update = u => {
    const sec = Math.round(at(u, [0, 30, 75, 120, 165, 300, 540]));
    tT.textContent = `T+ 00:${pad(Math.floor(sec / 60))}:${pad(sec % 60)}`;
    tAlt.textContent = at(u, [0, 0.4, 3, 12, 100, 250, 410]).toFixed(u < 2 ? 1 : 0);
    tVel.textContent = at(u, [0, 0.09, 0.45, 1.2, 2.3, 5.6, 7.66]).toFixed(2);
    fill.style.width = (u / n * 100).toFixed(2) + '%';
    const near = Math.round(u);
    dots.forEach((d, k) => { d.classList.toggle('done', k <= u + 0.001); d.classList.toggle('here', k === near); });
    // one stop at a time: a stop's words fade out where they stand before its scene hands over, and the next stop's
    // words only fade in once its scene has arrived (the scene timing is in js/lib/homeScenes.js)
    secs.forEach((s, k) => {
      const d = u - k, a = Math.max(0, Math.min(1, (0.36 - Math.abs(d)) / 0.24)), o = a * a * (3 - 2 * a);
      const inner = s.firstElementChild;
      inner.style.opacity = o.toFixed(3);
      inner.style.transform = `translateY(${(-d * innerHeight * 0.9).toFixed(1)}px)`;   // drifts up as the page scrolls on
      inner.classList.toggle('off', o < 0.05);
    });
  };
  // tabbing to a link of a stop that is not on screen flies there first
  home.addEventListener('focusin', e => { const s = e.target.closest('.hf-sec'); if (s && s.firstElementChild.classList.contains('off')) go('#' + s.id); });
  // Home is always dark, except under a secret skin, which brings its own colours
  // (the Tools menu matches it while on Home; the theme button still switches the tools' theme)
  const syncSkin = () => { for (const el of [home, G.menu]) { if (currentSkin()) delete el.dataset.theme; else el.dataset.theme = 'dark'; } };
  syncSkin(); addEventListener('themechange', syncSkin);
  // runFlight calls update with the scroll position every frame, so words, telemetry and picture move together
  const stop = runFlight(home, sky, getU, update);
  update(getU());
  homeCleanup = () => { stop(); removeEventListener('themechange', syncSkin); delete G.menu.dataset.theme; };
}
let homeCleanup = null;

// what each discipline says on Home, and its name on the telemetry bar
const BANDS = {
  Aerodynamics: { short: 'Aero', line: 'Wings, shocks and flow you can paint into.' },
  Propulsion: { short: 'Propulsion', line: 'Cycles, rockets, jets, rotors and the engines beyond chemistry.' },
  Structures: { short: 'Structures', line: 'Beams, frames and materials that bend where you push.' },
  Flight: { short: 'Flight', line: 'From the atmosphere to orbit and back.' },
  Reference: { short: 'Reference', line: 'Every formula, solved for any variable.' },
};

function renderPlanned(m) {
  view.append(h('div', { class: 'home' }, h('div', { class: 'home-inner' },
    h('div', { class: 'hero' }, h('div', { class: 'ci', style: { width: '44px', height: '44px', borderRadius: '11px', display: 'grid', placeItems: 'center', background: 'var(--accent-soft)', color: 'var(--accent)', marginBottom: '14px' } }, icon(m.icon, 24)),
      h('h1', {}, m.title), h('p', {}, m.blurb)),
    h('div', { class: 'cards' }, h('div', { class: 'card' }, h('h3', {}, 'Planned features'), h('ul', {}, ...m.features.map(f => h('li', {}, f)))),
      h('div', { class: 'card' }, h('h3', {}, 'Status'), h('p', {}, 'This module is on the roadmap. The app is built so each tool is a self-contained module sharing the same controls, plots and visualization engine.'))))));
}

try { const t = localStorage.getItem('pteronautics-theme'); if (t) document.documentElement.dataset.theme = t; } catch { }
loadSkin();
document.documentElement.dataset.resolvedTheme = resolvedTheme();
matchMedia('(prefers-color-scheme: dark)').addEventListener('change', () => { document.documentElement.dataset.resolvedTheme = resolvedTheme(); dispatchEvent(new Event('themechange')); });
initEggs();
document.body.append(h('footer', { class: 'made-by' }, 'Made by Andrew Aguiar'));
addEventListener('hashchange', route);
watchViews(view);
initSearch(modules);
route();
if (document.fonts) document.fonts.ready.then(() => dispatchEvent(new Event('themechange')));
