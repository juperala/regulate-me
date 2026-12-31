import type { MovementSpec } from '../sim/movement';
import { Rng } from '../sim/rng';
import type { Truth, Watch, WatchCondition } from '../sim/watch';

export type Difficulty = 'beginner' | 'enthusiast';
export type LevelId = 'levers' | 'read' | 'rate' | 'beat' | 'bench';
export const LEVELS: readonly LevelId[] = ['levers', 'read', 'rate', 'beat', 'bench'];

/** The game in order. Enthusiasts skip the lever tutorial. The bench has no end, so it comes last. */
export const TASKS = ['rate', 'beat'] as const;
const flow = (d: Difficulty): LevelId[] => [...(d === 'beginner' ? ['levers' as const] : []), ...TASKS, 'bench'];
/** Extras on the start screen, outside the main flow. */
export const PRACTICE: readonly LevelId[] = ['levers', 'read', 'bench'];

/** Where to go on: the first part not yet passed. */
export const resumeAt = (d: Difficulty, passed: (l: LevelId) => boolean): LevelId => flow(d).find((l) => !passed(l)) ?? 'bench';
/** What follows a finished part. Practice leads back into the main flow. */
export function following(l: LevelId, d: Difficulty, passed: (l: LevelId) => boolean): LevelId {
  if (l === 'levers') return 'rate';
  const f = flow(d), i = f.indexOf(l);
  return i < 0 ? resumeAt(d, passed) : f[i + 1] ?? 'bench';
}

/** Gameplay estimates, not factory limits. Change them here. */
export const TARGETS: Record<Difficulty, { rate: number; beatErrorMs: number }> = {
  beginner: { rate: 10, beatErrorMs: 0.6 },
  enthusiast: { rate: 5, beatErrorMs: 0.3 },
};
export const LOW_AMPLITUDE = 220;

export const FAULTS = ['fast', 'slow', 'beatError', 'lowAmplitude', 'healthy'] as const;
export type Fault = (typeof FAULTS)[number];
export const READ_ROUNDS = 5;

/** Degrees off centre that give the same beat error in ms on any movement; the figures below are for 21,600 vph. */
const beatScale = (spec: MovementSpec) => spec.vph / 21600;

export interface Setup { condition: Partial<WatchCondition>; liftAngle: number; seed: number }

/** A watch for the reading exercise: exactly one fault, clear for beginners and subtler for enthusiasts. */
export function faultyWatch(fault: Fault, difficulty: Difficulty, seed: number, spec: MovementSpec): Setup {
  const r = new Rng(seed), easy = difficulty === 'beginner';
  const c: Partial<WatchCondition> = { rate: r.range(-4, 4), restOffsetDeg: r.sign() * r.range(0, 0.5) };
  const rate = easy ? r.range(35, 90) : r.range(16, 40);
  if (fault === 'fast') c.rate = rate;
  if (fault === 'slow') c.rate = -rate;
  if (fault === 'beatError') c.restOffsetDeg = r.sign() * (easy ? r.range(5, 11) : r.range(2.6, 5));
  if (fault === 'lowAmplitude') c.dirt = easy ? r.range(0.8, 1) : r.range(0.6, 0.75);
  c.restOffsetDeg! *= beatScale(spec);
  return { condition: c, liftAngle: spec.liftAngleDeg, seed };
}

/** Beginners start close to the target. Enthusiasts get about 1.5 ms and 20-40 s/d on the display. */
export function levelWatch(level: Exclude<LevelId, 'read' | 'levers'>, difficulty: Difficulty, seed: number, spec: MovementSpec): Setup {
  const r = new Rng(seed), hard = difficulty === 'enthusiast';
  const c: Partial<WatchCondition> = { restOffsetDeg: r.sign() * r.range(0, 0.5) };
  if (!hard) {
    c.rate = r.sign() * r.range(14, 24);
    if (level !== 'rate') c.restOffsetDeg = r.sign() * r.range(2.2, 3.2);
    c.restOffsetDeg! *= beatScale(spec);
    return { condition: c, liftAngle: spec.liftAngleDeg, seed };
  }
  // From the drawer: nearly unwound, and the instrument at its default setting. Low wind costs
  // some rate, so the ranges are shifted to keep both the displayed and the true rate in 20-40.
  c.rate = r.sign() > 0 ? r.range(29, 40) : -r.range(20, 31);
  if (level !== 'rate') c.restOffsetDeg = r.sign() * r.range(3, 4);
  c.restOffsetDeg! *= beatScale(spec);
  c.wind = r.range(0.12, 0.3);
  if (level === 'bench') { c.magnetised = r.next() < 0.35; c.dirt = r.range(0, 0.25); }
  return { condition: c, liftAngle: 52, seed };
}

export interface Verdict { rate: boolean; beatError: boolean; pass: boolean }
/** Judge by the rounded values the player sees on the display. */
export function judge(t: Pick<Truth, 'rate' | 'beatErrorMs'>, difficulty: Difficulty): Verdict {
  const g = TARGETS[difficulty];
  const rate = Math.abs(Math.round(t.rate)) <= g.rate;
  const beatError = Math.round(t.beatErrorMs * 10) / 10 <= g.beatErrorMs;
  return { rate, beatError, pass: rate && beatError };
}

/** Seconds the readings must stay within the targets before the watch is checked. */
export const STEADY_SECONDS = 3;
export type Outcome = 'pass' | 'magnetised' | 'lowWind' | 'position';
/**
 * Called once the display has been steady within the targets. Says whether that will last when
 * the watch is wound, dial up and free of magnetism, and if not, what the player overlooked.
 */
export function outcome(w: Watch, difficulty: Difficulty): Outcome {
  if (w.magnetised) return 'magnetised';
  if (judge(w.truth({ wind: 1, position: 'dialUp' }), difficulty).pass) return 'pass';
  if (w.wind < 0.6) return 'lowWind';
  // Fully wound, dial up: what the display shows is what counts, noise included
  return w.position === 'dialUp' ? 'pass' : 'position';
}
