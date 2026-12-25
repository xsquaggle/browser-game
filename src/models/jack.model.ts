/**
 * A screw jack under the sill of a carriage. It has held the train off its rails for as long as anyone remembers.
 * Its foot stands on the sleepers, at y = 0, and its head reaches `JACK.reach`.
 */
import { Vector3 } from 'three';
import type { BufferGeometry } from 'three';
import { JACK } from '../techart/drive.ts';
import { block, curve, ink, join, rod, turned } from './kit.ts';
import type { BuildModel } from './types.ts';

const { reach } = JACK;
const NUT = 0.5;

function foot(): BufferGeometry {
  return join(
    ink(block(0.62, 0.09, 0.62, { bevel: 0.03 }), 'bottle'),
    ink(turned(curve([[0.27, 0.08], [0.19, 0.2], [0.15, 0.36], [0.15, 0.44]], 3), 14), 'bottle', { tone: 0.12 }),
    ink(turned([[0, 0.43], [0.2, 0.43], [0.2, NUT], [0, NUT]], 8), 'brass'),
  );
}

/** The screw with a cream head, and the bar that it is turned with. */
function screw(): BufferGeometry {
  const threads = Array.from({ length: 6 }, (_, i): [number, number][] => [[0.075, i * 0.07 - 0.3], [0.1, i * 0.07 - 0.265]]).flat();
  return join(
    ink(turned([...threads, [0.09, reach - NUT - 0.14]], 12), 'brass'),
    ink(turned([[0.09, reach - NUT - 0.16], [0.18, reach - NUT - 0.12], [0.18, reach - NUT], [0, reach - NUT]], 14), 'paper'),
    ink(rod([[-0.12, 0.12, 0], [0.62, 0.12, 0]], 0.05, { sides: 7 }), 'timber'),
    ink(turned([[0, 0], [0.075, 0.02], [0.075, 0.1], [0, 0.13]], 14).rotateZ(-Math.PI / 2).translate(0.56, 0.12, 0), 'brass'),
  );
}

const build: BuildModel = () => ({
  class: 'fixture',
  parts: [
    { name: 'foot', material: 'solid', geometry: foot() },
    { name: 'screw', material: 'solid', position: new Vector3(0, NUT, 0), geometry: screw() },
  ],
});

export default build;
