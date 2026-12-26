/** Right and wrong, side by side, for the art bible. The wrong ones are wrong on purpose. */
import { BoxGeometry, Color, ConeGeometry, CylinderGeometry, HemisphereLight, IcosahedronGeometry, Matrix4, Mesh, MeshLambertMaterial, PCFShadowMap, PerspectiveCamera, Quaternion, SphereGeometry, Vector3, WebGLRenderer } from 'three';
import type { BufferGeometry } from 'three';
import { block, ink, join } from '../src/models/kit.ts';
import { getModel } from '../src/models/registry.ts';
import { demoInput } from '../src/render/demo.ts';
import { InstancePool, PLAIN_LOOK } from '../src/render/instance-pool.ts';
import type { InstanceLook } from '../src/render/instance-pool.ts';
import { lookForModel } from '../src/render/looks.ts';
import { ModelBatch } from '../src/render/model-batch.ts';
import { Stage } from '../src/render/stage.ts';
import { getAnimation } from '../src/techart/animation.ts';
import { materialFor } from '../src/techart/materials.ts';
import { inkNumber, inks } from '../src/techart/style/inks.ts';
import type { InkName } from '../src/techart/style/inks.ts';
import { BAY, CELL, FITTINGS, STRIP_THICKNESS, STRIP_WIDTH } from '../src/models/measures.ts';
import { SLAT } from '../src/models/parts/slats.ts';

const canvas = document.querySelector('canvas')!;
const renderer = new WebGLRenderer({ canvas, antialias: true, preserveDrawingBuffer: true });
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = PCFShadowMap;
const [width, height] = (new URLSearchParams(location.search).get('size') ?? '900x675').split('x').map(Number) as [number, number];
renderer.setSize(width, height, false);
const poster = materialFor('solid').surface;

interface Picture { build(stage: Stage): void; at: [number, number, number]; to: [number, number, number]; fov: number; floor?: InkName }
const put = (stage: Stage, geometry: BufferGeometry, x = 0, z = 0, turn = 0, material = poster) => {
  const mesh = new Mesh(geometry, material);
  mesh.position.set(x, 0, z); mesh.rotation.y = turn; mesh.castShadow = mesh.receiveShadow = true;
  stage.content.add(mesh);
};
/** A model as it stands in the game, but every part of it casts a shadow. */
const model = (stage: Stage, id: string, { x = 0, y = 0, z = 0, turn = 0, size = 1, look = PLAIN_LOOK }: { x?: number; y?: number; z?: number; turn?: number; size?: number; look?: Partial<InstanceLook> } = {}) => {
  const { animation } = lookForModel(id);
  const batch = new ModelBatch(stage.content, id, animation === null ? null : getAnimation(animation), undefined, { without: [] });
  batch.begin();
  batch.add(new Matrix4().compose(new Vector3(x, y, z), new Quaternion().setFromAxisAngle(new Vector3(0, 1, 0), turn), new Vector3(size, size, size)), demoInput(0), { ...PLAIN_LOOK, seed: 0.5, ...look });
  batch.end();
};
const ordinary = (color: string) => new MeshLambertMaterial({ color, flatShading: true });
const clock = (stage: Stage) => {
  const parts = getModel('peg-drum').parts;
  const place = new Matrix4().makeTranslation(FITTINGS['peg-drum'].x, FITTINGS['peg-drum'].y, FITTINGS['peg-drum'].z);
  const drum = new InstancePool(stage.content, parts[0]!.geometry, poster), peg = new InstancePool(stage.content, parts[1]!.geometry, poster);
  drum.begin(); peg.begin(); drum.add(place);
  for (const i of [0, 1, 2, 4, 6]) peg.add(place.clone().multiply(new Matrix4().makeRotationZ((i * Math.PI) / 4)).multiply(new Matrix4().makeTranslation(parts[1]!.position!)));
  drum.end(); peg.end();
  const lamp = new InstancePool(stage.content, getModel('work-lamp').parts[0]!.geometry, poster);
  lamp.begin(); lamp.add(new Matrix4().makeTranslation(FITTINGS['work-lamp'].x, FITTINGS['work-lamp'].y, FITTINGS['work-lamp'].z)); lamp.end();
};

const land = { at: [2.6, 2.3, 7.4], to: [0, 0.72, 0], fov: 26, floor: 'lime' } as const;
const works = { at: [6.2, 4.4, 15.5], to: [0, 0.95, 0], fov: 28, floor: 'lilac' } as const;
const people = { at: [2.2, 1.25, 4.6], to: [0, 0.62, 0], fov: 24, floor: 'wheat' } as const;
const pictures: Record<string, Picture> = {
  'land-right': { ...land, at: [...land.at], to: [...land.to], build(stage) {
    model(stage, 'house', { x: -0.2, turn: 0.25 }); model(stage, 'tree', { x: 1.15, z: -0.3 }); model(stage, 'tree', { x: 1.75, z: 0.3, turn: 1, size: 0.8 });
    model(stage, 'tree-2', { x: -1.6, z: 0.3 }); model(stage, 'sheep', { x: 0.75, z: 1.15, turn: -0.4 });
  } },
  'land-wrong': { ...land, at: [...land.at], to: [...land.to], build(stage) {
    stage.scene.add(new HemisphereLight('#ffffff', '#777777', 1.6));
    const green = ordinary('#4caf50'), brown = ordinary('#6b4a2b');
    for (const [x, z, s] of [[1.15, -0.3, 1], [1.75, 0.3, 0.8]] as const) {
      put(stage, new CylinderGeometry(0.08, 0.1, 0.5, 5).translate(0, 0.25, 0).scale(s, s, s), x, z, 0, brown);
      for (let i = 0; i < 3; i++) put(stage, new ConeGeometry(0.5 - i * 0.11, 0.7, 6).translate(0, 0.75 + i * 0.42, 0).scale(s, s, s), x, z, i, green);
    }
    put(stage, new CylinderGeometry(0.08, 0.1, 0.6, 5).translate(0, 0.3, 0), -1.6, 0.3, 0, brown);
    put(stage, new IcosahedronGeometry(0.5, 0).translate(0, 0.95, 0), -1.6, 0.3, 0.4, ordinary('#ff9800'));
    put(stage, new BoxGeometry(1.15, 0.65, 0.8).translate(0, 0.32, 0), -0.2, 0, 0.25, ordinary('#eeeeee'));
    put(stage, new ConeGeometry(0.98, 0.7, 4).rotateY(Math.PI / 4).scale(1, 1, 0.75).translate(0, 1, 0), -0.2, 0, 0.25, ordinary('#c62828'));
    put(stage, new IcosahedronGeometry(0.32, 0).scale(1.3, 1, 0.9).translate(0, 0.5, 0), 0.75, 1.15, -0.4, ordinary('#ffffff'));
    put(stage, new BoxGeometry(0.2, 0.2, 0.2).translate(0.48, 0.6, 0), 0.75, 1.15, -0.4, ordinary('#222222'));
    for (const [x, z] of [[0.2, 0.12], [0.2, -0.12], [-0.2, 0.12], [-0.2, -0.12]] as const) put(stage, new BoxGeometry(0.07, 0.3, 0.07).translate(x, 0.15, z), 0.75, 1.15, -0.4, ordinary('#222222'));
  } },
  'machine-right': { ...works, at: [...works.at], to: [...works.to], build(stage) {
    const batch = new ModelBatch(stage.content, 'crimper', getAnimation('crimper'));
    batch.begin(); batch.add(new Matrix4(), demoInput(0.34)); batch.end(); clock(stage);
    put(stage, ink(block(4, 0.16, 6, { bevel: 0.01 }).translate(0, -0.16, 0), 'paper'));
  } },
  'machine-wrong': { ...works, at: [...works.at], to: [...works.to], build(stage) {
    const batch = new ModelBatch(stage.content, 'crimper', getAnimation('crimper'));
    batch.begin(); batch.add(new Matrix4(), demoInput(0.34)); batch.end(); clock(stage);
    // The same shape with inks handed out at random, and detail where nothing happens.
    const swap: Partial<Record<InkName, InkName>> = { bottle: 'vermilion', vermilion: 'lilac', brass: 'meadow' };
    stage.content.traverse((o) => {
      if (!(o instanceof Mesh)) return;
      const old = o.geometry.getAttribute('ink');
      const next = old.clone();
      for (let i = 0; i < next.count; i++) for (const [from, to] of Object.entries(swap)) if (old.getX(i) === inkNumber(from as InkName)) { next.setX(i, inkNumber(to)); next.setZ(i, inkNumber(to)); }
      o.geometry.setAttribute('ink', next);
    });
    const bits = Array.from({ length: 90 }, (_, i) => {
      const side = i % 2 ? 1 : -1, y = -0.1 + Math.floor(i / 2) * 0.078;
      return ink(i % 3 ? block(0.12, 0.05, 0.12, { bevel: 0.01 }).translate(side * 1.55, y, 3.68) : block(0.3, 0.04, 0.06, { bevel: 0.01 }).translate(side * 1.6, y, 3.7), (['wheat', 'navy', 'paper', 'rust'] as const)[i % 4]!);
    });
    put(stage, join(...bits));
    put(stage, ink(block(4, 0.16, 6, { bevel: 0.01 }).translate(0, -0.16, 0), 'paper'));
  } },
  // What the renderer can ask of any copy: snow, pointed at, and the preview of a placement.
  states: { at: [11, 6.2, 24], to: [1.7, 0, 0], fov: 27, floor: 'pine', build(stage) {
    const copies = (x: number, look: Partial<InstanceLook>, material = poster) => {
      for (const part of getModel('crimper').parts) {
        const pool = new InstancePool(stage.content, part.geometry, material);
        const lift = part.parent ? getModel('crimper').parts.find((p) => p.name === part.parent)!.position! : new Vector3();
        pool.begin(); pool.add(new Matrix4().makeTranslation(lift.clone().add(part.position ?? new Vector3()).add(new Vector3(x, 0, 0))), { ...PLAIN_LOOK, seed: 0.5, ...look }); pool.end();
      }
    };
    copies(-5.4, {}); copies(-0.4, { highlight: 1 }); copies(4.6, { highlight: 1 }, materialFor('ghost').surface); copies(9.6, {}, materialFor('ghost').surface);
    const row = [['house', -4.6, 7], ['tree', -3.2, 6.6], ['tree-2', -2, 7], ['sheep', -0.6, 7.4]] as const;
    for (const [id, x, z] of row) model(stage, id, { x, y: -2.4, z, look: { snow: 1 } });
  } },
  // The station as it is bought, part by part, each on a section of land.
  station: { at: [0, 12.6, 36], to: [0.3, 1.15, 0], fov: 10.8, floor: 'dusk', build(stage) {
    const { long, high, below, over } = SLAT;
    const section = join(
      ink(block(BAY, STRIP_THICKNESS / 2, STRIP_WIDTH).translate(0, -STRIP_THICKNESS / 2, 0), 'lime'), ink(block(BAY, STRIP_THICKNESS / 2, STRIP_WIDTH).translate(0, -STRIP_THICKNESS, 0), 'plum'),
      ...Array.from({ length: BAY / CELL }, (_, i) => ink(block(long, high, STRIP_WIDTH + over * 2).translate((i + 0.5) * CELL - BAY / 2, -below, 0), 'timber')),
    );
    for (let bought = 1; bought <= 6; bought++) {
      const x = (bought - 3.5) * 6.6;
      put(stage, section, x);
      for (let cell = 0; cell < BAY / CELL; cell++) model(stage, 'station-1', { x: x + (cell + 0.5) * CELL - BAY / 2 });
      for (let part = 2; part <= bought; part++) model(stage, `station-${part}`, { x });
    }
  } },
  'people-right': { ...people, at: [...people.at], to: [...people.to], build(stage) {
    model(stage, 'passenger-2', { x: -0.85, turn: 0.1 }); model(stage, 'passenger-3', { turn: -0.2 }); model(stage, 'passenger', { x: 0.85, turn: -0.6 });
  } },
  'people-wrong': { ...people, at: [...people.at], to: [...people.to], build(stage) {
    // A small head on a long body, with a face that is there to be read.
    const looks = [['fair', 'bottle', 'timber', -0.5], ['tan', 'vermilion', 'plum', -0.9], ['umber', 'plum', 'plum', -1.3]] as const;
    looks.forEach(([skin, coat, hair, turn], i) => put(stage, join(
      ink(block(0.42, 0.72, 0.24, { bevel: 0.03, taper: 0.9 }), coat), ink(new SphereGeometry(0.15, 18, 14).scale(0.86, 1.15, 0.9).translate(0, 0.98, 0), skin), ink(new SphereGeometry(0.16, 16, 8, 0, 6.3, 0, 1.2).scale(0.9, 1.1, 0.95).translate(-0.01, 1.01, 0), hair),
      ink(block(0.1, 0.2, 0.1).translate(0, 0.7, 0), skin), ...[-1, 1].flatMap((s) => [ink(block(0.12, 0.62, 0.13, { bevel: 0.02 }).translate(0, 0.08, s * 0.24), coat), ink(new SphereGeometry(0.035, 10, 8).translate(0.115, 1.0, s * 0.055), 'signal'), ink(new SphereGeometry(0.017, 8, 6).translate(0.145, 1.0, s * 0.055), 'navy')]),
      ink(block(0.03, 0.02, 0.09, { bevel: 0.004 }).translate(0.12, 0.89, 0), 'vermilion'),
    ), (i - 1) * 0.85, 0, turn));
  } },
};

const shoot = (name: string) => {
  const { build, at, to, fov, floor = 'lilac' } = pictures[name]!;
  const stage = new Stage(60);
  stage.setFloor(floor, inks[floor].day[0]);
  stage.light.aimSun(new Vector3(...to), name.startsWith('machine') ? 9 : name === 'states' ? 16 : name === 'station' ? 24 : 3.4);
  // Machines have a second tool below the strip, so the floor lies deeper.
  if (name.startsWith('machine') || name === 'states') stage.backdrop.position.y = -2.4;
  if (name === 'station') stage.backdrop.position.y = -0.7;
  build(stage);
  if (name === 'land-wrong') { stage.scene.background = new Color('#8bc34a'); stage.backdrop.visible = false; put(stage, new BoxGeometry(60, 0.1, 60).translate(0, -0.05, 0), 0, 0, 0, new MeshLambertMaterial({ color: '#8bc34a' })); }
  stage.light.use(height);
  const camera = new PerspectiveCamera(fov, width / height, 0.1, 200);
  camera.position.set(...at); camera.lookAt(new Vector3(...to));
  renderer.render(stage.scene, camera);
  return { calls: renderer.info.render.calls, triangles: renderer.info.render.triangles };
};
Object.assign(window, { shoot, ready: true });
