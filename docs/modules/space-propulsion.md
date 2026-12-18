# Space Propulsion

[← Back to the README](../../README.md)

The engines that work once you are in space: nuclear thermal rockets, electric propulsion and beamed propulsion,
following Aero 335 lectures 21–26. Physics in `js/solvers/nuclear.js`, `js/solvers/electric.js` and
`js/solvers/beamed.js` (no DOM); every device view opens on the device drawn working.

- **Nuclear thermal**: a solid-core NTR in section, working: hydrogen cools the nozzle and reflector, heats in the
  fuel channels and leaves through the nozzle, coloured by temperature; drag a control drum to change k and watch the
  fission sparks and the neutron population respond. The six-factor formula, prompt criticality (n/n₀ = k^(t/τ)),
  reactor power R_f = n⟨σ_f v⟩N_T w, energy per kilogram, the 200 MeV fission budget, and vacuum Isp, thrust and
  reactor power for hydrogen heated to the core temperature (equilibrium dissociation in the chamber, frozen
  expansion), with the four core classes and NERVA and Timberwind as reference points.
- **EP fundamentals**: the jet-power map (thrust against exhaust speed, lines of constant jet power from watts to
  gigawatts) with launch engines, NERVA and electric thrusters as representative reference points and your thruster
  as a point you drag; power-limited thrust F/P = 2η/uₑ; and propellant plus power-supply mass against exhaust speed
  with the optimum uₑ = √(2ηΔt/α) marked. Isp and exhaust speed are linked controls.
- **Electrothermal**: resistojet, arcjet and RF/helicon thrusters in section, working, with an energy-budget bar
  (heating losses, frozen flow, nozzle losses, jet power) beside the device; drag the heater or arc for power.
  Sub-views: performance (η = η_h η_f η_n, the resistojet Isp = 2η_hx P₀/(g₀F)), hot hydrogen (species fractions,
  frozen against equilibrium exhaust speed, worst-case η̂_f against Isp at three pressures), hydrazine decomposition
  (adiabatic T from the lecture's curve fits, Isp and c* against x beside the lecture's table) and arcs (the
  discharge V–I regions, Richardson–Dushman emission with Schottky lowering, sausage and kink).
- **Charged particles**: electrons and the chosen ion side by side in the same crossed E and B fields (boxes Δφ/E
  wide, each species in its own slow motion): electrons gyrate and E×B-drift around a closed path, ions are
  accelerated out — the Hall-thruster principle; drag the E arrow or the B mark. Exit speed, cyclotron frequency,
  Larmor radius and drift by species; a beam attenuating through a gas (λ = 1/nQ), thermal speeds √(8kT/πm) with the
  lecture's √(kT/m) figures noted, and the hydrogen level ladder with the photon of any transition.
- **Ion engines**: a gridded ion engine in section, working: electrons spiral in the discharge chamber and ionize
  the propellant, ions are pulled through the screen and accel grids and neutralized outside; drag the accel grid to
  change the gap. When the thrust asked for exceeds the space-charge limit for the beam area the ions crowd at the
  screen grid and the thrust-density readout turns coral. The Child–Langmuir potential across the gap against the
  vacuum profile, current density against j_max, perveance, the efficiency breakdown, the lecture 23 quiz preset
  and representative flown engines.
- **Hall thrusters**: a Hall thruster in section, working: gas from the anode, a radial field near the exit, the
  azimuthal Hall current shown end-on, ions leaving in a divergence cone, nested channels drawn concentric; drag the
  anode to change the discharge voltage. Electron and ion Larmor radii against the channel, a labelled hollow-cathode
  schematic with Richardson emission for LaB₆ and BaO-W inserts, performance against discharge voltage, and
  representative single- and nested-channel thrusters.
- **Electromagnetic**: a coaxial Lorentz force accelerator in section, working: radial current, azimuthal field marks,
  j × B arrows that grow with the current, plasma blown downstream and pumped onto the cathode tip with its parabolic
  pressure profile; railgun and pulsed-plasma sketches; drag the current lead. Maecker's thrust split into cylindrical
  blowing, conical blowing and pumping, and an electrostatic-against-electromagnetic table that updates.
- **Beamed & sails**: a Gaussian beam spreading from its waist past the Rayleigh range to a receiver that lights up
  with the photons it catches, with the intensity profile across the beam; drag the waist and the receiver. Received
  power against range, laser-launch coupling against Isp with lines of constant efficiency (and the Apollo
  Lightcraft), a solar sail you can turn with its thrust falling as cos²θ, sail acceleration against distance from the
  Sun with IKAROS, NanoSail-D2 and LightSail-2, and a MagSail whose protons reflect on Larmor semicircles or pass
  through.

Each view has its Concepts chapter (open **Concepts**, or search with ⌘K): the neutron cycle and prompt criticality;
jet power and the optimum exhaust speed; the high-temperature enthalpy terms and frozen flow; Larmor motion, E×B drift,
collisions and atomic levels; Child–Langmuir step by step; the Hall current and quasi-neutrality; Ampère's law and the
Maecker derivation; Gaussian beams and photon momentum.

Checks are in `tests/space.tests.js` (open `/tests/?only=space`); `docs/validation.md` lists them. Two places where
the app departs from a lecture number on purpose: hydrazine Isp comes from a frozen expansion of the equilibrium
products and lands within 12% of the lecture's table (its temperatures come from the lecture's own curve fits); and
the sail, MagSail, ion, Hall and electromagnetic reference craft are representative published figures, labelled as
such.
