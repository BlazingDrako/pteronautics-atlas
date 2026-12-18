# Pteronautics Atlas

Free, visual aerospace engineering tools that run in the browser. Every result comes with a
picture to attach the concept to.

## The Pteronautics family

| Program | What it's for |
| --- | --- |
| **Pteronautics Atlas** (this repository) | Learn how the physics works, one concept at a time: airfoils, wings, shocks, engines (chemical, nuclear and electric), structures, materials, flight, orbits, launch, reentry and spacecraft systems, each with a live visual |
| **[Pteronautics Loom](https://blazingdrako.github.io/pteronautics-loom/)** ([source](https://github.com/BlazingDrako/pteronautics-loom)) | Model the system in SysML: requirements, functions, logical and physical architecture, interfaces and verification, traced end to end |

They are separate programs under the Pteronautics name. This repository is Atlas only.

## Run it

- **macOS:** double-click `start.command` (first time: right-click → Open).
- **Windows:** double-click `start.bat`.
- **macOS app:** double-click `Pteronautics Atlas.app` in this folder (no Terminal window; quit it from the Dock to stop the server).
- **Any system:** `python3 serve.py`, then open http://localhost:8765

If Pteronautics Atlas is already running, launching again just opens it in the browser; if port 8765 is taken by
something else, the next free port is used.

A tiny local server is needed because browsers block JavaScript modules and background
workers on `file://` pages. Python 3 is the only requirement; there is no build step and nothing to install.
The same folder can be hosted as-is on any static web host (for example GitHub Pages) so people need nothing installed at all.

## Modules

| Module | What it does |
| --- | --- |
| [Airfoil Lab](docs/modules/airfoil-lab.md) | Viscous airfoil analysis (an XFOIL-class port of mfoil) with live flow visualization, polar sweeps, thin-airfoil theory, the Joukowski transform, vortex panel methods, boundary-layer theory, supersonic sections, and vehicle aero from F1 cars to fighters |
| [Wings & 3D Aero](docs/modules/wings-and-3d-aero.md) | Finite wings by vortex lattice and lifting line: spanwise lift, induced drag, tip stall with Airfoil Lab polars, downwash at the tail, ground effect, winglets, Glauert's Fourier solution and the Biot–Savart law, in a 3-D view |
| [Shocks & Nozzles](docs/modules/shocks-and-nozzles.md) | Compressible-flow calculator, shocks and expansion fans you can see, nozzles and plumes, the θ–β–M chart, a shock tube, linearized theory with critical Mach numbers, and a live Euler CFD solver |
| [Fluid Flow Sandbox](docs/modules/fluid-flow-sandbox.md) | Real-time 2-D viscous flow on the GPU (lattice Boltzmann): 12 scenes, obstacles you draw and drag, forces, probes and spectra; potential flow by superposition or a typed F(z) with images and Kutta–Joukowski lift; exact Couette, pipe and Stokes flows |
| [Thermodynamic Cycles](docs/modules/thermodynamic-cycles.md) | Otto and Diesel piston engines in a running cylinder with imep, power and boost; Brayton gas turbines with regeneration, intercooling and reheat; the Humphrey pulse cycle; γ from degrees of freedom, mixtures and real-gas Z |
| [Rocket Engines](docs/modules/rocket-engines.md) | Liquid engines sized from a thrust requirement with equilibrium chemistry, compared with eight real engines; altitude, plumes and aerospikes, propellants, cooling, feed cycles and turbopumps; solid motors with grain burnback; staging and vertical flight |
| [Space Propulsion](docs/modules/space-propulsion.md) | Nuclear thermal rockets with a reactor you take critical, the electric-propulsion jet-power map and optimum exhaust speed, resistojets and arcjets, charged particles in E and B fields, ion engines that choke on space charge, Hall thrusters, Lorentz force accelerators, beamed energy and solar sails, each engine drawn working |
| [Jet Engine Cycles](docs/modules/jet-engine-cycles.md) | Turbojet to scramjet cycles station by station, trade studies, stage calculators, inlets, turbomachinery, blade design and cooling, compressor–turbine matching and chemical equilibrium |
| [Heat Transfer](docs/modules/heat-transfer.md) | Conduction through layered walls, convection correlations with the Reynolds analogy, and radiation from the Planck spectrum to shields and view factors |
| [Propellers & Rotors](docs/modules/propellers-and-rotors.md) | Blade element momentum theory with propeller maps, actuator-disk momentum theory and propulsive efficiency, helicopter power and autorotation, multirotor endurance |
| [Structures Workbench](docs/modules/structures-workbench.md) | Free-body diagrams and statics, 2-D and 3-D frames, 2-D FEA, sections, Mohr's circle, vibration and buckling |
| [Fatigue & Composites](docs/modules/fatigue-and-composites.md) | S–N curves with Marin factors, notches and mean-stress corrections, rainflow counting and Miner's rule, fracture toughness and crack growth you watch cycle by cycle, composite laminates with Tsai–Wu ply failure, and Ashby material selection |
| [Flight & Atmosphere](docs/modules/flight-and-atmosphere.md) | Standard atmosphere, airspeeds and turbulence; performance, envelope, stability and dynamic modes for five aircraft |
| [Orbital Mechanics](docs/modules/orbital-mechanics.md) | The six elements in 3D with the satellite moving by Kepler's equation, Hohmann, bi-elliptic and plane-change transfers, ground tracks with J2 drift, and Δv budgets from the pad to Mars |
| [Launch & Reentry](docs/modules/launch-and-reentry.md) | Fly a launcher's gravity turn through max-Q into orbit with every Δv loss accounted for, bring capsules home through deceleration and heating, find the entry corridor, size a heat shield, and land on parachutes or rockets |
| [Spacecraft Systems](docs/modules/spacecraft-systems.md) | Spin stability and Explorer 1's flat spin in 3D, reaction-wheel slews and disturbance torques, orbital thermal balance through eclipse, solar-array and battery sizing, and link budgets from a CubeSat to Voyager |
| [Guidance, Navigation & Control](docs/modules/gnc.md) | Control loops, fly-by-wire, autopilots, navigation, INS/GNSS Kalman filtering and collaborative flight |
| [Formula Library](docs/modules/formula-library.md) | 178 formulas in 12 topics: solve for any variable, plot, switch units, read what each one means |


## Using it

- **Search:** press **⌘K** (Ctrl+K on Windows), **/**, or **Search** in the bar along the top to find any module, tab, concept
  note, formula, flow scene or vehicle. Opening a concept unfolds the note and scrolls to it.
- **Your settings are remembered** in this browser. The icon buttons at the top right of each module:
  **Copy link** (a link that opens the module with your settings; nothing is uploaded), **Save / Open** (a `.json`
  project file), **Report** (a printable page of inputs and results, or save it as a PDF) and **Reset**.
- **Open in another module:** take what you're working on further elsewhere: an airfoil into the Fluid Flow Sandbox
  (and back), a rocket engine's nozzle into Shocks & Nozzles or its chemistry into the CEA tool (and back), a ramp
  onto the θ–β–M chart (and back), and an engine cycle's flight condition into the inlet tool or Airspeeds, an airfoil into a wing (and a wing's root section
  back to the Airfoil Lab), and a wing's aircraft into Flight & Atmosphere.
- **Export:** hover any plot for a PNG image or its data as CSV; every visual view (flow fields, engine cut-aways,
  structures) has a button that saves it as a PNG.

## More

- [Validation](docs/validation.md): how every solver is checked against closed-form results, published data and reference codes
- [Development](docs/development.md): code layout, how modules, saving, export and search fit together, and adding a module
- Airfoil Lab's solver is a JavaScript port of [mfoil](LICENSE-mfoil.txt) by K. J. Fidkowski (MIT license).

## License

Copyright (C) 2026 Andrew Aguiar. Pteronautics is free software under the
[GNU General Public License v3.0](LICENSE): you may use, study, share and change it, but any copy or modified
version you distribute must keep this copyright notice, credit the original, and be released under the same license.
See [COPYRIGHT](COPYRIGHT) for details.
