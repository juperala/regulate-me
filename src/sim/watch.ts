import { beatError, beatInterval, intervalFromRate, liftTime, rad, regulatorSensitivity } from './formulas';
import type { MovementSpec, Position } from './movement';
import { Rng } from './rng';

export interface WatchCondition {
  /** Rate with the levers where they start, fully wound, dial up. */
  rate: number;
  /** Balance rest position off centre, degrees. Causes beat error. */
  restOffsetDeg: number;
  /** 0 (stopped) to 1 (fully wound). */
  wind: number;
  /** 0 (clean) to 1 (needs a service). */
  dirt: number;
  magnetised: boolean;
  position: Position;
}

export interface Beat {
  time: number;
  side: 0 | 1;
  /** Seconds between the unlocking and drop sounds. */
  liftTime: number;
}

export interface Truth { rate: number; amplitude: number; beatErrorMs: number }

const healthy: WatchCondition = { rate: 0, restOffsetDeg: 0, wind: 1, dirt: 0, magnetised: false, position: 'dialUp' };
const POSITION_ANGLE: Record<Position, number | null> = { dialUp: null, '9up': 0, '6up': 90 };
const clamp = (v: number, lo: number, hi: number) => Math.max(lo, Math.min(hi, v));

/** A running watch. Pure: the caller supplies time and the seed. */
export class Watch {
  readonly spec: MovementSpec;
  /** Lever angles, degrees counter-clockwise from where they started. */
  regulatorDeg = 0;
  studDeg = 0;
  private c: WatchCondition;
  private rest: number;
  private rng: Rng;
  private now = 0;
  private centre: number; // time of the latest beat before beat error and noise
  private side: 0 | 1 = 0;

  constructor(spec: MovementSpec, condition: Partial<WatchCondition>, seed: number) {
    this.spec = spec;
    this.c = { ...healthy, ...condition };
    this.rest = this.c.restOffsetDeg;
    this.rng = new Rng(seed);
    this.centre = 0;
  }

  get time() { return this.now; }
  get wind() { return this.c.wind; }
  get position() { return this.c.position; }
  get magnetised() { return this.c.magnetised; }

  // --- commands -------------------------------------------------------------
  /** Positive = counter-clockwise. Away from the stud means a shorter spring and a faster watch. */
  moveRegulator(deg: number): number {
    const r = this.spec.model.leverRangeDeg;
    const moved = clamp(this.regulatorDeg + deg, -r, r) - this.regulatorDeg;
    this.regulatorDeg += moved;
    this.rest += moved * this.spec.model.restShiftPerRegulatorDeg;
    return moved;
  }
  /** Positive = counter-clockwise. On some movements friction drags the regulator along. */
  moveStud(deg: number): number {
    const m = this.spec.model;
    const moved = clamp(this.studDeg + deg, -m.leverRangeDeg, m.leverRangeDeg) - this.studDeg;
    this.studDeg += moved;
    this.regulatorDeg += moved * m.regulatorFollowsStud;
    this.rest += moved * m.restShiftPerStudDeg;
    return moved;
  }
  windFully() { this.c.wind = 1; }
  demagnetise() { this.c.magnetised = false; }
  setPosition(p: Position) { this.c.position = p; }

  // --- state ----------------------------------------------------------------
  /** Exact values, for judging a result. Pass conditions to ask "what if fully wound, dial up?". */
  truth(at: Partial<Pick<WatchCondition, 'wind' | 'position'>> = {}): Truth {
    const m = this.spec.model;
    const wind = at.wind ?? this.c.wind;
    const angle = POSITION_ANGLE[at.position ?? this.c.position];
    const slack = 1 - Math.sqrt(clamp(wind, 0, 1));

    let amplitude = m.amplitudeFullWindDialUpDeg - (angle === null ? 0 : m.amplitudeVerticalLossDeg);
    amplitude *= (1 - slack * (1 - m.amplitudeLowWindFactor)) * (1 - this.c.dirt * m.dirtAmplitudeLoss);

    // Only the distance between regulator and stud changes the active length.
    const gap = this.regulatorDeg - this.studDeg;
    let rate = this.c.rate + gap * this.spec.fasterDirection * regulatorSensitivity(this.spec.curbPinRadiusMm, m.activeHairspringLengthMm);
    rate += slack * m.lowWindRateSecPerDay;
    if (angle !== null) rate += m.poiseRateSecPerDay * Math.cos(rad(angle - m.poiseAngleDeg));
    if (this.c.magnetised) rate += m.magnetismRateSecPerDay;

    return { rate, amplitude, beatErrorMs: beatError(this.spec.vph, this.rest, amplitude) * 1000 };
  }

  /** Runs the watch to `time` and returns the beats heard on the way, in order. */
  advance(time: number): Beat[] {
    const beats: Beat[] = [];
    if (time <= this.now) return beats;
    const { spec, c } = this;
    c.wind = Math.max(0, c.wind - (time - this.now) / (spec.powerReserveHours * 3600));
    const m = spec.model;
    const t = this.truth();
    const interval = intervalFromRate(beatInterval(spec.vph), t.rate);
    const noise = (m.tickNoiseMs + c.dirt * m.dirtNoiseMs + (c.magnetised ? m.magnetismNoiseMs : 0)) / 1000;
    const offset = ((this.rest < 0 ? -1 : 1) * t.beatErrorMs) / 2000;
    const lift = liftTime(spec.vph, spec.liftAngleDeg, t.amplitude);

    while (this.centre + interval <= time) {
      this.centre += interval;
      this.side = this.side === 0 ? 1 : 0;
      beats.push({
        time: this.centre + (this.side ? offset : -offset) + this.rng.normal() * noise,
        side: this.side,
        liftTime: lift * (1 + this.rng.normal() * (0.006 + noise * 40)),
      });
    }
    this.now = time;
    return beats;
  }

  /** Balance angle for the picture, degrees. */
  balanceAngle(): number {
    const t = this.truth();
    const phase = (this.now - this.centre) / intervalFromRate(beatInterval(this.spec.vph), t.rate);
    return (this.side ? 1 : -1) * t.amplitude * Math.sin(Math.PI * phase) + this.rest;
  }
}
