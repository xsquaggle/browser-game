/**
 * The review sheet for one model: what a turntable does not show. Its outline in black, the
 * benchmark beside it at the same scale, its movement frame by frame, and its size in the game.
 */
import { AmbientLight, Matrix4, Mesh, MeshBasicMaterial, PerspectiveCamera, Vector3, PCFShadowMap, WebGLRenderer } from 'three';
import { manifest } from '../src/content/manifest.ts';
import { boundsOf } from '../src/models/bounds.ts';
import { block, ink } from '../src/models/kit.ts';
import { BAY, FITTINGS, STRIP_THICKNESS, STRIP_WIDTH } from '../src/models/measures.ts';
import { getModel, modelIds } from '../src/models/registry.ts';
import { demoInput } from '../src/render/demo.ts';
import { FittingBatch } from '../src/render/fitting-batch.ts';
import { InstancePool, PLAIN_LOOK } from '../src/render/instance-pool.ts';
import type { InstanceLook } from '../src/render/instance-pool.ts';
import { lookForModel } from '../src/render/looks.ts';
import { ModelBatch } from '../src/render/model-batch.ts';
import { Stage } from '../src/render/stage.ts';
import { getAnimation } from '../src/techart/animation.ts';
import type { AnimationInput } from '../src/techart/animation.ts';
import { materialFor } from '../src/techart/materials.ts';
import { inks } from '../src/techart/style/inks.ts';
import type { InkName } from '../src/techart/style/inks.ts';
import type { Lamp } from '../src/techart/style/light-rig.ts';

const WIDTH = 1600;
/** Grain and dots as large as on a screen of this height. */
const SCREEN = 1080;
/** One machine this far across the shed view is about 100 pixels tall. */
const FAR_AWAY = 24;
const BLACK = new MeshBasicMaterial({ color: '#0a1230' });

const renderer = new WebGLRenderer({ antialias: true, preserveDrawingBuffer: true });
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = PCFShadowMap;
const sheet = document.querySelector<HTMLCanvasElement>('#sheet')!;
const paper = sheet.getContext('2d')!;

interface Copy {
  id: string;
  /** What a machine wears. */
  fitting?: string | undefined;
  x?: number;
  z?: number;
  /** Degrees around the upright axis. */
  turn?: number;
  hanging?: boolean;
  far?: boolean;
  input?: AnimationInput;
  look?: Partial<InstanceLook>;
}

interface Picture {
  copies: Copy[];
  /** Metres from top to bottom of the picture, at the middle of the scene. */
  tall: number;
  /** Where the camera stands: degrees around from straight in front, and degrees up. */
  around?: number;
  up?: number;
  /** Height the camera looks at. */
  at: number;
  light: 'day' | 'night' | 'outline';
  floor?: InkName;
  /** How far under the strip the floor lies. As deep as the models reach, if left out. */
  deep?: number;
}

const idle: AnimationInput = { ...demoInput(0), beat: 0.05, striking: 0, sinceStrike: 100, cellsSinceStrike: 100, charge: 1, working: 0 };
/** The moment at which the tool touches the land. */
const contact: AnimationInput = { ...demoInput(0), beat: 0, striking: 0, sinceStrike: 0, cellsSinceStrike: 0 };

function draw(picture: Picture, width: number, height: number): HTMLCanvasElement {
  const { copies, tall, around = 32, up = 12, at, light, floor = light === 'night' ? 'navy' : 'lilac', deep } = picture;
  renderer.setSize(width, height, false);
  const stage = new Stage(400);
  stage.setFloor(floor, light === 'outline' ? '#fff4da' : light === 'day' ? inks[floor].day[0] : inks[floor].night[1]);
  if (light === 'night') stage.light.setNight();
  const lowest = deep === undefined ? Math.min(...copies.map(({ id }) => boundsOf(getModel(id)).min.y)) : -deep;
  const hangs = copies.some((copy) => copy.hanging);
  stage.backdrop.position.y = hangs ? -40 : getModel(copies[0]!.id).class === 'scenery' ? 0 : Math.min(0, lowest) - 0.02;
  if (light === 'outline') { stage.backdrop.visible = false; stage.scene.add(new AmbientLight()); }

  const lamps: Lamp[] = [];
  for (const { id, fitting: worn, x = 0, z = 0, turn = 0, hanging = false, far = false, input = idle, look = {} } of copies) {
    const model = getModel(id);
    const place = new Matrix4().makeTranslation(x, 0, z).multiply(new Matrix4().makeRotationY((turn * Math.PI) / 180));
    if (hanging) place.multiply(new Matrix4().makeRotationZ(Math.PI));
    const full = { ...PLAIN_LOOK, seed: 0.5, glow: input.working, ...look };
    if (far && model.class === 'scenery') {
      const pool = new InstancePool(stage.content, model.far, materialFor('solid').surface);
      pool.begin(); pool.add(place, full); pool.end();
      continue;
    }
    const { animation } = lookForModel(id);
    const put = (model_: string, moves: string | null, where: Matrix4) => {
      const batch = new ModelBatch(stage.content, model_, moves === null ? null : getAnimation(moves));
      batch.begin(); batch.add(where, input, full); batch.end();
    };
    put(id, animation, place);
    if (worn) {
      const batch = new FittingBatch(stage.content);
      batch.begin(); batch.add(worn, place, { ...input }, full); batch.end();
    }
    if (model.class !== 'machine') continue;
    const fitting = (name: keyof typeof FITTINGS) => {
      const { x: fx, y: fy, z: fz } = FITTINGS[name];
      return place.clone().multiply(new Matrix4().makeTranslation(fx, fy, fz));
    };
    put('work-lamp', null, fitting('work-lamp'));
    const drum = fitting('peg-drum');
    for (const part of getModel('peg-drum').parts) {
      const pool = new InstancePool(stage.content, part.geometry, materialFor('solid').surface);
      pool.begin();
      if (part.name !== 'peg') pool.add(drum, full);
      else for (const peg of [0, 1, 2, 4, 6]) {
        pool.add(drum.clone().multiply(new Matrix4().makeRotationZ((peg * Math.PI) / 4)).multiply(new Matrix4().makeTranslation(part.position!)), full);
      }
      pool.end();
    }
    // The strip would fill the gap between the legs, which is part of the outline.
    if (light === 'outline') continue;
    const strip = new Mesh(ink(block(BAY, STRIP_THICKNESS, STRIP_WIDTH, { bevel: 0.01 }).translate(0, -STRIP_THICKNESS, 0), 'paper'), materialFor('solid').surface);
    strip.applyMatrix4(place);
    strip.castShadow = strip.receiveShadow = true;
    stage.content.add(strip);
    if (input.working > 0) {
      const lamp = new Vector3().setFromMatrixPosition(fitting('work-lamp'));
      lamps.push({ x: lamp.x, y: lamp.y, z: lamp.z, power: 1, up: hanging });
    }
  }
  if (light === 'night') stage.light.setLamps(lamps, [], -50, 100);
  if (light === 'outline') stage.content.traverse((o) => { if (o instanceof Mesh) o.material = BLACK; });

  const camera = new PerspectiveCamera(18, width / height, 0.1, 600);
  const distance = tall / 2 / Math.tan((camera.fov * Math.PI) / 360);
  const [a, u] = [(around * Math.PI) / 180, (up * Math.PI) / 180];
  const middle = new Vector3(0, at, 0);
  camera.position.set(Math.sin(a) * Math.cos(u), Math.sin(u), Math.cos(a) * Math.cos(u)).multiplyScalar(distance).add(middle);
  camera.lookAt(middle);
  stage.light.aimSun(middle, Math.max(6, (tall * width) / height / 1.6));
  stage.light.use(SCREEN);
  renderer.render(stage.scene, camera);
  stage.light.dispose();
  return renderer.domElement;
}

let y = 0;
/** One row of pictures under a line of text. */
function row(title: string, height: number, pictures: Picture[]): void {
  paper.fillStyle = '#0f1f48';
  paper.fillRect(0, y, WIDTH, 30);
  paper.fillStyle = '#fff4da';
  paper.font = '600 17px "Jost Variable", sans-serif';
  paper.fillText(title, 12, y + 21);
  y += 30;
  const width = Math.floor(WIDTH / pictures.length);
  pictures.forEach((picture, i) => paper.drawImage(draw(picture, width, height), i * width, y));
  y += height;
}

function machine(id: string): void {
  const beside = id === 'crimper' ? 'planter' : 'crimper';
  const other = modelIds().includes(beside) ? beside : 'test-machine';
  // A machine that works on hanging land alone hangs in every row, and so does its neighbour.
  const design = manifest.find((entry) => entry.model === id)?.design;
  const hanging = !!design && 'worksOnRuns' in design && String(design['worksOnRuns']) === 'hanging';
  const way = hanging ? -1 : 1;
  const outline = { tall: 8, at: hanging ? -1.1 : 1.3, up: hanging ? -8 : 12, light: 'outline' } as const;
  row(`${id}: at rest, at contact, from straight in front, ${hanging ? 'from the other side' : 'hanging'}, and ${other} at the same scale`, 290, [
    { ...outline, copies: [{ id, hanging }] },
    { ...outline, copies: [{ id, hanging, input: contact }] },
    { ...outline, copies: [{ id, hanging }], around: 0, up: 3 * way },
    hanging ? { ...outline, copies: [{ id, hanging }], around: -32 } : { ...outline, copies: [{ id, hanging: true }], at: -1.3, up: -8 },
    { ...outline, copies: [{ id: other, hanging }] },
  ]);
  const pair = (input: AnimationInput) => [{ id, hanging, x: -2.6, input }, { id: other, hanging, x: 2.6, input }];
  const works = { at: hanging ? -1.1 : 1.4, up: hanging ? -8 : 12 };
  row('Beside its neighbour, on the stage and in the works', 520, [
    { ...works, copies: pair(hanging ? idle : contact), tall: 9, around: 24, light: 'day' },
    { ...works, copies: pair(contact), tall: 9, around: 24, light: 'night' },
  ]);
  row('Two cells of movement, from one strike to the next', 230, Array.from({ length: 8 }, (_, i) => ({
    ...works, copies: [{ id, hanging, input: demoInput((i / 8) * 0.25) }], tall: 9.4, light: 'day' as const,
  })));
  const many = [-12, -6, 0, 6, 12].map((x, i) => ({ id: i % 2 ? other : id, hanging, x, input: i === 4 ? idle : contact }));
  row('As large as in the view of the whole shed. The last one is idle', 190, [
    { ...works, copies: many, tall: 190 / FAR_AWAY, around: 8, up: 6 * way, light: 'day' },
    { ...works, copies: many, tall: 190 / FAR_AWAY, around: 8, up: 6 * way, light: 'night' },
  ]);
}

function scenery(id: string): void {
  const beside = id !== 'sheep' ? 'sheep' : modelIds().includes('tree') ? 'tree' : 'test-tree';
  const height = boundsOf(getModel(id)).max.y;
  const tall = Math.max(1.6, height * 1.7);
  const at = height / 2;
  const outline = { tall, at, light: 'outline' } as const;
  row(`${id}: from in front, turned, hanging, from above, and ${beside} at the same scale`, 290, [
    { ...outline, copies: [{ id }], around: 0, up: 4 },
    { ...outline, copies: [{ id, turn: 55 }] },
    { ...outline, copies: [{ id, hanging: true }], at: -at, around: 0, up: -6 },
    { ...outline, copies: [{ id }], up: 50 },
    { ...outline, copies: [{ id: beside }], around: 0, up: 4 },
  ]);
  const field = (hanging: boolean): Copy[] => [
    { id, x: -2.4, z: 0.3, hanging, look: { seed: 0.1 } }, { id, x: -1.1, z: -0.6, turn: 8, hanging, look: { seed: 0.9 } },
    { id: beside, x: 0.1, z: 0.7, hanging }, { id, x: 1.2, z: 0, turn: -6, hanging, look: { seed: 0.5 } }, { id, x: 2.5, z: -0.4, hanging, look: { seed: 0.3 } },
  ];
  row('Among others on grass, and hanging by moonlight', 520, [
    { copies: field(false), tall: 4.2, at: 0.8, around: 6, up: 10, light: 'day', floor: 'lime' },
    { copies: field(true), tall: 4.2, at: -0.8, around: 6, up: -8, light: 'night' },
  ]);
  const one = { tall, at, light: 'day', floor: 'meadow' } as const;
  row('Near, far, snow near and far, pointed at, from behind, from below, night', 230, [
    { ...one, copies: [{ id }] }, { ...one, copies: [{ id, far: true }] },
    { ...one, copies: [{ id, look: { snow: 1 } }] }, { ...one, copies: [{ id, far: true, look: { snow: 1 } }] },
    { ...one, copies: [{ id, look: { highlight: 1 } }] }, { ...one, copies: [{ id, turn: 180 }] },
    { ...one, copies: [{ id, hanging: true }], at: -at, up: -45, floor: 'lilac' }, { ...one, copies: [{ id }], light: 'night', floor: 'navy' },
  ]);
  const crowd = (hanging: boolean): Copy[] => Array.from({ length: 24 }, (_, i) => ({ id: i % 5 === 3 ? beside : id, x: -15 + i * 1.3, z: ((i * 7) % 5) * 0.8 - 1.6, hanging, far: true, look: { seed: (i * 0.37) % 1 } }));
  row('As large as in the view of the whole shed', 120, [
    { copies: crowd(false), tall: 120 / FAR_AWAY, at: 1, around: 0, up: 8, light: 'day', floor: 'lime' },
    { copies: crowd(true), tall: 120 / FAR_AWAY, at: -1, around: 0, up: -4, light: 'night' },
  ]);
}

function fixture(id: string): void {
  const { min, max } = boundsOf(getModel(id));
  const at = (min.y + max.y) / 2;
  const tall = Math.max(max.y - min.y, (max.x - min.x) * 0.75, (max.z - min.z) * 0.6) * 1.35;
  const outline = { tall, at, light: 'outline' } as const;
  const from = (amount: number): AnimationInput => ({ ...demoInput(amount), amount });
  row(`${id}: from in front, turned, from the side, from behind, and the crimper at the same scale`, 290, [
    { ...outline, copies: [{ id }], around: 0, up: 3 }, { ...outline, copies: [{ id }] }, { ...outline, copies: [{ id }], around: 90, up: 3 },
    { ...outline, copies: [{ id }], around: 180, up: 3 }, { ...outline, copies: [{ id: 'crimper' }], at: tall / 2 - 1.5 },
  ]);
  row('On the stage and in the works', 520, [
    { copies: [{ id, input: contact }], tall, at, around: 24, light: 'day' }, { copies: [{ id, input: contact }], tall, at, around: 24, light: 'night' },
  ]);
  row('Its amount from 0 to 1, as it moves', 230, Array.from({ length: 8 }, (_, i) => ({ copies: [{ id, input: from(i / 7) }], tall, at, light: 'day' as const })));
  row('As large as in the view of the whole shed', 190, [
    { copies: [{ id, input: contact }], tall: 190 / FAR_AWAY, at, around: 8, up: 6, light: 'day' }, { copies: [{ id, input: contact }], tall: 190 / FAR_AWAY, at, around: 8, up: 6, light: 'night' },
  ]);
}

const runsOf = (id: string): string => String((manifest.find((entry) => entry.model === id)!.design as { worksOnRuns: readonly string[] }).worksOnRuns);
const hangsToo = (id: string): boolean => runsOf(id) === 'upright,hanging';

/** Every machine bare and with each of its fittings: in black, by day, by night, and as large as in the shed. */
const WORN_ROW = 420;
const CROWD_ROW = 226;
function fittings(machines: string[]): void {
  const full: Partial<AnimationInput> = { under: 1.1, found: 1, seeks: 2 };
  // The other end of what each can show: a signal at wait, the mallet on its anvil.
  const empty: Partial<AnimationInput> = { under: 0, found: 0, seeks: 1 };
  const down: Partial<AnimationInput> = { found: 1 };
  const knock: Partial<AnimationInput> = { cellsSinceStrike: 0.5, sinceStrike: 0.06 };
  for (const id of machines) {
    const hanging = runsOf(id) === 'hanging';
    const works = { tall: 8.6, deep: 2.4 };
    const worn = manifest.filter((entry) => entry.kind === 'fitting' && (entry.design as { fits: readonly string[] }).fits.includes(id)).map((entry) => entry.id);
    const all = [undefined, ...worn];
    const each = (input: AnimationInput, picture: Omit<Picture, 'copies' | 'tall' | 'at'>, turned = hanging): Picture[] =>
      all.map((fitting) => ({ ...works, at: turned ? -1 : 1, ...picture, copies: [{ id, fitting, hanging: turned, input: { ...input, ...(input === idle ? { ...full, ...(fitting === 'plough' && { found: 0, under: 0 }) } : { ...empty, ...(fitting === 'mallet' && knock), ...(fitting === 'plough' && down) }), padded: fitting === 'felt' ? 1 : 0 } }] }));
    const up = hanging ? -6 : 8;
    row(`${id}: bare, ${worn.join(', ')}`, WORN_ROW, each(idle, { around: 0, up: up / 2, light: 'outline' }));
    row('At rest, from the right: go, cocked', WORN_ROW, each(idle, { around: 21, up, light: 'day' }));
    row('At contact, from the left: wait, landed', WORN_ROW, each(contact, { around: -24, up, light: 'night' }));
    if (hangsToo(id)) row('At contact, hanging', WORN_ROW, each(contact, { around: 24, up: -6, light: 'night' }, true));
    const crowd: Copy[] = all.map((fitting, i) => ({ id, fitting, hanging, x: (i - (all.length - 1) / 2) * 4, input: { ...contact, ...full, padded: fitting === 'felt' ? 1 : 0 } }));
    row('As large as in the shed, bay by bay', CROWD_ROW, (['outline', 'day', 'night'] as const).map((light) => ({ ...works, at: hanging ? -1 : 1, copies: crowd, tall: CROWD_ROW / FAR_AWAY, around: 8, up, light })));
  }
}

const shoot = (id: string) => {
  y = 0;
  if (id.startsWith('fittings')) {
    const machines = id.split('+').slice(1);
    sheet.width = WIDTH;
    sheet.height = machines.reduce((sum, machine_) => sum + (hangsToo(machine_) ? 4 : 3) * (WORN_ROW + 30) + CROWD_ROW + 30, 0);
    fittings(machines);
    return { machines };
  }
  const kind = getModel(id).class;
  sheet.width = WIDTH;
  sheet.height = 4 * 30 + 290 + 520 + 230 + (kind === 'scenery' ? 120 : 190);
  ({ machine, scenery, fixture, fitting: fixture })[kind](id);
  const { triangles } = renderer.info.render;
  return { class: kind, lastPictureTriangles: triangles };
};
Object.assign(window, { shoot, ready: true });
