/** 5x7 dot matrix font, one hex byte per column, lowest bit at the top. */
const F: Record<string, string> = {
  '0': '3E5149453E', '1': '00427F4000', '2': '4261514946', '3': '2141454B31', '4': '1814127F10', '5': '2745454539', '6': '3C4A494930', '7': '0171090503', '8': '3649494936', '9': '064949291E',
  '+': '08083E0808', '-': '0808080808', '.': '0060600000', '/': '2010080402', ':': '0036360000', '°': '0609090600', ' ': '0000000000',
  A: '7E1111117E', B: '7F49494936', C: '3E41414122', D: '7F4141221C', E: '7F49494941', F: '7F09090901', G: '3E4149497A', H: '7F0808087F', I: '00417F4100', J: '2040413F01', K: '7F08142241', L: '7F40404040', M: '7F020C027F',
  N: '7F0408107F', O: '3E4141413E', P: '7F09090906', Q: '3E4151215E', R: '7F09192946', S: '4649494931', T: '01017F0101', U: '3F4040403F', V: '1F2040201F', W: '3F4038403F', X: '6314081463', Y: '0708700807', Z: '6151494543',
  s: '4854545420', d: '384444487F', m: '7C04180478',
};
export function lcdText(g: CanvasRenderingContext2D, text: string, x: number, y: number, scale = 1) {
  for (const ch of text) {
    const bits = F[ch] ?? F[' ']!;
    for (let c = 0; c < 5; c++) {
      const col = parseInt(bits.slice(c * 2, c * 2 + 2), 16);
      for (let r = 0; r < 7; r++) if (col & (1 << r)) g.fillRect(x + c * scale, y + r * scale, scale, scale);
    }
    x += 6 * scale;
  }
}
