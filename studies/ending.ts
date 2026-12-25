/**
 * The last scene and the station. The page lies at the height of the stage: above it is day, and the
 * works are below it. The strip lies on the upper sheet, the rails on a lower one, so that the
 * land passes the windows at the same height as it did in the shed.
 */
import { BufferGeometry, Color, DoubleSide, Mesh, PCFShadowMap, PerspectiveCamera, Scene, Shape, ShaderMaterial, SphereGeometry, Vector3, WebGLRenderer } from 'three';
import { block, crease, ink, join, plate } from '../src/models/kit.ts';
import sheepModel from '../src/models/sheep.model.ts';
import type { SceneryModel } from '../src/models/types.ts';
import { materialFor } from '../src/techart/materials.ts';
import type { InkName } from '../src/techart/style/inks.ts';
import { LightRig } from '../src/techart/style/light-rig.ts';
import { look } from '../src/techart/style/poster-material.ts';
import { church, cottage, ground, hill, hillHeight, pine, poplar, roundTree } from './land.ts';
import type { HillShape } from './land.ts';
import { station } from './station.ts';
import { Strip } from './strip.ts';
import type { Spot } from './strip.ts';
import { CAR, carriage, locomotive, person } from './works.ts';
import type { Hat } from './works.ts';

const params = new URLSearchParams(location.search);
const canvas = document.querySelector('canvas')!;
const renderer = new WebGLRenderer({ canvas, antialias: true, preserveDrawingBuffer: true, logarithmicDepthBuffer: false });
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = PCFShadowMap;
const poster = materialFor('solid').surface;
const both = poster.clone(); both.side = DoubleSide; Object.assign((both as ShaderMaterial).uniforms, look);
let seed = 23;
const rnd = () => { seed = (seed * 48271) % 2147483647; return seed / 2147483647; };
const put = (scene: Scene, g: BufferGeometry, x = 0, y = 0, z = 0, turn = 0, material = poster): Mesh => {
  const m = new Mesh(g, material); m.position.set(x, y, z); m.rotation.y = turn; m.castShadow = m.receiveShadow = true; scene.add(m); return m;
};

// Everything here is as it stands in the shed: the stage at y = 0, the train at z = 5.3, leaving towards -x.
const DOOR = -8, LENGTH = 420, SHEET = -0.4, LOWER = -2.2, TRACK = 5.3, CAR_Y = -0.95;
const FAR_DOOR = DOOR - LENGTH;

// ---- one strip of finished country, cut and laid flat
function country(scene: Scene): { on: (along: number, z: number, size: number, turn?: number, sink?: number) => Spot; strip: Strip } {
  const strip = new Strip(scene, 'laid', [FAR_DOOR, 0], [{ run: LENGTH + 0.01 }]);
  const STATION = LENGTH - 104; // the middle of its section, measured from the far end
  const clear = (along: number, reach: number) => Math.abs(along - STATION) < 2 + reach;
  const bands = [{ z: -1.9, rz: 1.7, h: [0.85, 1.35] }, { z: 0.1, rz: 1.8, h: [0.55, 0.95] }, { z: 2.05, rz: 1.5, h: [0.35, 0.6] }];
  const shapes: HillShape[] = Array.from({ length: 12 }, (_, i) => {
    const b = bands[i % 3]!;
    return { rx: 1.35 + rnd() * 0.9, z: b.z + (rnd() - 0.5) * 0.4, rz: b.rz, h: b.h[0]! + rnd() * (b.h[1]! - b.h[0]!), skew: (rnd() - 0.4) * 0.5 };
  });
  const tints: [InkName, InkName][] = [['meadow', 'lime'], ['lime', 'meadow'], ['meadow', 'wheat'], ['wheat', 'lime'], ['meadow', 'meadow'], ['lime', 'wheat']];
  const placed: { shape: HillShape; along: number }[] = [];
  const spots = new Map<string, Spot[]>();
  const push = (map: Map<string, Spot[]>, key: string, s: Spot) => (map.get(key) ?? map.set(key, []).get(key)!).push(s);
  for (let band = 0; band < 3; band++) for (let along = 2.2 + band; along < LENGTH - 2.2; along += 2.1) {
    if (rnd() > (band === 2 ? 0.72 : 0.9) || clear(along, 2.2)) continue;
    const v = Math.floor(rnd() * 4) * 3 + band;
    push(spots, `${v}|${Math.floor(rnd() * tints.length)}`, { along, across: 0 });
    placed.push({ shape: shapes[v]!, along });
  }
  for (const [key, list] of spots) { const [v, t] = key.split('|').map(Number) as [number, number]; const [a, b] = tints[t]!; strip.scatter(hill(shapes[v]!, a, b, 'plum', a === b ? 0 : (v % 3) - 1 || 0.5), list, true); }
  const fields: [InkName, boolean][] = [['meadow', false], ['lime', false], ['wheat', true], ['meadow', false], ['lime', true]];
  const cells = new Map<string, Spot[]>();
  for (let i = 0; i < LENGTH / 4; i++) push(cells, clear(i * 4 + 2, 1.9) ? '0' : String((i * 3) % fields.length), { along: i * 4, across: 0 });
  for (const [key, list] of cells) strip.scatter(ground(4, ...([fields[Number(key)]![0], 'plum', fields[Number(key)]![1]] as const)), list, true);
  const height = (along: number, z: number) => placed.reduce((h, p) => (Math.abs(p.along - along) < 4 ? Math.max(h, hillHeight(p.shape, along - p.along, z)) : h), 0);
  const on = (along: number, z: number, size: number, turn = rnd() * 6.28, sink = 0.06): Spot => ({ along, across: z, lift: height(along, z) - sink, turn, size });
  /** Woods, villages and open country take turns, so that the line has a rhythm from far away. */
  const groups = (n: number, per: number, z: [number, number], spread: number, size: [number, number]) => Array.from({ length: n }, (_, i) => {
    const c = 4 + ((i + rnd()) / n) * (LENGTH - 8), z0 = z[0] + rnd() * (z[1] - z[0]);
    return Array.from({ length: per }, () => on(c + (rnd() - 0.5) * spread, Math.max(-2.75, Math.min(2.6, z0 + (rnd() - 0.5) * spread * 0.7)), size[0] + rnd() * (size[1] - size[0])));
  }).flat().filter((s) => !clear(s.along, 0.5) && s.along > 1.5 && s.along < LENGTH - 1.5);
  strip.scatter(pine(), groups(80, 5, [-2.6, 0.4], 1.9, [0.7, 1.1]));
  strip.scatter(poplar(), groups(34, 4, [-2.6, 0.2], 1.6, [0.7, 1.0]));
  strip.scatter(roundTree('rust'), groups(43, 1, [-2.4, 1.6], 1, [0.7, 1.0]));
  strip.scatter(roundTree('pine'), groups(37, 1, [-2.4, 2.2], 1, [0.6, 0.9]));
  strip.scatter((sheepModel() as SceneryModel).parts[0].geometry, groups(34, 5, [0.6, 2.2], 2.1, [0.8, 1.0]).map((s) => ({ ...s, turn: (rnd() - 0.5) * 1.4 + (rnd() > 0.5 ? Math.PI : 0) })));
  const homes = groups(28, 3, [-1.8, 0.4], 3.4, [0.95, 1.15]).map((s) => ({ ...s, turn: (rnd() - 0.5) * 0.8, lift: s.lift! - 0.05 }));
  strip.scatter(cottage(), homes);
  strip.scatter(church(), homes.filter((_, i) => i % 9 === 0).map((s) => on(s.along + 1.6, s.across - 0.4, 1, 0, 0.12)));
  strip.scatter(station(6), [{ along: STATION, across: 0 }]);
  return { on, strip };
}

/** The outside of the shed. It ends at the page: what is below is nobody's business out here. */
type Points = [number, number][];
const HALL = { half: 15, wall: 7.4, rise: 7.6, deep: 46, middle: 1.6, doorHalf: 5.9, doorTop: 9.1 };
function shed(open: number, lit: boolean): BufferGeometry {
  const { half: HALF, wall: WALL, rise: RISE, deep: DEEP, middle: MIDDLE, doorHalf, doorTop } = HALL;
  /** An arch from its left foot over the top to its right foot. */
  const over = (half: number, wall: number, top: number, steps = 18): Points => {
    const s = new Shape(); s.moveTo(-half, LOWER); s.lineTo(-half, wall);
    s.bezierCurveTo(-half, wall + (top - wall) * 0.72, -half * 0.55, top, 0, top); s.bezierCurveTo(half * 0.55, top, half, wall + (top - wall) * 0.72, half, wall); s.lineTo(half, LOWER);
    return s.getPoints(steps).map((v) => [v.x, v.y]);
  };
  /** What lies between two arches, open at the foot. */
  const between = (outer: Points, inner: Points, depth: number, bevel = 0) => plate([...outer, ...[...inner].reverse()], depth, { bevel });
  const door = over(doorHalf, doorTop - 4.4, doorTop);
  // Drawn facing +z, then turned to face -x.
  const turn = (g: BufferGeometry) => g.rotateY(-Math.PI / 2);
  const top = WALL + RISE;
  const leaf = (side: 1 | -1) => {
    const w = doorHalf - 0.05, h = doorTop - LOWER;
    const right = over(doorHalf, doorTop - 4.4, doorTop).filter(([x]) => x <= 0).map(([x, y]) => [x + doorHalf, y - LOWER] as [number, number]);
    const g = join(
      ink(plate([...right, [w, 0]], 0.3, { bevel: 0.05 }), 'dusk'),
      ink(block(0.4, h - 4.6, 0.5, { bevel: 0.08 }).translate(0.35, 0.1, 0), 'navy'), ink(block(0.4, h - 0.4, 0.5, { bevel: 0.08 }).translate(w - 0.25, 0.1, 0), 'navy'),
      ...[0.4, 5.6].map((y) => ink(block(w - 0.2, 0.4, 0.5, { bevel: 0.08 }).translate(w / 2, y, 0), 'navy')),
      ink(block(6.6, 0.32, 0.46, { bevel: 0.06 }).rotateZ(0.76).translate(w / 2 + 0.1, 3.0, 0), 'navy'),
    );
    if (side > 0) g.rotateY(Math.PI);
    return turn(g.rotateY(side * open).translate(side * doorHalf, LOWER, 0.5));
  };
  const windowAt = (x: number) => { const s = new Shape(); s.moveTo(-1.5, 0); s.lineTo(1.5, 0); s.lineTo(1.5, 3); s.absarc(0, 3, 1.5, 0, Math.PI, false); s.closePath(); return [ink(plate(s, 0.2, { bevel: 0.03 }).translate(x, 0.8, HALF + 0.08), lit ? 'litPane' : 'pane'), ink(block(0.16, 4.4, 0.3, { bevel: 0.03 }).translate(x, 0.8, HALF + 0.12), 'navy'), ink(block(3, 0.16, 0.3, { bevel: 0.03 }).translate(x, 2.6, HALF + 0.12), 'navy')]; };
  return join(
    ink(turn(between(over(HALF, WALL, top), door, 0.6)), 'dusk'),
    ink(turn(between(over(doorHalf + 0.7, doorTop - 4.4, doorTop + 0.7), door, 0.9, 0.1)), 'navy'),
    ink(turn(between(over(HALF + 0.6, WALL, top + 0.6), over(HALF - 0.7, WALL, top - 0.7), 1.5, 0.12)), 'paper'),
    ink(turn(between(over(HALF, WALL, top), over(HALF - 0.5, WALL, top - 0.5), DEEP).translate(0, 0, -DEEP / 2)), 'navy', { tone: 0.15 }),
    ...[0.25, 0.5, 0.75].map((f) => ink(turn(between(over(HALF - 0.45, WALL, top - 0.45), over(HALF - 1.3, WALL, top - 1.3), 0.8).translate(0, 0, -DEEP * f)), 'dusk')),
    ink(turn(plate(over(HALF, WALL, top), 0.4, { bevel: 0 }).translate(0, 0, -DEEP)), 'navy', { tone: -0.4 }),
    // Boards inside, where the page stops.
    ink(block(DEEP - 0.5, 0.2, HALF + MIDDLE + 0.3, { bevel: 0 }).translate(DEEP / 2 + 0.1, SHEET - 0.15, -(HALF - 3.5 + MIDDLE) / 2 - 0.1), 'navy'),
    ink(block(DEEP - 0.5, 0.2, HALF - 1.6, { bevel: 0 }).translate(DEEP / 2 + 0.1, LOWER - 0.15, 1.9 + (HALF - 1.6) / 2), 'navy'),
    ...Array.from({ length: 6 }, (_, i) => windowAt(5 + i * 7.4)).flat(),
    leaf(1), leaf(-1),
    // One lamp over the door. On the far shed it is the only warm point on the page.
    ink(crease(new SphereGeometry(0.55, 20, 14), Math.PI).translate(-1.3, 11.4, 0), 'glow'),
    ink(block(1.7, 0.26, 0.4, { bevel: 0.08 }).translate(-0.8, 12.0, 0), 'bottle'),
  ).translate(0, 0, MIDDLE);
}

// ---- the last scene
const ending = new Scene();
ending.background = new Color('#ffeccb');
const light = new LightRig();
ending.add(light.group);
country(ending);
/** A sheet of blank paper. Large, so its corners are never in the picture. */
const sheet = (z0: number, z1: number, y: number, x0 = -2600, x1 = 400) => ink(block(x1 - x0, 60, z1 - z0, { bevel: 0 }).translate((x0 + x1) / 2, y - 60, (z0 + z1) / 2), 'paper', { tone: (p) => (p.y > y - 0.01 ? 1 : 0) });
put(ending, sheet(-1600, 3.5, SHEET));
put(ending, sheet(3.5, 900, LOWER));
put(ending, shed(1.9, false), DOOR, 0, 0);
{ const far = put(ending, shed(1.9, true), FAR_DOOR, 0, 0); far.scale.x = -1; far.material = both; }
const rail = (from: number, to: number) => {
  const pieces: BufferGeometry[] = [];
  for (const z of [-1.12, 1.12]) pieces.push(ink(block(to - from, 0.13, 0.14, { bevel: 0.03 }).translate((from + to) / 2, LOWER + 0.06, TRACK + z), 'brass'));
  for (let x = from + 0.4; x < to; x += 0.9) pieces.push(ink(block(0.4, 0.08, 3.0, { bevel: 0.02 }).translate(x, LOWER - 0.02, TRACK), 'timber'));
  return join(...pieces);
};
const riders: [Hat, InkName, InkName, InkName, InkName][] = [
  ['bowler', 'fair', 'bottle', 'paper', 'timber'], ['cloche', 'tan', 'vermilion', 'wheat', 'plum'], ['boater', 'fair', 'wheat', 'vermilion', 'rust'], ['bun', 'umber', 'lilac', 'paper', 'plum'],
  ['topper', 'fair', 'plum', 'paper', 'rust'], ['cap', 'tan', 'bottle', 'rust', 'plum'], ['scarf', 'fair', 'navy', 'vermilion', 'plum'], ['bowler', 'umber', 'rust', 'paper', 'plum'],
];
const CAR_X = Number(params.get('car') ?? -58);
const HEAD = CAR_X - CAR.length / 2 - 9.4;
/** Stacked in the shed, in one line out here, where there is room at last. */
const CARS = [0, 1, 2].map((i) => CAR_X + i * (CAR.length + 0.9));
for (const x of CARS) { put(ending, carriage(), x, CAR_Y, TRACK); }
for (const x of CARS.slice(1)) put(ending, ink(block(1.4, 0.3, 0.5, { bevel: 0.06 }), 'bottle'), x - CAR.length / 2 - 0.45, CAR_Y - 0.4, TRACK);
put(ending, locomotive(), CAR_X - CAR.length / 2 - 4, CAR_Y, TRACK);
CARS.forEach((x, c) => riders.forEach((_, i) => { const [hat, ...inks] = riders[(i + c * 3) % riders.length]!; put(ending, person(hat, ...inks, 0), x - 5 + i * 1.4, CAR_Y + 0.6, TRACK - 0.55, Math.PI / 2 + (i % 2 ? 0.3 : -0.3)); }));
put(ending, rail(params.has('whole') ? FAR_DOOR + 1 : HEAD - 7, DOOR + 30));
/** Steam, once in the whole game: solid shapes that shrink and fall behind, because now the train leaves something behind. */
for (let i = 0; i < 7; i++) {
  const r = 0.62 + i * 0.16 - Math.max(0, i - 4) * 0.42, x = CAR_X - CAR.length / 2 - 7.6 + i * (1.5 + i * 0.16), y = 2.9 + Math.sqrt(i) * 1.25;
  const ball = (dx: number, dy: number, dz: number, k: number) => ink(crease(new SphereGeometry(r * k, 20, 14).scale(1, 0.86, 1).translate(dx * r, dy * r, dz * r), Math.PI), 'paper', { tone: (p) => p.y / r * 0.3 });
  put(ending, join(ball(0, 0, 0, 1), ball(0.85, 0.12, 0.2, 0.68), ball(-0.8, -0.06, -0.1, 0.6), ball(0.15, 0.5, -0.2, 0.66)), x, y, TRACK - 0.1 * i);
}

// ---- the six stages, side by side on their own section of land
const stages = new Scene();
stages.background = new Color('#0b1a44');
stages.add(put(stages, join(ink(block(120, 0.4, 90, { bevel: 0 }), 'dusk', { tone: -0.4 })), 0, -1.4, 0));
const section = () => { const base = [ink(block(4, 0.16, 6, { bevel: 0.02 }).translate(0, -0.16, 0), 'meadow'), ink(block(4.01, 0.12, 6.01, { bevel: 0 }).translate(0, -0.2, 0), 'plum')]; for (let i = 0; i < 6; i++) base.push(ink(block(0.58, 0.14, 6.3, { bevel: 0.03 }).translate(-1.67 + i * 0.667, -0.36, 0), 'timber')); return join(...base); };
for (let i = 0; i < 6; i++) {
  const x = (i - 2.5) * 5.3, z = 0, y = 0;
  put(stages, section(), x, y, z); put(stages, station(i + 1), x, y, z);
}
const rig2 = new LightRig(); stages.add(rig2.group);

interface ViewDef { inside?: boolean; reach?: number; scene: Scene; at: [number, number, number]; to: [number, number, number]; fov: number; sun: [number, number, number, number] }
const views: Record<string, ViewDef> = {
  ending: { scene: ending, at: [30, 25, 70], to: [-86, -4.5, 0], fov: 32, sun: [-55, 0, 0, 80] },
  departure: { scene: ending, at: [-104, 7, 28], to: [-46, 3.4, 1.5], fov: 33, sun: [-52, 0, 0, 62] },
  door: { scene: ending, inside: true, at: [15, 4.4, 4.6], to: [-40, 3.0, 2.0], fov: 46, sun: [-40, 0, 0, 62] },
  window: { scene: ending, at: [CAR_X, CAR_Y + 1.72, TRACK + 1.36], to: [CAR_X, CAR_Y + 1.6, -8], fov: 54, sun: [CAR_X, 0, 0, 40] },
  nearly: { scene: ending, at: [DOOR - 104 + 5, 3.6, 13], to: [DOOR - 104, 1.2, 0], fov: 38, sun: [DOOR - 104, 0, 0, 24] },
  stages: { scene: stages, at: [9, 20, 74], to: [0, 0.9, 0], fov: 14, sun: [0, 0, 0, 20] },
};
const size = (params.get('size') ?? '1920x1080').split('x').map(Number) as [number, number];
renderer.setPixelRatio(1);
renderer.setSize(size[0], size[1], false);
canvas.style.width = `${size[0]}px`;
const camera = new PerspectiveCamera(40, size[0] / size[1], 0.3, 4000);
const shoot = (name: string, change: Partial<ViewDef> = {}): object => {
  const v = { ...views[name]!, ...change };
  const rig = v.scene === ending ? light : rig2;
  rig.aimSun(new Vector3(v.sun[0], v.sun[1], v.sun[2]), v.sun[3], v.sun[3] * 0.5, 4096);
  if (v.inside) {
    rig.setNight();
    rig.openDoors({ x: DOOR - 0.9, z: HALL.middle, width: HALL.doorHalf * 2, floor: LOWER, spring: HALL.doorTop - 4.4, crown: HALL.doorTop }, v.reach);
  } else rig.setDay();
  if (v.scene === ending) rig.setCabin(new Vector3(CAR_X - CAR.length / 2 - 0.05, CAR_Y - 0.05, TRACK - CAR.width / 2 + 0.02), new Vector3(CAR_X + CAR.length / 2 + 0.05, CAR_Y + CAR.wall + 0.6, TRACK + CAR.width / 2 - 0.05));
  rig.use(size[1]);
  camera.position.set(...v.at); camera.fov = v.fov; camera.lookAt(new Vector3(...v.to)); camera.updateProjectionMatrix();
  renderer.render(v.scene, camera);
  return { calls: renderer.info.render.calls, triangles: renderer.info.render.triangles };
};
shoot(params.get('view') ?? 'ending');
Object.assign(window, { shoot, ready: true });
