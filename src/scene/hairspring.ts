import * as THREE from 'three';

/** Flat spiral ribbon that winds and unwinds with the balance. Outer end fixed at the stud. */
export class Hairspring extends THREE.Mesh<THREE.BufferGeometry, THREE.Material> {
  private static readonly STEPS = 900;
  private readonly o: { inner: number; outer: number; turns: number; end: number; winding: 1 | -1 };

  /** `winding`: 1 when the coil runs counter-clockwise on its way out, -1 when clockwise. */
  constructor(material: THREE.Material, o: { inner: number; outer: number; turns: number; end: number; winding: 1 | -1; height: number }) {
    const n = Hairspring.STEPS + 1;
    const g = new THREE.BufferGeometry();
    const pos = new Float32Array(n * 6), nor = new Float32Array(n * 6), index: number[] = [];
    for (let i = 0; i < n; i++) {
      pos[i * 6 + 5] = o.height;
      if (i < n - 1) { const a = i * 2; index.push(a, a + 1, a + 2, a + 2, a + 1, a + 3); }
    }
    g.setAttribute('position', new THREE.BufferAttribute(pos, 3).setUsage(THREE.DynamicDrawUsage));
    g.setAttribute('normal', new THREE.BufferAttribute(nor, 3).setUsage(THREE.DynamicDrawUsage));
    g.setIndex(index);
    super(g, material);
    this.frustumCulled = false;
    this.o = o;
    this.pose(0, 0);
  }

  /** Both angles in radians: how far the balance has turned, and how far the stud has moved. */
  pose(balance: number, stud: number) {
    const { inner, outer, turns, end, winding } = this.o;
    const p = this.geometry.attributes.position!.array as Float32Array;
    const m = this.geometry.attributes.normal!.array as Float32Array;
    for (let i = 0; i <= Hairspring.STEPS; i++) {
      const s = i / Hairspring.STEPS; // 0 at the collet, 1 at the stud
      // The outermost half turn runs wider, as the coil does past the curb pins.
      const r = inner + (outer - inner) * s;
      const a = end + stud * s - winding * (1 - s) * turns * Math.PI * 2 + (1 - s) * balance;
      const c = Math.cos(a), k = Math.sin(a), j = i * 6;
      p[j] = p[j + 3] = c * r; p[j + 1] = p[j + 4] = k * r;
      m[j] = m[j + 3] = c; m[j + 1] = m[j + 4] = k;
    }
    this.geometry.attributes.position!.needsUpdate = true;
    this.geometry.attributes.normal!.needsUpdate = true;
  }
}
