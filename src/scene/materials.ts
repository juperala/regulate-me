import * as THREE from 'three';
import { Rng } from '../sim/rng';

type Paint = (g: CanvasRenderingContext2D, size: number, rng: Rng) => void;
function texture(size: number, mm: number, paint: Paint): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = c.height = size;
  paint(c.getContext('2d')!, size, new Rng(7));
  const t = new THREE.CanvasTexture(c);
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.repeat.setScalar(1 / mm); // outlines are in mm, and so are their UVs
  t.anisotropy = 8;
  return t;
}

/** Straight brushing: long fine scratches. Used as roughness and bump. */
const brushed = (angle: number) => {
  const t = texture(1024, 9, (g, s, r) => {
    g.fillStyle = '#8c8c8c'; g.fillRect(0, 0, s, s);
    for (let i = 0; i < 5200; i++) {
      const v = Math.floor(r.range(70, 215));
      g.strokeStyle = `rgba(${v},${v},${v},${r.range(0.08, 0.5)})`;
      g.lineWidth = r.range(0.5, 1.8);
      const y = r.next() * s, x = r.next() * s, l = r.range(120, 900);
      for (const o of [0, -s]) { g.beginPath(); g.moveTo(x + o, y); g.lineTo(x + o + l, y); g.stroke(); }
    }
  });
  t.rotation = angle;
  return t;
};
const grain = () => texture(512, 5, (g, s, r) => {
  const d = g.createImageData(s, s);
  for (let i = 0; i < d.data.length; i += 4) {
    const v = 128 + r.normal() * 32;
    d.data[i] = d.data[i + 1] = d.data[i + 2] = v; d.data[i + 3] = 255;
  }
  g.putImageData(d, 0, 0);
});
/** Circular brushing, centred on the part. The part spans `mm` and is centred on its own origin. */
const circular = (mm: number) => {
  const t = texture(1024, mm, (g, s, r) => {
    g.fillStyle = '#8a8a8a'; g.fillRect(0, 0, s, s);
    for (let i = 0; i < 2600; i++) {
      const v = Math.floor(r.range(60, 220));
      g.strokeStyle = `rgba(${v},${v},${v},${r.range(0.08, 0.4)})`;
      g.lineWidth = r.range(0.5, 1.6);
      const a = r.range(0, 7);
      g.beginPath(); g.arc(s / 2, s / 2, r.next() * s * 0.72, a, a + r.range(0.4, 3)); g.stroke();
    }
  });
  t.offset.set(0.5, 0.5);
  return t;
};

/** Sunburst brushing: scratches running out from the centre of the part. */
const sunburst = (mm: number) => {
  const t = texture(1024, mm, (g, s, r) => {
    g.fillStyle = '#8a8a8a'; g.fillRect(0, 0, s, s);
    for (let i = 0; i < 5200; i++) {
      const v = Math.floor(r.range(60, 220)), a = r.range(0, Math.PI * 2), from = r.range(0.04, 0.62) * s, to = from + r.range(0.05, 0.3) * s;
      g.strokeStyle = `rgba(${v},${v},${v},${r.range(0.1, 0.45)})`;
      g.lineWidth = r.range(0.5, 1.7);
      g.beginPath(); g.moveTo(s / 2 + Math.cos(a) * from, s / 2 + Math.sin(a) * from); g.lineTo(s / 2 + Math.cos(a) * to, s / 2 + Math.sin(a) * to); g.stroke();
    }
  });
  t.offset.set(0.5, 0.5);
  return t;
};

const metal = (o: THREE.MeshPhysicalMaterialParameters) => new THREE.MeshPhysicalMaterial({ metalness: 1, ...o });

export function createMaterials() {
  const bridge = brushed(0.95), auto = brushed(-0.75), spin = circular(14), spinSmall = circular(7), fine = grain(), rays = sunburst(27);
  return {
    bridge: metal({ color: 0xd2d1cc, roughness: 0.52, roughnessMap: bridge, bumpMap: bridge, bumpScale: 0.9, anisotropy: 0.55, anisotropyRotation: 0.95 }),
    autoBridge: metal({ color: 0xbab9b5, roughness: 0.55, roughnessMap: auto, bumpMap: auto, bumpScale: 0.9, anisotropy: 0.55, anisotropyRotation: -0.75 }),
    rotor: metal({ color: 0xcfcfcc, roughness: 0.6, roughnessMap: bridge, bumpMap: bridge, bumpScale: 0.6 }),
    rotorWeight: metal({ color: 0xbcbbb7, roughness: 0.42, roughnessMap: fine }),
    mainPlate: metal({ color: 0xa3a19b, roughness: 0.6, bumpMap: fine, bumpScale: 0.3 }),
    recess: metal({ color: 0x6d6b66, roughness: 0.6, bumpMap: fine, bumpScale: 0.3 }),
    wheel: metal({ color: 0xc6c6c4, roughness: 0.46, roughnessMap: spin, bumpMap: spin, bumpScale: 0.3 }),
    wheelSmall: metal({ color: 0xcdccc9, roughness: 0.44, roughnessMap: spinSmall, bumpMap: spinSmall, bumpScale: 0.25 }),
    blasted: metal({ color: 0xa3a29f, roughness: 0.58, roughnessMap: fine, bumpMap: fine, bumpScale: 0.35 }),
    sunburst: metal({ color: 0xa6a6a4, roughness: 0.55, roughnessMap: rays, bumpMap: rays, bumpScale: 0.7 }),
    sunburstBright: metal({ color: 0xd2d2cf, roughness: 0.5, roughnessMap: rays, bumpMap: rays, bumpScale: 0.7 }),
    blackPolish: metal({ color: 0xa2a3a6, roughness: 0.17 }),
    gold: metal({ color: 0xe2ad55, roughness: 0.22 }),
    polished: metal({ color: 0xd8d8d6, roughness: 0.24 }),
    lever: metal({ color: 0xd9d8d3, roughness: 0.24 }),
    dark: metal({ color: 0x3a3a3c, roughness: 0.35 }),
    balance: metal({ color: 0xd3cfc4, roughness: 0.2 }),
    brass: metal({ color: 0xe0b64e, roughness: 0.26 }),
    gilt: metal({ color: 0xc9a35a, roughness: 0.4 }),
    hairspring: metal({ color: 0x8f98a8, roughness: 0.28, side: THREE.DoubleSide }),
    ruby: new THREE.MeshPhysicalMaterial({ color: 0xd3185a, roughness: 0.06, clearcoat: 1, clearcoatRoughness: 0.03, emissive: 0x5c0420, emissiveIntensity: 0.5 }),
    engraving: new THREE.MeshStandardMaterial({ color: 0x35342f, roughness: 0.9 }),
    plastic: new THREE.MeshPhysicalMaterial({ color: 0x7b7c7c, roughness: 0.55, bumpMap: fine, bumpScale: 0.15 }),
    highlight: new THREE.MeshBasicMaterial({ color: 0x3f8cff, transparent: true, opacity: 0.9, depthTest: false }),
  };
}
export type Materials = ReturnType<typeof createMaterials>;

/** A photographer's light tent: dark room, one large softbox above and strips at the sides. */
export function createStudio(renderer: THREE.WebGLRenderer): THREE.Texture {
  const s = new THREE.Scene();
  const add = (w: number, h: number, pos: [number, number, number], power: number, tint = 0xffffff) => {
    const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ color: new THREE.Color(tint).multiplyScalar(power), side: THREE.DoubleSide }));
    m.position.set(...pos); m.lookAt(0, 0, 0); s.add(m);
  };
  s.add(new THREE.Mesh(new THREE.SphereGeometry(40), new THREE.MeshBasicMaterial({ color: new THREE.Color(0.1, 0.1, 0.105), side: THREE.BackSide })));
  // Overlapping panels: a bright core that falls off, so flat metal shows a gradient
  add(26, 18, [-8, 13, 19], 0.55);
  add(13, 9, [-10, 12, 15], 1.5);
  add(5, 4, [-10, 10, 12], 7);
  add(5, 20, [17, 1, 9], 3.4, 0xfff2e2);
  add(5, 16, [-18, -7, 7], 1.9, 0xe4efff);
  add(16, 3.5, [2, -17, 9], 2.4);
  add(7, 7, [9, 3, 20], 0.5);
  const pmrem = new THREE.PMREMGenerator(renderer);
  const t = pmrem.fromScene(s, 0.02).texture;
  pmrem.dispose();
  return t;
}
