import * as THREE from 'three';
import type { Materials } from './materials';
import { D, disc, solid } from './shapes';

/** Parts that every movement uses. */
export function screw(m: Materials, r: number, x: number, y: number, z: number, turn: number): THREE.Group {
  const g = new THREE.Group();
  const a = Math.asin(0.13); // two halves with the slot between them
  for (const half of [0, Math.PI]) {
    const s = new THREE.Shape();
    s.absarc(0, 0, r, half + a, half + Math.PI - a, false);
    s.closePath();
    g.add(new THREE.Mesh(solid(s, 0, 0.3, 0.05), m.polished));
  }
  g.add(new THREE.Mesh(solid(disc(r * 0.95), 0, 0.12, 0), m.engraving));
  const sink = new THREE.Mesh(new THREE.RingGeometry(r, r * 1.16, 40), m.dark);
  sink.position.z = 0.012;
  g.add(sink);
  g.position.set(x, y, z);
  g.rotation.z = turn;
  return g;
}
export function jewel(m: Materials, r: number, x: number, y: number, z: number): THREE.Group {
  const g = new THREE.Group();
  g.add(new THREE.Mesh(new THREE.TorusGeometry(r * 1.12, r * 0.14, 10, 36), m.polished));
  const stone = new THREE.Mesh(new THREE.SphereGeometry(r * 1.08, 28, 14), m.ruby);
  stone.scale.z = 0.22;
  g.add(stone);
  const pivot = new THREE.Mesh(new THREE.SphereGeometry(r * 0.24, 14, 8), m.dark);
  pivot.position.z = r * 0.2;
  g.add(pivot);
  g.position.set(x, y, z);
  return g;
}
/** Text around the rotor hub. Calibre and jewel count only: no maker's name or logo. */
export function hubText(top: string, bottom = ''): THREE.Mesh {
  const c = document.createElement('canvas');
  c.width = c.height = 1024;
  const g = c.getContext('2d')!;
  g.translate(512, 512);
  g.font = '600 74px "Saira Semi Condensed", sans-serif';
  g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillStyle = '#3b3a37';
  const ring = (text: string, mid: number) => {
    const step = 0.133;
    [...text].forEach((ch, i) => {
      g.save(); g.rotate(mid + (i - (text.length - 1) / 2) * step); g.translate(0, -408); g.fillText(ch, 0, 0); g.restore();
    });
  };
  ring(top, 0); ring(bottom, Math.PI);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8;
  return new THREE.Mesh(new THREE.PlaneGeometry(10.4, 10.4), new THREE.MeshStandardMaterial({ map: t, transparent: true, roughness: 0.8, polygonOffset: true, polygonOffsetFactor: -2 }));
}

const GHOSTS = 26;
/** Balance spokes drawn several times over, so that they smear at speed as in a photograph. */
export class BlurredSpokes extends THREE.InstancedMesh<THREE.BufferGeometry, THREE.Material> {
  private readonly turn = new THREE.Matrix4();
  constructor(geometry: THREE.BufferGeometry, material: THREE.Material) {
    const own = material.clone();
    own.transparent = true;
    super(geometry, own, GHOSTS);
    this.frustumCulled = false;
  }
  /** Degrees; `blur` is how far the balance turns during one frame. */
  pose(balance: number, blurDeg: number) {
    const blur = Math.min(90, Math.abs(blurDeg));
    const n = Math.max(1, Math.min(GHOSTS, Math.round(blur / 3.5)));
    this.count = n;
    for (let i = 0; i < n; i++) this.setMatrixAt(i, this.turn.makeRotationZ((balance - (n > 1 ? (i / (n - 1) - 0.5) * blur : 0)) * D));
    this.instanceMatrix.needsUpdate = true;
    this.material.opacity = n === 1 ? 1 : Math.max(0.07, 1.6 / n);
    this.material.depthWrite = n === 1;
  }
}
