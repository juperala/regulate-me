import type * as THREE from 'three';

/** What the 3D view needs from a movement model. Each movement has its own builder. */
export interface MovementModel {
  root: THREE.Group;
  rotor: THREE.Object3D;
  /** Balance staff position and lever arm directions, in mm and degrees. */
  balance: { x: number; y: number; tipRadius: number; regulatorAngle: number; studAngle: number };
  /** Middle of the close-up, mm. */
  focus: { x: number; y: number };
  /** Drag targets, named 'regulator' and 'stud'. */
  handles: THREE.Object3D[];
  /** Angles in degrees. `blur` is how far the balance turns during one frame. */
  pose(p: { balance: number; blur: number; regulator: number; stud: number }): void;
  highlight(lever: 'regulator' | 'stud' | null): void;
}
