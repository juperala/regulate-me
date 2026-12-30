import { amplitudeFromLiftTime, beatInterval, rateFromInterval } from './formulas';
import type { Beat } from './watch';

export interface Reading { rate: number; amplitude: number; beatErrorMs: number }
export interface TracePoint { n: number; offsetMs: number; side: 0 | 1 }

const TRACE_LENGTH = 320;
export const LIFT_RANGE = [30, 70] as const;
export const PERIODS = [4, 10, 20] as const;

/** Works only from the sounds it hears and its own settings, like the real instrument. */
export class Timegrapher {
  liftAngle = 52;
  periodSeconds: number = PERIODS[0];
  private beats: { n: number; beat: Beat }[] = [];
  readonly trace: TracePoint[] = [];
  private origin: number | null = null;
  private readonly vph: number;

  constructor(vph: number) { this.vph = vph; }

  setLiftAngle(deg: number) { this.liftAngle = Math.max(LIFT_RANGE[0], Math.min(LIFT_RANGE[1], deg)); }
  nextPeriod() { this.periodSeconds = PERIODS[(PERIODS.indexOf(this.periodSeconds as 4) + 1) % PERIODS.length]!; }
  /** Forget what was measured, for example after a lever has moved. The trace stays. */
  restart() { this.beats = []; }
  clear() { this.beats = []; this.trace.length = 0; this.origin = null; }

  hear(beat: Beat) {
    const nominal = beatInterval(this.vph);
    this.origin ??= beat.time;
    const last = this.trace.at(-1);
    // Count beats, not elapsed time, so a fast or slow watch drifts steadily across the trace.
    const lastTime = last ? this.origin + last.n * nominal + last.offsetMs / 1000 : this.origin;
    const n = last ? last.n + Math.max(1, Math.round((beat.time - lastTime) / nominal)) : 0;
    this.trace.push({ n, side: beat.side, offsetMs: (beat.time - this.origin - n * nominal) * 1000 });
    if (this.trace.length > TRACE_LENGTH) this.trace.shift();
    this.beats.push({ n, beat });
    while (beat.time - this.beats[0]!.beat.time > this.periodSeconds) this.beats.shift();
  }

  /** Null until enough beats have been heard. */
  reading(): Reading | null {
    if (this.beats.length < 16) return null;
    // One line per side with a shared slope: slope gives the rate, the gap between lines the beat error.
    const sides = ([0, 1] as const).map((s) => this.beats.filter((b) => b.beat.side === s));
    const mean = (v: number[]) => v.reduce((a, b) => a + b, 0) / v.length;
    const t0 = this.beats[0]!.beat.time;
    const n0 = this.beats[0]!.n;
    let sxy = 0, sxx = 0;
    const centres = sides.map((bs) => {
      const n = mean(bs.map((b) => b.n - n0)), t = mean(bs.map((b) => b.beat.time - t0));
      for (const b of bs) {
        sxy += (b.n - n0 - n) * (b.beat.time - t0 - t);
        sxx += (b.n - n0 - n) ** 2;
      }
      return { n, t };
    });
    const interval = sxy / sxx;
    const [a, b] = centres as [{ n: number; t: number }, { n: number; t: number }];
    const gap = (b.t - b.n * interval) - (a.t - a.n * interval);
    return {
      rate: rateFromInterval(beatInterval(this.vph), interval),
      amplitude: amplitudeFromLiftTime(this.vph, this.liftAngle, mean(this.beats.map((x) => x.beat.liftTime))),
      beatErrorMs: Math.abs(gap) * 1000,
    };
  }
}
