/**
 * Hold the locomotive back: two taut chains, from the pins on its rear beam down to rings in the deck beside the rails.
 *
 * The origin is on the deck, in the middle of the track, between the rings. The locomotive is towards -x. When it is
 * let go, the hooks slip off the pins and the chains fall. They bend in the middle, so that they can sag between two
 * strokes, and come to lie loose, with their hooks against the rails, where no wheel rolls over them.
 */
import { TorusGeometry, Vector3 } from 'three';
import type { BufferGeometry } from 'three';
import { CHAIN } from '../techart/drive.ts';
import { block, crease, curve, ink, join, plate, rod, turned } from './kit.ts';
import { LOCOMOTIVE } from './parts/locomotive-body.ts';
import type { BuildModel, ModelPart } from './types.ts';

const { ring, long } = CHAIN;
/** How far out the chains are, on either side. */
const ASIDE = LOCOMOTIVE.pin.z;
/** From one link to the next. */
const PITCH = 0.163;
const LINKS = 9;
const FIRST = -0.1;

const round = (radius: number, thick: number) => crease(new TorusGeometry(radius, thick, 6, 12), Math.PI);

/** Links of round iron along -x, longer than wide, every other one turned on its side. */
function links(from: number, to: number): BufferGeometry[] {
  return Array.from({ length: to - from }, (_, k) => {
    const i = from + k;
    return ink(round(0.07, 0.026).scale(1.6, 1, 1).rotateX(i % 2 ? Math.PI / 2 : 0).translate(FIRST - PITCH * (i + 0.5), 0, 0), 'paper', { tone: -0.1 });
  });
}

/** With an eye for the last link. It takes hold of the pin from below, so that it drops off as soon as nothing pulls. */
function hook(): BufferGeometry {
  const eye = FIRST - PITCH * LINKS - 0.07;
  const shank = curve([[eye - 0.05, -0.005], [-long + 0.14, -0.05], [-long, -0.092], [-long - 0.085, -0.03], [-long - 0.08, 0.075]], 4);
  return join(
    ink(round(0.055, 0.03).translate(eye, 0, 0), 'paper'),
    ink(rod(shank.map(([x, y]) => [x, y, 0] as const), 0.036, { sides: 7, bend: true, steps: 16 }), 'paper'),
  );
}

/** The last link that belongs to the lower half. */
const HALF = Math.round((long / 2 + FIRST) / PITCH);

/** A plate that is bolted to the deck, with an eye standing up from it. */
function anchor(): BufferGeometry {
  return join(
    ink(block(0.46, 0.05, 0.18, { bevel: 0.015 }), 'bottle', { tone: 0.1 }),
    ink(plate([[-0.14, 0.04], [0.14, 0.04], [0.07, ring], [-0.07, ring]], 0.07, { bevel: 0.015 }), 'bottle'),
    ink(crease(new TorusGeometry(0.075, 0.03, 6, 14), Math.PI).translate(0, ring, 0), 'brass'),
    ...[-1, 1].map((side) => ink(turned([[0.035, 0.045], [0.035, 0.07], [0, 0.075]], 8).translate(side * 0.18, 0, 0.03), 'brass')),
  );
}

const onBothSides = (make: () => BufferGeometry): BufferGeometry => join(...[-ASIDE, ASIDE].map((z) => make().translate(0, 0, z)));

/** From the middle of the chain to its hook. */
const loose = (name: string, z: number): ModelPart => ({
  name,
  material: 'solid',
  castsShadow: false,
  parent: 'lower',
  position: new Vector3(-long / 2, 0, z),
  geometry: join(...links(HALF, LINKS), hook()).translate(long / 2, 0, 0),
});

const build: BuildModel = () => ({
  class: 'fixture',
  parts: [
    { name: 'anchor', material: 'solid', castsShadow: false, geometry: onBothSides(anchor) },
    { name: 'lower', material: 'solid', castsShadow: false, position: new Vector3(0, ring, 0), geometry: onBothSides(() => join(...links(0, HALF))) },
    loose('near', ASIDE),
    loose('far', -ASIDE),
  ],
});

export default build;
