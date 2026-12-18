# Validation

[← Back to the README](../README.md)

Every solver is checked against closed-form results, textbook tables, published data or reference codes.

Open http://localhost:8765/tests/ to run the suite (add `?only=flight` for the atmosphere, airspeed, turbulence and performance checks, `?only=performance` for performance alone, `?only=stability` for stability alone, `?only=control` for the control, augmentation and autopilot checks, `?only=augment` or `?only=autopilot` for one of them, `?only=navigation` for navigation and INS/GNSS, `?only=ins` for INS/GNSS alone, `?only=collab` for collaborative flight, `?only=gasdyn` for just the compressible-flow checks, `?only=propulsion` for the engine and equilibrium checks, `?only=structures` for the structures checks, `?only=fem2d` for the 2D FEA checks, `?only=vibration` for the vibration checks, `?only=frame3d` for the 3D frame checks, `?only=formulas` for the Formula Library and `?only=cfd` for the Fluid Flow Sandbox, `?only=vehicles` for the Airfoil Lab's Vehicle aero tab, `?only=wings` for Wings & 3D Aero, `?only=flow` for the Sandbox's potential and viscous tabs, `?only=theory` for the airfoil, boundary-layer and linearized-flow theory tabs, `?only=aero335` for the thermodynamic cycles, rocket systems, turbomachinery design, heat transfer and rotor checks, or `?only=cycles`, `?only=turbo`, `?only=heat`, `?only=rotors` for one of them, `?only=materials` for Fatigue & Composites, `?only=launch` for Launch & Reentry, `?only=spacecraft` for Spacecraft Systems, and `?only=space` for Space Propulsion):

- thermodynamic cycles, rocket systems, turbomachinery, heat transfer and rotors (`tests/aero335.tests.js`): γ from degrees of freedom (5/3, 7/5, 9/7), lecture 3 mixtures, Peng–Robinson against NIST, Otto and Diesel efficiencies and the lecture 5 imep and R-1830 air flow, the Brayton optimum, back-work ratio, ideal regenerator and the Ericsson limit, the lecture 8 Humphrey example; grain burnback against the exact tube, end-burner ballistics, ideal CF, the lecture 17 staging example, optimal staging as a true maximum, vertical flight against the closed form, pump head and NPSH, impulse and Curtis optima; free-vortex work and reaction, impulse turbine work, Holland–Thake, the matching design point and surge-margin trends; plane, cylinder, sphere and compound walls (lecture 18), Nusselt correlations, air properties, Planck band fractions, shields and three view factors; actuator disk, BEMT identities, propeller peak efficiency, windmilling, hover figure of merit and the helicopter power bucket;

- fatigue and composites (`tests/materials.tests.js`): S–N curves through their anchor points with an endurance limit for steel and none for aluminum, Shigley's Marin factors, K_f, Goodman/Gerber/SWT amplitudes and the Goodman and Gerber safety factors against closed forms; rainflow counting against the ASTM E1049 example and Miner's sum by hand; K for wide plates, Feddersen and Tada geometry factors, the critical crack (1/π)(K_Ic/σ)², net-section yield and the ASTM E399 thickness; Paris and Walker integration against the closed-form life and the growth threshold; lamination theory: UD laminate constants, Q and Q̄, quasi-isotropic T300/5208 (Ex ≈ 69.7 GPa, isotropic in every direction, G = E/2(1+ν)), B = 0 for symmetric and A16 = 0 for balanced stacks, D = Q h³/12, failure at X_t, Y_t and S, 90° plies cracking first in a quasi-isotropic laminate, and bending stress 6M/h²; Ashby indices;
- launch and reentry (`tests/launch.tests.js`): the Vallado density fit, launch azimuth and ground speed, orbit elements of a circular state; for every launcher, the ascent's Δv accounting closing to 10⁻³ m/s and a 200 km orbit reached; Falcon 9 gravity and drag losses, max-Q, the rotation gain, max-Q throttling and a two-burn 800 km ascent; Falcon 9 and Atlas V payloads against published figures, and less payload to a higher orbit; entry against Allen–Eggers (V(h), peak deceleration, its height and speed, peak Sutton–Graves heating); Sutton–Graves and Tauber–Sutton; lift lowering peak g and raising the heat load, skip-out, Stardust and Pathfinder peak g; the Apollo corridor and its steep edge on the g limit; the heat shield against the semi-infinite solid under constant flux, shield sizing and ablation; parachute descent against terminal velocity, Soyuz and Curiosity braking, and reefing;
- spacecraft systems (`tests/spacecraft.tests.js`): quaternion rotation and angle; energy, |H| and inertial H conserved in torque-free motion; the axisymmetric nutation rate; the intermediate-axis flip, Explorer 1's flat spin with |H| kept, and a nutation damper settling a major-axis spin; slews settling within the rate, torque and momentum limits with zero total momentum, the second-order settling time and wheel saturation; gravity-gradient, solar-pressure and field formulas and the gravity-gradient pitch frequency; eclipse at 400 km and GEO, β*; the radiative equilibrium of a sphere, the Earth view factor, transient cycling and radiator area; SMAD array, end-of-life and battery formulas with the simulated depth of discharge; free-space loss, dish gain, slant range, the Voyager 1 link and 6 dB per doubling of range; pass duration and peak elevation;

- space propulsion (`tests/space.tests.js`, lectures 20–26 of Aero 335): the six-factor formula, prompt criticality
  n/n₀ = k^(t/τ), reactor power and energy per kilogram, the 200 MeV fission budget; NTR Isp for hydrogen at the core
  temperature against NERVA; jet power, F/P = 2η/uₑ, Isp ↔ uₑ, the optimum uₑ = √(2ηΔt/α) as a true minimum of system
  mass; ideal electrothermal exhaust speeds, hydrogen dissociation, frozen-flow efficiency falling with Isp and rising
  with pressure, the lecture's hydrazine curve fits and trends against its table (Isp within 12%, see the ruling in
  the module page), the resistojet Isp formula, Richardson–Dushman emission; exit speed, cyclotron frequency, Larmor
  radius, E×B drift and a Boris push conserving energy and reproducing the drift, mean free path and thermal speeds,
  the Bohr levels and the Lyman-α photon; the lecture 23 quiz (krypton, 4000 V, 2 mm: uᵢ = 96.09 km/s, J_B = 12.01 A,
  P_j = 48.0 kW, A_min = 0.0318 m²), the Child–Langmuir current and profile, the thrust-density and aspect-ratio
  limits; Hall η = (1 − i)(1 − |φ_c|/V_d) and P_j = ½Fuᵢ, LaB₆ against BaO-W emission with φ_eff = φ₀ + αT; Maecker's
  three parts summing to the total and scaling as J², the railgun F = LJB, PPT average thrust; Gaussian-beam Rayleigh
  range, √2 w₀ at z₀, the far-field half-angle, received power 1 − exp(−2π²/K_p²) and its limits, photon C_m = 1/c and
  2/c (6.67 nN/W), 9.11 µN/m² at 1 AU, MagSail reflection when r_L ≪ R and laser Isp √(2kT/M)/g₀; every solver finite
  at the ends of its input ranges;
- structures: beams (simply supported, cantilever, propped, fixed-fixed, continuous, hinged), trusses, inclined supports, thermal loads and portal frames vs. closed-form results; natural frequencies and Euler buckling loads; mechanism detection; friction/tipping/ladder limits; section properties; eigen and LP solvers;
- vibration: exact SDOF integrator vs closed forms, step/pulse load factors, half-sine shock peak 1.77, Den Hartog absorber, modal superposition vs static deflection;
- 3D frames: biaxial cantilever, tip twist TL/GJ, L-bent (bending + torsion), tripod, simply supported and rolled I-beams, member-end pins, restrained heating, cantilever frequencies (bending and torsion), effective mass, Euler buckling (cantilever, pinned truss bar, I-column weak axis), mechanism detection;
- 2D FEA: patch test, mesh validity, hole Kt vs Heywood, net-section equilibrium, cantilever vs Timoshenko, lug load balance, plane strain;

- fluid flow sandbox: Poiseuille channel profile vs the exact parabola, mass conservation (periodic box, closed cavity with a
  sliding lid), GPU solver vs the CPU reference (inflow/outflow, walls, slip, periodic, body force, moving obstacles, jets,
  sliding lid, turbulence model), lid-driven cavity at Re = 100 vs Ghia, Ghia & Shin (1982), cylinder at Re = 100 shedding
  with St ≈ 0.17 and a steady wake at Re = 30, shape areas (circle, NACA 0012), and every scene running stably;
  forces: GPU wall forces vs the CPU reference cell by cell, momentum balance (drag = driving force, to 0.03%), cylinder C_D at
  Re = 30 and 100 and St from the lift matching the wake probe, no trapped sound waves with the absorbing layers, and the
  frequency and spectrum tools on a noisy, unevenly sampled sine; shareable links surviving the round trip (and scaling to a
  finer grid);
- vehicle aero: panel method vs the exact circle (Cp = 1 and −3, no net force), NACA 0012 at 5° vs the Airfoil Lab's
  inviscid lift (within 0.2%) and Kutta–Joukowski, the ground plane vs a mirror-image wing (exact), an inverted wing gaining
  downforce near the ground and returning to free-air values far from it; valid vehicle geometry; plausible effective widths;
  a realistic F1 downforce split; ground effect, wing-angle balance shifts and speed² scaling on the F1 car; tail loads, cruise
  C_L and L/D for the aircraft, stall at 9 g, the runway's effect on 2-D lift, and the standard atmosphere; canard control
  and the lift limit at altitude for the missile;
- flight & atmosphere: US Standard Atmosphere 1976 table values (T, p, ρ at 0–86 km, sea-level viscosity, mean free path,
  number density, scale height, gravity), geometric ↔ geopotential height, pressure and density altitude inversions, the
  closed-form true altitude of a warm troposphere, CAS = EAS = TAS at sea level, 661.47 kt at Mach 1, the Rayleigh pitot
  value at Mach 2, CAS/EAS/TAS/Mach round trips (subsonic and supersonic), Dryden scales and intensities, spectra
  integrating to σ², and simulated gust RMS and spectrum matching the model; the other modules using the shared atmosphere;
- aircraft performance: (L/D)max, Vmd and Vmp closed forms, ballast scaling, static engine thrust and power, ceilings
  (RoC = 100 ft/min at the service ceiling), Ps = 0 at top speed, the exact constant-speed range integral, long-range
  cruise at 99% of max specific range, payload–range ordering, corner speed and turn-rate identities, the V–n stall curve
  and gust alleviation factor, energy-climb consistency, and Cessna 172 handbook climb, ceiling, top speed, takeoff and
  landing distances (within 8–20%);
- stability: eigenvalues of known matrices, Nelson's Navion example (short period, phugoid, Dutch roll, roll and spiral
  eigenvalues within 1–1.5%), eigenvector residuals, trim residuals, Cmα = 0 at the neutral point, maneuver point aft of
  it, short-period / phugoid / roll / Dutch-roll approximations against the full model, divergence with the CG behind the
  neutral point, dihedral and fin-size trends, the airliner's weak Dutch roll and the fighter's relaxed stability;
- control: polynomial transfer functions against a direct C(jωI − A)⁻¹B solve (Navion), poles equal to eigenvalues, the
  second-order overshoot, peak time, phase margin and crossover closed forms, the K/(s+1)³ gain margin and Routh limit,
  Padé gain and phase, the 1/s delay margin, root-locus points and asymptotes, PID and lead-network frequency response,
  washout DC gain, a light-single pitch damper and an airliner yaw damper raising damping, and the fighter: pitch-rate
  feedback only slowing its divergence, α feedback stabilizing it, and the gain-reduction margin matching the Routh limit;
- augmentation: the time simulator against the linear closed loop (within 0.2%), the fighter's C* fly-by-wire law
  (stable, Level 1 Category A, margins ≥ 40° and 6 dB both ways, steady C* equal to the command) and the unaugmented
  fighter departing, rate and position limits and transport delay honored, the rate-limited sine's triangle amplitude
  πR/(2ω) and 66.9° lag, the airliner yaw damper reaching Level 1 and its washout passing a steady yaw rate exactly, a
  pitch damper cutting turbulence response, and a pilot model that settles with a fast actuator but diverges when the
  tail is rate limited to 10°/s;
- autopilots: heading hold against its linear closed loop (within 0.1%), the coordinated-turn rate g·tan φ / V, height lost
  in a bank on pitch hold and held by the altitude hold, altitude capture within the climb-rate limit, a climbing turn
  with a speed change captured on all three, integrator windup (18.9 kt overshoot) removed by anti-windup, level change
  against a vertical-speed climb at FL350, speed on elevator for the sailplane, the short way round and a latched 180°
  turn, and the default gains for all five aircraft (all loops stable, inner loops ≥ 3× faster);
- navigation: Vincenty's Flinders Peak – Buninyong line (54 972.271 m, 306°52′05.37″, 127°10′25.07″) and its direct
  round trip, the WGS-84 quarter meridian (10 001 965.729 m), the equator and pole-to-pole geodesics, rhumb lines along a
  meridian and the equator, ECEF round trips, the local frame's d²/2M curvature drop, great circle vs rhumb vs sphere
  New York–London, Clairaut's vertex, the wind triangle and its inverse, dead-reckoning drift and the 1-in-60 rule, and
  VOR, DME and ILS geometry;
- INS and GNSS: the 84.4-minute Schuler period; position error from a 1 mg accelerometer bias (peak 2∇R/g), a 0.01°/h
  gyro drift (−Rε(t − sin ωst/ωs), the 0.6 nm/h rule), an initial tilt and an initial velocity error; leveling canceling
  accelerometer biases and the gyrocompass heading error εE/(Ω cos L); the error model's natural frequencies ωs ± Ω sin L
  (Foucault) and Ω; the vertical channel's √(R/2g) = 9.5 min divergence and baro-aided steady state; the GPS period
  (half a sidereal day); least squares recovering position (< 1 mm) and a 1 ms clock error; closed-form DOP for a
  symmetric sky; GDOP never improving when a satellite is removed; Monte Carlo error = σ·HDOP; the scalar Kalman filter
  closed form; and the INS/GNSS filter through an outage (σ below a single fix, growth, recovery, consistency, heading
  observable only with S-turns);
- collaborative flight: the semi-infinite vortex against Γ/(2πd) and half that level with its start; wake symmetry;
  the best follower spacing near tip-vortex alignment (0.89b) with a 40–70% induced-drag saving and a penalty inboard;
  the V leader gaining nothing; the diamond slot behind and below the lead; Hungarian and bottleneck assignment against
  brute force and the auction within n·ε; exact beacon fixes without noise and Monte Carlo against the Cramér–Rao bound
  for bearings and time differences; rendezvous timing and holding; the minimum-drag speed;
- formula library: solver vs textbook values (isentropic, shocks, pitot, Prandtl–Meyer, ISA, orbits, Kepler, buckling), every
  multiple-root case, unit conversions, and every formula solving and back-solving each of its variables;
- wings & 3D aero: lifting line against Glauert (elliptic CL = 2πAα/(A+2) and e = 1 exactly, rectangular AR 6 e ≈ 0.95,
  taper 0.35 near elliptic); vortex lattice e = 0.998 on the elliptic wing with lift centroid at 4/(3π) and near-uniform
  induced angle, Bertin & Cummings' swept-wing example (AR 5, Λ 45°, 4 panels a side: 3.434 vs 3.443 /rad), lift slopes
  against Helmbold/DATCOM (within 5% for AR 4–10, sweep 0–45°), the aerodynamic center, grid convergence, twist and camber
  zero-lift angles, far-wake downwash 2CL/(πA) and half of it on the lifting line, ground effect against an elliptic
  lifting line with its image sheet (within 1% at h/b = 0.1 and 0.2), Göthert's rule against Helmbold at M 0.6,
  winglets lowering induced drag with inboard side force, the equal-moment span extension, the nonlinear strips
  reproducing the linear lattice, first stall at the root (rectangle), tip (taper 0.2, swept back) and inboard (washout,
  forward sweep), and a symmetric, sinking, inward-rolling wake;
- sandbox theory tabs: cylinder Cp, stagnation points with circulation (and leaving the surface), Kutta–Joukowski lift
  and zero drag by Blasius' theorem, a typed F(z) matching the elements, images (no flow through the wall, the lift of a
  vortex near the ground, the hangar), Rankine bodies, Couette (and its backflow criterion), Hagen–Poiseuille, f = 64/Re,
  start-up Couette against erfc, and Stokes' second problem;
- theory tabs: thin-airfoil theory (NACA 2412 α_L=0 = −2.077°, NACA 23012 design cl 0.3, a piecewise camber line at 2°
  giving cl = 1.203, x_cp = 0.4317c and a −18.2% margin, flap effectiveness, parabolic-arc α_L=0 and Cm, inverse design),
  the 1/4–3/4 rule exact for a flat plate and converging to thin-airfoil lift, vortex panels (zero lift at α = 0 for a
  symmetric section, the 1 + 0.77t/c lift slope, circulation lift = pressure lift), Joukowski (flat plate and
  pressure = Kutta–Joukowski lift), Falkner–Skan f″(0) at β = 0, 0.5, 1, −0.1 and separation at −0.1988, Blasius δ*, θ,
  δ₉₉ and cf, Pohlhausen and parabolic profiles, Thwaites on a flat plate, at a stagnation point and on Howarth's
  decelerating flow (separation 0.123), the law of the wall, the transition correction, Cp*, critical Mach numbers,
  the duct's first wave against the exact oblique shock and the linear 2θ/β, and Biot–Savart line, ring and horseshoe;
- orbital mechanics: Kepler's equation to 10⁻¹² up to e = 0.99, elements → state → elements round trip, |r| and |v|
  against the conic and vis-viva, h = √(μp), the 400 km circular speed and period, GEO period = sidereal day, equal areas
  in equal times on a Molniya orbit, Hohmann LEO → GEO against Vallado example 6-1 (2.457 + 1.478 km/s, 5.256 h), the
  bi-elliptic crossovers at 11.94 and 15.58 and the 0.536 peak, 2v·sin(Δi/2), combined plane changes for GTO from the
  Cape (≈ 4.23 km/s with the best split), ISS node regression ≈ −4.95°/day, the 98.2° sun-synchronous inclination at
  705 km, the 63.43° critical inclination, a fixed GEO sub-point, GPS at 2 revolutions per day, the ISS track's 23.6°
  shift, coverage half-angles, Earth → Mars Hohmann (v∞ 2.94 km/s, 259 days, synodic 780 days, TMI ≈ 3.6 km/s), the
  rocket equation and the Cape's 408 m/s rotation gain;
- rocket engines: contour identities (throat and exit radii, Vc = L*·At, bell length 80% of a 15° cone, cone divergence
  factor), the expansion table against the CEA rocket solution (sonic throat, exit ε and Mach), thrust meeting the
  requirement, F_vac − F(pa) = pa·Ae, Isp = CF·c*/g₀, the gas-generator loss, ideal efficiencies reproducing CEA Isp,
  ideal expansion, separation of a vacuum nozzle at sea level, plume regimes, Bartz peak at the throat and the RS-25 flux
  level, bulk densities, fuel-rich optimum mixture ratios, and vacuum and sea-level Isp within 4.5% of published data
  for all eight example engines;
- propulsion: equilibrium flame temperatures and rocket performance vs NASA CEA, cycle code vs the closed-form ideal turbojet, ISA, inlet recovery, turbomachinery identities;
- gas-dynamics relations against textbook table values (normal/oblique shock, Prandtl–Meyer, Fanno, Rayleigh, Sod shock tube, nozzle critical pressures, MOC area ratio);

- finite-difference "ping" checks of every boundary-layer correlation, the station and transition residuals, and the
  full coupled Jacobian (second-order convergence expected);
- fast solver vs. plain dense solver (agree to ~1e-15);
- physics checks (zero lift for symmetric airfoil at α=0, thin-airfoil lift slope, NACA 0012 drag vs. XFOIL).

Note: the port fixes one derivative typo in the original (`get_damp`, `d/dH[0.1·exp(-20H)]`). It changes only
the Jacobian, not converged results.
