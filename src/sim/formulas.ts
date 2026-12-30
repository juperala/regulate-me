/** Balance relations from docs/SIMULATION.md sections 1-5. Seconds and degrees unless named otherwise. */
export const SECONDS_PER_DAY = 86400;
export const rad = (deg: number) => (deg * Math.PI) / 180;

export const beatInterval = (vph: number) => 3600 / vph;
export const angularFrequency = (vph: number) => (Math.PI * vph) / 3600;

export const rateFromInterval = (nominal: number, actual: number) => SECONDS_PER_DAY * (nominal / actual - 1);
export const intervalFromRate = (nominal: number, rate: number) => nominal / (1 + rate / SECONDS_PER_DAY);

/** Time the balance takes to cross the lift angle. */
export const liftTime = (vph: number, liftDeg: number, amplitudeDeg: number) =>
  (2 / angularFrequency(vph)) * Math.asin(Math.min(1, liftDeg / (2 * amplitudeDeg)));

/** What a timegrapher calculates from that time and the lift angle it was told. */
export const amplitudeFromLiftTime = (vph: number, liftDeg: number, seconds: number) =>
  liftDeg / (2 * Math.sin((angularFrequency(vph) * seconds) / 2));

export const beatError = (vph: number, restOffsetDeg: number, amplitudeDeg: number) =>
  (2 / angularFrequency(vph)) * Math.asin(Math.min(1, Math.abs(restOffsetDeg) / amplitudeDeg));

/** Seconds per day for each degree the curb pins move along the hairspring. */
export const regulatorSensitivity = (pinRadiusMm: number, activeLengthMm: number) =>
  (43200 * rad(1) * pinRadiusMm) / activeLengthMm;
