import * as THREE from 'three';

/** Corner of an outline: x, y and rounding radius, in mm. */
export type Corner = readonly [x: number, y: number, r?: number];
export const D = Math.PI / 180;

/** Closed outline with rounded corners. */
export function outline<T extends THREE.Path>(corners: readonly Corner[], target: T): T {
  const n = corners.length;
  corners.forEach(([x, y, r = 0.3], i) => {
    const [px, py] = corners[(i + n - 1) % n]!;
    const [qx, qy] = corners[(i + 1) % n]!;
    const a = Math.hypot(px - x, py - y), b = Math.hypot(qx - x, qy - y);
    const ra = Math.min(r, a * 0.49), rb = Math.min(r, b * 0.49);
    const sx = x + ((px - x) / a) * ra, sy = y + ((py - y) / a) * ra;
    if (i === 0) target.moveTo(sx, sy); else target.lineTo(sx, sy);
    target.quadraticCurveTo(x, y, x + ((qx - x) / b) * rb, y + ((qy - y) / b) * rb);
  });
  target.closePath();
  return target;
}
export const plate = (corners: readonly Corner[]) => outline(corners, new THREE.Shape());

export function disc(r: number, hole = 0, x = 0, y = 0): THREE.Shape {
  const s = new THREE.Shape().absarc(x, y, r, 0, Math.PI * 2, false) as THREE.Shape;
  if (hole) s.holes.push(new THREE.Path().absarc(x, y, hole, 0, Math.PI * 2, true) as THREE.Path);
  return s;
}
export const hole = (shape: THREE.Shape, x: number, y: number, r: number) =>
  shape.holes.push(new THREE.Path().absarc(x, y, r, 0, Math.PI * 2, true) as THREE.Path);

/** Solid between z0 and z1 with polished (bevelled) edges. */
export function solid(shape: THREE.Shape, z0: number, z1: number, bevel = 0.06, curveSegments = 48): THREE.BufferGeometry {
  const b = Math.min(bevel, (z1 - z0) * 0.45);
  const g = new THREE.ExtrudeGeometry(shape, {
    depth: z1 - z0 - 2 * b, curveSegments,
    bevelEnabled: b > 0, bevelThickness: b, bevelSize: b, bevelOffset: -b, bevelSegments: 2,
  });
  g.translate(0, 0, z0 + b);
  return g;
}

export function gear(r: number, teeth: number, depth: number, bore: number): THREE.Shape {
  const s = new THREE.Shape();
  for (let i = 0; i < teeth; i++) {
    const at = (f: number, rr: number) => {
      const a = ((i + f) / teeth) * Math.PI * 2;
      return [Math.cos(a) * rr, Math.sin(a) * rr] as const;
    };
    if (i === 0) s.moveTo(...at(0, r - depth));
    s.lineTo(...at(0.22, r - depth));
    s.lineTo(...at(0.4, r - depth * 0.2));
    s.lineTo(...at(0.5, r));
    s.lineTo(...at(0.62, r));
    s.lineTo(...at(0.72, r - depth * 0.2));
    s.lineTo(...at(0.9, r - depth));
  }
  s.closePath();
  if (bore) hole(s, 0, 0, bore);
  return s;
}

/** Ring with a slotted arm, and optionally a pointer. Angles in degrees. */
export function lever(o: { outer: number; inner: number; arm: number; tip: number; half: number; pointer?: number }): THREE.Shape {
  const s = new THREE.Shape();
  const a = o.arm * D, w = Math.asin(o.half / o.outer);
  const u = [Math.cos(a), Math.sin(a)] as const, v = [-u[1], u[0]] as const;
  const p = (along: number, across: number) => [u[0] * along + v[0] * across, u[1] * along + v[1] * across] as const;
  const flare = 0.22;
  s.moveTo(...p(o.outer * Math.cos(w + flare), o.outer * Math.sin(w + flare)));
  if (o.pointer === undefined) {
    s.absarc(0, 0, o.outer, a + w + flare, a - w - flare + Math.PI * 2, false);
  } else {
    let q = o.pointer * D;
    while (q < a) q += Math.PI * 2;
    s.absarc(0, 0, o.outer, a + w + flare, q - 0.16, false);
    s.lineTo(Math.cos(q) * (o.outer + 0.42), Math.sin(q) * (o.outer + 0.42));
    s.absarc(0, 0, o.outer, q + 0.16, a - w - flare + Math.PI * 2, false);
  }
  s.quadraticCurveTo(...p(o.outer, -o.half), ...p(o.outer + 0.25, -o.half));
  s.lineTo(...p(o.tip, -o.half));
  s.quadraticCurveTo(...p(o.tip + o.half * 1.1, -o.half), ...p(o.tip + o.half * 1.1, 0));
  s.quadraticCurveTo(...p(o.tip + o.half * 1.1, o.half), ...p(o.tip, o.half));
  s.lineTo(...p(o.outer + 0.25, o.half));
  s.quadraticCurveTo(...p(o.outer, o.half), ...p(o.outer * Math.cos(w + flare), o.outer * Math.sin(w + flare)));
  hole(s, 0, 0, o.inner);
  const slot = new THREE.Path();
  const h = o.half * 0.36, from = o.outer - 0.05, to = o.tip - 0.1;
  slot.moveTo(...p(from, -h)); slot.lineTo(...p(from, h)); slot.lineTo(...p(to, h)); slot.lineTo(...p(to, -h));
  slot.closePath();
  s.holes.push(slot);
  return s;
}
