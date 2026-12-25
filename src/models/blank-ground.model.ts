/** A piece of the strip as it comes off the roll, still a little curled up at the end that came off last. */
import type { BufferGeometry, Vector3 } from 'three';
import { ink, join } from './kit.ts';
import { STRIP_THICKNESS, STRIP_WIDTH } from './measures.ts';
import { span, surface } from './parts/ironwork.ts';
import { SAMPLE, sample } from './parts/sample.ts';
import type { BuildModel } from './types.ts';

/** The curl: where it leaves the ground, how wide it is there and at its end, and how often it goes round. */
const CURL = { at: -1.5, radius: 1, end: 0.52, turns: 1.55 };
const STEPS = 88;
const HALF = STRIP_WIDTH / 2;

function curled(): BufferGeometry {
  /** A spot in the paper: `u` from the ground to the loose end, `deep` from its printed side to its back. */
  const at = (u: number, deep: number, z: number): [number, number, number] => {
    const angle = -Math.PI / 2 - u * CURL.turns * Math.PI * 2;
    const radius = CURL.radius + (CURL.end - CURL.radius) * u + deep * STRIP_THICKNESS;
    // A finger wider than the ground, or the sun would draw a bright line along the edge of its shadow.
    const wide = 1 + 0.01 * Math.min(1, u * 6);
    return [CURL.at + Math.cos(angle) * radius, CURL.radius + Math.sin(angle) * radius, z * wide];
  };
  const edges = [surface(STEPS, 1, (u, v) => at(u, v, HALF)), surface(STEPS, 1, (u, v) => at(u, 1 - v, -HALF))];
  // One flat tone with the edge of the ground, which they continue.
  for (const [i, edge] of edges.entries()) {
    const normal = edge.getAttribute('normal');
    for (let k = 0; k < normal.count; k++) normal.setXYZ(k, 0, 0, i === 0 ? 1 : -1);
  }
  const faces = [
    surface(STEPS, 1, (u, v) => at(u, 0, (v - 0.5) * STRIP_WIDTH)),
    surface(STEPS, 1, (u, v) => at(u, 1, (0.5 - v) * STRIP_WIDTH)),
    surface(1, 1, (u, v) => at(1, u, (0.5 - v) * STRIP_WIDTH)),
  ];
  // Darker inside, or the edges would be lost there while the whole end lies in shade.
  const inside = ({ x, y }: Vector3) => (0.85 - Math.hypot(x - CURL.at, y - CURL.radius)) * 10;
  return join(...edges.map((edge) => ink(edge, 'paper')), ...faces.map((face) => ink(face, 'paper', { to: 'lilac', blend: inside })));
}

const build: BuildModel = () => sample({
  width: STRIP_WIDTH,
  bare: CURL.at,
  ground: join(ink(span([CURL.at, -STRIP_THICKNESS, -HALF], [SAMPLE / 2, 0, HALF]), 'paper'), curled()),
});

export default build;
