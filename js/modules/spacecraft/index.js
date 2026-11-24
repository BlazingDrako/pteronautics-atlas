// Spacecraft Systems module: attitude dynamics, pointing with reaction wheels, thermal balance, power, and the
// communication link: the subsystems that keep a satellite alive and useful.
import { tabbedModule } from '../../lib/tabbed.js';

export const concepts = [
  { title: 'Euler\'s equations', html: '<p>In body axes aligned with the principal moments of inertia, a rigid body obeys</p><span class="eq">I₁ω̇₁ = (I₂ − I₃) ω₂ω₃ + T₁   (and cyclically)</span><p>With no torque, the angular momentum H = Iω is fixed in space and the kinetic energy ½ω·Iω is constant. The body\'s rotation axis wanders inside the body (the polhode) while H stays put.</p>' },
  { title: 'Spin stability and the major-axis rule', html: '<p>Spin about the axis of largest or smallest inertia is stable for a rigid body; about the intermediate axis it is not, and the body flips periodically (the Dzhanibekov or tennis-racket effect). Any energy dissipation, from fuel slosh to flexing antennas, leaves only the <b>major axis</b> stable, because for fixed |H| that is the state of lowest energy, E = H²/2I_max. Explorer 1 learned this in 1958.</p>' },
  { title: 'Nutation', html: '<p>A spinner disturbed by a small torque cones about its angular momentum. For an axisymmetric body with spin inertia I_s and transverse inertia I_t, the wobble circulates in body axes at</p><span class="eq">λ = (I_s − I_t)/I_t · ω_s</span><p>and the spin axis traces a cone about H. Nutation dampers dissipate the wobble on major-axis spinners.</p>' },
  { title: 'Quaternions', html: '<p>Attitude is stored as a unit quaternion q = (cos θ/2, ê sin θ/2), a rotation by θ about the axis ê. Its kinematics q̇ = ½ q ⊗ (0, ω) are linear and never singular, unlike Euler angles at gimbal lock. The error quaternion q_t* ⊗ q gives the shortest rotation (the eigenaxis) from the current to the target attitude.</p>' },
  { title: 'Reaction wheels and momentum', html: '<p>A reaction wheel turns the spacecraft by spinning up the other way: the total momentum of body plus wheels does not change. Wheels are limited by motor torque (how fast they can accelerate the body) and by top speed (how much momentum they can store). External disturbances add momentum that must eventually be removed by magnetorquers or thrusters: <b>momentum dumping</b>.</p>' },
  { title: 'Disturbance torques', html: '<p>Even in orbit a spacecraft is pushed around:</p><span class="eq">gravity gradient 3μ/(2r³)|I_z − I_y| sin 2θ    solar pressure (S/c)A(1+q) Δ    drag ½ρv²C_D A Δ    magnetic D·B</span><p>where Δ is the offset between the center of pressure and the center of mass and D the residual magnetic dipole. Drag and magnetism dominate in low orbit, solar pressure higher up.</p>' },
  { title: 'Eclipse and the beta angle', html: '<p>β is the angle between the Sun and the orbit plane. A circular orbit at height h spends a fraction</p><span class="eq">f_e = (1/π) arccos[ √(h² + 2R h) / ((R + h) cos β) ]</span><p>of each revolution in Earth\'s shadow, and none at all when β exceeds arcsin(R/(R + h)). β changes through the year as the orbit precesses, so thermal and power designs check its whole range.</p>' },
  { title: 'Radiative thermal balance', html: '<p>In vacuum a spacecraft can only lose heat by radiation. In steady state</p><span class="eq">α S A_⊥ + α S a F A + ε q_IR F A + Q_int = ε σ A T⁴</span><p>for sunlight, Earth albedo, Earth infrared and internal power. The ratio α/ε of the surface sets the temperature: white paint and mirrors run cold, black paint and bare metal hot. Multilayer insulation, radiators, heat pipes and heaters do the rest.</p>' },
  { title: 'Solar arrays and batteries', html: '<p>The array must carry the loads in sunlight and recharge the battery for eclipse:</p><span class="eq">P_sa = (P_e T_e/X_e + P_d T_d/X_d) / T_d</span><p>Cells deliver ηS (S ≈ 1361 W/m²) times losses and the cosine of the Sun angle, degrading a few percent a year from radiation. Battery capacity is the eclipse energy over the allowed depth of discharge, which shrinks as the number of charge cycles grows.</p>' },
  { title: 'The link budget', html: '<p>Received signal over noise, in decibels:</p><span class="eq">E_b/N₀ = P_t + G_t − L_s − L_other + G_r − 10 log T_sys + 228.6 − 10 log R_b</span><p>with free-space loss L_s = (4πd f/c)² and dish gain G = η(πDf/c)². The link closes when E_b/N₀ exceeds what the modulation and coding need for the error rate wanted, with a margin of a few dB.</p>' },
];

export const spacecraftModule = tabbedModule({
  id: 'spacecraft', title: 'Spacecraft Systems',
  sub: 'What keeps a satellite working: attitude, pointing, temperature, power and the radio link',
  concepts,
  tabs: [
    { id: 'dynamics', label: 'Attitude dynamics', load: () => import('./dynamicsTab.js').then(m => m.dynamicsTab) },
    { id: 'pointing', label: 'Pointing & wheels', load: () => import('./slewTab.js').then(m => m.slewTab) },
    { id: 'thermal', label: 'Thermal', load: () => import('./thermalTab.js').then(m => m.thermalTab) },
    { id: 'power', label: 'Power', load: () => import('./powerTab.js').then(m => m.powerTab) },
    { id: 'link', label: 'Link budget', load: () => import('./linkTab.js').then(m => m.linkTab) },
  ],
});
