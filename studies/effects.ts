/** Film strips of the effects, on a piece of strip with land hanging above it. */
import { BufferGeometry, Color, Matrix4, Mesh, PCFShadowMap, PerspectiveCamera, Scene, Vector3, WebGLRenderer } from 'three';
import { block, ink, join } from '../src/models/kit.ts';
import sheepModel from '../src/models/sheep.model.ts';
import type { SceneryModel } from '../src/models/types.ts';
import { Effects, SPLICE_LASTS, fallLasts, fareLasts } from '../src/techart/effects/index.ts';
import type { Fall, Landing } from '../src/techart/effects/index.ts';
import { materialFor } from '../src/techart/materials.ts';
import { LightRig } from '../src/techart/style/light-rig.ts';
import { cottage, pine } from './land.ts';

const canvas = document.querySelector('canvas')!;
const renderer = new WebGLRenderer({ canvas, antialias: true, preserveDrawingBuffer: true });
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = PCFShadowMap;
renderer.setPixelRatio(1);
const poster = materialFor('solid').surface;
const scene = new Scene();
scene.background = new Color('#13285c');
const put = (g: BufferGeometry, x = 0, y = 0, z = 0) => { const m = new Mesh(g, poster); m.position.set(x, y, z); m.castShadow = m.receiveShadow = true; scene.add(m); return m; };
const HANGS = 6.6;
const strip = (name: 'meadow' | 'paper') => join(ink(block(14, 0.16, 6, { bevel: 0.02 }).translate(0, -0.16, 0), name), ...Array.from({ length: 21 }, (_, i) => ink(block(0.58, 0.14, 6.3, { bevel: 0.03 }).translate(-6.67 + i * 0.667, -0.32, 0), 'timber')));
put(strip('meadow'));
put(strip('meadow'), 0, HANGS, 0).rotation.z = Math.PI;
const rig = new LightRig();
scene.add(rig.group);
rig.setLamps([{ x: 0, y: 5.5, z: 0, power: 1.6 }], [-100], -8, 16);
rig.setNight();
const effects = new Effects();
scene.add(effects.group);

const geometries = [pine(), cottage(), (sheepModel() as SceneryModel).parts[0].geometry];
const hung = (x: number, z: number) => new Matrix4().makeRotationZ(Math.PI).setPosition(x, HANGS, z);
const stands = (x: number, z: number, turn: number) => new Matrix4().makeRotationY(turn).setPosition(x, 0, z);
const falls = (onto: Landing): Fall[] => [-2.6, 0, 2.6].map((x, i) => ({ geometry: geometries[i]!, from: hung(x, 1), to: stands(x + 0.2, 1, i * 0.4), onto, at: 0, seed: i + 1, drift: 0 }));

interface Film { start: () => void; seconds: number; at: [number, number, number]; to: [number, number, number]; fov: number; snow?: boolean; day?: boolean }
const land = (onto: Landing): Film => ({ start: () => falls(onto).forEach((f) => effects.falling.add(f)), seconds: fallLasts(falls(onto)[0]!), at: [3, 4, 17], to: [0, 3.1, 0], fov: 31 });
const films: Record<string, Film> = {
  land: land('land'), boards: land('boards'), net: land('net'),
  fares: { start: () => effects.fares.add({ from: new Vector3(0, 1.6, 1), spread: 1.6, to: new Vector3(0.6, 0.4, 2.2), coins: 8, at: 0 }), seconds: fareLasts(8), at: [1, 2.2, 9], to: [0, 1.3, 1], fov: 30 },
  snow: { start: () => {}, seconds: 2, at: [3, 3.4, 11], to: [0, 1.2, 0], fov: 32, snow: true },
  splice: { start: () => effects.splice.close(new Matrix4(), 0), seconds: SPLICE_LASTS, at: [4.5, 4.6, 13], to: [0, 1.6, 0], fov: 36 },
};
const COLUMNS = 6, ROWS = 2, W = 400, H = 300;
renderer.setSize(COLUMNS * W, ROWS * H, false);
renderer.setScissorTest(true);
const camera = new PerspectiveCamera(40, W / H, 0.1, 200);
rig.aimSun(new Vector3(0, 2, 0), 10, 8, 2048);
const shoot = (name: string): object => {
  const film = films[name]!;
  effects.clear(); film.start();
  camera.position.set(...film.at); camera.fov = film.fov; camera.lookAt(new Vector3(...film.to)); camera.updateProjectionMatrix();
  rig.use(1080);
  let calls = 0;
  for (let i = 0; i < COLUMNS * ROWS; i++) {
    const now = ((i + 0.3) / (COLUMNS * ROWS)) * film.seconds;
    effects.update(now, film.snow ? [{ place: new Matrix4(), amount: Math.min(1, (i + 1) / 6) }] : []);
    const x = (i % COLUMNS) * W, y = (ROWS - 1 - Math.floor(i / COLUMNS)) * H;
    renderer.setViewport(x, y, W - 4, H - 4); renderer.setScissor(x, y, W - 4, H - 4);
    renderer.render(scene, camera);
    calls = Math.max(calls, renderer.info.render.calls);
  }
  return { mostCalls: calls };
};
shoot(new URLSearchParams(location.search).get('view') ?? 'land');
Object.assign(window, { shoot, ready: true });
