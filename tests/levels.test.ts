import { describe, expect, it } from 'vitest';
import { FAULTS, LOW_AMPLITUDE, TARGETS, faultyWatch, following, judge, levelWatch, outcome, resumeAt } from '../src/game/levels';
import { languages, pickLanguage } from '../src/i18n';
import { en } from '../src/i18n/en';
import { movements } from '../src/movements';
import { Watch } from '../src/sim/watch';

const spec = movements.nh35!;
const seeds = Array.from({ length: 200 }, (_, i) => i + 1);

const everyGame = Object.values(movements).flatMap((m) => (['beginner', 'enthusiast'] as const).map((d) => [m.name, d, m] as const));
describe.each(everyGame)('%s, %s', (_name, d, spec) => {
  it('reading exercise shows exactly the fault it claims', () => {
    for (const fault of FAULTS) for (const seed of seeds) {
      const s = faultyWatch(fault, d, seed, spec);
      const t = new Watch(spec, s.condition, seed).truth();
      const seen = {
        fast: t.rate > 14, slow: t.rate < -14, beatError: t.beatErrorMs > 0.8, lowAmplitude: t.amplitude < LOW_AMPLITUDE,
      };
      expect(Object.entries(seen).filter(([, v]) => v).map(([k]) => k)).toEqual(fault === 'healthy' ? [] : [fault]);
    }
  });
  it.each(['rate', 'beat', 'bench'] as const)('level %s starts failed and can always be solved', (level) => {
    for (const seed of seeds) {
      const s = levelWatch(level, d, seed, spec);
      const w = new Watch(spec, s.condition, seed);
      expect(judge(w.truth({ wind: 1, position: 'dialUp' }), d).pass).toBe(false);
      w.windFully(); w.demagnetise();
      // Play like a person: walk each lever in 0.1 degree steps towards a better reading
      const walk = (move: (x: number) => void, cost: () => number) => {
        for (const dir of [0.1, -0.1]) for (let c = cost(); ; c = cost()) { move(dir); if (cost() >= c) { move(-dir); break; } }
      };
      walk((x) => w.moveStud(x), () => w.truth().beatErrorMs);
      walk((x) => w.moveRegulator(x), () => Math.abs(w.truth().rate));
      expect(judge(w.truth({ wind: 1, position: 'dialUp' }), d).pass).toBe(true);
    }
  });
  it('starts as far off as the player asked for', () => {
    for (const level of ['rate', 'beat', 'bench'] as const) for (const seed of seeds) {
      const s = levelWatch(level, d, seed, spec);
      if (s.condition.magnetised) continue;
      const w = new Watch(spec, s.condition, seed);
      for (const t of [w.truth(), w.truth({ wind: 1 })]) {
        const [lo, hi] = d === 'beginner' ? [14, 24] : [20, 40];
        expect(Math.abs(t.rate)).toBeGreaterThanOrEqual(lo!);
        expect(Math.abs(t.rate)).toBeLessThanOrEqual(hi!);
        if (level === 'rate') continue;
        expect(t.beatErrorMs).toBeGreaterThan(d === 'beginner' ? 0.65 : 1.1);
        expect(t.beatErrorMs).toBeLessThan(d === 'beginner' ? 1.3 : 2.1);
      }
    }
  });
  it('one coarse step can overshoot, one fine step cannot', () => {
    const w = new Watch(spec, {}, 1);
    w.moveRegulator(0.1 * spec.fasterDirection);
    expect(w.truth().rate).toBeLessThan(TARGETS[d].rate);
    w.moveRegulator(0.9 * spec.fasterDirection);
    expect(w.truth().rate).toBeGreaterThan(TARGETS[d].rate);
  });
});

it('every language uses the same placeholders as English', () => {
  const walk = (a: unknown, b: unknown, path: string) => {
    if (typeof a === 'string') {
      const marks = (s: string) => (s.match(/\{\w+\}/g) ?? []).sort().join();
      expect(marks(b as string), path).toBe(marks(a));
      expect(!!b, `${path} translated`).toBe(!!a);
    } else for (const k in a as object) walk((a as never)[k], (b as never)[k], `${path}.${k}`);
  };
  for (const [k, l] of Object.entries(languages)) walk(en, l.messages, k);
});

it('leads from the tutorial through both tasks to the bench', () => {
  const none = () => false;
  expect(resumeAt('beginner', none)).toBe('levers');
  expect(resumeAt('enthusiast', none)).toBe('rate');
  expect(resumeAt('beginner', () => true)).toBe('bench');
  expect(['levers', 'rate', 'beat', 'bench'].map((l) => following(l as 'rate', 'beginner', none))).toEqual(['rate', 'beat', 'bench', 'bench']);
  expect(following('read', 'beginner', (l) => l === 'levers')).toBe('rate');
});

describe('automatic check', () => {
  const at = (c: object) => outcome(new Watch(spec, c, 1), 'enthusiast');
  it('passes a watch that will stay good', () => expect(at({ rate: 3 })).toBe('pass'));
  it('names what the player overlooked', () => {
    // Each of these shows a rate within 5 s/d on the display
    expect(at({ rate: -88, magnetised: true })).toBe('magnetised');
    expect(at({ rate: 7, wind: 0.15 })).toBe('lowWind');
    expect(at({ rate: -8, position: '6up' })).toBe('position');
  });
});

it('follows the browser language until the player picks one', () => {
  expect(pickLanguage(null, 'fi-FI')).toBe('fi');
  expect(pickLanguage(null, 'fi')).toBe('fi');
  expect(pickLanguage(null, 'sv-FI')).toBe('en');
  expect(pickLanguage('en', 'fi-FI')).toBe('en');
  expect(pickLanguage('xx', 'en-GB')).toBe('en');
});
