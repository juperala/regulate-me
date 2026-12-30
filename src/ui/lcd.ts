import type { Reading, Timegrapher } from '../sim/timegrapher';
import { lcdText } from './lcd-font';

export const LCD_W = 320, LCD_H = 176;
const TOP = 38, BOTTOM = 163, SPAN_MS = 14; // the trace area covers 14 ms from edge to edge

export const signed = (v: number, digits = 0) => {
  const s = Math.abs(v).toFixed(digits);
  return (Number(s) === 0 ? '+' : v < 0 ? '-' : '+') + s;
};

/** Monochrome LCD. Only displays: every number comes from the timegrapher. */
export function drawLcd(g: CanvasRenderingContext2D, t: Timegrapher, r: Reading | null, vph: number, seconds: number, hold: boolean) {
  g.fillStyle = '#1238c8'; g.fillRect(0, 0, LCD_W, LCD_H);
  g.fillStyle = '#eaf3ff';
  const col = (i: number) => 5 + i * 80;
  ['RATE', 'AMPLITUDE', 'BEAT ERROR'].forEach((l, i) => lcdText(g, l, col(i), 5));
  const rate = r ? (Math.abs(r.rate) > 999 ? '----' : signed(r.rate)[0] + Math.abs(Math.round(r.rate)).toString().padStart(3, '0')) : '----';
  lcdText(g, rate, col(0), 16, 2); lcdText(g, 's/d', col(0) + 50, 23);
  lcdText(g, r ? String(Math.round(r.amplitude)).padStart(3, '0') + '°' : '---', col(1), 16, 2);
  lcdText(g, r ? Math.min(9.9, r.beatErrorMs).toFixed(1) : '-.-', col(2), 16, 2); lcdText(g, 'ms', col(2) + 40, 23);
  // The last field alternates every five seconds, as on the instrument
  if (Math.floor(seconds / 5) % 2 === 0) { lcdText(g, 'LIFT ANGLE', col(3), 5); lcdText(g, t.liftAngle.toFixed(0) + '°', col(3), 16, 2); }
  else { lcdText(g, 'BEAT', col(3), 5); lcdText(g, String(vph), col(3), 16, 2); }
  g.fillRect(0, TOP - 4, LCD_W, 1); g.fillRect(0, BOTTOM + 2, LCD_W, 1);
  for (let x = 0; x < LCD_W; x += 40) for (let y = TOP; y < BOTTOM; y += 8) g.fillRect(x, y, 1, 1);
  lcdText(g, `PERIOD:${t.periodSeconds}s`, 5, 168); lcdText(g, hold ? 'HOLD' : 'RUN', 290, 168);

  const height = BOTTOM - TOP, last = t.trace.at(-1);
  if (!last) return;
  for (const p of t.trace) {
    const x = LCD_W - 4 - (last.n - p.n);
    if (x < 0) continue;
    // Early beats (fast) climb. The trace wraps at the edges.
    const f = (((0.5 + p.offsetMs / SPAN_MS) % 1) + 1) % 1;
    g.fillRect(x, TOP + Math.floor(f * (height - 2)), 2, 2);
  }
}
