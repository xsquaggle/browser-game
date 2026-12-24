/** Style studies: the key views, built from stand-ins and the real shared look. */
import { BufferGeometry, Color, DoubleSide, Matrix4, Mesh, PCFShadowMap, PerspectiveCamera, Scene, ShaderMaterial, Vector3, WebGLRenderer } from 'three';
import type { Group, Material } from 'three';
import { block, ink, join, plate } from '../src/models/kit.ts';
import drumModel from '../src/models/peg-drum.model.ts';
import sheepModel from '../src/models/sheep.model.ts';
import { FITTINGS, WHEEL_RADIUS } from '../src/models/measures.ts';
import { InstancePool } from '../src/render/instance-pool.ts';
import { getAnimation } from '../src/techart/animation.ts';
import { demoInput } from '../src/render/demo.ts';
import { ModelBatch } from '../src/render/model-batch.ts';
import workLampModel from '../src/models/work-lamp.model.ts';
import type { SceneryModel } from '../src/models/types.ts';
import type { InkName } from '../src/techart/style/inks.ts';
import { materialFor } from '../src/techart/materials.ts';
import { CALL_HEIGHT, CALL_POWER, LightRig } from '../src/techart/style/light-rig.ts';
import type { Lamp } from '../src/techart/style/light-rig.ts';
import { look } from '../src/techart/style/poster-material.ts';
import { church, cottage, ground, hill, hillHeight, mountain, pine, poplar, roundTree } from './land.ts';
import type { HillShape } from './land.ts';
import { flocker, planter, press, roll, rollStand } from './machines.ts';
import { Strip } from './strip.ts';
import type { Spot } from './strip.ts';
import { CAR, archPanel, carriage, cyclorama, locomotive, person, wheel } from './works.ts';
import type { Hat } from './works.ts';

const params = new URLSearchParams(location.search);
const canvas = document.querySelector('canvas')!;
const renderer = new WebGLRenderer({ canvas, antialias: true, preserveDrawingBuffer: true });
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = PCFShadowMap;
const scene = new Scene();
scene.background = new Color('#0b1a44');
const poster = materialFor('solid').surface;
const both = poster.clone(); both.side = DoubleSide; Object.assign((both as ShaderMaterial).uniforms, look);

const { great: GREAT, inner: INNER, small: SMALL } = WHEEL_RADIUS;
const RUN = 40, CEILING = -2 * SMALL, FLOOR = CEILING - 2 * INNER, HOME = FLOOR - 2 * SMALL, SHED = HOME - 5.2;
const CENTER = -GREAT;
export const add = (g: BufferGeometry, x = 0, y = 0, z = 0, turn = 0, material: Material = poster, parent: Group | Scene = scene): Mesh => {
  const m = new Mesh(g, material); m.position.set(x, y, z); m.rotation.y = turn; m.castShadow = m.receiveShadow = true; parent.add(m); return m;
};
let seed = 11;
const rnd = () => { seed = (seed * 48271) % 2147483647; return seed / 2147483647; };

// ---- light
const light = new LightRig();
light.aimSun(new Vector3(32, 1, -1), 20, 11, 4096);
scene.add(light.group);
const STAGE_LEFT = 16.4;
light.setDay(new Vector3(STAGE_LEFT, -3.2, -40), new Vector3(RUN + 5.2, 60, 14));

// ---- the land. It starts bare at the left of the floor run.
const main = new Strip(scene, 'main', [0, FLOOR], [{ run: RUN }, { wheel: INNER, turn: -1 }, { run: RUN }, { wheel: SMALL, turn: 1 }, { run: RUN }, { wheel: GREAT, turn: 1 }, { run: RUN }, { wheel: SMALL, turn: 1 }]);
const STAGE_AT = RUN + 12 + RUN + 8;
const CRIMP = 10, FLOCK = 18, PLANT = 26, PRESS = 34;
const last = main.length - 9;
const bands: { z: number; rz: number; h: [number, number] }[] = [
  { z: -1.9, rz: 1.7, h: [0.85, 1.35] }, { z: 0.1, rz: 1.8, h: [0.55, 0.95] }, { z: 2.05, rz: 1.5, h: [0.35, 0.6] },
];
const HILLS: HillShape[] = Array.from({ length: 12 }, (_, i) => {
  const b = bands[i % 3]!;
  return { rx: 1.35 + rnd() * 0.9, z: b.z + (rnd() - 0.5) * 0.4, rz: b.rz, h: b.h[0] + rnd() * (b.h[1] - b.h[0]), skew: (rnd() - 0.4) * 0.5 };
});
const greens: [InkName, InkName][] = [['meadow', 'lime'], ['lime', 'meadow'], ['meadow', 'wheat'], ['wheat', 'lime'], ['meadow', 'meadow'], ['lime', 'wheat'], ['meadow', 'lime']];
const placed: { shape: HillShape; along: number }[] = [];
const hillSpots = new Map<string, Spot[]>();
for (let band = 0; band < 3; band++) {
  const pitch = 2.1;
  for (let i = 0; i * pitch < last; i++) {
    const along = i * pitch + (band === 1 ? pitch / 2 : 0) + (rnd() - 0.5) * 0.3;
    if (along < CRIMP + 0.5 || along > last) continue;
    if (rnd() > (band === 2 ? 0.72 : 0.9)) continue;
    const v = Math.floor(rnd() * 4) * 3 + band;
    const key = `${v}|${along < FLOCK ? 'raw' : Math.floor(rnd() * greens.length)}`;
    (hillSpots.get(key) ?? hillSpots.set(key, []).get(key)!).push({ along, across: 0 });
    placed.push({ shape: HILLS[v]!, along });
  }
}
for (const [key, spots] of hillSpots) {
  const [v, tint] = key.split('|');
  const [a, b] = tint === 'raw' ? (['paper', 'paper'] as const) : greens[Number(tint)]!;
  main.scatter(hill(HILLS[Number(v)]!, a, b, tint === 'raw' ? 'paper' : 'plum', a === b ? 0 : (Number(v) % 3) - 1 || 0.5), spots, true);
}
const heightAt = (along: number, z: number) => {
  let h = 0;
  for (const p of placed) if (Math.abs(p.along - along) < 4) h = Math.max(h, hillHeight(p.shape, along - p.along, z));
  return h;
};
const cells = Math.round(main.length / 4), len = main.length / cells;
const kinds: [InkName, boolean][] = [['meadow', false], ['lime', false], ['wheat', true], ['meadow', false], ['lime', true]];
const cellSpots = new Map<string, Spot[]>();
for (let i = 0; i < cells; i++) {
  const along = i * len;
  const key = along < FLOCK - 1 || along > last ? 'raw' : String((i * 3) % kinds.length);
  (cellSpots.get(key) ?? cellSpots.set(key, []).get(key)!).push({ along, across: 0 });
}
for (const [key, spots] of cellSpots) {
  const [name, furrow] = key === 'raw' ? (['paper', false] as const) : kinds[Number(key)]!;
  main.scatter(ground(len, name, key === 'raw' ? 'paper' : 'plum', furrow), spots, true);
}
const on = (along: number, z: number, size: number, turn = rnd() * 6.28, sink = 0.06): Spot => ({ along, across: z, lift: heightAt(along, z) - sink, turn, size });
const clumps = (n: number, from: number, per: number, near: [number, number], spread: number, size: [number, number]): Spot[] => Array.from({ length: n }, (_, i) => {
  const c = from + ((i + rnd()) / n) * (last - from), z0 = near[0] + rnd() * (near[1] - near[0]);
  return Array.from({ length: per }, () => on(c + (rnd() - 0.5) * spread, Math.max(-2.75, Math.min(2.6, z0 + (rnd() - 0.5) * spread * 0.7)), size[0] + rnd() * (size[1] - size[0])));
}).flat();
main.scatter(pine(), clumps(44, PLANT, 5, [-2.6, 0.6], 1.9, [0.7, 1.1]));
main.scatter(poplar(), clumps(20, PLANT, 4, [-2.6, 0.2], 1.6, [0.7, 1.0]));
main.scatter(roundTree('rust'), clumps(26, PLANT, 1, [-2.4, 1.6], 1, [0.7, 1.0]));
main.scatter(roundTree('pine'), clumps(24, PLANT, 1, [-2.4, 2.2], 1, [0.6, 0.9]));
main.scatter((sheepModel() as SceneryModel).parts[0].geometry, clumps(26, PRESS + 4, 5, [0.2, 2.2], 2.1, [0.8, 1.0]).map((s) => ({ ...s, turn: (rnd() - 0.5) * 1.4 + (rnd() > 0.5 ? Math.PI : 0) })));
const homes = clumps(17, PRESS, 3, [-1.8, 0.4], 3.4, [0.95, 1.15]).map((s) => ({ ...s, turn: (rnd() - 0.5) * 0.8, lift: s.lift! - 0.05 }));
main.scatter(cottage(), homes);
main.scatter(church(), homes.filter((_, i) => i % 7 === 0).map((s) => on(s.along + 1.6, s.across - 0.4, 1, 0, 0.12)));

// Slow mountains on a strip of their own behind: only a stage and a return.
const FAR_Z = -7.4;
const far = new Strip(scene, 'far', [0, -0.2], [{ run: RUN }, { wheel: GREAT, turn: 1 }, { run: RUN }, { wheel: GREAT, turn: 1 }]);
for (let k = 0; k < 5; k++) {
  const spots: Spot[] = [];
  for (let i = k; i < 40; i += 5) spots.push({ along: ((i + rnd() * 0.4) / 40) * far.length, across: FAR_Z - (i % 2) * 1.1, size: 0.85 + rnd() * 0.4 });
  far.scatter(mountain(4.6 + k * 0.8, 2.7 + (k % 3) * 0.75, k + 1), spots);
}
{
  const n = 32, l = far.length / n;
  far.scatter(ground(l, 'pine', 'plum'), Array.from({ length: n }, (_, i) => ({ along: i * l, across: FAR_Z, size: [1, 1, 0.62] as [number, number, number] })), true);
  far.scatter(pine(7), Array.from({ length: 150 }, () => ({ along: rnd() * far.length, across: FAR_Z + 0.9 + rnd() * 0.8, size: 0.5 + rnd() * 0.4 })));
}

// ---- wheels and their stands
add(wheel(GREAT - 0.42, 3.35, 14), RUN, CENTER, 0);
add(wheel(INNER, 3.35, 0, true), RUN, CENTER, 0);
add(wheel(SMALL - 0.42, 3.35, 8), 0, CEILING + SMALL, 0);
add(wheel(SMALL - 0.42, 3.35, 8), 0, HOME + SMALL, 0);
add(wheel(GREAT - 0.62, 2.1, 12), RUN, CENTER - 0.2, FAR_Z);
{
  const h = CENTER - SHED;
  const leg = (s: number, z: number) => ink(plate([[s * 5.4 - 0.55, 0], [s * 5.4 + 0.55, 0], [s * 0.3 + 0.42, h + 0.2], [s * 0.3 - 0.42, h + 0.2]], 0.5, { bevel: 0.08 }).translate(RUN, SHED, z), 'bottle', { tone: (p) => -0.45 + ((p.y - SHED) / h) * 0.7 });
  add(join(...[-4.1, 4.1].flatMap((z) => [leg(-1, z), leg(1, z)])));
  // Slender posts carry the runs. They stand between bays, never in front of land.
  const posts: BufferGeometry[] = [];
  for (let i = 0; i <= 5; i++) for (const z of [-3.85]) {
    posts.push(ink(block(0.34, -SHED - 0.6, 0.34, { bevel: 0.07 }).translate(i * 8, SHED, z), 'bottle', { tone: -0.1 }));
    posts.push(ink(block(1.1, 0.34, 1.1, { bevel: 0.1 }).translate(i * 8, SHED, z), 'bottle', { tone: 0.2 }));
  }
  for (const y of [0, CEILING, FLOOR, HOME]) for (const z of [-3.62, 3.62]) posts.push(ink(block(RUN + 0.8, 0.26, 0.2, { bevel: 0.05 }).translate(RUN / 2, y - (y === CEILING || y === HOME ? -0.28 : 0.68), z), 'bottle', { tone: 0.1 }));
  add(join(...posts));
}

// ---- train
const CAR_X = 32.6, CAR_Y = -0.95, CAR_Z = 5.3;
add(carriage(), CAR_X, CAR_Y, CAR_Z);
add(locomotive(), CAR_X - CAR.length / 2 - 4.0, CAR_Y, CAR_Z);
{
  const from = 13.6, to = 40.4, w = to - from, mid = (from + to) / 2, y = CAR_Y - 1.24;
  const deck: BufferGeometry[] = [ink(block(w, 0.42, 3.5, { bevel: 0.07 }).translate(mid, y - 0.42, CAR_Z), 'bottle')];
  for (let x = from + 0.5; x < to; x += 0.86) deck.push(ink(block(0.42, 0.14, 3.0, { bevel: 0.03 }).translate(x, y, CAR_Z), 'timber'));
  for (const z of [-1.12, 1.12]) deck.push(ink(block(w - 0.4, 0.15, 0.14, { bevel: 0.03 }).translate(mid, y + 0.02, CAR_Z + z), 'brass'));
  // Brackets off the posts, so that nothing stands in front of the runs below.
  for (let x = 16; x <= 40; x += 8) deck.push(ink(plate([[0, 0], [2.9, 0], [2.9, -0.3], [0, -2.6]], 0.3, { bevel: 0.05 }).rotateY(-Math.PI / 2).translate(x, y - 0.42, 3.9), 'bottle'));
  add(join(...deck));
}
const riders: [Hat, InkName, InkName, InkName, InkName, number, number][] = [
  // hat, skin, coat, trim, hair, turn away from the window, nod
  ['bowler', 'fair', 'bottle', 'paper', 'timber', 0.3, 0], ['cloche', 'tan', 'vermilion', 'wheat', 'plum', -0.35, 0.05],
  ['boater', 'fair', 'wheat', 'vermilion', 'rust', 0.42, -0.08], ['bun', 'umber', 'lilac', 'paper', 'plum', -0.5, 0.12],
  ['topper', 'fair', 'plum', 'paper', 'rust', 0.25, 0], ['cap', 'tan', 'bottle', 'rust', 'plum', -0.4, 0],
  ['scarf', 'fair', 'navy', 'vermilion', 'plum', 0.2, 0.1], ['bowler', 'umber', 'rust', 'paper', 'plum', -0.35, 0],
  ['cloche', 'fair', 'lilac', 'bottle', 'wheat', 0.45, 0], ['boater', 'umber', 'paper', 'bottle', 'plum', -0.3, 0],
];
riders.forEach(([hat, skin, coat, trim, hair, away, nod], i) => {
  const x = CAR_X - 5.0 + i * 1.12 + (i % 2) * 0.16;
  add(person(hat, skin, coat, trim, hair, nod), x, CAR_Y + 0.6, CAR_Z - 0.55, Math.PI / 2 + away);
});

// ---- shed
add(join(ink(plate([[-60, -40], [100, -40], [100, 50], [-60, 50]], 0.2, { bevel: 0 }).rotateX(-Math.PI / 2), 'navy', { tone: -0.5 })), 0, SHED - 0.1, 0);
for (let i = 0; i < 20; i++) add(archPanel(9, 42), -88 + i * 9, SHED, -20);
// Moonlight through the tall windows, lying on the floor.
for (let i = 0; i < 12; i++) add(join(ink(plate([[-2.6, 0], [2.6, 0], [-1.4, -15], [-6.6, -15]].map(([a, b]) => [a!, b!] as [number, number]), 0.02, { bevel: 0 }).rotateX(-Math.PI / 2).rotateX(0), 'dusk', { tone: (p) => 0.45 - p.z * 0.075 })), -16 + i * 9, SHED + 0.12, -12);
const CYC = { bottom: -2.4, top: 11.5 };
add(cyclorama(14.5, 4, CYC.bottom, CYC.top, -12.6, [2.6, 5.4], 1.7), 31.5, 0, 0, 0, both);

// ---- machines
interface Placed { x: number; y: number; up: 1 | -1 }
const lamps: Lamp[] = [];
const plain = { glow: 0, snow: 0, highlight: 0, seed: 0.5 };
const drumParts = drumModel().parts, lampPart = workLampModel().parts[0]!;
const pools = { drum: new InstancePool(scene, drumParts[0]!.geometry, poster), peg: new InstancePool(scene, drumParts[1]!.geometry, poster, false), lamp: new InstancePool(scene, lampPart.geometry, poster) };
const crimpers = new ModelBatch(scene, 'crimper', getAnimation('crimper'));
for (const pool of Object.values(pools)) pool.begin();
crimpers.begin();
const at3 = (v: { x: number; y: number; z: number }) => new Matrix4().makeTranslation(v.x, v.y, v.z);
const machine = (geometry: BufferGeometry | 'crimper', at: Placed, working = true, pegs = 0b10110111) => {
  const place = new Matrix4().makeRotationZ(at.up < 0 ? Math.PI : 0).setPosition(at.x, at.y, 0);
  if (geometry === 'crimper') crimpers.add(place, working ? demoInput(0.34) : { ...demoInput(0), cellsSinceStrike: 99, striking: 0 }, plain);
  else { const m = add(geometry); m.position.set(at.x, at.y, 0); m.rotation.z = at.up < 0 ? Math.PI : 0; }
  pools.lamp.add(place.clone().multiply(at3(FITTINGS['work-lamp'])), { ...plain, glow: working ? 1 : 0 });
  const drum = place.clone().multiply(at3(FITTINGS['peg-drum'])).multiply(new Matrix4().makeRotationZ(Math.floor(rnd() * 8) * (Math.PI / 4)));
  pools.drum.add(drum, plain);
  for (let i = 0; i < 8; i++) if (pegs & (1 << i)) pools.peg.add(drum.clone().multiply(new Matrix4().makeRotationZ(i * Math.PI / 4)).multiply(at3(drumParts[1]!.position!)), plain);
  if (working) { const l = new Vector3().copy(FITTINGS['work-lamp']).applyMatrix4(place); lamps.push({ x: l.x, y: l.y, z: l.z, power: 1, up: at.up < 0 }); }
};
machine('crimper', { x: CRIMP, y: FLOOR, up: 1 });
machine(flocker(), { x: FLOCK, y: FLOOR, up: 1 }, true, 0b11111111);
machine(planter(), { x: PLANT, y: FLOOR, up: 1 }, true, 0b01010111);
machine(press(), { x: PRESS, y: FLOOR, up: 1 }, true, 0b00010011);
machine(planter(), { x: 2, y: 0, up: 1 }, true, 0b01000100);
machine('crimper', { x: 10, y: 0, up: 1 }, false, 0b00001111);
machine(flocker(), { x: 14, y: CEILING, up: -1 }, true, 0b01100110);
for (const pool of Object.values(pools)) pool.end();
crimpers.end();
// ?call=18 calls the player to a bay on the floor run, with a machine in it or without. &up=1 takes the run that hangs above.
if (params.has('call')) {
  const x = Number(params.get('call')), up = params.has('up');
  const own = lamps.findIndex((l) => Math.abs(l.x - x - FITTINGS['work-lamp'].x) < 0.1 && l.y > FLOOR && l.y < CEILING && Boolean(l.up) === up);
  if (own >= 0) lamps.splice(own, 1);
  lamps.push({ x, y: up ? CEILING - CALL_HEIGHT : FLOOR + CALL_HEIGHT, z: 0, power: CALL_POWER, up, calls: true });
}
light.setLamps(lamps, [CEILING / 2, (CEILING + FLOOR) / 2, (FLOOR + HOME) / 2], -10, 60);
add(roll(2.5), -1.6, FLOOR + 2.75, 0);
add(rollStand(FLOOR + 2.75 - SHED), -1.6, FLOOR + 2.75, 0);

export { STAGE_AT, both, far, main, renderer, scene };

// ---- views
interface ViewDef { at: [number, number, number]; to: [number, number, number]; fov: number }
const views: Record<string, ViewDef> = {
  thumb: { at: [58, 0.6, 25], to: [37.2, -7.6, 0], fov: 46 },
  cabin: { at: [CAR_X, CAR_Y + 1.72, CAR_Z + 1.36], to: [CAR_X, CAR_Y + 1.6, -8], fov: 54 },
  shed: { at: [19, -3, 56], to: [20.6, -7.6, 0], fov: 41 },
  works: { at: [13, -10.6, 17], to: [15.4, -12.2, 0], fov: 46 },
  night: { at: [27, -13.2, 17], to: [21, -7, 0], fov: 46 },
  crimper: { at: [16.5, -11, 13], to: [10.4, -13.2, 0.6], fov: 34 },
};
const size = (params.get('size') ?? '1920x1080').split('x').map(Number) as [number, number];
renderer.setPixelRatio(1);
renderer.setSize(size[0], size[1], false);
canvas.style.width = `${size[0]}px`;
light.setCabin(
  new Vector3(CAR_X - CAR.length / 2 - 0.05, CAR_Y - 0.05, CAR_Z - CAR.width / 2 + 0.02),
  new Vector3(CAR_X + CAR.length / 2 + 0.05, CAR_Y + CAR.wall + 0.6, CAR_Z + CAR.width / 2 - 0.05),
);
light.use(size[1]);
const camera = new PerspectiveCamera(40, size[0] / size[1], 0.05, 400);
declare global { interface Window { shoot(name: string, change?: Partial<ViewDef> & { travel?: number }): { calls: number; triangles: number } ; ready: boolean } }
window.shoot = (name, change = {}) => {
  const v = { ...views[name]!, ...change };
  main.uniforms.uTravel.value = (change as { travel?: number }).travel ?? 0;
  camera.position.set(...v.at); camera.fov = v.fov; camera.lookAt(new Vector3(...v.to)); camera.updateProjectionMatrix();
  renderer.render(scene, camera);
  return { calls: renderer.info.render.calls, triangles: renderer.info.render.triangles };
};
window.shoot(params.get('view') ?? 'thumb');
window.ready = true;
