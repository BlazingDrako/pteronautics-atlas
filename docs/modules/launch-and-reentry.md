# Launch & Reentry

[← Back to the README](../../README.md)

Getting to orbit and back (`js/solvers/launch.js`, no DOM). Vehicle figures are approximate public values, the
heat-shield materials are representative, and the models are meant for learning: check flight data and design
references before relying on the numbers.

- **Ascent to orbit**: Falcon 9, Atlas V 401, Saturn V and Electron flown in two dimensions over a round, rotating Earth
  with the 1976 standard atmosphere, a Mach-dependent drag coefficient and thrust that rises from sea level to vacuum.
  A vertical rise, a pitch kick and a zero-lift gravity turn through the first stage; explicit upper-stage guidance
  (a_r = [6(r_t − r) − 4ṙ t_go]/t_go²) to a circular orbit, with a transfer, coast and circularization burn for orbits
  above 300 km. Launch sites, inclination and azimuth, max-Q throttling and an acceleration limit. The Δv budget is
  split into gravity, steering, drag and back-pressure losses and Earth's rotation, and the split closes exactly. It
  can also find the best pitch kick and the largest payload that still reaches orbit.
- **Reentry**: planar entry with lift and bank over a spherical planet for Apollo, Orion, Soyuz, the Space Shuttle,
  Stardust, a ballistic warhead, Curiosity and Pathfinder (Earth and Mars). Deceleration, Sutton–Graves convective and
  Tauber–Sutton radiative heating, heat load and ground range, against the Allen–Eggers ballistic solution. The view
  can be unrolled (heights stretched to fit) or drawn to scale over the curved planet.
- **Entry corridor**: the entry angle swept from grazing to steep, with the shallow edge (skip-out or no capture) and the
  steep edge (deceleration or heat-flux limit) found by bisection, the heat load across the corridor, and trajectories
  inside and outside it.
- **Heat shield**: the entry's stagnation heat flux driven through a one-dimensional implicit conduction model of PICA,
  AVCOAT, SLA-561V, carbon-phenolic or a reusable silica tile on an aluminum, composite or titanium structure, with
  reradiation, surface recession at the ablation temperature (an effective heat of ablation), the bondline heat soak
  after landing, and the thinnest shield that keeps the structure below its limit.
- **Descent & landing**: drogue and main parachutes, with reefing, from high subsonic or supersonic speed to the
  ground for Apollo, Orion, Soyuz (with its soft-landing rockets) and Curiosity (supersonic parachute, heat-shield and
  backshell separation, powered descent to the sky crane). Opening loads, terminal velocities, wind drift and braking
  propellant.

Validation (`?only=launch`): the Δv accounting closes to 10⁻⁸ m/s; every vehicle reaches a 200 km orbit; Falcon 9 and
Atlas V payloads within 3% of the published figures; numeric entry matches Allen–Eggers (speed, peak deceleration and
its height, peak heating) to 0.1%; Stardust and Pathfinder peak decelerations near flight values; the heat shield's
surface temperature under constant flux matches the semi-infinite solid to 0.1%; Apollo lands at 8.5 m/s on its mains.
