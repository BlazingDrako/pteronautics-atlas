# Development

[← Back to the README](../README.md)

Pteronautics Atlas is plain JavaScript modules: no build step, no dependencies. Edit a file and reload.
Run it with `python3 serve.py` (the server sends `Cache-Control: no-store`, so every reload picks up your edits).

## Code layout

```
index.html, css/styles.css     app shell and layout
css/tokens.css                 design tokens: every colour (light, dark, physics ramps), type size, radius, space
css/kit.css, js/lib/kit.js     the control kit (see "Control kit" below); tests/kit.html shows it in both themes
js/app.js                      navigation + module registry (add new modules here)
js/lib/                        shared: ui controls, plotting, linear algebra, splines,
                               state.js (save/share), export.js (PNG/CSV/report), search.js (⌘K)
js/solvers/mfoil/              solver port (no DOM; runs in a Web Worker)
js/modules/airfoil/            Airfoil Lab UI, GPU field renderer, insights, concept cards
js/modules/propulsion/         Jet Engine Cycles UI (cycle, trades, stages, inlets, turbomachinery, CEA)
js/modules/structures/         Structures Workbench UI (canvas editor, FBD/statics, 3D frames, FEA, vibration, sections, Mohr's circle)
js/modules/cfd/                Fluid Flow Sandbox UI, GPU lattice-Boltzmann solver and renderer, scenes, shapes and geometry
js/solvers/lbm.js              lattice-Boltzmann CPU reference (no DOM)
js/solvers/panel2d.js          multi-body panel method with ground effect (Airfoil Lab's Vehicle aero tab, no DOM)
js/modules/flight/             Flight & Atmosphere UI (atmosphere, airspeeds, turbulence, performance, turns, envelope, stability, modes)
js/solvers/atmosphere.js       standard atmosphere, airspeeds, wind profile, Dryden turbulence, spectra (no DOM)
js/solvers/performance.js      aircraft models and performance: speeds, climb, range, runway, turns, V–n, Ps map (no DOM)
js/solvers/stability.js        geometry-based derivatives, trim, state matrices, eigen-analysis, handling qualities (no DOM)
js/modules/rocket/             Rocket Engines UI (engine design and cut-away, altitude & expansion, propellants, cooling)
js/solvers/rocket.js           engine sizing, contour, expansion table, separation, plume, Bartz heat flux (no DOM)
js/solvers/rocketSystems.js    solid grains and ballistics, vertical flight, staging, feed cycles, pumps, turbines (no DOM)
js/modules/cycles/             Thermodynamic Cycles UI (piston engines, Brayton, pulse, gas properties)
js/solvers/heatEngines.js      degrees of freedom, mixtures, Peng–Robinson, Otto/Diesel, boost, Brayton, Humphrey (no DOM)
js/modules/heat/               Heat Transfer UI (conduction, convection, radiation)
js/solvers/heatTransfer.js     layered walls, convection correlations, fluid properties, Planck, enclosures, view factors (no DOM)
js/modules/rotors/             Propellers & Rotors UI (blade element, momentum, helicopters and drones)
js/solvers/rotors.js           actuator disk, BEMT with tip loss, helicopter power, multirotor endurance (no DOM)
js/modules/materials/          Fatigue & Composites UI (S–N, load spectrum, crack growth with the animated plate, laminates, material selection)
js/solvers/materials.js        S–N curves, Marin factors, mean-stress corrections, rainflow, Miner, stress intensity, Paris/Walker growth, lamination theory, ply failure, Ashby indices (no DOM)
js/modules/launch/             Launch & Reentry UI (ascent, reentry, entry corridor, heat shield, descent & landing)
js/solvers/launch.js           Ascent with gravity turn and guidance, Δv losses, planar entry, Allen–Eggers, stagnation heating, corridor, 1-D ablating heat shield, parachute descent (no DOM)
js/modules/spacecraft/         Spacecraft Systems UI (attitude dynamics with a 3-D view, pointing & wheels, thermal, power, link budget)
js/solvers/spacecraft.js       Euler's equations and quaternions, reaction-wheel slews, disturbance torques, eclipse, thermal balance, power sizing, link budgets (no DOM)
js/modules/space/              Space Propulsion UI (nuclear thermal, EP fundamentals, electrothermal, charged particles, ion, Hall, electromagnetic, beamed & sails; scenes on a shared `Scene` base in scene.js)
js/solvers/nuclear.js          neutron cycle, prompt criticality, reactor power, hydrogen dissociation, NTR performance (no DOM)
js/solvers/electric.js         EP fundamentals, electrothermal (hydrogen, hydrazine, arcs), charged particles, ion engines, Hall thrusters, hollow cathodes, electromagnetic thrusters (no DOM)
js/solvers/beamed.js           Gaussian beams and received power, photon momentum and sails, MagSail, laser-launch Isp (no DOM)
js/solvers/turboDesign.js      spanwise velocity triangles, blade cooling and stress, compressor–turbine matching (no DOM)
js/lib/tabbed.js               shared tabbed-module shell used by the newer modules
js/lib/deck.js                 toolShell(): the flight-deck shell (top bar, view bar, inputs dock, Concepts view, full-screen stage) every tool but Airfoil Lab sits in
js/lib/sky.js                  skyStrip(): a draggable altitude column for a stage's edge
js/lib/homeScenes.js           Home's one continuous flight: the scroll-driven scene behind the page (runFlight)
js/modules/wings/              Wings & 3D Aero UI (planform editor, 3-D wing view, stall, wake & downwash, winglets, aircraft)
js/solvers/wing.js             vortex lattice, lifting line, Trefftz drag, ground effect, Göthert, stall strips, wake roll-up (no DOM)
js/modules/orbits/             Orbital Mechanics UI (3-D orbit view, transfers, ground tracks on a simplified world map, Δv budget)
js/solvers/orbits.js           Kepler's equation, elements ↔ state, Hohmann/bi-elliptic/plane changes, J2, ground tracks, Δv budgets (no DOM)
js/modules/gnc/                Guidance, Navigation & Control UI (control loops, augmentation & FBW, autopilots, navigation, INS & GNSS, collaborative flight)
js/solvers/control.js          transfer functions, margins, root locus, step response, compensators (no DOM)
js/solvers/augment.js          augmentation laws, loop at the actuator, nonlinear time simulation, MIL-F-8785C levels (no DOM)
js/solvers/autopilot.js        autopilot modes and cascades, loop analysis, simulation with limits and anti-windup (no DOM)
js/solvers/navigation.js       WGS-84 geodesy, Vincenty, rhumb lines, wind triangle, dead reckoning, VOR/DME/ILS (no DOM)
js/solvers/collab.js           formation wakes, Hungarian/bottleneck/auction assignment, beacon location and CRLB, rendezvous (no DOM)
js/solvers/ins.js              INS error model, Schuler/vertical channel, GPS constellation, least squares, DOP, INS/GNSS Kalman filter (no DOM)
js/modules/cfd/potentialTab.js, viscousTab.js, fieldCommon.js   the Sandbox's theory tabs and the shared 2-D field canvas (also used by the Airfoil Lab and Wings theory tabs)
js/solvers/flow.js             potential flow with images, stagnation points, Blasius forces; exact viscous flows (no DOM)
js/solvers/airfoilTheory.js    thin-airfoil theory, inverse design, discrete vortices, linear vortex panels, Joukowski (no DOM)
js/solvers/boundaryLayer.js    Falkner–Skan, momentum integral, Thwaites, turbulent profiles and plate friction (no DOM)
js/solvers/linearized.js       compressibility corrections, critical Mach number, supersonic ramp in a duct (no DOM)
js/lib/expr.js, contour.js     safe expression compiler (real and complex), marching-squares contours
js/modules/formulas/           Formula Library UI; data/ holds the formulas, library.js the topics and constants
js/solvers/formulas.js         Formula Library solver and unit tables (no DOM)
js/solvers/frame2d.js, frame3d.js, statics.js, sections.js, units.js   structures solvers (no DOM)
tests/                         validation suite
```

Each module is `{ id, title, mount(root), unmount() }` and shares the UI kit, plots and visualization helpers.

## How the shared pieces fit

- **Modules** register in `js/app.js`. A module object is `{ id, title, mount(root), unmount() }`, plus optional
  `tabs` (`[{ id, label }]`), `concepts` (`[{ title, html }]`) and `links` (`[{ title, sub, href, body, alias }]`)
  that the search index reads.
- **Saving and sharing** (`js/lib/state.js`): a module opens a `session(id, { title, tab })`, adds `session.toolbar()` to
  its header and calls `session.watch(root)`. Each tab wraps its settings object in `keep({ ... })` before building its
  controls; the object is filled in place from the last save or a shared link, and only values that differ from the
  defaults are stored. Keys starting with `_`, keys that start out `null` (computed results) and transient keys
  (`hover`, `playing`, …) are not saved. `session.extra(key, { get, set, reset })` adds custom state such as the
  drawn structure. Links are deflate-compressed into `?s=…`.
- **Export** (`js/lib/export.js`): every `Plot` gets a PNG/CSV button. Views have no button: `watchViews()` marks every other
  canvas's container (`data-xp`) for the Report; a view is captured by drawing its canvases (2-D and WebGL, which use `preserveDrawingBuffer`)
  and its `.legend` onto one image. The Report button reads the control panel's inputs and clones the results with
  plots and views turned into pictures, rendered in the light theme behind an opaque cover.
- **Open in another module** (`js/lib/send.js`): `sendSection([{ label, sub, go }])` adds the panel to a tab's controls;
  `sendTo({ mod, tab, key, values, note })` opens the target through a share link marked `merge`, so the values are
  deep-merged into that tab's remembered settings (same names and units as its settings object) instead of replacing
  them. `go` can return a string to explain why nothing can be sent yet.
- **Search** (`js/lib/search.js`): the index is built at start-up from the module objects and the Formula Library.

## Control kit and tokens

Atlas is moving to one design language (the "flight deck" redesign). Its pieces:

- **`css/tokens.css`** holds every value: surfaces (`--bg`, `--stage`, `--surface`, `--sunk`, `--glass`, `--line`),
  text, state colours (`--accent`, `--hl` for the one thing that matters, `--good`, `--warn`, `--bad`), physics colours
  and ramps (`--p-*` pressure, `--t-*` temperature, `--v-*` speed), six type sizes (`--fs-display` 52, `--fs-title` 28,
  `--fs-readout` 22, `--fs-body` 16, `--fs-control` 14, `--fs-label` 13), three radii (`--r-sm`, `--r-lg`, `--r-pill`)
  and a spacing scale (`--s1`…`--s7`). The older names (`--bg-elev`, `--border`, …) are aliases, so existing code keeps
  working, and the secret skins are mapped onto the new names. `data-theme` works on any element, not only `<html>`.
- **`js/lib/kit.js`** is the one of each control: `slider`, `number`, `toggle`, `segmented`, `tile`, `readout`,
  `strip`, `status`, `panel`, plus `shortcut` and the physics `ramps`. `slider` and `toggle` take the same options as
  their `ui.js` versions, so moving a tool over is a change of import.
- **Rules the kit enforces:** every action has a visible control, and a keyboard key is only ever a shortcut for a
  visible tile, printed on it (`tile({ key })`, `toggle(…, { key })`). A value beside a slider is a control too: drag
  it sideways to scrub (Shift for fine steps) or click it to type. Readouts show where they sit in a sane range with a
  bar, turn coral outside their limits, and show the change since the last value for two seconds.
- **`tests/kit.html`** shows every component in dark and light side by side.
- **`css/deck.css`** is the flight-deck shell a tool sits in (Airfoil Lab is the reference, `js/modules/airfoil/index.js`):
  a top bar with the tool's views, a stage the picture fills, an inputs dock that floats over the stage (Analyze), pins
  as a column (other views, or the Pin tile) or stacks under the picture on narrow screens, a Layers panel, a readout
  strip of the key numbers with an **All numbers** tile (N) for the rest, and the notes under the stage. The dock's
  Hide tile (I) folds it away. The airfoil itself is a handle: drag it to pitch about the quarter chord. The airfoil
  opens centred in the part of the stage nothing floats over (`FlowView.insets`, and `FieldStage.insets` for the shared
  compressible field renderer) and stays centred as the inputs are pinned, hidden or the layers opened, until you move
  the view. Analyze has a **Speed range** switch (Subsonic / Supersonic, key M) at the top of the inputs: Supersonic is
  the former Supersonic view (`?tab=super` still opens it) on the same full stage.
- **`js/lib/deck.js`** gives every other tool the same shell: `toolShell(root, { title, sub, concepts | chapters, cls,
  extra, controls, dockTitle })` returns `{ controls, body, tabs, finishTabs(), bind(sess), inConcepts() }`. Fill
  `controls` and `body` per view as before; append the view buttons to `tabs`, then call `finishTabs()` (it adds the
  Concepts view and honours `?tab=concepts`); call `bind(sess)` after `session()` for the toolbar and the remembered
  Hide state. The dock pins as a column, stacks above the content below 900 px, and is hidden while Concepts is open or
  when a view has no inputs. Skip the tool's own URL update while `inConcepts()` is true.
- **The full-screen stage** (`toolShell`, on unless `stage: false`): like Airfoil Lab's Analyze, a view whose main
  picture is a scene shows it edge to edge under the top bar: the inputs float over its left edge as glass (**Pin** puts
  them back in a column, **Hide** folds them), the scene's card title and toggles become a glass bar along the top, and
  the view's readout row (`.metrics`) a strip along the bottom showing five numbers plus **All numbers** (N). It is
  opt-in: only renderers that can keep their picture clear of what floats over them take part, by setting
  `el.dataset.fill = ''` and `el.__setInsets = ({ l, t, r, b }) => …` (css px of the stage covered on each side), then
  centring their picture in what is left. A scene that also sets `el.dataset.head = 'side'` gets its bar as a slim
  column down the right edge instead (inset `r`), for square pictures on a wide stage (the 3-D orbit). When the inputs
  are folded, `--dock-b` on the wrapper is the bottom of the folded card, so tool columns in the top-left start below
  it. `FieldStage` scenes with `animated: true` have their `draw` redrawn every frame (the sound-wave cone) instead
  of once with the static field. Charts and diagrams stay ordinary cards. Scenes that opt in: the shock and
  nozzle fields (`FieldStage`), the 3-D wing, orbit and spacecraft views, the rocket and jet engine cut-aways, the
  Space Propulsion device scenes (reactor, jet-power map, electrothermal, fields, ion, Hall, electromagnetic, beam; `js/modules/space/scene.js` does the opt-in for them), the Sandbox tunnel, and the Structures editor, 3-D frame and FEA views. The wrapper is built inside the view's own content, so a view a tool keeps
  and shows again comes back as it was. Scenes must size from their container (a ResizeObserver), not a fixed height.
- **Grips and handles:** a view's main quantity can also be a handle on the picture, always a second way in (its
  slider stays in the inputs and both follow each other). Airfoil Lab: drag the trailing-edge ring to deflect the flap
  (`FlowView.onFlap`/`getFlap`). `FieldStage.setGrip({ at, drag, title, axis })`: Shocks & expansions uses it for the
  ramp, corner and wedge angles and the diamond's α, Nozzles & plumes for the back pressure (height across the exit =
  log pb/p₀). Rocket Engines: `skyStrip()` (`js/lib/sky.js`, square-root altitude scale) on the engine's right edge.
  Jet Engine Cycles: click a station on the engine or its point on the T–s diagram to ring it in both
  (`EngineView.select`/`onSelect`). Orbital Mechanics: drag the periapsis or apoapsis ring along the line of apsides
  (`OrbitView.onApsis`; the scale holds still while you drag). Launch & Reentry: `timeline()` in
  `js/modules/launch/common.js` scrubs every flight (event ticks; dragging pauses Play). Space Propulsion: `Scene.grip({ hit, drag, title })` —
  the reactor's control drums (k), the jet-power map's design point and the mass chart's uₑ, the heater or arc (power),
  the E arrow and B mark, the accel grid (gap), the Hall anode (discharge voltage), the current lead (J, or the impulse
  bit of a pulsed thruster), the beam waist and receiver (w₀, range) and the sail (angle). Formula Library: each input's
  symbol is a scrub chip (drag sideways or arrow keys).
- **The bar along the top** (`G` in `js/app.js`; there is no sidebar): the logo (Home; shift-click the mark for a
  jet, B-2 or rocket flyby, a third each), **Search** (⌘K), the theme button (shift-click for the secret themes) and **Tools**, a panel dropping from
  the button with every tool by discipline, the current one marked (Esc or a click outside closes it). In a tool the
  logo is prepended to the tool's own title bar (`.fd-top`) and the cluster appended to it, so tools keep their full
  height; a page without that shell gets a plain `.gb-bar`. The inventory reads the tool list from `#tools-menu`.
- **Home** is one continuous flight (`body.on-home`): the same bar floats along the top, one canvas
  fixed behind the page that `runFlight` (`js/lib/homeScenes.js`) draws from the scroll position u (a runway at sunset:
  the roll, rotation and climb → wing → turbofan → beam → rocket climbing past the Kármán line → equations among the stars →
  orbit). Home scrolls the window itself (a scrolling box inside the page would miss wheel turns over the fixed words), and
  u = scrollY / (2 × screen height), so it moves from the first pixel. Each stop is two screens of scrolling, shown one at a time: its words (fixed on screen, opacity set by
  renderHome's `update`, which `runFlight` calls every frame with the scroll position) fade out before its scene leaves, there is a stretch of sky alone, then the next scene arrives
  and only then its words; tools are icon buttons (their description is the tooltip). Under a secret skin the sky takes its
  colours from the skin's tokens; otherwise Home forces dark. Discipline names come from `BANDS` in `js/app.js`;
  launch-webcast telemetry runs along the bottom (T+, altitude and speed climb with u; the stage dots jump to each stop). With reduced
  motion the scene is redrawn only on scroll; everything stops when Home is left.
- **Concepts view:** concept cards are not mixed into the working views. Each tool gets a **Concepts** view (last in
  its view bar) with one chapter per view, the chapter of the view you came from marked; the module declares
  `conceptsTab: 'concepts'` so search links concept results there.
- **`python3 tests/style_lint.py`** is a ratchet on raw values: hex colours and pixel font sizes in `css/` and `js/`,
  and pixel radii in CSS, are counted per file against `tests/style-baseline.json`. No file may gain any and new files
  must have none; when a change removes some, run it with `--update` to lower the baseline.

## Compressible-flow speed

The shock and supersonic stages (`js/modules/compressible/field.js`, `FieldStage`) keep a frame budget:

- Three stacked canvases: `base` (field colours, drawn only when `staticDirty` is set), `canvas` (particles, every
  frame) and `over` (the scene's own drawing). Set `staticDirty` whenever the scene, quantity, layers, theme or size
  changes; an IntersectionObserver stops drawing while the stage is off screen.
- Field sampling is capped by cell count (`coarseCell` ~45k, `fineCell` ~420k, `refreshCell` ~140k during live CFD) and
  is never finer than the solver grid (`scene.dataCell`).
- `Euler2D` (`js/solvers/euler2d.js`) reads the GPU back asynchronously: call `step(k)`, then `poll()` (true when fresh
  data has arrived) and `request()` each frame; `k`, the steps per frame, adapts to how long readbacks take. Never use
  a synchronous `readPixels` in a frame loop.

## Adding a module

1. Make `js/modules/<name>/index.js` exporting the module object, following an existing tabbed module
   (`js/modules/rocket/index.js` is a compact example; it builds its frame with `toolShell`), and `learn.js` with its concept notes.
2. Keep the physics in `js/solvers/<name>.js` with no DOM access, so it can be tested on its own.
3. Register it in `js/app.js` (replacing the planned entry, if there is one) and a line for its discipline in `BANDS` if it starts a new one.
4. Add tests in `tests/<name>.tests.js` and register them in `tests/tests.js`; add a page in `docs/modules/`.

## Tests

Open http://localhost:8765/tests/ (see [validation.md](validation.md) for what is checked and how to run a subset).

### Capability inventory (nothing may be removed)

Atlas is being redesigned (the "flight deck" layout), and the rule is that the redesign only moves things: no input,
option, view, readout, explanation or export may disappear. The inventory checks this.

Open http://localhost:8765/tests/inventory.html and press **Run inventory** (or add `?run` to the address). It opens
every tool from its default settings, clicks through every tab, sub-tab and mode of every segmented control in the
controls column, and lists what the user can reach:

| Kind | What it is | Fails if removed |
|---|---|---|
| `tab`, `subtab` | tab bars and their entries | yes |
| `control` | every input, select, toggle and button, by its visible label | yes |
| `option` | every choice in a select or segmented control, as `Group › Option` | yes |
| `readout` | every number tile's label (live values inside a label become `#`) | yes |
| `concept` | every concept card | yes |
| `tip` | every ⓘ tip, by its first 90 characters | yes |
| `export` | plot and view export buttons, counted | yes |
| `heading`, `view` | headings and the number of drawn canvases and SVGs | no, reported only |

A few results only appear once a live simulation reaches a state (the Sandbox's Strouhal number appears once
vortices shed), so a run may or may not catch them. They are listed in `TRANSIENT` in `tests/inventory.js` and
reported without failing.

The run is compared with `tests/inventory/baseline.json`. Anything the baseline has that the build lacks is listed
in red. New items are listed too, but never fail. Your own saved settings are put back when the run ends.

Items are named by what the user sees, not by CSS class, so restyling keeps them. The few selectors used to find
things (tab bars, field labels, number tiles…) are all in `SEL` at the top of `tests/inventory.js`; when the new
component kit changes the markup, update `SEL` so the same items are still found. An item that leaves one view of a tool but is still in the tool as often as before (a concept card moved to
Concepts, say) is reported as moved, not missing. Views reached from a switch rather than the tab bar are marked `data-view` and visited as views
of their own. Saving the baseline after a run of some tools replaces only those tools. Renaming a label on purpose shows
up as one missing and one new item: check it's the same capability, then download a new baseline.

Limits: it does not open dialogs, menus or drawers that only appear after a click on a non-segmented control,
and it does not test that a control still *works*, only that it is still there.
