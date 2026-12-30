import * as THREE from 'three';
import data from '../../data/nh35.geometry.json';
import { Hairspring } from './hairspring';
import { createMaterials, type Materials } from './materials';
import type { MovementModel } from './model';
import { D, disc, gear, hole, lever, outline, plate, solid, type Corner } from './shapes';

// Positions come from measured data. Outlines are our own simplified shapes, and all heights
// are estimates from photos: the maker's PDF does not give them.
const P = data.parts;
const REG = data.regulatingOrgan;
const BAL = P.balance;

const TRAIN_BRIDGE: Corner[] = [
  [-10.3, 0.6, 0.6], [-10.2, 4.4, 2.5], [-7, 8.6, 3], [-2.4, 10.9, 3], [2.4, 11.2, 1.6], [5.4, 10.6, 1.4], [6.6, 8.9, 0.8],
  [5.2, 7.7, 1.2], [8.3, 6.6, 2], [9.4, 2, 3], [9.7, -1.6, 1.2], [11, -3.6, 1.2], [10.2, -6.3, 1.3], [7.6, -6.6, 0.8],
  [5.2, -5.4, 1.3], [3.9, -3, 1.6], [1, -1.9, 1.5], [-3, -2, 1.2], [-5.6, -3.4, 1], [-9.6, -2.6, 0.8],
];
const AUTO_BRIDGE: Corner[] = [
  [-8.5, 3.3, 0.6], [-7, 6, 1.6], [-4.2, 7.4, 1.6], [-1.2, 6.8, 1.6], [1.8, 6.9, 1.6], [4, 5.6, 1.2], [4.3, 2.8, 1.6], [3.9, 0.6, 1.6],
  [5.2, -1.6, 1.6], [7.9, -3, 1], [7.4, -5.2, 0.9], [5.6, -6, 0.9], [2.8, -3.4, 1.6], [-1.4, -2.2, 1.6], [-1.9, 1.6, 1.4], [-3.4, 3.1, 1.2], [-7.6, 2.7, 0.6],
];
const BALANCE_BRIDGE: Corner[] = [
  [-8.7, 1.4, 0.7], [-10.3, 0.2, 0.7], [-10.4, -3.6, 2.4], [-9.4, -6.8, 2], [-7.6, -8.9, 1.4], [-4.8, -9.2, 1.4], [-2.4, -8.9, 0.6],
  [-0.9, -8.7, 1.2], [0.7, -7.6, 1.2], [0.7, -5.9, 1.2], [-0.7, -3.7, 0.9], [-2.2, -3.4, 1.4], [-4.8, -3.9, 1.4], [-7.6, -2.2, 1.6], [-8.3, -0.4, 1],
];

function screw(m: Materials, r: number, x: number, y: number, z: number, turn: number): THREE.Group {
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
function jewel(m: Materials, r: number, x: number, y: number, z: number): THREE.Group {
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
function hubText(): THREE.Mesh {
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
  ring('NH35A', 0); ring('TWENTY-FOUR JEWELS', Math.PI);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8;
  return new THREE.Mesh(new THREE.PlaneGeometry(10.4, 10.4), new THREE.MeshStandardMaterial({ map: t, transparent: true, roughness: 0.8, polygonOffset: true, polygonOffsetFactor: -2 }));
}

export function buildNh35(): MovementModel {
  const m = createMaterials();
  const root = new THREE.Group();
  const add = (g: THREE.BufferGeometry, mat: THREE.Material, parent: THREE.Object3D = root, x = 0, y = 0, z = 0) => {
    const mesh = new THREE.Mesh(g, mat);
    mesh.position.set(x, y, z);
    parent.add(mesh);
    return mesh;
  };

  // Dial holding spacer and main plate
  add(solid(disc(14.63, 13.72), -1.4, 0.7, 0.12, 96), m.plastic);
  for (const a of [12, 58, 78, 102, 122, 158, 188, 212, 262, 304, 332]) {
    const lug = plate([[13.55, -0.55, 0.15], [14.66, -0.6, 0.15], [14.66, 0.6, 0.15], [13.55, 0.55, 0.15]]);
    add(solid(lug, 0.4, 1.05, 0.1), m.plastic).rotation.z = a * D;
  }
  const main = disc(13.65);
  hole(main, BAL.x, BAL.y, 5.35);
  hole(main, P.ratchetWheelAndBarrel.x, P.ratchetWheelAndBarrel.y, 6.3);
  for (const [x, y, r] of [[8.6, -8.5, 0.72], [-6.6, -10.3, 0.72], [-9.6, -9.3, 0.42], [-11.8, 5.2, 0.5], [6.6, 11.4, 0.5], [12, -4.8, 0.45], [-8.9, 9.7, 0.4], [9.1, 9.4, 0.55]] as const) hole(main, x, y, r);
  add(solid(main, -1.2, 0.5, 0.08, 96), m.mainPlate);
  add(solid(disc(13.5), -1.35, -0.55, 0.05, 64), m.recess);
  // Raised rim segments and calendar-side hardware that show around the bridges
  const arcRim = (from: number, to: number, inner: number, outer: number, z: number) => {
    const s = new THREE.Shape();
    s.absarc(0, 0, outer, from * D, to * D, false);
    s.absarc(0, 0, inner, to * D, from * D, true);
    s.closePath();
    add(solid(s, 0.3, z, 0.07, 60), m.mainPlate);
  };
  arcRim(196, 262, 11.9, 13.5, 1.0); arcRim(272, 326, 12.1, 13.5, 1.0); arcRim(122, 168, 11.9, 13.5, 0.95);
  arcRim(35, 62, 12.3, 13.5, 0.95); arcRim(100, 114, 11.7, 13.5, 0.95);
  add(solid(plate([[-4.6, -13, 0.5], [-4.8, -12.1, 0.4], [3.6, -12.1, 0.4], [3.4, -13, 0.5]]), 0.4, 0.8), m.bridge);
  for (const [x, y, r, t] of [[6.6, -11, 0.62, 0.6], [-9.05, -9.4, 0.62, 1.7], [-9.3, 8.8, 0.6, 0.3], [8.7, 9.7, 0.62, 2.1], [-11.3, -6.6, 0.5, 1]] as const) root.add(screw(m, r, x, y, 0.62, t));

  // Stem
  const stem = add(new THREE.CylinderGeometry(0.44, 0.44, 8.2, 28), m.polished, root, 0, 15.9, -0.1);
  add(new THREE.CylinderGeometry(0.62, 0.62, 0.5, 28), m.polished, root, 0, 14.1, -0.1);
  stem.castShadow = true;
  for (let i = 0; i < 9; i++) add(new THREE.TorusGeometry(0.44, 0.05, 6, 24), m.polished, root, 0, 17.6 + i * 0.26, -0.1).rotation.x = Math.PI / 2;

  // Barrel, train bridge, and the winding wheels above it
  const B = P.ratchetWheelAndBarrel;
  add(solid(gear(6.05, 84, 0.34, 0), -0.4, 0.62, 0.04, 6), m.wheel, root, B.x, B.y);
  const train = plate(TRAIN_BRIDGE);
  add(solid(train, 0.75, 1.62, 0.09), m.bridge);
  add(solid(gear(5.62, 62, 0.4, 0), 1.72, 2.12, 0.05, 6), m.wheel, root, B.x, B.y);
  add(solid(disc(2.12, 1.2), 2.1, 2.26, 0.05), m.dark, root, B.x, B.y);
  root.add(screw(m, 1.22, B.x, B.y, 2.12, 0.9));
  add(solid(gear(3.12, 58, 0.26, 0), 1.72, 2.04, 0.04, 6), m.wheelSmall, root, P.secondReductionWheel.x, P.secondReductionWheel.y);
  add(solid(gear(3.02, 52, 0.27, 0), 1.86, 2.2, 0.04, 6), m.wheelSmall, root, P.firstReductionWheel.x, P.firstReductionWheel.y);
  add(solid(disc(1.08), 2.15, 2.3, 0.05), m.polished, root, P.firstReductionWheel.x, P.firstReductionWheel.y);
  add(solid(disc(0.3), 2.2, 2.24, 0.01), m.dark, root, P.firstReductionWheel.x - 2, P.firstReductionWheel.y + 0.1);
  // Click spring
  const wire = new THREE.CatmullRomCurve3([[10.6, -2.3], [11.2, -3.7], [11.8, -5]].map(([x, y]) => new THREE.Vector3(x, y, 1.9)));
  add(new THREE.TubeGeometry(wire, 12, 0.07, 8), m.polished);

  const auto = plate(AUTO_BRIDGE);
  add(solid(auto, 2.28, 2.78, 0.09), m.autoBridge);
  root.add(jewel(m, 0.27, 2.4, 5.35, 2.8), jewel(m, 0.24, -3.6, 6.4, 2.8));
  for (const [x, y, z, t] of [[-8.55, 2.75, 1.66, 0.5], [2.15, 9.55, 1.66, 0.8], [8.6, -4.8, 1.66, 1], [6.1, -4.3, 2.8, 0.75], [-5.9, 4.7, 2.8, 0.6]] as const) root.add(screw(m, 0.8, x, y, z, t));
  root.add(jewel(m, 0.26, -5.9, 7.9, 1.66), jewel(m, 0.26, -1.6, 9.2, 1.66));

  // Balance, spokes drawn several times over so that they smear at speed as in a photograph
  const organ = new THREE.Group();
  organ.position.set(BAL.x, BAL.y, 0);
  root.add(organ);
  const wheel = new THREE.Group();
  organ.add(wheel);
  const rim = new THREE.Group();
  add(solid(disc(4.65, 4.05), 0.5, 1.2, 0.07, 96), m.balance, rim);
  organ.add(rim);
  const spokes = new THREE.Shape();
  outline([[-4.2, -0.3, 0], [-1, -0.34, 0.5], [0, -0.8, 0.8], [1, -0.34, 0.5], [4.2, -0.3, 0], [4.2, 0.3, 0], [1, 0.34, 0.5], [0, 0.8, 0.8], [-1, 0.34, 0.5], [-4.2, 0.3, 0]], spokes);
  const spokeGeometry = solid(spokes, 0.72, 0.98, 0.05);
  const GHOSTS = 26;
  const spokeMaterial = m.balance.clone();
  spokeMaterial.transparent = true;
  const ghosts = new THREE.InstancedMesh(spokeGeometry, spokeMaterial, GHOSTS);
  ghosts.frustumCulled = false;
  wheel.add(ghosts);
  add(new THREE.CylinderGeometry(0.42, 0.42, 0.9, 32), m.brass, organ, 0, 0, 1.3).rotation.x = Math.PI / 2;
  // Escape wheel and pallet hints under the balance
  add(solid(gear(1.9, 34, 0.24, 1.35), -0.2, 0, 0.02, 6), m.gilt, root, 0.3, -2.7);

  const spring = new Hairspring(m.hairspring, { inner: 0.55, outer: REG.curbPinRadiusApprox, turns: 11, end: (REG.studArmAngle - 4) * D, height: 0.17 });
  spring.position.z = 1.42;
  organ.add(spring);

  const cock = plate(BALANCE_BRIDGE);
  add(solid(cock, 1.85, 2.42, 0.1), m.bridge);
  add(solid(plate([[-10, 0.4, 0.5], [-10.1, -3.6, 2], [-9.2, -6.6, 1.8], [-7.6, -8.5, 1.2], [-6.2, -8.4, 0.8], [-6.4, -3.4, 1], [-8.6, -0.2, 0.8]]), 0.4, 1.9), m.mainPlate);
  root.add(screw(m, 0.86, P.balanceBridgeScrew.x, P.balanceBridgeScrew.y, 2.44, 0.8));
  root.add(jewel(m, 0.27, -1.75, -4.15, 2.45));

  // Engraved scale
  const mark = (r: number, angle: number, length: number, turn: number) => {
    const g = add(new THREE.BoxGeometry(length, 0.13, 0.03), m.engraving, organ, Math.cos(angle * D) * r, Math.sin(angle * D) * r, 2.425);
    g.rotation.z = turn * D;
  };
  for (const a of [150, REG.indexPointerAngle, 203]) mark(3.3, a, a > 170 && a < 190 ? 1.15 : 0.72, a);
  mark(4.35, 159, 0.8, 159 + 90); mark(4.35, 194, 0.8, 194); mark(4.35, 194, 0.8, 194 + 90);

  // Regulator (lower, with the index pointer) and stud support (upper)
  const tip = REG.tipRadiusApprox;
  const regulator = new THREE.Group(), stud = new THREE.Group();
  organ.add(regulator, stud);
  add(solid(lever({ outer: 1.84, inner: 1.36, arm: REG.regulatorArmAngle, tip: tip - 0.18, half: 0.36, pointer: REG.indexPointerAngle }), 2.5, 2.7, 0.05), m.lever, regulator);
  add(solid(lever({ outer: 1.58, inner: 1.12, arm: REG.studArmAngle, tip: tip - 0.18, half: 0.36 }), 2.72, 2.92, 0.05), m.lever, stud);
  const polar = (a: number, r: number) => [Math.cos(a * D) * r, Math.sin(a * D) * r] as const;
  const block = (g: THREE.Group, angle: number, z: number) => {
    const [x, y] = polar(angle, tip - 0.06);
    const head = plate([[-0.34, -0.38, 0.14], [0.34, -0.38, 0.14], [0.34, 0.38, 0.14], [-0.34, 0.38, 0.14]]);
    add(solid(head, z, z + 0.3, 0.07), m.brass, g, x, y).rotation.z = angle * D;
    const [px, py] = polar(angle, REG.curbPinRadiusApprox);
    return [px, py] as const;
  };
  block(regulator, REG.regulatorArmAngle, 2.66);
  for (const side of [-0.1, 0.1]) {
    const [px, py] = polar(REG.regulatorArmAngle, REG.curbPinRadiusApprox + side);
    add(new THREE.CylinderGeometry(0.055, 0.055, 1.25, 12), m.brass, regulator, px, py, 1.95).rotation.x = Math.PI / 2;
  }
  const [sx, sy] = block(stud, REG.studArmAngle, 2.88);
  add(new THREE.CylinderGeometry(0.16, 0.16, 1.5, 18), m.brass, stud, sx, sy, 2.1).rotation.x = Math.PI / 2;

  // Shock setting: ring, jewel and lyre spring
  add(solid(disc(1.12, 0.82), 2.4, 3.0, 0.06), m.polished, organ);
  add(solid(disc(0.84), 2.5, 2.74, 0.03), m.gilt, organ);
  const cap = jewel(m, 0.5, 0, 0, 2.76); cap.children.pop(); organ.add(cap);
  for (const s of [0, 1]) {
    const arc = new THREE.CatmullRomCurve3([[0.84, 0.16], [0.42, 0.2], [0.26, 0.5], [-0.26, 0.5], [-0.42, 0.2], [-0.84, 0.16]].map(([x, y]) => new THREE.Vector3(x, y, 2.93)));
    add(new THREE.TubeGeometry(arc, 40, 0.055, 8), m.brass, organ).rotation.z = s * Math.PI;
  }

  // Rotor, parked with its weight away from the balance
  const rotor = new THREE.Group();
  const body = new THREE.Shape();
  body.moveTo(12.9, -1.2);
  body.absarc(0, 0, 12.95, -5 * D, 185 * D, false);
  body.quadraticCurveTo(-12.6, -2, -11.4, -1.5);
  body.quadraticCurveTo(-7.5, 0.6, -5.05, -0.1);
  body.absarc(0, 0, 5.05, 181 * D, 359 * D, false);
  body.quadraticCurveTo(7.5, 0.6, 11.4, -1.5);
  body.quadraticCurveTo(12.6, -2, 12.9, -1.2);
  hole(body, 0, 0, 3.12);
  for (const s of [-1, 1]) {
    body.holes.push(outline([[s * 2.2, 6.6, 0.5], [s * 5, 6.9, 0.8], [s * 7.6, 5.2, 0.6], [s * 8.3, 6.1, 0.6], [s * 5.4, 8.2, 0.9], [s * 2, 7.7, 0.5]], new THREE.Path()));
    hole(body, s * 6.4, 2.2, 0.55);
  }
  add(solid(body, 3.1, 3.42, 0.07, 80), m.rotor, rotor);
  const weight = new THREE.Shape();
  weight.absarc(0, 0, 13.4, 1 * D, 179 * D, false);
  weight.absarc(0, 0, 11, 179 * D, 1 * D, true);
  weight.closePath();
  add(solid(weight, 1.95, 3.24, 0.1, 80), m.rotorWeight, rotor);
  add(solid(disc(3.12, 2.45), 3.0, 3.5, 0.08), m.polished, rotor);
  add(solid(disc(2.4, 1.95), 2.9, 3.28, 0.05), m.dark, rotor);
  for (let i = 0; i < 7; i++) add(new THREE.SphereGeometry(0.2, 18, 12), m.polished, rotor, Math.cos(i * 0.8976) * 2.18, Math.sin(i * 0.8976) * 2.18, 3.26);
  const hub = screw(m, 1.95, 0, 0, 3.12, 1.05); rotor.add(hub);
  const pin = jewel(m, 0.3, 0, 0, 3.46); (pin.children[1] as THREE.Mesh).material = m.brass; rotor.add(pin);
  const text = hubText(); text.position.z = 3.425; text.scale.setScalar(0.96); rotor.add(text);
  root.add(rotor);
  // What the rotor leaves behind when it is off
  add(solid(disc(1.95, 0.8), 2.7, 2.98, 0.06), m.polished);
  add(solid(disc(0.8), 2.6, 3.3, 0.08), m.gilt);

  // Soft handles: generous invisible targets, and rings that show the chosen lever
  const handles: THREE.Object3D[] = [];
  const rings: Record<'regulator' | 'stud', THREE.Mesh> = {} as never;
  for (const [name, group, angle] of [['regulator', regulator, REG.regulatorArmAngle], ['stud', stud, REG.studArmAngle]] as const) {
    const [x, y] = polar(angle, tip + 0.1);
    const target = add(new THREE.SphereGeometry(1.25, 12, 8), m.engraving, group, x, y, 2.8);
    target.name = name; target.visible = false; handles.push(target); // still found by the raycaster
    const ring = add(new THREE.TorusGeometry(0.72, 0.045, 8, 48), m.highlight, group, x, y, 3.2);
    ring.renderOrder = 10; ring.visible = false; rings[name] = ring;
  }

  root.traverse((o) => {
    if (o instanceof THREE.Mesh && !handles.includes(o) && o !== text && !Object.values(rings).includes(o)) { o.castShadow = o.receiveShadow = true; }
  });
  ghosts.castShadow = false;
  // These are not solid surfaces, so they must not darken what is around them
  for (const o of [ghosts, text, ...Object.values(rings)]) o.userData.noContactShade = true;

  const matrix = new THREE.Matrix4();
  return {
    root, rotor, handles,
    balance: { x: BAL.x, y: BAL.y, tipRadius: tip, regulatorAngle: REG.regulatorArmAngle, studAngle: REG.studArmAngle },
    pose(p) {
      const blur = Math.min(90, Math.abs(p.blur));
      const n = Math.max(1, Math.min(GHOSTS, Math.round(blur / 3.5)));
      ghosts.count = n;
      for (let i = 0; i < n; i++) ghosts.setMatrixAt(i, matrix.makeRotationZ((p.balance - (n > 1 ? (i / (n - 1) - 0.5) * blur : 0)) * D));
      ghosts.instanceMatrix.needsUpdate = true;
      spokeMaterial.opacity = n === 1 ? 1 : Math.max(0.07, 1.6 / n);
      spokeMaterial.depthWrite = n === 1;
      spring.pose(p.balance * D, p.stud * D);
      regulator.rotation.z = p.regulator * D;
      stud.rotation.z = p.stud * D;
    },
    highlight(which) { rings.regulator.visible = which === 'regulator'; rings.stud.visible = which === 'stud'; },
  };
}
