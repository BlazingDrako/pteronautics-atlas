// Concepts for Space Propulsion: one chapter per view, in view order. The view tasks fill the lists.
export const chapters = [
  { id: 'nuclear', title: 'Nuclear thermal', sub: 'Fission, the neutron chain and reactor-heated hydrogen', list: [] },
  { id: 'ep', title: 'EP fundamentals', sub: 'Jet power, efficiency and the best exhaust speed for a mission', list: [] },
  { id: 'thermal', title: 'Electrothermal', sub: 'Resistojets and arcjets: heating gas with electricity, and where the energy goes', list: [] },
  { id: 'particles', title: 'Charged particles', sub: 'How electric and magnetic fields move ions and electrons, and how they collide', list: [] },
  { id: 'ion', title: 'Ion engines', sub: 'Gridded electrostatic acceleration and the space-charge limit', list: [] },
  { id: 'hall', title: 'Hall thrusters', sub: 'Trapped electrons, the Hall current and hollow cathodes', list: [] },
  { id: 'em', title: 'Electromagnetic', sub: 'j × B: railguns, pulsed plasma thrusters and Lorentz force accelerators', list: [] },
  { id: 'beamed', title: 'Beamed & sails', sub: 'Power sent by beam, and thrust from light and the solar wind', list: [] },
];
export const concepts = chapters.flatMap(c => c.list);
