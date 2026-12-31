import geometry from '../../data/sw200-1.geometry.json';
import { build2824 } from './family2824';

const pin = geometry.steadyPins;
export const buildSw200 = () => build2824({
  geometry, rotorText: 'SW200-1   26 JEWELS', rotorEdge: 'straight', shockSpring: 'lyre',
  steadyPins: [
    [pin.sideBridge.x, pin.sideBridge.y, 1.4], [pin.autoBridge.x, pin.autoBridge.y, 2.8],
    [pin.stemSide.x, pin.stemSide.y, 1.5], [pin.cockFoot.x, pin.cockFoot.y, 1.5],
  ],
});
