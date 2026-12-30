import type { Beat } from '../sim/watch';

/** Plays the beats the simulation produced: unlocking, impulse and drop. */
export class Ticker {
  private ctx: AudioContext | null = null;
  private click: AudioBuffer | null = null;
  private offset: number | null = null;
  on = false;

  /** Call from a click: browsers block sound otherwise. */
  async toggle(): Promise<boolean> {
    if (!this.ctx) {
      this.ctx = new AudioContext();
      const n = Math.floor(this.ctx.sampleRate * 0.012);
      this.click = this.ctx.createBuffer(1, n, this.ctx.sampleRate);
      const d = this.click.getChannelData(0);
      let s = 1;
      for (let i = 0; i < n; i++) { s = (s * 16807) % 2147483647; d[i] = ((s / 1073741823.5) - 1) * Math.exp(-i / (n * 0.14)); }
    }
    await this.ctx.resume();
    this.on = !this.on; this.offset = null;
    return this.on;
  }
  play(beats: Beat[], now: number) {
    const { ctx, click } = this;
    if (!this.on || !ctx || !click) return;
    const drift = ctx.currentTime + 0.06 - now;
    if (this.offset === null || Math.abs(this.offset - drift) > 0.1) this.offset = drift;
    for (const b of beats) for (const [at, gain, hz] of [[0, 0.16, 5200], [b.liftTime * 0.35, 0.09, 6800], [b.liftTime, 0.3, b.side ? 3900 : 4300]] as const) {
      const src = ctx.createBufferSource(), f = ctx.createBiquadFilter(), g = ctx.createGain();
      src.buffer = click; f.type = 'bandpass'; f.frequency.value = hz; f.Q.value = 2.2; g.gain.value = gain;
      src.connect(f).connect(g).connect(ctx.destination);
      src.start(Math.max(ctx.currentTime, b.time + this.offset + at));
    }
  }
}
