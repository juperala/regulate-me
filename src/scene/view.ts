import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { GTAOPass } from 'three/addons/postprocessing/GTAOPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { buildEta2824 } from './eta2824';
import { createStudio } from './materials';
import type { MovementModel } from './model';
import { buildNh35 } from './nh35';
import { buildSw200 } from './sw200';

export type Lever = 'regulator' | 'stud';
export type Shot = 'close' | 'whole' | 'home';
const builders: Record<string, () => MovementModel> = { nh35: buildNh35, 'eta2824-2': buildEta2824, 'sw200-1': buildSw200 };

/** How far the close-up sits above the middle, as a share of the picture's height: the lever buttons cover the bottom. */
const CLOSE_LIFT = 0.1;

/** Draws the movement and turns drags into lever movements. Holds no watch state of its own. */
export class MovementView {
  private renderer: THREE.WebGLRenderer;
  private scene = new THREE.Scene();
  private camera = new THREE.PerspectiveCamera(26, 1, 1, 400);
  private controls: OrbitControls;
  private model!: MovementModel;
  /** Parts that must not cast contact shade. */
  private shadeless: THREE.Object3D[] = [];
  private light = new THREE.DirectionalLight(0xfff6ea, 1.5);
  private flight: { from: [THREE.Vector3, THREE.Vector3]; to: [THREE.Vector3, THREE.Vector3]; t: number } | null = null;
  private shot: Shot = 'close';
  private lastLevers = '';
  private composer: EffectComposer;
  /** 2 = contact shading, 1 = plain, 0 = plain at reduced resolution. Drops by itself if frames are slow. */
  private quality = 2;
  private slowFrames = 0;
  private frames = 0;
  /** ?gfx=high or ?gfx=low turns the automatic choice off. */
  private fixedQuality = false;
  private readonly canvas: HTMLCanvasElement;

  /** `onDrag` receives pixels along the lever's direction of travel, positive = counter-clockwise. */
  constructor(canvas: HTMLCanvasElement, movement: string, on: { select(l: Lever): void; drag(l: Lever, pixels: number): void }) {
    this.canvas = canvas;
    this.renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
    this.renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1;
    const gfx = new URLSearchParams(location.search).get('gfx');
    this.fixedQuality = gfx === 'high' || gfx === 'low';
    if (gfx === 'low') { this.quality = 0; this.renderer.setPixelRatio(0.5); }
    this.renderer.shadowMap.enabled = gfx !== 'low';
    this.renderer.shadowMap.autoUpdate = false; // only levers and the rotor change shadows
    this.scene.environment = createStudio(this.renderer);
    this.scene.environmentIntensity = 0.95;
    this.scene.background = new THREE.Color(0x24463c);

    this.setMovement(movement);
    this.light.position.set(-13, 17, 34);
    this.light.castShadow = true;
    this.light.shadow.mapSize.setScalar(2048);
    Object.assign(this.light.shadow.camera, { left: -19, right: 19, top: 21, bottom: -19, near: 5, far: 70 });
    this.light.shadow.radius = 3; this.light.shadow.bias = -0.0006; this.light.shadow.normalBias = 0.025;
    this.scene.add(this.light);
    this.scene.add(this.bench());

    const target = new THREE.WebGLRenderTarget(1, 1, { type: THREE.HalfFloatType, samples: 4 });
    this.composer = new EffectComposer(this.renderer, target);
    this.composer.addPass(new RenderPass(this.scene, this.camera));
    const ao = new GTAOPass(this.scene, this.camera, 1, 1);
    ao.updateGtaoMaterial({ radius: 0.9, distanceExponent: 1.4, thickness: 1.5, scale: 1.25, samples: 12 });
    ao.blendIntensity = 0.95;
    const shade = ao.render.bind(ao);
    ao.render = (...args: Parameters<typeof shade>) => {
      const skip = this.shadeless;
      const was = skip.map((o) => o.visible);
      skip.forEach((o) => { o.visible = false; });
      shade(...args);
      skip.forEach((o, i) => { o.visible = was[i]!; });
    };
    this.composer.addPass(ao);
    this.composer.addPass(new OutputPass());

    this.controls = new OrbitControls(this.camera, canvas);
    Object.assign(this.controls, {
      enableDamping: true, enablePan: false, minAzimuthAngle: -0.8, maxAzimuthAngle: 0.8,
      minPolarAngle: Math.PI / 2 - 0.5, maxPolarAngle: Math.PI / 2 + 0.85, minDistance: 16, maxDistance: 110, rotateSpeed: 0.5,
    });
    this.bindDrag(on);
    new ResizeObserver(() => this.resize()).observe(canvas.parentElement!);
    this.resize();
  }

  /** Replaces the movement on the bench. */
  setMovement(id: string) {
    const old = this.model as MovementModel | undefined;
    const rotor = old?.rotor.visible ?? true;
    if (old) {
      this.scene.remove(old.root);
      const materials = new Set<THREE.Material>();
      old.root.traverse((o) => { if (o instanceof THREE.Mesh) { o.geometry.dispose(); for (const m of [o.material].flat()) materials.add(m); } });
      for (const m of materials) { for (const v of Object.values(m)) if (v instanceof THREE.Texture) v.dispose(); m.dispose(); }
    }
    this.model = builders[id]!();
    this.model.rotor.visible = rotor;
    this.shadeless = [];
    this.model.root.traverse((o) => { if (o.userData.noContactShade) this.shadeless.push(o); });
    this.scene.add(this.model.root);
    this.renderer.shadowMap.needsUpdate = true;
  }

  private bench() {
    const c = document.createElement('canvas'); c.width = c.height = 256;
    const g = c.getContext('2d')!; const d = g.createImageData(256, 256);
    for (let i = 0; i < d.data.length; i += 4) { const v = 118 + ((i * 7919) % 61) - ((i * 104729) % 47); d.data[i] = d.data[i + 1] = d.data[i + 2] = v; d.data[i + 3] = 255; }
    g.putImageData(d, 0, 0);
    const t = new THREE.CanvasTexture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.setScalar(34);
    const mat = new THREE.Mesh(new THREE.PlaneGeometry(400, 400), new THREE.MeshStandardMaterial({ color: 0x2f6352, roughness: 0.92, bumpMap: t, bumpScale: 0.5 }));
    mat.position.z = -2.3; mat.receiveShadow = true;
    return mat;
  }

  private framing(shot: Shot): [THREE.Vector3, THREE.Vector3] {
    const { x, y } = this.model.focus;
    const aspect = this.camera.aspect;
    const fit = (w: number, h: number) => Math.max(h, w / aspect) / (2 * Math.tan((this.camera.fov / 2) * (Math.PI / 180)));
    if (shot === 'close') {
      const d = fit(12.5, 11.5), height = 2 * d * Math.tan((this.camera.fov / 2) * (Math.PI / 180));
      const target = new THREE.Vector3(x, y - height * CLOSE_LIFT, 2);
      return [new THREE.Vector3(target.x + d * 0.06, target.y - d * 0.34, 2 + d * 0.94), target];
    }
    if (shot === 'home') {
      const target = new THREE.Vector3(0, 0.6, 0), d = fit(33, 31);
      return [new THREE.Vector3(-d * 0.24, 0.6 - d * 0.46, d * 0.85), target];
    }
    const target = new THREE.Vector3(0, -2.2, 0), d = fit(32, 41);
    return [new THREE.Vector3(d * 0.05, -d * 0.24, d * 0.97), target];
  }
  setShot(shot: Shot) {
    this.shot = shot;
    const to = this.framing(shot);
    if (matchMedia('(prefers-reduced-motion: reduce)').matches) { this.camera.position.copy(to[0]); this.controls.target.copy(to[1]); return; }
    this.flight = { from: [this.camera.position.clone(), this.controls.target.clone()], to, t: 0 };
  }
  setRotor(on: boolean) { this.model.rotor.visible = on; this.renderer.shadowMap.needsUpdate = true; }
  select(l: Lever | null) { this.model.highlight(l); }

  /** Where a lever's brass tip is on the canvas, in CSS pixels. */
  tip(l: Lever): { x: number; y: number } {
    const p = this.model.handles.find((h) => h.name === l)!.getWorldPosition(new THREE.Vector3()).project(this.camera);
    return { x: ((p.x + 1) / 2) * this.canvas.clientWidth, y: ((1 - p.y) / 2) * this.canvas.clientHeight };
  }

  private resize() {
    const { clientWidth: w, clientHeight: h } = this.canvas.parentElement!;
    if (!w || !h) return;
    this.renderer.setSize(w, h, false);
    this.composer.setPixelRatio(this.renderer.getPixelRatio()); this.composer.setSize(w, h);
    this.camera.aspect = w / h; this.camera.updateProjectionMatrix();
    const [p, t] = this.framing(this.shot);
    this.camera.position.copy(p); this.controls.target.copy(t); this.flight = null;
    this.renderer.shadowMap.needsUpdate = true;
  }

  private bindDrag(on: { select(l: Lever): void; drag(l: Lever, pixels: number): void }) {
    const ray = new THREE.Raycaster();
    const ndc = (e: PointerEvent) => {
      const r = this.canvas.getBoundingClientRect();
      return new THREE.Vector2(((e.clientX - r.left) / r.width) * 2 - 1, 1 - ((e.clientY - r.top) / r.height) * 2);
    };
    const hit = (e: PointerEvent) => {
      ray.setFromCamera(ndc(e), this.camera);
      return ray.intersectObjects(this.model.handles, false)[0]?.object as THREE.Mesh | undefined;
    };
    let active: { lever: Lever; id: number; x: number; y: number; dir: THREE.Vector2 } | null = null;
    const screen = (v: THREE.Vector3) => {
      const p = v.project(this.camera), r = this.canvas.getBoundingClientRect();
      return new THREE.Vector2((p.x * r.width) / 2, (-p.y * r.height) / 2);
    };
    this.canvas.addEventListener('pointerdown', (e) => {
      const h = active ? undefined : hit(e);
      if (!h) return;
      const lever = h.name as Lever;
      const tip = screen(h.getWorldPosition(new THREE.Vector3()));
      const centre = screen(new THREE.Vector3(this.model.balance.x, this.model.balance.y, 2.8));
      const arm = tip.sub(centre).normalize();
      active = { lever, id: e.pointerId, x: e.clientX, y: e.clientY, dir: new THREE.Vector2(arm.y, -arm.x) }; // screen y points down
      this.controls.enabled = false;
      this.canvas.setPointerCapture(e.pointerId);
      e.stopImmediatePropagation();
      on.select(lever);
    }, { capture: true });
    this.canvas.addEventListener('pointermove', (e) => {
      if (active?.id !== e.pointerId) { if (e.pointerType === 'mouse' && !active) this.canvas.style.cursor = hit(e) ? 'grab' : ''; return; }
      const px = (e.clientX - active.x) * active.dir.x + (e.clientY - active.y) * active.dir.y;
      active.x = e.clientX; active.y = e.clientY;
      on.drag(active.lever, px);
    });
    for (const type of ['pointerup', 'pointercancel'] as const) this.canvas.addEventListener(type, (e) => {
      if (active?.id === e.pointerId) { active = null; this.controls.enabled = true; }
    });
  }

  private adapt(dt: number) {
    if (this.fixedQuality || this.quality === 0 || ++this.frames < 8) return; // ignore start-up
    // Counted in 60ths of a second, so a very slow device drops within a few frames
    this.slowFrames = Math.max(0, this.slowFrames + (dt > 1 / 45 ? dt * 60 : -1));
    if (this.slowFrames < 90) return;
    this.quality--; this.slowFrames = 0; this.frames = 0;
    if (this.quality === 0) { this.renderer.setPixelRatio(Math.min(devicePixelRatio, 1.25)); this.resize(); }
  }

  render(pose: { balance: number; blur: number; regulator: number; stud: number }, dt: number) {
    this.model.pose(pose);
    const levers = `${pose.regulator.toFixed(2)} ${pose.stud.toFixed(2)}`;
    if (levers !== this.lastLevers) { this.lastLevers = levers; this.renderer.shadowMap.needsUpdate = true; }
    if (this.flight) {
      const f = this.flight; f.t = Math.min(1, f.t + dt / 0.9);
      const k = f.t * f.t * (3 - 2 * f.t);
      this.camera.position.lerpVectors(f.from[0], f.to[0], k); this.controls.target.lerpVectors(f.from[1], f.to[1], k);
      if (f.t === 1) this.flight = null;
    }
    this.controls.update();
    if (this.quality === 2) this.composer.render(); else this.renderer.render(this.scene, this.camera);
    this.adapt(dt);
  }
}
