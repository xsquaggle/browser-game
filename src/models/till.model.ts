/**
 * Where the fares go: the conductor's cap, turned over and held out. Nobody has ever seen more of the conductor than
 * the arm that comes out of a porthole in the side of the lowest carriage.
 *
 * Its origin is the middle of the cap's mouth, where coins land. The carriage lies towards -z.
 */
import { Shape, SphereGeometry, Vector2, Vector3 } from 'three';
import type { BufferGeometry } from 'three';
import { crease, ink, join, plate, rod, turned } from './kit.ts';
import { TILL } from './parts/train-parts.ts';
import type { BuildModel } from './types.ts';

const { porthole } = TILL;

/** Everything that is held out is modeled with a mouth of 0.46 m, and made as small as this in the end. */
const mouth = 0.46;
const SIZE = TILL.mouth / mouth;
/** Straight in front of the porthole, so that the arm can turn there. */
const elbow = new Vector3(porthole.x / SIZE, porthole.y / SIZE, -0.24);

/** The cap leans towards the player, who sees the money in it. */
const LEAN = 0.58;
const leaning = (piece: BufferGeometry) => piece.rotateX(LEAN);

/** From the button in the middle of the crown, which is below and flat, out to where it is widest and up to the band. */
const CROWN = [[0, -0.455], [0.5, -0.45], [0.6, -0.42], [0.635, -0.355], [0.6, -0.275], [mouth, -0.19]] as const;

const ball = (x: number, y: number, z: number) => crease(new SphereGeometry(1, 10, 7), Math.PI).scale(x, y, z);

/** The peak points along the train, so that it is seen from the side wherever the player stands. */
function peak(): BufferGeometry {
  const half = 1.05;
  const edge = (steps: number, reach: number) => Array.from({ length: steps + 1 }, (_, i) => {
    const angle = -half + (2 * half * i) / steps;
    const out = mouth + reach * Math.cos((angle / half) * (Math.PI / 2)) ** 0.7;
    return new Vector2(-Math.cos(angle) * out, Math.sin(angle) * out);
  });
  const outline = new Shape([...edge(18, 0.36), ...edge(8, -0.02).reverse()]);
  return plate(outline, 0.045, { bevel: 0.014 }).rotateX(-Math.PI / 2).translate(mouth, -0.06, 0).rotateZ(-0.4).translate(-mouth, 0, 0);
}

/** Like those that fly, see `coinShape` in the effects. */
function coin(): BufferGeometry {
  return join(
    ink(turned([[0.17, -0.025], [0.17, 0.025], [0.118, 0.027]], 16), 'brass'),
    ink(turned([[0.122, 0.028], [0, 0.029]], 16), 'glow'),
  );
}

function cap(): BufferGeometry {
  const coins = [[0.17, 0, 0.16, 0.35], [-0.18, 0, 0.08, -0.35], [0.03, 0.05, -0.07, 0.2], [-0.03, 0.02, 0.24, 0.15]] as const;
  return leaning(join(
    ink(turned(CROWN, 32), 'navy', { tone: 0.12 }),
    ink(ball(0.06, 0.035, 0.06).translate(0, -0.46, 0), 'brass'),
    ink(turned([[mouth, -0.2], [mouth + 0.03, -0.18], [mouth + 0.03, -0.035]], 32), 'vermilion'),
    ink(turned([[mouth + 0.028, -0.04], [mouth + 0.042, -0.03], [mouth + 0.042, 0], [mouth - 0.045, 0.004]], 32), 'paper'),
    // The lining, and what has been collected so far.
    ink(turned([[mouth - 0.045, 0.004], [mouth - 0.07, -0.18], [0.3, -0.24]], 32), 'plum'),
    ink(turned([[mouth - 0.06, -0.16], [0.28, -0.07], [0, -0.01]], 18), 'brass', { tone: 0.2 }),
    ...coins.map(([x, y, z, tilt]) => coin().rotateX(tilt).rotateZ(tilt * 0.6).translate(x, y - 0.02, z)),
    ink(peak(), 'navy'),
    ink(ball(0.045, 0.045, 0.025).translate(0, -0.1, mouth + 0.035), 'brass'),
  ));
}

/** The conductor's glove, with its fingers round the band and its thumb over the edge. It comes from the right. */
function glove(): BufferGeometry {
  const finger = (y: number, reach: number, thick = 0.052) => {
    const r = mouth + 0.08;
    const points = [0, 0.35, 0.7, 1].map((u) => [Math.cos(u * reach) * r, y, Math.sin(u * reach) * r] as const);
    return [rod(points, thick, { sides: 7, bend: true, steps: 5 }), ball(thick, thick, thick).translate(...points.at(-1)!)];
  };
  return leaning(join(
    ...[finger(-0.03, 0.95), finger(-0.125, 1.08), finger(-0.215, 0.96)].flat().map((piece) => ink(piece, 'paper')),
    ink(ball(0.13, 0.17, 0.17).translate(0.64, -0.12, -0.02), 'paper'),
    // The thumb stands up over the edge, clear of it.
    ink(rod([[0.62, 0, -0.08], [0.56, 0.13, -0.1], [0.44, 0.14, -0.09], [0.36, 0.03, -0.07]], 0.055, { sides: 7, bend: true, steps: 7 }), 'paper'),
    ink(ball(0.055, 0.055, 0.055).translate(0.36, 0.03, -0.07), 'paper'),
  ));
}

/** Where the glove ends. */
const WRIST = new Vector3(0.73, -0.15, -0.02).applyAxisAngle(new Vector3(1, 0, 0), LEAN);

/** The arm with all that it holds, seen from the middle of the porthole. */
function arm(): BufferGeometry {
  const along = elbow.clone().sub(WRIST);
  const length = along.length();
  // On a lathe that stands on the wrist and points to the elbow.
  const sleeve = join(
    ink(turned([[0.095, -0.08], [0.15, 0.02], [0.155, 0.05], [0.12, 0.12]], 16), 'paper'),
    ink(turned([[0.1, 0.08], [0.175, 0.06], [0.185, 0.08], [0.185, 0.27], [0.165, 0.29], [0.15, length], [0, length + 0.02]], 16), 'navy', { tone: 0.12 }),
    ...[0.13, 0.21].map((y) => ink(turned([[0.18, y - 0.018], [0.197, y - 0.012], [0.197, y + 0.012], [0.18, y + 0.018]], 16), 'brass')),
    ink(ball(0.155, 0.155, 0.155).translate(0, length, 0), 'navy', { tone: 0.12 }),
  );
  sleeve.rotateZ(-Math.acos(along.y / length)).rotateY(-Math.atan2(along.z, along.x)).translate(...WRIST.toArray());
  const upper = ink(turned([[0.16, 0], [0.155, elbow.z - porthole.z / SIZE]], 16).rotateX(Math.PI / 2).translate(elbow.x, elbow.y, porthole.z / SIZE), 'navy', { tone: 0.12 });
  return join(cap(), glove(), sleeve, upper).scale(SIZE, SIZE, SIZE).translate(-porthole.x, -porthole.y, -porthole.z);
}

/** A brass ring around a lid. The lid and its knob are seen once the arm has been drawn in. */
function hole(): BufferGeometry {
  return join(
    ink(turned([[0.22, -0.02], [0.22, 0.025], [0.2, 0.043], [0.155, 0.043], [0.14, 0.02], [0.14, 0.008]], 24), 'brass'),
    ink(turned([[0.145, 0.008], [0, 0.01]], 24), 'vermilion', { tone: -0.6 }),
    ink(turned([[0.028, 0.01], [0.022, 0.03], [0.036, 0.045], [0.026, 0.062], [0, 0.066]], 12), 'brass'),
  ).rotateX(Math.PI / 2);
}

const build: BuildModel = () => {
  const position = new Vector3(porthole.x, porthole.y, porthole.z);
  return {
    class: 'fixture',
    parts: [
      { name: 'porthole', material: 'solid', geometry: hole(), position, castsShadow: false },
      { name: 'arm', material: 'solid', geometry: arm(), position },
    ],
  };
};

export default build;
