# Space Propulsion module: design

Date: 2026-12-17 · Branch: `feat/space-propulsion`

## Intent

Atlas covers the first two thirds of Aero 335 (cycles, combustion, jets, inlets, turbomachinery, chemical rockets).
The course's last third, nuclear thermal rockets, electric propulsion and beamed propulsion (lectures 21–26,
AE335F26), has no home. This module gives it one, so that everything the course teaches can be seen and computed
in Atlas, the same way the rest of the course already can.

Source material: `~/Documents/School/Aero 335/Lectures/Lectures_export/lecture21…26_AE335F26.pdf`. The lectures are
the scope: what they cover is in, what they don't is out.

## Goals

- An 18th tool, **Space Propulsion**, in the Propulsion group, listed after Rocket Engines.
- Eight working views plus Concepts, one per lecture topic (below). Each view has a live picture, inputs and a
  readout strip, like every other tool.
- Every formula and worked example in lectures 21–26 that produces a number can be reproduced in the module, and
  the validation suite checks those numbers against the lecture values.
- Meets the course outcomes for this part: "calculate the specific impulse and thrust of a nuclear thermal rocket
  engine; calculate the specific impulse, thrust, maximum thrust density, and thrust efficiency of electric
  propulsion engines."

## Non-goals

- Low-thrust trajectories, spiral transfers, and chemical vs nuclear vs electric mission trades (considered and
  dropped: not in the course).
- Changes to Orbital Mechanics (its Δv budget keeps its 465 s Isp cap and its note about electric propulsion).
- Reactor neutronics beyond the lecture's six-factor model (no diffusion theory, no criticality geometry solver).
- PIC, hybrid or fluid plasma simulation; the thruster pictures are illustrative, driven by the lecture's 1-D models.
- New Formula Library entries, a new stop in Atlas Home's scroll-driven flight, "Open in another module" links.
  Possible later, not now. (Home's tool list and discipline line do update: see "Atlas Home and the main site".)

## Anti-goals (would make it a failure even if it works)

- Numbers that disagree with the lecture's worked examples.
- A text-and-tiles page without a picture to attach each idea to; Atlas's promise is "a live visual for every result".
- Breaking the flight-deck rules: raw hex or px font sizes (the style lint ratchet), controls outside the kit,
  keyboard-only actions, concept cards mixed into working views.

## Constraints

- Plain ES modules, no build step, no dependencies (`docs/development.md`).
- Physics in DOM-free solvers under `js/solvers/`, UI in `js/modules/space/`, built on `toolShell` (`js/lib/deck.js`)
  and the control kit (`js/lib/kit.js`), following `js/modules/rocket/` as the template.
- Saving/sharing via `session()` and `keep()`; every view's state round-trips through a share link.
- New files have zero raw colours/px font sizes (`tests/style_lint.py`).
- The capability inventory (`tests/inventory.html`) must still pass for all existing tools; the new tool's items are
  added to the baseline.

## Visual design: the engines are the point

Atlas's promise is a live picture for every result, so each view leads with **the engine working**, not with a chart.
The reference for the language is Airfoil Lab and the rocket/jet cut-aways in Atlas itself, written down in
`docs/development.md` ("Control kit and tokens") and in the flight-deck proposal (`../Design/atlas-flight-deck.html`).

- **A working machine on the full-screen stage.** Every view whose subject is a device (nuclear thermal, electrothermal,
  ion, Hall, electromagnetic, beamed) opens on an animated cut-away of that device, edge to edge under the top bar: it
  opts into the stage (`el.dataset.fill`, `el.__setInsets`) and keeps itself centred in what the dock, layers and strip
  leave clear. Charts and diagrams are ordinary cards below or in other sub-modes, as in Rocket Engines.
- **Show the mechanism, moving.** You should be able to watch *how* each engine makes thrust: hydrogen flowing through
  the reflector and core channels and heating as it goes, the control drums turning and the neutron population
  responding; the arc column constricting and the gas glowing in the arcjet; electrons spiralling in the discharge
  chamber, ions being pulled through the grid apertures and the neutralizer closing the circuit; the Hall current
  circulating in the channel while ions leave axially; J×B arrows pushing the plasma out of the coaxial MPD gun; the
  beam spreading to a receiver, photons bouncing off a sail. Particles and flow are driven by the view's solved state
  (speeds, densities, currents scale with the inputs), not a canned loop.
- **Everything responds to the inputs.** Turning up beam voltage visibly speeds the ions; narrowing the grid gap past
  the space-charge limit shows the beam choke; raising frozen-flow losses shrinks the jet in the energy bar; a k above 1
  makes the core run hot. The readout strip and the picture always tell the same story.
- **One grip per device.** The main quantity is also a handle on the picture (its slider stays in the dock): the
  control drums (k), the accel grid (gap), the Hall channel's magnet (B) or discharge voltage, the MPD current, the
  beam waist or the sail's angle to the Sun. The nuclear thermal engine also gets Rocket Engines' sky strip if its
  nozzle is shown at altitude.
- **Atlas's language, exactly.** Glass dock, layers panel and readout strip with **All numbers**; a Layers toggle for
  each overlay (field lines, particle paths, labels, potential, temperature); colours only from `css/tokens.css`,
  physics meaning fixed: the temperature ramp for hot gas and the core, the speed ramp for ion and exhaust velocity,
  accent for state, coral only for the one value out of range (fuel over its melting margin, beam past the
  space-charge limit). Labels on the picture name the parts (core, reflector, drum, screen grid, accel grid, cathode,
  anode, channel, keeper, sail) as data that moves with them. Light and dark both designed.
- **Calm motion.** Motion explains something or it is not there; reduced motion holds the scene still and redraws only
  on input; scenes stop off screen (IntersectionObserver), as Home's scenes do.

## Approaches considered

1. **One new module built like Rocket Engines (chosen).** `toolShell`, one tab file per view, shared physics in new
   DOM-free solvers. Fits every existing convention (saving, search, Report, Concepts, inventory) at no extra cost.
2. **Tabs inside Rocket Engines.** Reuses the nozzle code most directly, but Rocket Engines would grow to 15 views
   and mix launch and in-space propulsion. A separate module was chosen instead.
3. **Two modules (Nuclear, Electric).** Splits one course unit in two and leaves beamed propulsion homeless.

## The module

`id: 'space'`, title **Space Propulsion**, sub "Nuclear thermal, electric and beamed propulsion: from the fission
chain and the arc to the ion grid, the Hall channel and the sail". Icon: a new generic `atom` icon, or the closest
existing one (builder's call).

Views, in this order. Each lists the inputs, the picture, the strip readouts, and the lecture examples it must
reproduce (these become tests).

### 1. Nuclear thermal (L21)

- **Inputs:** six-factor neutron cycle ε, L_f, p, L_t, f, η (defaults: the lecture's typical thermal reactor
  1.03, 0.97, 0.71, 0.99, 0.79, 1.8); generation time τ (10⁻⁴ s); core type (solid, particle-bed, liquid, gas);
  propellant H₂ chamber temperature T_c and pressure; expansion ratio; thrust or reactor power.
- **Picture:** reactor cut-away (core, moderator, beryllium reflector, rotating control drums, H₂ path from nozzle
  jacket through reflector and core to the nozzle), coloured by temperature. The control drums are the grip: turning
  them changes k (via f or L). A second card plots neutron population n/n₀ = k^m against time, log scale, so
  k = 1.001 visibly runs away and 0.999 dies.
- **Also on the view:** the power-density comparison (storable 6.23×10⁶, LOX/LH₂ 1.35×10⁷, fission 8.2×10¹³ J/kg), the
  200 MeV fission energy breakdown (190 MeV usable, 3.04×10⁻¹¹ J), reactor power R_f = n⟨σ_f v⟩N_T w, and the four
  core classes with their Isp and F/W ranges.
- **Engine performance:** u_e = √(2γ/(γ−1)·R̃T_c/MW) for H₂, with equilibrium dissociation lowering MW at high
  T_c (the lecture's point that dissociation helps NTRs). Nozzle and thrust reuse `js/solvers/rocket.js` /
  `thermo.js` where they apply.
- **Strip:** k, power-growth over 1 s, vacuum Isp, thrust, reactor power.
- **Examples:** NERVA (867 kN, 825 s), Timberwind (655 kN, 1000 s), particle bed (>1000 s), liquid core (1300 s),
  gas core (>2300 s). **Tests:** k = 1.00 for the typical reactor; 1.001¹⁰⁰⁰⁰ ≈ 21 916; 0.999¹⁰⁰⁰⁰ ≈ 4.517×10⁻⁵;
  190 MeV ↔ 3.04×10⁻¹¹ J.

### 2. EP fundamentals (L21)

- **Inputs:** thrust, exhaust speed (or Isp), efficiency η, inverse specific power α (kg/W), mission burn time Δt.
- **Picture:** the jet-power contour map, thrust (10⁻³–10⁶ N) against exhaust speed (10³–10⁶ m/s) with lines from
  5 W to 50 GW, real EP devices and launch vehicles placed on it, the current design a draggable point. Second card:
  propellant mass, power-supply mass and their sum against u_e, the minimum marked and draggable.
- **Equations:** P_j = ½ṁu_e² = ½Fu_e; η = P_j/P; F/P = 2η/u_e; Δm = FΔt/u_e; m_p = αP = αFu_e/(2η);
  (u_e)_opt = √(2ηΔt/α).
- **Strip:** jet power, input power, F/P (N/kW), total mass, optimum Isp.
- **Tests:** u_e,opt formula against a numerical minimum; the lecture's F/P = 0.11 N/kWe at η = 0.6, u_e = 11 km/s.

### 3. Electrothermal (L21–22)

- **Inputs:** thruster type (resistojet, arcjet, high-frequency), propellant (H₂, N₂H₄, NH₃, He), chamber
  temperature, pressure, electrical power, η_h, η_n, recombination fraction ξ (0 equilibrium … 1 frozen); for
  hydrazine, ammonia dissociation fraction x.
- **Picture:** thruster cut-away (catalyst bed and heater for the resistojet; cathode, constrictor, arc column and
  anode nozzle for the arcjet), coloured by temperature, with an energy-budget bar alongside: electrical power →
  heating losses → frozen-flow (dissociation/ionization) → nozzle losses → jet power, so η = η_f·η_n·η_h is
  something you see.
- **Sub-modes (segmented):** *Performance* (ideal u_e from T_c, efficiency breakdown, Isp = 2η_hx P₀/(g₀F) for the
  resistojet); *High-temperature hydrogen* (species fractions α₂, α₁, α₂⁺, α₁⁺, α_e, indicated factor α_p, enthalpy
  terms, frozen vs equilibrium exhaust speed, worst-case η̂_f against Isp at several pressures); *Hydrazine* (adiabatic
  decomposition temperature, MW, γ, Isp and c* against x from the lecture's curve fits); *Arcs* (the discharge V–I
  curve with its regions O–H labelled, Richardson–Dushman emission with Schottky lowering, sausage/kink sketches).
- **Strip:** u_e / Isp, thrust, F/P, overall η, frozen-flow η_f.
- **Examples:** MR-501B resistojet (500 W, ≤360 mN, 303 s), MR-5510 arcjet (2 kW, ≤260 mN, ≥600 s), VASIMR VX-50
  (50 kW, ≈0.5 N, 4 000–10 000 s).
- **Tests:** H₂ at 3000 K ideal → u_e ≈ 11 km/s, Isp ≈ 1100 s; H₂ at 0.01 atm, 3000 K, 60 % dissociated →
  u_e = 1.95×10⁴ m/s (ξ = 0) and 1.10×10⁴ m/s (ξ = 1); hydrazine T(x) table (x = 0 → 1659 K … x = 1 → 863 K) and the Isp
  column (229.4 … 216.7 s) within table rounding; the worked species-fraction example (α = 0.3/0.4/0.3/0.4 sums to 1).

### 4. Charged particles (L23–24)

- **Inputs:** species (e⁻, H⁺, Xe⁺, Kr⁺, Ar⁺, custom A and Z), E field, B field, initial speed; for collisions,
  target density, cross-section, temperature.
- **Picture:** a 2-D particle sandbox: a particle (or swarm) accelerating through a potential drop, gyrating at
  the Larmor radius, and drifting at E×B/B², with the electron and ion side by side at the same fields so the
  1823× mass ratio is visible (electrons trapped, ions not: the basis of the Hall thruster). Second card: Bohr energy
  levels with an excitation/ionization transition you pick, and a mean-free-path attenuation strip Γ = Γ₀e^(−x/λ).
- **Equations:** u = √(2qΔϕ/m); Ω_c = |q|B/m; r_L = u/Ω_c; u_gc = E×B/B²; λ = 1/(nQ); ν = nQv̄; v_th = √(8kT/πm);
  E_n = −R∞hc/n².
- **Strip:** exit speed, cyclotron frequency, Larmor radius, drift speed, mean free path.
- **Tests:** Xe at 3 eV: v̄_e ≈ 750 km/s, v̄_i ≈ 1.5 km/s; hydrogen Lyman-α from E_n; r_L and Ω_c against hand values.

### 5. Ion engines (L23)

- **Inputs:** propellant (Xe, Kr, Ar, custom), beam voltage V_b, accel voltage V_a, grid gap x_a, beam diameter (or
  aspect ratio), discharge V_d·J_d, neutralizer power, misc. losses, propellant utilization or total ṁ, thrust target.
- **Picture:** half-section of the engine (discharge cathode, magnetic rings, anode, screen and accel grids,
  neutralizer) with ions streaming through the grid gap; a card with the Child–Langmuir potential ϕ(x) across the gap
  (the x^(4/3) shape), and current density against the space-charge limit. Dragging the accel grid changes x_a.
- **Equations:** j_max = (4ε₀/9)√(2q/M)·Δϕ^(3/2)/x_a²; F/A_B ≤ (8ε₀/9)(Δϕ/x_a)²; P_j ≤ (4ε₀A_B/9)√(2q/M)Δϕ^(5/2)/x_a²;
  R = D_B/x_a; F ≤ (2πε₀/9)R²Δϕ²; perveance P = J_B/Δϕ^(3/2), P_scl = (πε₀/9)√(2q/M)R²; η = η_u·η_el.
- **Strip:** ion speed / Isp, beam current, thrust, thrust density vs limit, efficiency.
- **Examples:** NSTAR (DS-1), Dawn, Hayabusa, Artemis (representative values, labelled as such).
- **Tests:** the lecture quiz: Kr (83.6 amu), Δϕ = 4000 V, x_a = 2 mm, F = 1 N → ion velocity, beam current, jet power,
  minimum beam area (hand-computed reference values in the test).

### 6. Hall thrusters (L24)

- **Inputs:** propellant, discharge voltage V_d, discharge current J_d, cathode potential |ϕ_c|, electron current
  fraction i, mean charge ⟨Z⟩, radial B; channel type (single, nested with channel count); hollow cathode insert
  (LaB₆, BaO-W 411) and temperature.
- **Picture:** channel cross-section with the radial B field, the azimuthal Hall current ring (electrons drifting),
  ions accelerating out through the potential drop, beam divergence cone; nested channels when chosen. Card: hollow
  cathode schematic (insert, orifice, heater, sheathing, keeper) and emission current density against temperature
  for both inserts.
- **Equations:** u_i = √(2⟨Z⟩qϕ_a/M); F = (1−i)J_d√(2Mϕ_a/(⟨Z⟩q)); P_j = (1−i)J_dϕ_a; η = (1−i)(1−|ϕ_c|/V_d);
  j_e = A_G T² exp(−qϕ_eff/kT), ϕ_eff = ϕ₀ + αT (LaB₆ 2.66 eV, 1.23×10⁻⁴ eV/K; BaO-W 1.67 eV, 2.82×10⁻⁴ eV/K).
- **Strip:** Isp, thrust, jet power, efficiency, F/P.
- **Examples:** SPT-100, NASA-173Mv1, NASA-457, X2/X3 nested (representative values, labelled).
- **Tests:** η formula identities; emission against the lecture's material constants.

### 7. Electromagnetic (L25)

- **Inputs:** device (railgun, pulsed plasma, self-field LFA/MPD); current J, rail length / B for the railgun;
  anode and cathode radii, ṁ for the LFA; pulse energy and rate for the PPT.
- **Picture:** coaxial LFA cut-away with radial current, azimuthal B and the J×B force arrows; the thrust split into
  cylindrical blowing, conical blowing and pumping parts as a stacked bar; the parabolic pressure profile on the
  cathode face. Railgun and PPT shown as their own sketches when chosen.
- **Equations:** F = L·J×B; f = j×B; Maecker F = (μJ²/4π)(ln(r_a/r_c) + 3/4) with parts (μJ²/4π)ln(r_a/r_c),
  (μJ²/4π)(1/4), μJ²/8π; u_e = F/ṁ; time-averaged thrust for pulsed devices.
- **Also:** the electrostatic vs electromagnetic contrast (voltage sets u_e vs current sets thrust) as a small table
  that updates.
- **Strip:** thrust, exhaust speed, Isp, power, F/P.
- **Tests:** the three Maecker parts sum to the total; thrust ∝ J².

### 8. Beamed & sails (L26)

- **Inputs:** beam power P₀, wavelength, waist w₀, range z, receiver radius R; sail area, reflectivity, distance from
  the Sun; MagSail loop radius and field; laser-launch coupling coefficient C_m.
- **Picture:** Gaussian beam spreading from its waist to the receiver with the 1/e² envelope and the Rayleigh range
  marked, intensity profile across; sail mode shows a sail with photon arrows and thrust; MagSail shows ions
  reflecting off the loop's field on Larmor semicircles.
- **Equations:** w(z) = w₀√(1+(z/z₀)²), z₀ = πw₀²/λ; I(r,z); half-angle → λ/(πw₀); P/P₀ = 1−exp(−2π²/K_p²),
  K_p = λz/(w₀R); photon C_m = 1/c (absorber), 2/c (mirror); F/A = C_m·I_s (9.11 µN/m² at 1 AU, perfect mirror);
  laser-launch C_m and Isp = √(2kT/M)/g₀.
- **Strip:** spot size at receiver, power fraction received, sail thrust, sail acceleration, Rayleigh range.
- **Examples:** IKAROS, NanoSail-D2, LightSail-2, Apollo Lightcraft (150 kW).
- **Tests:** perfect-mirror thrust density 9.11 µN/m² at 1366 W/m²; C_m = 6.67 nN/W; power fraction limits.

### Concepts

One chapter per view, holding the lecture derivations as prose and equations: the neutron cycle and prompt
criticality; jet power and the optimum-u_e minimisation; the high-temperature enthalpy terms (Jahn 6-15) and frozen
flow; Child–Langmuir step by step; Larmor motion and E×B drift; the Hall current and quasi-neutrality; Ampère's law
and the Maecker derivation; Gaussian beams and photon momentum. Electrothermal ⓘ tips on the inputs as elsewhere.

## Atlas Home and the main site

- **Atlas** (`js/app.js`): register the tool after Rocket Engines so it appears in the Tools menu, Home's Propulsion
  list and search; give it a `blurb` and `features` like its neighbours; change the Propulsion band line to include
  nuclear and electric (e.g. "Cycles, rockets, jets, rotors and the engines beyond chemistry"). README: a row in the
  Modules table and "seventeen" wherever counted.
- **The main site** (`~/Documents/Pteronautics/Site`, its own repository; served beside Atlas on GitHub Pages):
  - `js/site.js`: add `['space', 'Space Propulsion', '…one line…']` to `ATLAS_TOOLS` under Propulsion after Rocket
    Engines. The tool count and the "Seventeen" heading are computed from this list, so they update themselves.
  - `js/previews.js`: a new line-art preview `space()` in the same style as the others (classes from
    `css/previews.css`: `pv-wall`, `pv-fill`, `pv-flame`, `flow`, `flicker`…): an ion or Hall thruster in section with
    an ion beam streaming out (my call; a nuclear thermal engine is the alternative), registered in `PREVIEWS`. Add
    new `pv-*` classes to `css/previews.css` only from tokens.
  - `index.html`: the static "Seventeen interactive tools" lede and the initial `17` in the hero counter become
    eighteen, and the meta/OG descriptions stay accurate.
  - Work on a `feat/space-propulsion` branch in that repository too; it ships after Atlas does, since its cards link
    into Atlas (`../pteronautics-atlas/#/space`).

## Files

- `js/modules/space/index.js`, `common.js`, `learn.js`, and one `<view>Tab.js` per view.
- Solvers (no DOM): `js/solvers/nuclear.js` (neutron cycle, reactor power, NTR performance), `js/solvers/electric.js`
  (jet power and system mass, electrothermal, high-T enthalpy, hydrazine, charged-particle motion, collisions,
  Child–Langmuir, Hall, Richardson, Maecker), `js/solvers/beamed.js` (Gaussian beams, sails). Splitting is the
  builder's call.
- `tests/space.tests.js`, registered in `tests/tests.js`, holding every lecture check above.
- `docs/modules/space-propulsion.md`, a README row, `docs/validation.md` lines, `docs/development.md` code-layout lines.
- `js/app.js`: register after Rocket Engines; update the Propulsion band line to mention nuclear and electric.
- `tests/inventory/baseline.json`: add the new tool's items after a run.

## Calls settled after the builder review (marked as the designer's calls)

1. **Named devices are reference points, not model outputs.** NERVA, Timberwind, MR-501B, MR-5510, VASIMR, NSTAR,
   SPT-100, the NSWC railgun etc. appear as labelled points (on the jet-power map, beside each view) with the
   lecture's quoted figures; their presets load representative inputs, but they are not tests. Only the worked
   numerical examples in the lectures are tests.
2. **Thermal speed.** The solver uses the lecture's formula v̄ = √(8kT/πm) (Xe at 3 eV: electrons ≈ 1160 km/s,
   Xe⁺ ≈ 2.4 km/s). The slide's 750 / 1.5 km/s match √(kT/m) instead; the view shows the slide's values as a note so
   the difference is visible, and the test checks the formula, not the slide numbers.
3. **High-temperature hydrogen.** Species fractions are inputs, as in the lecture's worked examples (the
   0.3/0.4/0.3/0.4 mixture, "60 % dissociated"). The ideal case uses u_e = √(2c_pT_c) with the lecture's
   c_p = 2×10⁴ J/kg·K (giving 11 km/s); the γ form is shown alongside for frozen H₂. The worst-case η̂_f against Isp at
   several pressures uses dissociation-only equilibrium from `thermo.js` (H₂ ⇌ 2H); no ionization equilibrium (no
   Saha solver).
4. **Electromagnetic power.** Arc voltage is a user input (labelled as not from the lecture's model), so input power
   and F/P exist; jet power ½Fu_e is shown too. The pulsed plasma thruster is driven by impulse bit × pulse rate, with
   pulse energy shown as derived only if an impulse-bit-per-joule input is given.
5. **MagSail** is a picture plus the reflection condition: r_L against the loop radius R and 2p per reflected ion,
   no thrust model (no solar-wind model is brought in). The photon sail gets an areal-density input so sail
   acceleration can be computed.

## Left to the builder

- Exact visual design of each cut-away, colour use within the tokens' physics ramps, and which picture gets a grip.
- Representative spec values for named real thrusters (labelled "representative" in the UI, like Spacecraft Systems).
- Whether the nuclear thermal nozzle reuses `rocket.js` directly or a thin wrapper.
- Build order. Suggested: solvers and tests first per view, then views in lecture order, one commit per view.
