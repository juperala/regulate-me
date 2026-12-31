import * as THREE from 'three';
import type geometry from '../../data/eta2824-2.geometry.json';
import { Hairspring } from './hairspring';
import { createMaterials } from './materials';
import type { MovementModel } from './model';
import { BlurredSpokes, hubText, jewel, screw } from './parts';
import { D, disc, gear, hole, outline, plate, solid, type Corner } from './shapes';

// Positions come from measured data, with the stem at +x. Outlines are our own simplified shapes,
// and all heights are estimates.
/** Where the calibres of this family differ to the eye. */
export interface Variant {
  geometry: typeof geometry;
  rotorText: string;
  /** Lower edge of the rotor: curved round the bridge, or cut straight. */
  rotorEdge: 'curved' | 'straight';
  shockSpring: 'threeLobed' | 'lyre';
  /** Tubular steady pins that show in the bridges: x, y and the height of the bridge there. */
  steadyPins: readonly (readonly [x: number, y: number, z: number])[];
}

const SIDE_BRIDGE: Corner[] = [
  [-12.4, 5, 0.3], [-12.75, 1.2, 0.4], [-12.45, -1.6, 2], [-11.3, -5, 3], [-9.6, -7.7, 3], [-7.5, -9.6, 0.5], [-7.1, -9.3, 0.4],
  [-5.75, -5.8, 0.5], [-5.4, -4.6, 1], [-6.6, 5, 1],
];
const AUTO_BRIDGE: Corner[] = [
  [-8.3, 0.4, 0.6], [-8.1, -2, 2], [-6.9, -4.6, 2], [-4.85, -6.85, 0.3], [-1.85, -5.55, 0.6], [-1.1, -5.15, 0.5], [0.4, -4.55, 1], [2.4, -4.4, 1],
  [8, -4.05, 0.4], [8.35, -1.8, 2], [8.3, 1.4, 1], [5.4, 3.4, 1.5], [-5.4, 4, 1.5],
];
const COCK: Corner[] = [
  [1.9, -4.95, 0.4], [6.9, -4.4, 0.4], [7.3, -5.3, 0.5], [8.1, -5.4, 0.6], [8.75, -4.6, 0.4], [9.55, -4.05, 0.3], [9.15, -5.6, 2],
  [7.6, -7.4, 2], [6.05, -8.65, 0.2], [3.2, -8.45, 0.8], [1.2, -8.95, 1.5], [-0.5, -8.75, 1.7], [-1.6, -7.6, 1.7], [-1.6, -5.7, 1.6], [-0.4, -4.5, 1.6],
];
const COCK_FOOT: Corner[] = [
  [6.05, -8.65, 0.2], [7.5, -10.35, 0.4], [8.05, -10.25, 0.3], [10.15, -8.2, 0.4], [11.5, -5.6, 0.6], [11.1, -4.5, 0.8], [12.45, -2.3, 0.4],
  [10.45, -2.5, 0.4], [10.2, -4, 0.3], [9.1, -4, 0.3], [7.4, -5.5, 0.8], [6.3, -7, 1],
];

/** The ETA 2824-2 and its clones. */
export function build2824(variant: Variant): MovementModel {
  const P = variant.geometry.parts, REG = variant.geometry.regulatingOrgan, BAL = P.balance;
  const m = createMaterials();
  const root = new THREE.Group();
  const add = (g: THREE.BufferGeometry, mat: THREE.Material, parent: THREE.Object3D = root, x = 0, y = 0, z = 0) => {
    const mesh = new THREE.Mesh(g, mat);
    mesh.position.set(x, y, z);
    parent.add(mesh);
    return mesh;
  };
  const upright = (r: number, h: number, mat: THREE.Material, parent: THREE.Object3D, x: number, y: number, z: number) => {
    const c = add(new THREE.CylinderGeometry(r, r, h, 24), mat, parent, x, y, z);
    c.rotation.x = Math.PI / 2;
    return c;
  };

  // Main plate, with casing notches
  const main = new THREE.Shape();
  let from = 0;
  for (const at of [238, 322]) {
    const half = Math.asin(0.62 / 13) / D;
    main.absarc(0, 0, 13, from * D, (at - half) * D, false);
    main.absarc(Math.cos(at * D) * 13, Math.sin(at * D) * 13, 0.62, (at - 90) * D, (at + 90) * D, true);
    from = at + half;
  }
  main.absarc(0, 0, 13, from * D, 360 * D, false);
  hole(main, BAL.x, BAL.y, 5.75);
  hole(main, P.dialScrewPocket.x, P.dialScrewPocket.y, 0.42);
  add(solid(main, -1.2, 0.42, 0.08, 96), m.mainPlate);
  add(solid(disc(12.1), -1.35, -0.5, 0.05, 64), m.recess);
  for (const [from, to] of [[183, 234], [243, 318], [327, 352]] as const) {
    const s = new THREE.Shape();
    s.absarc(0, 0, 12.95, from * D, to * D, false); s.absarc(0, 0, 12.55, to * D, from * D, true); s.closePath();
    add(solid(s, 0.3, 0.62, 0.06, 48), m.mainPlate);
  }
  // Plate pieces beside the balance
  add(solid(plate([[-5.6, -10.4, 0.3], [-3.7, -9.1, 0.4], [-2, -10.6, 0.4], [-1.7, -12.3, 0.3], [-5.3, -11.3, 0.4]]), 0.3, 0.75), m.mainPlate);
  add(solid(plate([[4.3, -10.6, 0.5], [6, -8.9, 0.3], [7.3, -10.5, 0.3], [5, -11.7, 0.4]]), 0.3, 0.75), m.mainPlate);
  // Pallet bridge and escape wheel under the balance
  add(solid(gear(2.1, 20, 0.45, 1.6), -0.35, -0.2, 0.02, 6), m.gilt, root, -1.7, -6.1);
  add(solid(plate([[-4.6, -7, 0.6], [-1.6, -6.4, 0.8], [2.4, -9, 0.8], [1.6, -10.2, 0.8], [-1.2, -9.8, 1.2], [-3, -8.8, 1]]), -0.3, 0.1), m.mainPlate);
  root.add(jewel(m, 0.2, 1.3, -9.5, 0.12), screw(m, 0.42, -3.75, -6.95, 0.1, 0.5));
  add(solid(disc(2.1), -0.4, -0.1, 0.05), m.gilt, root, 3.7, -8.3);

  // Stem
  const stem = add(new THREE.CylinderGeometry(0.42, 0.42, 4, 28), m.polished, root, 14.9, 0, -0.1);
  stem.rotation.z = Math.PI / 2;
  for (let i = 0; i < 9; i++) add(new THREE.TorusGeometry(0.42, 0.05, 6, 24), m.polished, root, 14.6 + i * 0.26, 0, -0.1).rotation.y = Math.PI / 2;

  // Barrel and train bridges, winding wheels at the stem
  const side = plate(SIDE_BRIDGE);
  add(solid(side, 0.4, 1.4, 0.1), m.blasted);
  add(solid(disc(0.8, 0.5), 1.38, 1.44, 0.02), m.mainPlate, root, P.dialScrewPocket.x, P.dialScrewPocket.y);
  add(solid(disc(0.55), 1.38, 1.42, 0.01), m.dark, root, P.dialScrewPocket.x, P.dialScrewPocket.y);
  add(solid(plate([[8.2, 5, 0.5], [12.2, 4.2, 0.5], [12.75, 0.9, 0.3], [12.6, -2.2, 0.3], [10.5, -2.4, 0.3], [10.4, -0.4, 0.3], [8.3, -0.2, 0.5]]), 0.4, 1.35), m.blasted);
  add(solid(gear(3.5, 46, 0.4, 0), 0.7, 1.2, 0.04, 6), m.wheel, root, 7.3, -0.6);
  add(solid(gear(1.35, 18, 0.35, 0), 0.8, 1.3, 0.04, 6), m.wheelSmall, root, 9.35, -2.4);
  root.add(screw(m, 0.45, 9.35, -2.4, 1.3, 0.7));
  root.add(screw(m, 0.62, P.trainScrewLeft.x, P.trainScrewLeft.y, 1.42, 1.1), screw(m, 0.6, P.trainScrewRight.x, P.trainScrewRight.y, 1.55, 1.6));

  // Automatic bridge, with the reversing wheels in their windows
  const auto = plate(AUTO_BRIDGE);
  auto.holes.push(
    outline([[-5.45, -2.75, 0.3], [-5.6, -3.6, 0.6], [-5.1, -4.7, 0.8], [-4.2, -5.45, 0.8], [-3.1, -5.65, 0.4], [-2.45, -5.45, 0.3], [-2.5, -5.2, 0.2], [-3.5, -4.75, 1], [-4.5, -3.8, 1], [-5.1, -2.8, 0.3]], new THREE.Path()),
    outline([[-7.15, 0.5, 0.2], [-6, 1.2, 0.3], [-5.9, -0.7, 0.4], [-6.25, -0.95, 0.3], [-6.8, -0.2, 0.6]], new THREE.Path()),
  );
  add(solid(auto, 2.3, 2.8, 0.09), m.blasted);
  for (const w of [P.reverserUpper, P.reverserLower]) {
    add(solid(gear(2.38, 44, 0.3, 0), 2.0, 2.24, 0.03, 6), m.gold, root, w.x, w.y);
    root.add(jewel(m, 0.31, w.x, w.y, 2.82));
  }
  root.add(screw(m, 0.68, P.autoScrewLeft.x, P.autoScrewLeft.y, 2.82, 2.2), screw(m, 0.68, P.autoScrewRight.x, P.autoScrewRight.y, 2.82, 0.5));
  add(solid(disc(0.36), 2.78, 2.92, 0.05), m.polished, root, P.autoPin.x, P.autoPin.y);
  add(solid(disc(0.2), 2.9, 2.94, 0.01), m.dark, root, P.autoPin.x, P.autoPin.y);

  for (const [x, y, z] of variant.steadyPins) {
    add(solid(disc(0.36, 0.2), z - 0.1, z + 0.04, 0.03), m.polished, root, x, y);
    add(solid(disc(0.21), z - 0.1, z + 0.01, 0.01), m.dark, root, x, y);
  }

  // Balance
  const organ = new THREE.Group();
  organ.position.set(BAL.x, BAL.y, 0);
  root.add(organ);
  add(solid(disc(5.25, 4.76), 0.4, 1.05, 0.07, 96), m.gold, organ);
  const spokes = new THREE.Shape();
  const arm: Corner[] = [];
  for (const a of [0, 120, 240]) { // three arms from one hub
    const at = (r: number, side: number, round: number): Corner => [Math.cos(a * D) * r - Math.sin(a * D) * side, Math.sin(a * D) * r + Math.cos(a * D) * side, round];
    arm.push(at(0.75, -0.3, 0.3), at(4.9, -0.3, 0), at(4.9, 0.3, 0), at(0.75, 0.3, 0.3));
  }
  outline(arm, spokes);
  const blurred = new BlurredSpokes(solid(spokes, 0.58, 0.82, 0.05), m.gold);
  organ.add(blurred);
  upright(0.42, 0.7, m.brass, organ, 0, 0, 1.1);
  const spring = new Hairspring(m.hairspring, { inner: 0.6, outer: REG.curbPinRadiusApprox, turns: 11, end: (REG.studArmAngle + 4) * D, winding: 1, height: 0.15 });
  spring.position.z = 1.18;
  organ.add(spring);

  // Balance cock, on its stepped foot
  add(solid(plate(COCK_FOOT), 0.42, 1.5, 0.1), m.blasted);
  add(solid(plate(COCK), 1.5, 2.02, 0.1), m.bridge);
  root.add(screw(m, 0.64, P.balanceBridgeScrew.x, P.balanceBridgeScrew.y, 1.78, 0.75));
  add(solid(disc(0.95, 0.72), 1.98, 2.05, 0.03), m.blasted, root, P.balanceBridgeScrew.x, P.balanceBridgeScrew.y);

  // Scale around the adjustment screw. − above and + below, as engraved on the real cock.
  const SCREW = REG.eccentricScrewRadius;
  const groove = (x: number, y: number, w: number, turn: number) => { add(new THREE.BoxGeometry(w, 0.12, 0.03), m.engraving, organ, x, y, 2.03).rotation.z = turn; };
  for (let i = 0; i < 8; i++) { const a = (-78 + i * 22.3) * D; groove(SCREW + Math.cos(a) * 1.08, Math.sin(a) * 1.08, 0.26, a); }
  groove(6.4, 1.1, 0.62, Math.PI / 2); // reads as a minus from the + side, along the scale
  groove(6.4, -0.8, 0.62, 0); groove(6.4, -0.8, 0.62, Math.PI / 2);

  // Regulating organ, bottom to top: stud support, regulator head with the curb pins, fork
  const stud = new THREE.Group(), regulator = new THREE.Group(), fork = new THREE.Group(), eccentric = new THREE.Group();
  organ.add(stud, regulator, fork, eccentric);
  /** Open ring with a two-pronged arm that grips a block. */
  const holder = (inner: number, outer: number, arm: number, reach: number, gap: number) => {
    const s = new THREE.Shape();
    const a = arm * D, w = 0.46, c = Math.cos(a), k = Math.sin(a);
    const p = (along: number, across: number) => [c * along - k * across, k * along + c * across] as const;
    const o = Math.asin(w / outer), open = gap * D;
    s.moveTo(...p(outer * Math.cos(o), w));
    s.absarc(0, 0, outer, a + o, a + Math.PI - open, false);
    s.absarc(0, 0, inner, a + Math.PI - open, a + o, true);
    s.absarc(0, 0, inner, a + o, a - Math.PI + open, true);
    s.absarc(0, 0, outer, a - Math.PI + open, a - o, false);
    s.lineTo(...p(reach, -w)); s.lineTo(...p(reach, -0.2)); s.lineTo(...p(outer + 0.15, -0.2));
    s.lineTo(...p(outer + 0.15, 0.2)); s.lineTo(...p(reach, 0.2)); s.lineTo(...p(reach, w));
    s.closePath();
    return s;
  };
  const block = (g: THREE.Group, angle: number, r: number, z: number, mat: THREE.Material) => {
    const x = Math.cos(angle * D) * r, y = Math.sin(angle * D) * r;
    const b = add(solid(plate([[-0.36, -0.44, 0.16], [0.36, -0.44, 0.16], [0.36, 0.44, 0.16], [-0.36, 0.44, 0.16]]), z, z + 0.3, 0.07), mat, g, x, y);
    b.rotation.z = angle * D;
    add(new THREE.SphereGeometry(0.17, 18, 12), mat, g, x, y, z + 0.29).scale.z = 0.5;
  };
  add(solid(holder(1.74, 2.3, REG.studArmAngle, REG.studRadius + 0.2, 30), 2.04, 2.16, 0.03), m.blackPolish, stud);
  block(stud, REG.studArmAngle, REG.studRadius, 2.1, m.polished);
  const sa = REG.studArmAngle * D;
  upright(0.15, 1.1, m.polished, stud, Math.cos(sa) * REG.curbPinRadiusApprox, Math.sin(sa) * REG.curbPinRadiusApprox, 1.65);

  add(solid(holder(1.7, 2.12, REG.regulatorArmAngle, REG.curbPinRadiusApprox + 0.25, 35), 2.17, 2.27, 0.03), m.blackPolish, regulator);
  block(regulator, REG.regulatorArmAngle, REG.curbPinRadiusApprox, 1.98, m.brass);
  for (const side of [-0.09, 0.09]) {
    const r = REG.curbPinRadiusApprox + side, a = REG.regulatorArmAngle * D;
    upright(0.05, 0.95, m.brass, regulator, Math.cos(a) * r, Math.sin(a) * r, 1.6);
  }

  const REACH = SCREW + 0.05;
  const forkShape = plate([
    [1.75, 0.85, 0.3], [2.35, 0.42, 0.4], [2.9, 0.48, 0.5], [4.1, 1.02, 0.5], [REACH, 0.98, 0.12], [REACH, 0.66, 0.12], [4.2, 0.68, 0.4], [2.95, 0.05, 0.15],
    [2.95, -0.05, 0.15], [4.2, -0.68, 0.4], [REACH, -0.66, 0.12], [REACH, -0.98, 0.12], [4.1, -1.02, 0.5], [2.9, -0.48, 0.5], [2.35, -0.42, 0.4], [1.75, -0.85, 0.3],
  ]);
  add(solid(forkShape, 2.12, 2.4, 0.08), m.blackPolish, fork);
  add(solid(disc(2.08, 1.62), 2.28, 2.42, 0.05, 72), m.blackPolish, fork);

  // The screw's head sits off its own axis, so turning it pushes the fork to one side
  const THROW = 0.34; // mm off axis: about 4 degrees of regulator either way
  eccentric.position.set(SCREW, 0, 0);
  add(solid(disc(0.98), 2.0, 2.06, 0.02), m.blasted, eccentric);
  const head = screw(m, 0.62, 0, 0, 2.12, 0);
  eccentric.add(head);

  // Shock setting: polished ring, jewel and spring
  add(solid(disc(1.6, 0.98), 2.1, 2.62, 0.08, 72), m.blackPolish, organ);
  add(solid(disc(1.0), 2.2, 2.4, 0.03), m.gilt, organ);
  const cap = jewel(m, 0.56, 0, 0, 2.42); cap.children.pop(); organ.add(cap);
  if (variant.shockSpring === 'lyre') for (const s of [0, 1]) {
    const arc = [[0.98, 0.12], [0.62, 0.16], [0.44, 0.5], [0, 0.4], [-0.44, 0.5], [-0.62, 0.16], [-0.98, 0.12]].map(([x, y]) => new THREE.Vector3(x, y, 2.56));
    add(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(arc), 60, 0.055, 8), m.brass, organ).rotation.z = s * Math.PI;
  }
  const lobes = Array.from({ length: 73 }, (_, i) => {
    const a = (i / 72) * Math.PI * 2, r = 0.72 + 0.15 * Math.cos(3 * a);
    return new THREE.Vector3(Math.cos(a) * r, Math.sin(a) * r, 2.56);
  });
  if (variant.shockSpring === 'threeLobed') add(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(lobes.slice(0, 72), true), 120, 0.05, 8, true), m.brass, organ);

  // Rotor, parked with its weight away from the balance
  const rotor = new THREE.Group();
  const body = new THREE.Shape();
  body.moveTo(12.6, 0.1);
  body.absarc(0, 0, 12.6, 0.5 * D, 179.5 * D, false);
  if (variant.rotorEdge === 'curved') {
    body.lineTo(-7.45, 0.1);
    body.quadraticCurveTo(-6.6, 1.35, -5.3, 1.3);
    body.quadraticCurveTo(-4.1, 1.2, -4.08, -0.1);
    body.absarc(0, 0, 4.1, 181.5 * D, 358.5 * D, false);
    body.quadraticCurveTo(4.1, 1.2, 5.3, 1.3);
    body.quadraticCurveTo(6.6, 1.35, 7.45, 0.1);
  } else {
    body.lineTo(-7.35, 0.1); body.lineTo(-7.3, 0.25); body.lineTo(-4.7, 0.42);
    body.quadraticCurveTo(-4.1, 0.42, -4, -0.3);
    body.absarc(0, 0, 4.01, 184.3 * D, 355.7 * D, false);
    body.quadraticCurveTo(4.1, 0.42, 4.7, 0.42);
    body.lineTo(7.3, 0.25); body.lineTo(7.35, 0.1);
  }
  body.closePath();
  hole(body, 0, 0, 2.5);
  add(solid(body, 3.05, 3.3, 0.06, 80), m.sunburst, rotor);
  const band = (inner: number, outer: number, z0: number, z1: number, mat: THREE.Material) => {
    const s = new THREE.Shape();
    s.absarc(0, 0, outer, 0.4 * D, 179.6 * D, false); s.absarc(0, 0, inner, 179.6 * D, 0.4 * D, true); s.closePath();
    add(solid(s, z0, z1, 0.08, 80), mat, rotor);
  };
  band(7.55, 9.95, 2.95, 3.46, m.sunburst); band(9.95, 12.85, 1.75, 3.5, m.sunburstBright);
  add(solid(disc(2.58, 1.78), 2.95, 3.42, 0.08), m.polished, rotor);
  add(solid(disc(1.8, 1.0), 2.9, 3.15, 0.03), m.dark, rotor);
  add(solid(disc(1.5, 0.95), 3.0, 3.32, 0.06), m.gilt, rotor);
  for (let i = 0; i < 5; i++) add(new THREE.SphereGeometry(0.13, 18, 12), m.polished, rotor, Math.cos(i * 1.2566) * 1.64, Math.sin(i * 1.2566) * 1.64, 3.18);
  rotor.add(screw(m, 0.92, 0, 0, 3.1, 2.1));
  const text = hubText(variant.rotorText); text.position.z = 3.305; text.scale.setScalar(1.32); rotor.add(text);
  root.add(rotor);
  // What the rotor leaves behind when it is off
  add(solid(disc(1.7, 0.8), 2.6, 2.9, 0.06), m.polished);
  add(solid(disc(0.8), 2.5, 2.95, 0.08), m.gilt);

  // Soft handles: generous invisible targets, and rings that show the chosen lever
  const handles: THREE.Object3D[] = [];
  const rings: Record<'regulator' | 'stud', THREE.Mesh> = {} as never;
  for (const [name, group, angle, r] of [['regulator', fork, REG.forkAngle, SCREW], ['stud', stud, REG.studArmAngle, REG.studRadius]] as const) {
    const x = Math.cos(angle * D) * r, y = Math.sin(angle * D) * r;
    const target = add(new THREE.SphereGeometry(1.35, 12, 8), m.engraving, group, x, y, 2.4);
    target.name = name; target.visible = false; handles.push(target); // still found by the raycaster
    const ring = add(new THREE.TorusGeometry(name === 'regulator' ? 1.25 : 0.78, 0.045, 8, 48), m.highlight, group, x, y, 2.9);
    ring.renderOrder = 10; ring.visible = false; rings[name] = ring;
  }

  root.traverse((o) => {
    if (o instanceof THREE.Mesh && !handles.includes(o) && o !== text && !Object.values(rings).includes(o)) { o.castShadow = o.receiveShadow = true; }
  });
  blurred.castShadow = false;
  // These are not solid surfaces, so they must not darken what is around them
  for (const o of [blurred, text, ...Object.values(rings)]) o.userData.noContactShade = true;

  const limit = Math.asin(THROW / SCREW);
  return {
    root, rotor, handles,
    balance: { x: BAL.x, y: BAL.y, tipRadius: REG.studRadius, regulatorAngle: REG.forkAngle, studAngle: REG.studArmAngle },
    focus: { x: BAL.x + 1.7, y: BAL.y - 0.1 },
    pose(p) {
      blurred.pose(p.balance, p.blur);
      spring.pose(p.balance * D, p.stud * D);
      stud.rotation.z = p.stud * D;
      regulator.rotation.z = p.regulator * D;
      // The screw can push the fork only so far. Beyond that the head slips round in the fork's ring.
      const turned = Math.max(-limit, Math.min(limit, p.regulator * D));
      fork.rotation.z = turned;
      const off = SCREW * Math.sin(turned), turn = Math.asin(Math.max(-1, Math.min(1, off / THROW)));
      head.position.set(0, off, 0);
      head.position.z = 2.12; head.rotation.z = turn;
    },
    highlight(which) { rings.regulator.visible = which === 'regulator'; rings.stud.visible = which === 'stud'; },
  };
}
