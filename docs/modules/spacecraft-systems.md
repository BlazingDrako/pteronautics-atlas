# Spacecraft Systems

[← Back to the README](../../README.md)

What keeps a satellite working (`js/solvers/spacecraft.js`, no DOM). Spacecraft, coating, cell and link figures are
representative values for learning (SMAD, Wertz, Gilmore, Sidi, DSN 810-005); check a design reference before relying
on them.

- **Attitude dynamics**: Euler's equations and quaternion kinematics for a rigid body, integrated with RK4; spin about
  the major, minor or intermediate axis; an energy sink that keeps |H| and removes kinetic energy (Explorer 1's flat
  spin, a nutation damper); a 3-D view of the body, its axes and angular momentum with the trail of the spin axis;
  body rates, nutation angle, dissipated energy and the polhode.
- **Pointing & wheels**: rest-to-rest slews with rate-limited quaternion feedback and three reaction wheels limited in
  torque and momentum, against the bang–bang bound; pointing error, rate, wheel momentum and torque; worst-case gravity
  gradient, solar pressure, drag and magnetic torques, the momentum they build up per orbit, the dumping interval and
  magnetorquer size, and the gravity-gradient pitch libration frequency.
- **Thermal**: a single isothermal sphere in a circular orbit heated by sunlight, albedo, Earth infrared and internal
  power and cooled by radiation, through sunlight and eclipse, for hot and cold environments; heat flows over an
  orbit; eclipse fraction against the beta angle; seven surface finishes compared by α/ε.
- **Power**: SMAD solar-array and battery sizing for day and eclipse loads, silicon, GaAs and triple-junction cells
  with degradation over the mission, sun-tracking, fixed or body-mounted arrays, peak-power tracking or direct energy
  transfer, depth of discharge from the cycle count, and the battery's state of charge over three orbits.
- **Link budget**: EIRP, free-space loss, G/T, C/N₀ and E_b/N₀ against five modulation and coding schemes, line by
  line; margin against elevation (with slant range) or distance; data rate and volume over overhead and 30° passes;
  examples from a UHF CubeSat to Voyager 1 at 160 AU.

Validation (`?only=spacecraft`): energy and momentum conserved to 10⁻⁸; the nutation rate (I_s − I_t)/I_t·ω_s; the
intermediate-axis flip and Explorer 1's flat spin; slews settling within the rate, torque and momentum limits with the
total momentum held at zero; disturbance torques against their formulas; eclipse fraction at 400 km (0.390) and the
69.4-minute GEO equinox eclipse; a sphere's radiative equilibrium; SMAD's array and battery formulas, with the
simulated depth of discharge matching the sizing; Friis, dish gain, slant range, and the Voyager 1 link.
