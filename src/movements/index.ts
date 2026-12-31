import catalogData from '../../data/catalog.json';
import eta2824 from '../../data/eta2824-2.json';
import eta2824Geometry from '../../data/eta2824-2.geometry.json';
import nh35 from '../../data/nh35.json';
import nh35Geometry from '../../data/nh35.geometry.json';
import sw200 from '../../data/sw200-1.json';
import sw200Geometry from '../../data/sw200-1.geometry.json';
import type { MovementSpec, Position } from '../sim/movement';

/** The regulator speeds the watch up by moving away from the stud, whichever side of it that is. */
const fasterDirection = (g: { regulatorArmAngle: number; studArmAngle: number }): 1 | -1 =>
  Math.sin(((g.regulatorArmAngle - g.studArmAngle) * Math.PI) / 180) > 0 ? 1 : -1;

const all: MovementSpec[] = [
  {
    id: nh35.id,
    name: nh35.name,
    vph: nh35.spec.vph.value,
    liftAngleDeg: nh35.spec.liftAngleDeg.value,
    powerReserveHours: nh35.spec.powerReserveHours.value,
    positions: nh35.spec.testPositions.value as Position[],
    curbPinRadiusMm: nh35Geometry.regulatingOrgan.curbPinRadiusApprox,
    fasterDirection: fasterDirection(nh35Geometry.regulatingOrgan),
    model: nh35.model,
  },
  {
    id: eta2824.id,
    name: eta2824.name,
    vph: eta2824.spec.vph.value,
    liftAngleDeg: eta2824.spec.liftAngleDeg.value,
    powerReserveHours: eta2824.spec.powerReserveHours.value,
    positions: eta2824.model.testPositions as Position[],
    curbPinRadiusMm: eta2824Geometry.regulatingOrgan.curbPinRadiusApprox,
    fasterDirection: fasterDirection(eta2824Geometry.regulatingOrgan),
    model: eta2824.model,
  },
  {
    id: sw200.id,
    name: sw200.name,
    vph: sw200.spec.vph.value,
    liftAngleDeg: sw200.spec.liftAngleDeg.value,
    powerReserveHours: sw200.spec.powerReserveHours.value,
    positions: sw200.spec.testPositions.value as Position[],
    curbPinRadiusMm: sw200Geometry.regulatingOrgan.curbPinRadiusApprox,
    fasterDirection: fasterDirection(sw200Geometry.regulatingOrgan),
    model: sw200.model,
  },
];
export const movements: Record<string, MovementSpec> = Object.fromEntries(all.map((m) => [m.id, m]));
/** The start screen's list. A movement without an id, or without data above, is shown as coming soon. */
export const catalog: { maker: string; movements: { name: string; id?: string }[] }[] = catalogData;
export const defaultMovement = nh35.id;
