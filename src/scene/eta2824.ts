import geometry from '../../data/eta2824-2.geometry.json';
import { build2824 } from './family2824';

export const buildEta2824 = () => build2824({
  geometry, rotorText: '2824-2   25 JEWELS', rotorEdge: 'curved', shockSpring: 'threeLobed', steadyPins: [],
});
