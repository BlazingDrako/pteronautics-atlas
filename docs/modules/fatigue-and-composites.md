# Fatigue & Composites

[← Back to the README](../../README.md)

How structures wear out and what they are made of (`js/solvers/materials.js`, no DOM). Material data are typical
handbook values for learning (Shigley, MMPDS, Dowling, Tsai & Hahn, Ashby); check a design handbook before relying on them.

- **S–N & mean stress**: S–N curves for steels, aluminum, titanium and Inconel (Basquin's law from 0.9·Su at 10³ cycles to
  the endurance limit or the 5×10⁸-cycle strength), Marin factors for surface, size, load type and reliability, notch
  sensitivity and the fatigue notch factor K_f, Goodman, Gerber, Soderberg, Morrow and Smith–Watson–Topper corrections on a
  Haigh diagram with the yield line, predicted life, fatigue and yield safety factors, and the load cycle.
- **Load spectrum & Miner**: ground–air–ground flights with exponentially distributed gusts, high–low or low–high blocks, or
  narrow-band random loading; three-point rainflow counting (ASTM E1049); Palmgren–Miner damage cycle by cycle with a
  mean-stress correction; the share of cycles and of damage by range, the most damaging cycles, and the life in flights.
- **Fracture & crack growth**: K = Yσ√(πa) for center, single-edge and double-edge cracks in finite plates and cracks in
  wide plates; the critical crack from K_Ic or net-section yield; Paris or Walker crack growth with a threshold, integrated
  from the initial flaw to failure; inspection intervals from the detectable crack; Irwin plastic zones and the ASTM E399
  plane-strain thickness. A plate where the crack grows cycle by cycle, with a–N, da/dN–ΔK and K–a plots.
- **Laminates**: classical lamination theory for six carbon, boron, Kevlar and glass plies; stacking sequences typed in
  standard notation ([0/±45/90]s, [0_2/90]2s); the ABD matrix, effective moduli, symmetric and balanced checks; ply
  stresses in fiber axes through the thickness; Tsai–Wu, Tsai–Hill and maximum-stress strength ratios; progressive (ply
  discount) failure from first-ply to last-ply failure; the laminate's stiffness in every direction.
- **Material selection**: an Ashby chart of 27 metals, composites, polymers, ceramics, woods and foams (stiffness or strength
  against density, log axes), performance indices for ties, beams and panels with the guide line through a reference
  material, and every material ranked by the mass it would need.
