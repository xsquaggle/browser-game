/**
 * The clack wheel. It makes the sound of a journey: a red wheel with two brass cams lifts a hammer, and
 * drops it on a short piece of rail. Four knocks a section, in pairs, as from the axles of a carriage.
 *
 * It stands on the sleepers in front of the carriage, at y = 0.
 */
import { CircleGeometry, Vector3 } from 'three';
import type { BufferGeometry } from 'three';
import { CLACK_TURN, clackLift } from '../techart/clack.ts';
import { HAMMER } from '../techart/drive.ts';
import { around, block, crease, ink, join, plate, rod, turned } from './kit.ts';
import type { BuildModel } from './types.ts';

const WHEEL = new Vector3(-0.5, 0.88, 0);
const RIM = 0.52;
/** The hammer hangs on a pin to the upper right of the wheel. Its tail feels the cams at three o'clock. */
const PIN = new Vector3(WHEEL.x + RIM + 0.03 + HAMMER.roller, WHEEL.y + HAMMER.tail, 0);
const HEAD = { x: 0.98, low: -0.56 };

/** One cam: a brass plate whose edge is the hammer's movement, drawn round the wheel. */
function cam(from: number, to: number): BufferGeometry {
  const steps = 40;
  const at = (radius: number, cell: number): [number, number] => {
    const angle = (cell / CLACK_TURN) * Math.PI * 2;
    return [Math.cos(angle) * radius, Math.sin(angle) * radius];
  };
  const cells = Array.from({ length: steps + 1 }, (_, i) => from + ((to - from) * i) / steps);
  const edge = cells.map((cell) => at(RIM + 0.03 + HAMMER.lift * clackLift(cell), cell));
  const inner = Array.from({ length: 9 }, (_, i) => at(0.34, to + ((from - to) * i) / 8));
  return ink(plate([...edge, ...inner], 0.12, { bevel: 0.02 }).translate(0, 0, 0.12), 'brass');
}

function wheel(): BufferGeometry {
  const flat = (piece: BufferGeometry) => piece.rotateX(Math.PI / 2);
  return join(
    ink(flat(turned([[0, -0.09], [RIM, -0.09], [RIM, 0.09], [RIM - 0.08, 0.1], [RIM - 0.1, 0.06], [0, 0.05]], 34)), 'vermilion'),
    ink(flat(turned([[0.13, 0.04], [0.13, 0.18], [0.08, 0.22], [0, 0.22]], 14)), 'navy'),
    ...around(4, () => new CircleGeometry(0.055, 10).rotateX(-Math.PI / 2).translate(0, 0.066, 0.25)).map((hole) => ink(flat(crease(hole)), 'navy')),
    cam(2.95, 5.2),
    cam(-1.05, 1.2),
  );
}

function stand(): BufferGeometry {
  const leg = (x: number, top: Vector3) => ink(plate([[x - 0.13, 0.1], [x + 0.13, 0.1], [top.x + 0.08, top.y], [top.x - 0.08, top.y]], 0.1, { bevel: 0.025 }).translate(0, 0, -0.17), 'bottle');
  const hammered = PIN.x + HEAD.x;
  return join(
    ink(block(2.65, 0.13, 0.5, { bevel: 0.04 }).translate(0.175, 0, 0), 'bottle'),
    leg(WHEEL.x - 0.42, WHEEL),
    leg(WHEEL.x + 0.42, WHEEL),
    leg(PIN.x - 0.1, PIN),
    ink(turned([[0.1, -0.2], [0.1, 0.2]], 12).rotateX(Math.PI / 2).translate(WHEEL.x, WHEEL.y, 0), 'navy'),
    ink(turned([[0.07, -0.2], [0.07, 0.16], [0, 0.18]], 10).rotateX(Math.PI / 2).translate(PIN.x, PIN.y, 0), 'navy'),
    // The piece of rail that it knocks on.
    ink(block(0.5, PIN.y + HEAD.low - 0.29, 0.44, { bevel: 0.04 }).translate(hammered, 0.12, 0), 'timber'),
    ink(block(0.66, 0.17, 0.2, { bevel: 0.03 }).translate(hammered, PIN.y + HEAD.low - 0.17, 0), 'brass'),
  );
}

/** A bent lever: the tail points down to the wheel, and the head at the other end points down to the rail. */
function hammer(): BufferGeometry {
  return join(
    ink(rod([[0, 0, 0], [0, -HAMMER.tail, 0]], 0.05, { sides: 8 }), 'paper'),
    ink(turned([[0, -0.08], [HAMMER.roller, -0.08], [HAMMER.roller, 0.08], [0, 0.08]], 16).rotateX(Math.PI / 2).translate(0, -HAMMER.tail, 0.1), 'navy'),
    ink(block(HEAD.x + 0.02, 0.13, 0.12, { bevel: 0.03 }).translate(HEAD.x / 2, -0.065, 0), 'paper'),
    ink(turned([[0, -0.08], [0.13, -0.08], [0.13, 0.08], [0, 0.1]], 16).rotateX(Math.PI / 2), 'paper'),
    ink(block(0.4, 0.5, 0.36, { bevel: 0.07, taper: 0.86 }).rotateX(Math.PI).translate(HEAD.x, HEAD.low + 0.5, 0), 'vermilion'),
  );
}

const build: BuildModel = () => ({
  class: 'fixture',
  parts: [
    { name: 'stand', material: 'solid', geometry: stand() },
    { name: 'wheel', material: 'solid', position: WHEEL, geometry: wheel() },
    { name: 'hammer', material: 'solid', position: PIN, geometry: hammer() },
  ],
});

export default build;
