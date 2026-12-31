import { describe, expect, it } from 'vitest';
import { movements } from '../src/movements';
import * as f from '../src/sim/formulas';
import { Timegrapher } from '../src/sim/timegrapher';
import { Watch, type WatchCondition } from '../src/sim/watch';

const nh35 = movements.nh35!;
const watch = (c: Partial<WatchCondition> = {}, seed = 1) => new Watch(nh35, c, seed);
const measure = (w: Watch, lift = 53, seconds = 20) => {
  const t = new Timegrapher(nh35.vph);
  t.liftAngle = lift;
  t.periodSeconds = 20;
  for (const b of w.advance(w.time + seconds)) t.hear(b);
  return t.reading()!;
};

describe('reference values in docs/SIMULATION.md', () => {
  it('beat interval', () => expect(f.beatInterval(21600) * 1000).toBeCloseTo(166.667, 3));
  it('lift crossing time', () => expect(f.liftTime(21600, 53, 270) * 1000).toBeCloseTo(10.431, 3));
  it('wrong lift angle gives a wrong amplitude', () =>
    expect(f.amplitudeFromLiftTime(21600, 52, f.liftTime(21600, 53, 270))).toBeCloseTo(264.9, 1));
  it('beat error', () => expect(f.beatError(21600, 1, 270) * 1000).toBeCloseTo(0.393, 3));
  it('regulator sensitivity', () => expect(f.regulatorSensitivity(2.35, 100)).toBeCloseTo(17.7, 1));
  it('rate and interval are inverse', () => {
    const t = f.beatInterval(21600);
    expect(f.rateFromInterval(t, f.intervalFromRate(t, 37))).toBeCloseTo(37, 6);
  });
});

describe('levers', () => {
  it('regulator away from the stud makes the watch faster', () => {
    const w = watch();
    w.moveRegulator(1);
    expect(w.truth().rate).toBeCloseTo(17.7, 1);
  });
  it('stud corrects beat error and disturbs the rate', () => {
    const w = watch({ restOffsetDeg: 6 });
    expect(w.truth().beatErrorMs).toBeGreaterThan(2);
    w.moveStud(-6);
    expect(w.truth().beatErrorMs).toBeCloseTo(0, 6);
    expect(w.regulatorDeg).toBeCloseTo(-4.8, 6);
    expect(w.truth().rate).toBeCloseTo(1.2 * 17.72, 1);
  });
  it('faster is the way the pins move off the stud, whichever side they are on', () => {
    expect(nh35.fasterDirection).toBe(1);
    const eta = movements['eta2824-2']!;
    expect(movements['sw200-1']!.fasterDirection).toBe(-1);
    expect(eta.fasterDirection).toBe(-1);
    const w = new Watch(eta, {}, 1);
    w.moveRegulator(-1);
    expect(w.truth().rate).toBeCloseTo(f.regulatorSensitivity(eta.curbPinRadiusMm, eta.model.activeHairspringLengthMm), 6);
  });
  it('a regulator that is held stays put when the stud moves, so the rate changes more', () => {
    const w = new Watch(movements['eta2824-2']!, {}, 1);
    w.moveStud(1);
    expect(w.regulatorDeg).toBe(0);
    expect(w.truth().rate).toBeGreaterThan(15);
  });
  it('levers stop at the end of their range', () => {
    const w = watch();
    expect(w.moveRegulator(100)).toBe(nh35.model.leverRangeDeg);
    expect(w.moveRegulator(1)).toBe(0);
  });
});

describe('other effects', () => {
  it('low wind lowers amplitude and changes the rate', () => {
    const w = watch({ wind: 0.2 });
    expect(w.truth().amplitude).toBeLessThan(w.truth({ wind: 1 }).amplitude - 30);
    expect(w.truth().rate).toBeLessThan(0);
    w.windFully();
    expect(w.truth()).toEqual(w.truth({ wind: 1 }));
  });
  it('vertical positions lose amplitude and differ in rate', () => {
    const w = watch();
    expect(w.truth({ position: '9up' }).amplitude).toBe(245);
    expect(w.truth({ position: '9up' }).rate).not.toBeCloseTo(w.truth({ position: '6up' }).rate, 1);
  });
  it('magnetism makes the watch gain until demagnetised', () => {
    const w = watch({ magnetised: true });
    expect(w.truth().rate).toBe(90);
    w.demagnetise();
    expect(w.truth().rate).toBe(0);
  });
  it('dirt lowers amplitude', () => expect(watch({ dirt: 1 }).truth().amplitude).toBeCloseTo(165, 6));
});

describe('timegrapher', () => {
  it.each([
    { rate: 42, restOffsetDeg: 7 }, { rate: -65, restOffsetDeg: -3 }, { rate: 0, restOffsetDeg: 0.2 },
  ])('measures $rate s/d with rest offset $restOffsetDeg', (c) => {
    const w = watch(c);
    const truth = w.truth(), r = measure(w);
    expect(Math.abs(r.rate - truth.rate)).toBeLessThan(0.5);
    expect(Math.abs(r.amplitude - truth.amplitude)).toBeLessThan(2);
    expect(Math.abs(r.beatErrorMs - truth.beatErrorMs)).toBeLessThan(0.05);
  });
  it('reads low when the lift angle is set too low', () => {
    expect(measure(watch(), 50).amplitude).toBeLessThan(measure(watch(), 53).amplitude - 10);
  });
  it('shows nothing until it has heard enough', () => {
    const t = new Timegrapher(nh35.vph);
    for (const b of watch().advance(1)) t.hear(b);
    expect(t.reading()).toBeNull();
  });
  it('counts every beat in the trace, even with a large rate and beat error', () => {
    const t = new Timegrapher(nh35.vph);
    for (const b of watch({ rate: 400, restOffsetDeg: 12 }).advance(40)) t.hear(b);
    expect(t.trace.at(-1)!.n - t.trace[0]!.n).toBe(t.trace.length - 1);
  });
});

it('the same seed gives the same beats, however time is sliced', () => {
  const run = (step: number, seed = 5) => {
    const w = watch({ rate: 20, dirt: 0.5, restOffsetDeg: 2 }, seed);
    const out: number[] = [];
    for (let i = 1; i * step <= 10; i++) out.push(...w.advance(i * step).map((b) => b.time));
    return out.slice(0, 50);
  };
  expect(run(1)).toEqual(run(1));
  expect(run(1)).not.toEqual(run(1, 6));
  run(0.25).forEach((t, i) => expect(t).toBeCloseTo(run(1)[i]!, 4));
});
