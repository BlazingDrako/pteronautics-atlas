# Space Propulsion Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Add Atlas's 18th tool, Space Propulsion, covering Aero 335 lectures 21–26 (nuclear thermal, electric and beamed propulsion) with a working, animated engine on the stage of every device view, then list it on the Pteronautics site.

**Architecture:** A `tabbedModule` in `js/modules/space/` with one tab file per view and one stage scene per device, all scenes built on a shared `Scene` base (`js/modules/space/scene.js`) that handles the deck's full-screen stage contract. Physics lives in three DOM-free solvers (`nuclear.js`, `electric.js`, `beamed.js`) tested against the lectures' worked numbers in `tests/space.tests.js`.

**Tech Stack:** Plain ES modules, Canvas 2D, no build step, no dependencies. Tests run in the browser.

**Spec:** `docs/superpowers/specs/2026-12-17-space-propulsion-design.md` (read it first: every view's inputs, picture, equations, strip and examples are listed there and are not repeated here). Lecture text: `~/Documents/School/Aero 335/Lectures/Lectures_export/lecture21…26_AE335F26.pdf`.

## Global Constraints

- No build step, no dependencies, no new libraries.
- Solvers have no DOM access (they must import cleanly into the test page).
- New files have zero raw hex colours, zero px font sizes, zero px radii in CSS: `python3 tests/style_lint.py` must pass with no baseline change for existing files and new files at zero.
- Colours only from `css/tokens.css` via `cssVar('--…')` or `ramps` from `js/lib/kit.js`: temperature ramp `--t-*` for hot gas and cores, speed ramp `--v-*` for ion/exhaust velocity, `--accent` for state, `--hl` (coral) only for the one out-of-range value.
- Every action has a visible control; keys only as printed shortcuts. Concept cards only in the Concepts view.
- Every scene: opts into the stage (`el.dataset.fill = ''`, `el.__setInsets`), sizes from a ResizeObserver, stops off screen (IntersectionObserver), holds still under `prefers-reduced-motion` (redraw on input only), redraws on `themechange`.
- Named real devices are labelled reference points with the lecture's quoted figures, marked "representative" where not from the lecture; they are never tests.
- Module id `space`, title `Space Propulsion`, URL `#/space?tab=<id>`, tests `?only=space`.

**Running the tests (used by every task):** `python3 serve.py` (or the browser pane on http://localhost:8765), open `http://localhost:8765/tests/?only=space`. Pass = no FAIL rows; in the page console `window.__results.filter(r => !r.pass).length === 0`. Before the final task also run the full suite (`/tests/`) and the inventory (`/tests/inventory.html?run`).

## Review Focus

1. **Inputs at their slider extremes** (k far above 1, zero power, zero mass flow, x_a → minimum, J = 0): readouts show a finite value or "—", never NaN/Infinity, and the scene keeps drawing. Each solver task has a `…: finite at extremes` test.
2. **Space-charge limit exceeded** (ion engine thrust target above F_max for the area): the strip turns the thrust-density readout coral, the scene shows the beam choked, and the status says so; nothing silently clamps.
3. **Unit switching of exhaust speed vs Isp** (EP fundamentals and electrothermal accept either): changing one updates the other exactly (u_e = g₀·Isp); test `u_e ↔ Isp round-trips`.
4. **Share links and Reset** for every tab: a non-default setting round-trips through `?s=` and Reset restores defaults (every settings object goes through `keep`).
5. **Light theme and narrow screens**: scenes read in both themes (colours from tokens re-read on `themechange`) and below 900 px the scene still centres in its box.

---

### Task 1: Module skeleton, scene base and registration

**Files:**
- Create: `js/modules/space/index.js`, `js/modules/space/learn.js`, `js/modules/space/scene.js`, `js/modules/space/common.js`, `tests/space.tests.js`, `docs/modules/space-propulsion.md`
- Modify: `js/lib/tabbed.js` (accept `chapters`), `js/app.js`, `tests/tests.js`

**Interfaces:**
- Produces:
  - `tabbedModule({ id, title, sub, tabs, concepts, chapters, cls })`: `chapters` (optional, `[{ title, sub, list }]`) is passed to `toolShell`; `concepts` stays the flat list for search.
  - `learn.js` exports `chapters` (one `{ title, sub, list }` per view, in view order, initially each `list: []`) and `concepts = chapters.flatMap(c => c.list)`.
  - `index.js` exports `spaceModule = tabbedModule({ id: 'space', title: 'Space Propulsion', sub: 'Nuclear thermal, electric and beamed propulsion: from the fission chain and the arc to the ion grid, the Hall channel and the sail', tabs: TABS, concepts, chapters, cls: 'sp-mod' })`. `TABS` starts empty except the tab added by Task 3; later tasks append `{ id, label, load }` in this order: `nuclear` Nuclear thermal, `ep` EP fundamentals, `thermal` Electrothermal, `particles` Charged particles, `ion` Ion engines, `hall` Hall thrusters, `em` Electromagnetic, `beamed` Beamed & sails.
  - `scene.js` exports `class Scene`:
    - `constructor({ cls = '' })`: builds `this.el` (`div.stage.cf-stage.sp-stage` + cls) holding `this.cv` (canvas) and `this.legend`; sets `dataset.fill`, `__setInsets(ins)` → `this.ins = { l, t, r, b }` and redraw; observers as in Global Constraints; `this.reduce`, `this.visible`, `this.t` (seconds).
    - `set(patch)`: merges into `this.state`, redraws.
    - `box()` → `{ x, y, w, h }` in css px: the stage minus insets, with a margin; scenes centre their drawing in it.
    - `paint(g, box, t)`: subclasses override; `draw()` handles DPR, clear and calls it.
    - `grip({ hit(x, y) → bool, drag({ x, y, dx, dy }), title })`: pointer handlers on the canvas with capture; cursor changes on hover; `title` shown as the hover tip.
    - `animate(on)`: starts/stops the rAF loop (`loop()` / `destroy()` as in `js/modules/rocket/engineView.js:44-56`).
    - `col(name)` → cached `cssVar(name)`, cache cleared on `themechange`.
  - `common.js` re-exports `bound, boundSelect, boundToggle, boundSeg, metricsGrid, insightsList, card, put` from `../propulsion/common.js`, `table` from `../../lib/tabbed.js`, and adds `fmt(v, digits)` (SI-aware number formatting, "—" for non-finite) and `G0 = 9.80665`.
  - Tab contract (every view): `export function <id>Tab({ keep, go })` returns `{ controls, main, show(), hide?(), destroy?() }`; settings object created with `keep({...})`.
  - `tests/space.tests.js` exports `spaceTests(log)` with the `near`/`rel` helpers copied from `tests/spacecraft.tests.js:7-8`.

- [ ] **Step 1:** In `tests/space.tests.js` write `spaceTests(log)` containing one placeholder test `log('space solvers load', true)`; register in `tests/tests.js` (import, `const spc = function space() { spaceTests(log); }`, `only === 'space' ? [spc]` and add `spc` to the full list after `scs`).
- [ ] **Step 2:** Run the tests. Expected: one PASS row.
- [ ] **Step 3:** Add `chapters` to `tabbedModule` (pass-through to `toolShell`). Create `scene.js`, `common.js`, `learn.js`, `index.js` as specified. Register in `js/app.js` after Rocket Engines: `{ ...spaceModule, icon: 'atom', group: 'Propulsion', status: 'live', blurb: 'Watch a nuclear thermal rocket heat hydrogen, ions stream through a grid, a Hall thruster\'s electrons circle the channel and a sail ride on light: the engines beyond chemistry, from Aero 335.', features: ['Nuclear thermal rockets: the neutron chain, core types, Isp and thrust', 'Resistojets, arcjets, ion engines, Hall and electromagnetic thrusters', 'Beamed energy, solar sails and MagSails'] }`. Add an `atom` icon to `icon()` in `js/lib/ui.js` (nucleus circle and three elliptical orbits, stroke only, same style as its neighbours). Change the Propulsion band line to `'Cycles, rockets, jets, rotors and the engines beyond chemistry.'`. Write `docs/modules/space-propulsion.md` with the back link and one bullet per view (filled in by each view task).
- [ ] **Step 4:** Open `http://localhost:8765/#/space`. Expected: the tool opens with its title and the Concepts view; it appears in Tools, Home's Propulsion list and ⌘K. `python3 tests/style_lint.py` passes.
- [ ] **Step 5:** Commit: `git add js/modules/space js/lib/tabbed.js js/lib/ui.js js/app.js tests/space.tests.js tests/tests.js docs/modules/space-propulsion.md && git commit -m "Space Propulsion: module skeleton, stage scene base, registration"`

---

### Task 2: Nuclear thermal solver

**Files:**
- Create: `js/solvers/nuclear.js`
- Test: `tests/space.tests.js`

**Interfaces:**
- Produces (all SI):
  - `POWER_DENSITY = { storable: 6.23e6, cryo: 1.35e7, fission: 8.2e13 }` (J/kg)
  - `FISSION_ENERGY = [{ label, MeV }]` six rows from L21 p5 (166, 5, 7, 7, 5, 10); `USABLE_MEV = 190`; `MEV = 1.60e-13`
  - `sixFactor({ eps, Lf, p, Lt, f, eta })` → `{ k, kInf, L }`
  - `population(k, { tau = 1e-4, t })` → `n/n0 = k^(t/tau)`; `populationSeries(k, { tau, tEnd, n })` → `{ t: [], n: [] }`
  - `reactorPower({ n, sigmaVf, V, rhoF, mF, w = USABLE_MEV * MEV })` → W
  - `h2Dissociation(T, p)` → `{ alpha, x: { H2, H }, MW }`: H₂ ⇌ 2H equilibrium with K_p from `hRT`/`sR` of `SPECIES.H2`, `SPECIES.H` in `js/solvers/thermo.js`; α solves K_p = 4α²/(1−α²)·(p/P_REF).
  - `ntrPerformance({ Tc, pc, eps, F, dissociation = true, core })` → `{ ue, IspVac, mdot, P, MW, gamma, alpha, At }`: chamber composition from `h2Dissociation` (frozen expansion from there), γ from `cpR` of the mixture, pe/pc from `M_from_A(eps, γ, true)` in `js/solvers/gasdyn.js`, vacuum thrust coefficient for that γ and ε; P = ṁ·(h(Tc) − h(298 K)) as the reactor power needed.
  - `CORES = { solid, particle, liquid, gas }`: each `{ label, IspVac: [lo, hi], FW, Tmax, note }` from L21 p15–20.
  - `REFERENCE = [{ name: 'NERVA', F: 867e3, Isp: 825 }, { name: 'Timberwind', F: 655e3, Isp: 1000 }]` plus particle bed ">1000", liquid 1300, gas ">2300".

- [ ] **Step 1: Write the failing tests** in `spaceTests`:
  - `near('L21: typical thermal reactor k = 1.00', N.sixFactor({ eps: 1.03, Lf: 0.97, p: 0.71, Lt: 0.99, f: 0.79, eta: 1.8 }).k, 0.99862, 1e-4)`
  - `rel('L21: k = 1.001 for 1 s → ×21 916', N.population(1.001, { t: 1 }), 21916.7, 1e-3)`
  - `rel('L21: k = 0.999 for 1 s → ×4.517e-5', N.population(0.999, { t: 1 }), 4.5173e-5, 1e-3)`
  - `rel('L21: 190 MeV = 3.04e-11 J', N.USABLE_MEV * N.MEV, 3.04e-11, 1e-3)`
  - `near('fission energy rows sum to 200 MeV', sum(MeV), 200, 0)`
  - `log('H₂ dissociation grows with T, falls with p', α(3500,1e5) > α(3000,1e5) && α(3000,1e5) > α(3000,1e6))`
  - `log('NTR: dissociation raises Isp at 3000 K', perf({ dissociation: true }).IspVac > perf({ dissociation: false }).IspVac)`
  - `log('NTR: Isp in the solid-core range at 2700 K, ε 100', 780 < Isp && Isp < 1000)`
  - `log('nuclear: finite at extremes', all finite for k ∈ {0.5, 1.5}, Tc ∈ {500, 3500}, F → 1 N)`
- [ ] **Step 2:** Run tests. Expected: the new tests FAIL (module not found).
- [ ] **Step 3:** Implement `js/solvers/nuclear.js` with the interfaces above.
- [ ] **Step 4:** Run tests. Expected: all PASS.
- [ ] **Step 5:** Commit: `git commit -m "Space Propulsion: nuclear thermal solver with lecture 21 checks" -- js/solvers/nuclear.js tests/space.tests.js`

---

### Task 3: Nuclear thermal view

**Files:**
- Create: `js/modules/space/nuclearTab.js`, `js/modules/space/reactorScene.js`
- Modify: `js/modules/space/index.js` (TABS), `js/modules/space/learn.js` (chapter list), `docs/modules/space-propulsion.md`

**Interfaces:**
- Consumes: Task 1 `Scene`, `common.js`; Task 2 `sixFactor`, `populationSeries`, `ntrPerformance`, `CORES`, `REFERENCE`, `POWER_DENSITY`, `FISSION_ENERGY`, `reactorPower`.
- Produces: `class ReactorScene extends Scene` with `set({ k, Tc, core, perf, eps, drums })` and `onDrums(fn)` (fn receives the new drum angle, 0–180°).

- [ ] **Step 1: Scene.** `ReactorScene` draws, centred in `box()`, an axial section of a solid-core NTR: H₂ inlet → nozzle cooling jacket → beryllium reflector ring (with 12 control drums, each half poison, half reflector) → core with fuel channels → chamber → bell nozzle (exit drawn to the set `eps`) → plume. Animated: H₂ particles follow that path and change colour along the temperature ramp from inlet (cold) to `Tc`; neutron sparks flicker in the core at a rate ∝ k^(t/τ) clipped for display (dim and sparse when k < 1, dense and coral-tinted when k > 1.002); the plume length scales with `perf.ue`. Labels as data: core, reflector, control drum, moderator, nozzle. Grip: drag a drum to turn all drums together; drum angle maps to f (drums facing in = poison: f lower).
- [ ] **Step 2: Tab.** `nuclearTab` settings: `{ eps: 1.03, Lf: 0.97, p: 0.71, Lt: 0.99, f: 0.79, eta: 1.8, tau: 1e-4, drums: 90, core: 'solid', Tc: 2700, pc: 40e5, area: 100, F: 333e3, dissoc: true }` (drum angle offsets f by ±0.02 about the slider value, so k = 1 sits at 90°). Dock sections: *Neutron cycle* (six factor sliders, τ), *Core* (segmented core type, Tc, pc, ε, thrust, dissociation toggle). Main: the scene; cards: *Neutron population* (log Plot of `populationSeries` over 1 s for current k with 1.001 and 0.999 reference lines), *Energy per kilogram* (bar chart of `POWER_DENSITY`, log scale), *Fission energy* (table of `FISSION_ENERGY`, with a reactor-power calculator below it: neutron density, ⟨σ_f v⟩, core volume and fuel density → `reactorPower`), *Core types* (table from `CORES`, current row highlighted, `REFERENCE` points). Strip: k, growth in 1 s, vacuum Isp, thrust, reactor power (coral when Tc exceeds `CORES[core].Tmax`). Insights: criticality state, why H₂, what dissociation does.
- [ ] **Step 3: Concepts** chapter *Nuclear thermal*: fission and its energy; the neutron cycle and k = ε L_f p L_t f η; prompt criticality; reactor power; core types; why dissociation helps an NTR (L21 p46). Docs bullet.
- [ ] **Step 4: Verify** at `#/space?tab=nuclear`: drag the drums and see k, the core sparks and the population plot move together; set k > 1.002 and see the runaway; switch the theme; narrow the window below 900 px; Reset; copy a link and reopen it. Tests and style lint still pass.
- [ ] **Step 5:** Commit: `git commit -m "Space Propulsion: nuclear thermal view with animated reactor" -- js/modules/space docs/modules/space-propulsion.md`

---

### Task 4: EP fundamentals (solver, tests, view)

**Files:**
- Create: `js/solvers/electric.js` (started here, extended by later tasks), `js/modules/space/epTab.js`
- Modify: `tests/space.tests.js`, `index.js`, `learn.js`, docs page

**Interfaces:**
- Produces in `electric.js`: physical constants `QE = 1.6022e-19, ME = 9.1094e-31, MU = 1.6605e-27, EPS0 = 8.8542e-12, MU0 = 4e-7 * Math.PI, KB = 1.3807e-23, G0 = 9.80665`; `PROPELLANTS = { Xe: 131.29, Kr: 83.6, Ar: 39.95, H2: 2.016, He: 4.003, N2H4: 32.05, NH3: 17.03 }` (amu); `jetPower(F, ue)`; `thrustPerPower(eta, ue)` (N/W); `systemMass({ F, ue, eta, alpha, dt })` → `{ mprop, mpower, total }`; `optimumUe({ eta, alpha, dt })`; `ueFromIsp(Isp)`, `ispFromUe(ue)`; `EP_REFERENCE` (resistojet, arcjet, NSTAR, SPT-100, VX-50, launch vehicles: `{ name, F, ue, kind }`, representative).

- [ ] **Step 1: Tests:**
  - `near('L21: F/P = 0.11 N/kW at η 0.6, uₑ 11 km/s', E.thrustPerPower(0.6, 11e3) * 1e3, 0.109, 0.001)`
  - `log('optimum uₑ minimises total mass', total(optimumUe) < total(0.9·opt) && total(optimumUe) < total(1.1·opt))`
  - `rel('uₑ ↔ Isp round-trips', E.ueFromIsp(E.ispFromUe(31234)), 31234, 1e-12)`
  - `log('EP fundamentals: finite at extremes', η → 0.01, α → 1e-3, dt → 1 day)`
- [ ] **Step 2:** Run tests: new tests FAIL.
- [ ] **Step 3:** Implement the `electric.js` pieces above. Tab `epTab`, settings `{ F: 0.1, Isp: 3000, eta: 0.6, alpha: 0.02, days: 365 }`. Main picture (a chart, so an ordinary large card, not a stage scene): the jet-power contour map (log F 1e-3…1e6 N vs log u_e 1e3…1e6 m/s, lines 5 W…50 GW labelled, `EP_REFERENCE` points by kind, the design a point you drag; dragging sets F and Isp). Second card: mass vs u_e (propellant, power supply, total) with the optimum marked and draggable. Strip: jet power, input power, F/P (mN/kW), total mass, optimum Isp. Concepts chapter *EP fundamentals*: the four EP classes, jet power, electrical efficiency, power-limited thrust, system mass and the optimum exhaust speed.
- [ ] **Step 4:** Run tests: PASS. Verify dragging the point on both charts updates the other and the strip; Isp and u_e stay in step.
- [ ] **Step 5:** Commit: `git commit -m "Space Propulsion: EP fundamentals, jet power map and optimum Isp"`

---

### Task 5: Electrothermal solver

**Files:** Modify `js/solvers/electric.js`, `tests/space.tests.js`

**Interfaces:**
- Produces:
  - `idealUe({ cp, Tc })` = √(2 c_p T_c) and `idealUeGamma({ gamma, MW, Tc })` = √(2γ/(γ−1)·R̃T_c/MW).
  - `efficiency({ etaF, etaN, etaH })` → η product.
  - `hydrogenMix({ a2, a1, a2p, a1p })` → `{ alphaE, alphaP, atomCheck }` (charge neutrality α_e = α₂⁺ + α₁⁺, α_p = 1 + ½α₁ + α₂⁺ + 3/2 α₁⁺, atom conservation sum).
  - `hydrogenUe({ T, dissoc, xi })` → `{ hc, he, ue }` per L22 p19–20 (h_c = N₀[α₂·9/2 kT + α₁·5/2 kT + ½α₁E_d], h_e = ½ξα₁N₀E_d, E_d = 4.48 eV, N₀ = 1/m_H₂).
  - `frozenEfficiencyCurve({ p, Isps })` → worst-case η̂_f(Isp) using `h2Dissociation` from `nuclear.js` (equilibrium α at the chamber T that gives that Isp, ξ = 1).
  - `hydrazine(x, { eps = 50 })` → `{ T, MW, gamma, Isp, cstar }`: adiabatic T from the L22 p26 curve fits solved by bisection; MW from the product mix; γ from the mix; vacuum Isp at area ratio ε.
  - `resistojetIsp({ etaHx, P0, F })` = 2η_hx P₀/(g₀F).
  - `richardson({ T, phi, Ar = 60e4 })` A/m² with Schottky `phiEff({ phiW, E })`.
  - `DISCHARGE_REGIONS` (O–A … G–H labels for the V–I sketch); `ET_REFERENCE` (MR-501B, MR-5510, VX-50).

- [ ] **Step 1: Tests:**
  - `rel('L21: H₂ at 3000 K, cp 2e4 → uₑ ≈ 11 km/s', E.idealUe({ cp: 2e4, Tc: 3000 }), 10954, 0.01)`
  - `rel('L22: 60 % dissociated H₂, ξ = 0 → 1.95e4 m/s', E.hydrogenUe({ T: 3000, dissoc: 0.6, xi: 0 }).ue, 1.95e4, 0.02)`
  - `rel('L22: … ξ = 1 → 1.10e4 m/s', …xi: 1…, 1.10e4, 0.02)`
  - `near('L22: worked species fractions conserve atoms', E.hydrogenMix({ a2: 0.3, a1: 0.4, a2p: 0.3, a1p: 0.4 }).atomCheck, 1, 1e-12)`
  - for each row of L22 p27/p28 (x = 0, .2, .4, .6, .8, 1 → T 1659, 1502, 1343, 1182, 1023, 863 K; Isp 229.4, 226.9, 225.4, 223.6, 220.9, 216.7 s): `near('L22: hydrazine x = …, T', …, ±5 K)` and `near('… Isp', …, ±1.5 s)`
  - `log('hydrazine c* peaks near x ≈ 0.3', argmax in [0.2, 0.4])`
  - `log('η̂_f falls with Isp and rises with pressure', …)`
  - `log('electrothermal: finite at extremes', T 300…5000 K, x 0…1, P0 → 0)`
- [ ] **Step 2:** Run: FAIL. **Step 3:** Implement. **Step 4:** Run: PASS.
- [ ] **Step 5:** Commit: `git commit -m "Space Propulsion: electrothermal solver with lecture 21–22 checks"`

---

### Task 6: Electrothermal view

**Files:** Create `js/modules/space/thermalTab.js`, `js/modules/space/arcjetScene.js`; modify `index.js`, `learn.js`, docs page

**Interfaces:**
- Consumes: Task 5 functions; Task 4 `thrustPerPower`, `PROPELLANTS`.
- Produces: `class ArcjetScene extends Scene` with `set({ type: 'resistojet'|'arcjet'|'rf', Tc, ue, P, budget: { elec, heatLoss, frozen, nozzle, jet } })`.

- [ ] **Step 1: Scene.** Cut-away centred in `box()`. Resistojet: catalyst bed, coiled heater glowing by temperature ramp, gas particles warming along the channel into a small nozzle. Arcjet: rod cathode on axis, constrictor, anode-nozzle; a flickering arc column (brightness ∝ P, width narrowed by the constrictor) heating gas particles that leave faster (speed ∝ `ue`). RF/helicon: coil around a tube, gas glowing. Beside the device (inside the box, never under the dock): the energy-budget bar, electrical power splitting into heating losses, frozen-flow, nozzle losses and jet power, animated when inputs change. Grip: drag the arc column/heater up-down for power.
- [ ] **Step 2: Tab.** Settings `{ type: 'arcjet', prop: 'N2H4', Tc: 3000, pc: 1e5, P: 2000, etaH: 0.85, etaN: 0.9, xi: 1, x: 0.4, mode: 'perf', T: 3000, dissoc: 0.6, a2: 0.3, a1: 0.4, a2p: 0.3, a1p: 0.4 }`. Segmented sub-modes as in the spec (Performance, High-temperature hydrogen, Hydrazine, Arcs); the scene stays on the stage in every sub-mode, the cards below change: Performance (u_e/Isp, efficiency breakdown table, resistojet Isp formula with values); Hydrogen (species-fraction inputs, α_e/α_p readout, frozen vs equilibrium u_e bars, η̂_f vs Isp at 0.1, 1, 10 atm); Hydrazine (T, MW, Isp and c* against x with the current x marked; the lecture table beside it); Arcs (V–I sketch with `DISCHARGE_REGIONS` labelled, Richardson–Dushman curve, sausage and kink sketches). Strip per the spec. `ET_REFERENCE` as presets labelled with their quoted figures. Inputs carry ⓘ tips (e.g. why hydrazine, what ξ means).
- [ ] **Step 3: Concepts** *Electrothermal*: heating methods; frozen flow and the energy investment; η = η_f η_n η_h; high-temperature enthalpy (Jahn 6-15); hydrazine decomposition and why x → 0 for monoprop but 0.3–0.5 for arcjets; arcs, thermionic emission and stability. Docs bullet.
- [ ] **Step 4: Verify** each type draws and animates; raising ξ visibly grows the frozen-flow slice and shortens the jet; sub-modes keep their inputs through a share link.
- [ ] **Step 5:** Commit: `git commit -m "Space Propulsion: electrothermal view with resistojet and arcjet cut-aways"`

---

### Task 7: Charged particles (solver, tests, view)

**Files:** Modify `electric.js`, `tests/space.tests.js`; create `js/modules/space/particlesTab.js`, `js/modules/space/fieldScene.js`

**Interfaces:**
- Produces in `electric.js`: `species(id | { A, Z })` → `{ m, q, label }` (`e`, `H+`, `Xe+`, `Kr+`, `Ar+`); `exitSpeed({ q, m, dphi })`; `cyclotron({ q, m, B })` → Ω; `larmor({ u, q, m, B })`; `exbDrift({ E, B })`; `pushParticle(st, { q, m, E: [x,y], B, dt })` (Boris integrator, z-directed B, returns new state `{ x, y, vx, vy }`); `meanFreePath({ n, Q })`; `collisionFreq({ n, Q, v })`; `thermalSpeed({ T, m })` = √(8kT/πm); `bohrLevel(n)` (J); `photon({ n1, n2 })` → `{ E, lambda }`.
- Produces: `class FieldScene extends Scene` with `set({ E, B, sp, u0, pair })` and two live swarms (electron and the chosen ion) integrated with `pushParticle` at a display time scale chosen per species so both are visible; drift arrow; Larmor circle overlay.

- [ ] **Step 1: Tests:**
  - `rel('Xe at 3 eV: electron mean speed √(8kT/πm)', E.thermalSpeed({ T: 3 * QE / KB, m: ME }), 1.1592e6, 1e-3)` and Xe⁺ `2369.5`
  - `rel('Bohr: Lyman-α 121.6 nm', E.photon({ n1: 2, n2: 1 }).lambda, 121.6e-9, 2e-3)`
  - `rel('Larmor radius = u/Ω', …)`; `log('Boris pusher conserves speed with E = 0 over 10⁴ steps', |Δv|/v < 1e-10)`; `rel('E×B drift recovered by the pusher', mean drift over 20 gyrations, E/B, 1e-3)`
  - `log('particles: finite at extremes', B → 0, E → 0)`
- [ ] **Step 2:** FAIL. **Step 3:** Implement solver, then the view: settings `{ sp: 'Xe+', E: 200, B: 0.02, u0: 1e4, n: 1e19, Q: 1e-19, T: 3, mode: 'fields' }`. Sub-modes: *Fields* (the sandbox scene on the stage, both swarms side by side under the same fields, the 1823× mass ratio called out); *Collisions & atoms* (attenuation strip Γ/Γ₀, cross-section → mean free path, Bohr level ladder with a chosen transition and its photon). The lecture's 750 / 1.5 km/s shown as a note beside the thermal-speed readout, explaining it matches √(kT/m) (design call 2). Grips: drag the field arrow to set E, the B symbol to set B. Concepts chapter *Charged particles*. **Step 4:** PASS and verify electrons are trapped while ions are not at Hall-like fields (E 2e4 V/m, B 0.02 T).
- [ ] **Step 5:** Commit: `git commit -m "Space Propulsion: charged-particle sandbox, collisions and atoms"`

---

### Task 8: Ion engine solver

**Files:** Modify `electric.js`, `tests/space.tests.js`

**Interfaces:**
- Produces: `childLangmuir({ M, dphi, xa })` → j_max; `clPotential({ dphi, xa, x })` → ϕ(x) (x^(4/3) profile); `ionEngine({ prop, Vb, Va, xa, D, F, mdot, Jd, Vd, Jn, Vn, Pmisc })` → `{ ui, Isp, mdotIon, Jb, Pj, Fmax, thrustDensity, thrustDensityMax, Amin, R, perveance, perveanceScl, etaU, etaEl, eta, limited }` where `limited` is true when F exceeds the space-charge limit for the beam area. `ION_REFERENCE` (NSTAR, Dawn, Hayabusa, Artemis; representative).

- [ ] **Step 1: Tests** (L23 quiz: Kr 83.6 amu, Δϕ 4000 V, x_a 2 mm, F 1 N):
  - `rel('L23 quiz: ion velocity', r.ui, 96090.6, 1e-4)`; `rel('… beam current', r.Jb, 12.0113, 1e-4)`; `rel('… jet power', r.Pj, 48045.3, 1e-4)`; `rel('… minimum beam area', r.Amin, 0.031765, 1e-4)`
  - `rel('thrust density limit = (8ε₀/9)(Δϕ/xₐ)²', …)`; `rel('F ≤ (2πε₀/9)R²Δϕ² matches area form', …)`; `near('Child–Langmuir ϕ(xₐ) = 0', E.clPotential({ dphi: 1000, xa: 1e-3, x: 1e-3 }), 0, 1e-9)`
  - `log('limited flag set when F > Fmax', …)`; `log('ion engine: finite at extremes', xa → 0.2 mm, Vb → 100 V, F → 0)`
- [ ] **Step 2:** FAIL. **Step 3:** Implement. **Step 4:** PASS.
- [ ] **Step 5:** Commit: `git commit -m "Space Propulsion: ion engine solver with the lecture 23 quiz"`

---

### Task 9: Ion engine view

**Files:** Create `js/modules/space/ionTab.js`, `js/modules/space/ionScene.js`; modify `index.js`, `learn.js`, docs page

**Interfaces:**
- Consumes: Task 8 `ionEngine`, `clPotential`; Task 7 `pushParticle` for electrons in the chamber.
- Produces: `class IonScene extends Scene` with `set({ r, Vb, Va, xa, limited })` and `onGap(fn)`.

- [ ] **Step 1: Scene.** Half-section: hollow discharge cathode on axis, ring magnets, anode wall, screen and accel grids (apertures drawn), neutralizer cathode outside. Electrons spiral in the chamber (E×B, a handful of particles), occasionally ionizing a neutral (flash, ion appears); ions drift to the screen grid and are pulled through the apertures, coloured on the speed ramp by local ϕ from `clPotential`; the neutralizer emits electrons that join the beam. Beam density ∝ J_b; ion exit speed ∝ u_i. When `limited`, ions bunch at the screen grid and the beam thins (space charge choking) with a coral label. Grip: drag the accel grid to change x_a.
- [ ] **Step 2: Tab.** Settings `{ prop: 'Xe', Vb: 1100, Va: 180, xa: 0.6e-3, D: 0.28, F: 0.092, etaU: 0.9, Jd: 10, Vd: 25, Jn: 1.8, Vn: 15, Pmisc: 50 }` plus preset buttons for the quiz (Kr 4000 V 2 mm 1 N) and `ION_REFERENCE`. Cards: the Child–Langmuir potential across the gap with the space-charge-limited and vacuum (linear) profiles; current density against the limit; efficiency breakdown table (η_u, η_el, power items). Strip: Isp, beam current, thrust, thrust density vs limit (coral when limited), efficiency. Concepts *Ion engines*: electrostatic acceleration, beam power, Child–Langmuir derived step by step, space-charge limits, aspect ratio and perveance, efficiency, pros and cons.
- [ ] **Step 3:** Verify: dragging the grid gap below the limit for the thrust set chokes the beam in the scene and turns the readout coral; the quiz preset reproduces the four quiz values on screen.
- [ ] **Step 4:** Tests and lint pass.
- [ ] **Step 5:** Commit: `git commit -m "Space Propulsion: ion engine view with grids and a choking beam"`

---

### Task 10: Hall thrusters (solver, tests, view)

**Files:** Modify `electric.js`, `tests/space.tests.js`; create `js/modules/space/hallTab.js`, `js/modules/space/hallScene.js`

**Interfaces:**
- Produces: `hall({ prop, Vd, Jd, phiC, i, Z = 1 })` → `{ phiA, ui, Isp, F, Pj, P, eta, FP }` with φ_a = V_d − |φ_c|; `richardsonCathode({ material: 'LaB6'|'BaOW', T, lambdaR = 0.5 })` → j_e using φ_eff = φ₀ + αT (LaB₆ 2.66 eV, 1.23e-4 eV/K; BaO-W 1.67 eV, 2.82e-4 eV/K; A₀ = 120 A/cm²K²); `HALL_REFERENCE` (SPT-100, NASA-173Mv1, NASA-457, X2, X3; representative, with `channels`).
- Produces: `class HallScene extends Scene` with `set({ r, B, channels, divergence })` and `onVoltage(fn)`.

- [ ] **Step 1: Tests:** `rel('Hall: η = (1−i)(1−|φc|/Vd)', …)`; `rel('Hall: Pj = (1−i) Jd φa equals ½ F uᵢ', …, 1e-9)`; `log('LaB₆ emits less than BaO-W at 1500 K but survives hotter', …)` using the material constants; `log('hall: finite at extremes', i → 1, Vd → |φc|)`.
- [ ] **Step 2:** FAIL. **Step 3:** Solver, then scene: annular channel in section (both walls, anode at the back with gas feed, magnet poles, radial B lines), cathode outside; electrons drift azimuthally (shown as a glowing ring in a small end-on inset and as dots crossing the section plane), ions born in the ionization zone accelerate axially, beam leaves in a divergence cone (half-angle 40–80° shaded); nested channels drawn concentric when `channels > 1`. Grip: drag the anode (discharge voltage). Tab settings `{ prop: 'Xe', Vd: 300, Jd: 4.5, phiC: 15, i: 0.2, Z: 1, B: 0.02, channels: 1, cathode: 'LaB6', Tk: 1700 }`; cards: hollow-cathode schematic with parts labelled and emission vs temperature for both inserts; performance vs V_d. Strip: Isp, thrust, jet power, efficiency, F/P. Concepts *Hall thrusters*: Lorentz force, Larmor motion, E×B drift, the Hall current and quasi-neutrality, performance, single vs nested channels, hollow cathodes and thermionic emission.
- [ ] **Step 4:** PASS; verify raising V_d speeds the ions and changes Isp; i → 1 empties the beam.
- [ ] **Step 5:** Commit: `git commit -m "Space Propulsion: Hall thruster view with the Hall current and hollow cathode"`

---

### Task 11: Electromagnetic (solver, tests, view)

**Files:** Modify `electric.js`, `tests/space.tests.js`; create `js/modules/space/emTab.js`, `js/modules/space/mpdScene.js`

**Interfaces:**
- Produces: `railgun({ L, J, B })` → F; `maecker({ J, ra, rc })` → `{ blowCyl, blowCone, pump, F }`; `lfa({ J, ra, rc, mdot, V })` → `{ F, ue, Isp, Pj, P: V·J, FP }` (V is the user's arc voltage, design call 4); `ppt({ Ibit, rate })` → `{ Fmean }`.
- Produces: `class MpdScene extends Scene` with `set({ device: 'lfa'|'railgun'|'ppt', r, J })` and `onCurrent(fn)`.

- [ ] **Step 1: Tests:** `rel('Maecker parts sum to the total', p.blowCyl + p.blowCone + p.pump, p.F, 1e-12)`; `rel('Maecker: F ∝ J²', F(2J)/F(J), 4, 1e-12)`; `rel('Maecker pumping part = μJ²/8π', …)`; `rel('railgun F = LJB', …)`; `log('electromagnetic: finite at extremes', mdot → 0 gives ue "—" not Infinity)`.
- [ ] **Step 2:** FAIL. **Step 3:** Solver, then scene: coaxial LFA in section, conical-tip cathode on axis, anode cylinder; radial current lines (density ∝ J), azimuthal B shown as ⊙/⊗ marks, J×B arrows growing with J, plasma particles blown downstream and pumped toward the axis, the parabolic pressure profile drawn on the cathode face; railgun and PPT as alternate sketches (rails, armature/arc, J×B arrow; PPT Teflon bar ablating per pulse at the set rate). Grip: drag the current lead (J). Tab settings `{ device: 'lfa', J: 20e3, ra: 0.05, rc: 0.01, mdot: 6e-3, V: 150, L: 0.1, B: 1, Ibit: 1e-3, rate: 1 }`; cards: stacked bar of the three Maecker parts; the electrostatic vs electromagnetic contrast table updating with the current values. Strip: thrust, u_e, Isp, power, F/P. Concepts *Electromagnetic*: Ampère's law, j×B, railguns, PPTs, the Maecker derivation, what sets thrust and exhaust speed.
- [ ] **Step 4:** PASS; verify thrust grows as J² on the bar and arrows.
- [ ] **Step 5:** Commit: `git commit -m "Space Propulsion: electromagnetic thrusters with the Maecker split"`

---

### Task 12: Beamed & sails (solver, tests, view)

**Files:** Create `js/solvers/beamed.js`, `js/modules/space/beamedTab.js`, `js/modules/space/beamScene.js`; modify `tests/space.tests.js`, `index.js`, `learn.js`, docs page

**Interfaces:**
- Produces in `beamed.js`: `C = 2.99792458e8`; `rayleigh({ w0, lambda })`; `spot({ w0, lambda, z })`; `intensity({ P0, w0, lambda, r, z })`; `halfAngle({ w0, lambda })`; `receivedFraction({ w0, lambda, z, R })` → `{ Kp, frac }`; `photonCm(reflect)` (1/c absorber … 2/c mirror, linear in reflectivity); `sail({ A, reflect, au, sigma })` → `{ F, a }` with I_s = 1366/au²; `magsail({ B, R, ion: 'H+', u: 4e5 })` → `{ rL, reflects: rL < R / 10 }`; `laserIsp({ T, M })`; `SAIL_REFERENCE` (IKAROS, NanoSail-D2, LightSail-2) and Apollo Lightcraft (150 kW).
- Produces: `class BeamScene extends Scene` with `set({ mode: 'beam'|'sail'|'magsail', … })`.

- [ ] **Step 1: Tests:** `rel('L26: mirror sail Cm = 6.67 nN/W', B.photonCm(1), 6.6713e-9, 1e-4)`; `rel('L26: 9.11 µN/m² at 1 AU', B.sail({ A: 1, reflect: 1, au: 1, sigma: 1 }).F, 9.113e-6, 1e-3)`; `rel('spot at z₀ is √2 w₀', …)`; `log('received fraction → 1 as Kp → 0 and → 0 as Kp → ∞', …)`; `log('beamed: finite at extremes', z → 0, R → 0)`.
- [ ] **Step 2:** FAIL. **Step 3:** Solver, then scene: Beam mode draws the source aperture, the Gaussian envelope (1/e²) from the waist, z₀ marked, photons/pulses travelling to a receiver disk whose captured share is lit, a cross-section intensity profile; Sail mode draws the sail at its angle to the Sun with incoming and reflected photon arrows and the thrust vector; MagSail mode draws the superconducting loop and solar-wind ions turning back on Larmor semicircles when they reflect (passing through when not). Grips: the waist (w₀), the receiver (z), the sail angle. Tab settings `{ mode: 'beam', P0: 1e6, lambda: 1.06e-6, w0: 1, z: 1e6, R: 5, A: 196, reflect: 0.9, au: 1, sigma: 0.016, B: 1e-5, Rloop: 50e3, Cm: 100, T: 2e4, M: 0.028 }`; cards: power fraction vs range; laser-launch C_m vs Isp reference; sail acceleration vs distance from the Sun. Strip: spot size at receiver, power fraction, sail thrust, sail acceleration, Rayleigh range. Concepts *Beamed & sails*: Gaussian beams, received power, beamed energy for launch and in space, photon momentum, sails, MagSail and M2P2.
- [ ] **Step 4:** PASS; verify the three modes draw, the grips work, and the MagSail flips between reflecting and passing as B or R changes.
- [ ] **Step 5:** Commit: `git commit -m "Space Propulsion: beamed energy, solar sails and MagSail"`

---

### Task 13: Atlas docs, inventory and full checks

**Files:** Modify `README.md`, `docs/validation.md`, `docs/development.md`, `docs/modules/space-propulsion.md`, `tests/inventory/baseline.json`

- [ ] **Step 1:** README: Modules table row after Rocket Engines linking `docs/modules/space-propulsion.md`; fix any "seventeen". `docs/validation.md`: add `?only=space` to the list and a paragraph naming every lecture check. `docs/development.md`: code-layout lines for `js/modules/space/`, `js/solvers/nuclear.js`, `electric.js`, `beamed.js`; add Space Propulsion's scenes and grips to the "Scenes that opt in" and "Grips and handles" lists. Finish the module page.
- [ ] **Step 2:** Run the full test suite (`/tests/`): no FAIL. Run `python3 tests/style_lint.py`: pass.
- [ ] **Step 3:** Run the inventory (`/tests/inventory.html?run`): no missing items for existing tools; save the baseline for the `space` tool only and commit it.
- [ ] **Step 4:** Walk every view once at desktop width and at 768 px in both themes, with reduced motion on once: every scene centred, nothing under the dock, all eight views and Concepts reachable from ⌘K. For every view, change one setting, copy the link, open it in a new tab (setting kept), then Reset (defaults back).
- [ ] **Step 5:** Commit: `git commit -m "Space Propulsion: docs, validation notes and inventory baseline"`

---

### Task 14: The Pteronautics site

**Files (in `~/Documents/Pteronautics/Site`, its own repository):** Modify `js/site.js`, `js/previews.js`, `index.html`, possibly `css/previews.css`

- [ ] **Step 1:** In that repository `git switch -c feat/space-propulsion`.
- [ ] **Step 2:** `js/site.js` `ATLAS_TOOLS`, Propulsion, after `rocket`: `['space', 'Space Propulsion', 'Nuclear thermal rockets, ion and Hall thrusters, arcjets and sails, each engine shown working.']`. Check the card links resolve to `../pteronautics-atlas/#/space` the way the other cards build theirs.
- [ ] **Step 3:** `js/previews.js`: `function space()` drawing an ion thruster in section (chamber outline with `pv-wall`/`pv-fill`, two grids as short dashed lines, a beam of streaming dots/lines with the `flow` class fanning slightly to the right, a small neutralizer); register `space` in `PREVIEWS`. Any new class goes in `css/previews.css` using tokens only.
- [ ] **Step 4:** `index.html`: "Seventeen interactive tools" → "Eighteen interactive tools"; the hero counter's initial `17` → `18`. Serve the three repositories side by side (Site README "Run it locally") and check: the counter reads 18, the heading reads Eighteen, the new card shows its animated preview and opens Space Propulsion.
- [ ] **Step 5:** Commit in the Site repository: `git commit -m "List Atlas's Space Propulsion tool"`. Do not push either repository.
