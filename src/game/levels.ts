import type { MovementSpec } from '../sim/movement';
import { Rng } from '../sim/rng';
import type { Truth, WatchCondition } from '../sim/watch';

export type Difficulty = 'beginner' | 'hobbyist';
export type LevelId = 'read' | 'rate' | 'beat' | 'bench';
export const LEVELS: readonly LevelId[] = ['read', 'rate', 'beat', 'bench'];

/** Gameplay estimates, not factory limits. Change them here. */
export const TARGETS: Record<Difficulty, { rate: number; beatErrorMs: number }> = {
  beginner: { rate: 10, beatErrorMs: 0.6 },
  hobbyist: { rate: 5, beatErrorMs: 0.3 },
};
export const LOW_AMPLITUDE = 220;

export const FAULTS = ['fast', 'slow', 'beatError', 'lowAmplitude', 'healthy'] as const;
export type Fault = (typeof FAULTS)[number];
export const READ_ROUNDS = 5;

export interface Setup { condition: Partial<WatchCondition>; liftAngle: number; seed: number }

/** A watch for the reading exercise: exactly one fault, clear for beginners and subtler for hobbyists. */
export function faultyWatch(fault: Fault, difficulty: Difficulty, seed: number, spec: MovementSpec): Setup {
  const r = new Rng(seed), easy = difficulty === 'beginner';
  const c: Partial<WatchCondition> = { rate: r.range(-4, 4), restOffsetDeg: r.sign() * r.range(0, 0.5) };
  const rate = easy ? r.range(35, 90) : r.range(16, 40);
  if (fault === 'fast') c.rate = rate;
  if (fault === 'slow') c.rate = -rate;
  if (fault === 'beatError') c.restOffsetDeg = r.sign() * (easy ? r.range(5, 11) : r.range(2.6, 5));
  if (fault === 'lowAmplitude') c.dirt = easy ? r.range(0.8, 1) : r.range(0.6, 0.75);
  return { condition: c, liftAngle: spec.liftAngleDeg, seed };
}

export function levelWatch(level: Exclude<LevelId, 'read'>, difficulty: Difficulty, seed: number, spec: MovementSpec): Setup {
  const r = new Rng(seed), hard = difficulty === 'hobbyist';
  const c: Partial<WatchCondition> = { rate: r.sign() * r.range(25, 75), restOffsetDeg: r.sign() * r.range(0, 0.5) };
  if (level !== 'rate') c.restOffsetDeg = r.sign() * r.range(5, 11);
  // Hobbyists get a watch from the drawer and an instrument at its default setting
  if (hard) c.wind = r.range(0.12, 0.3);
  if (level === 'bench') {
    c.magnetised = r.next() < 0.35;
    c.wind = r.range(0.15, 1);
    c.dirt = r.range(0, 0.25);
  }
  return { condition: c, liftAngle: hard || level === 'bench' ? 52 : spec.liftAngleDeg, seed };
}

export interface Verdict { rate: boolean; beatError: boolean; pass: boolean }
/** Judge by the rounded values the player sees on the display. */
export function judge(t: Pick<Truth, 'rate' | 'beatErrorMs'>, difficulty: Difficulty): Verdict {
  const g = TARGETS[difficulty];
  const rate = Math.abs(Math.round(t.rate)) <= g.rate;
  const beatError = Math.round(t.beatErrorMs * 10) / 10 <= g.beatErrorMs;
  return { rate, beatError, pass: rate && beatError };
}
