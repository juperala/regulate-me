import catalogData from '../../data/catalog.json';
import nh35 from '../../data/nh35.json';
import nh35Geometry from '../../data/nh35.geometry.json';
import type { MovementSpec, Position } from '../sim/movement';

export const movements: Record<string, MovementSpec> = {
  [nh35.id]: {
    id: nh35.id,
    name: nh35.name,
    vph: nh35.spec.vph.value,
    liftAngleDeg: nh35.spec.liftAngleDeg.value,
    powerReserveHours: nh35.spec.powerReserveHours.value,
    positions: nh35.spec.testPositions.value as Position[],
    curbPinRadiusMm: nh35Geometry.regulatingOrgan.curbPinRadiusApprox,
    model: nh35.model,
  },
};
/** The start screen's list. A movement without an id, or without data above, is shown as coming soon. */
export const catalog: { maker: string; movements: { name: string; id?: string }[] }[] = catalogData;
export const defaultMovement = nh35.id;
