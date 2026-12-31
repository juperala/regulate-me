export type Position = 'dialUp' | '9up' | '6up';

/** Everything the simulation needs to know about a movement. Built from data/*.json. */
export interface MovementSpec {
  id: string;
  name: string;
  vph: number;
  liftAngleDeg: number;
  powerReserveHours: number;
  positions: readonly Position[];
  curbPinRadiusMm: number;
  /** Which way the regulator makes the watch faster: 1 = counter-clockwise, -1 = clockwise. */
  fasterDirection: 1 | -1;
  model: {
    activeHairspringLengthMm: number;
    regulatorFollowsStud: number;
    restShiftPerStudDeg: number;
    restShiftPerRegulatorDeg: number;
    leverRangeDeg: number;
    amplitudeFullWindDialUpDeg: number;
    amplitudeVerticalLossDeg: number;
    amplitudeLowWindFactor: number;
    lowWindRateSecPerDay: number;
    poiseRateSecPerDay: number;
    poiseAngleDeg: number;
    magnetismRateSecPerDay: number;
    tickNoiseMs: number;
    dirtAmplitudeLoss: number;
    dirtNoiseMs: number;
    magnetismNoiseMs: number;
  };
}
