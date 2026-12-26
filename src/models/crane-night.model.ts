/**
 * The crane once more, with the arm that brings the night carriage. The arm hangs in front of the carriage and holds
 * it by a round plate at the middle of its front, so that it can turn it over like the hand of a clock.
 *
 * The origin has the height of the house and the depth of the carriage's own middle. Along the track the crane can be
 * anywhere.
 */
import { Shape, Vector2, Vector3 } from 'three';
import { block, ink, join, plate, turned } from './kit.ts';
import { craneArm, craneHook, craneRopes } from './parts/crane.ts';
import { CRANE, TURNING_CRANE } from './parts/crane-measures.ts';
import { arc, pathOf, ring } from './parts/ironwork.ts';
import type { BuildModel } from './types.ts';

const { top, arm, front, before, bar } = TURNING_CRANE;
const THICK = 0.3;
const PLATE = 0.5;
/** Brass between the hook and the arm, or the two are one red lump. It goes round the hook and through the eye of the arm. */
const LINK = { y: arm - 0.9, outer: 0.8, inner: 0.52, thick: 0.34 };
const EYE = LINK.y - (LINK.outer + LINK.inner) / 2;

/** Wheels with a red crescent turn behind the arm and the hook, so both have a rim of plum all round. */
const RIM = 0.12;

/** The arm from the front, wider by so much all round: an eye at the top, and round where it holds the plate. */
function outline(wider: number): Shape {
  const half = 0.26 + wider;
  const [head, foot] = [0.48 + wider, 0.6 + wider];
  const points = [...arc(0, 0, foot, 150, 390, 16), [half, 1.1], [half, EYE - 0.6], ...arc(0, EYE, head, -30, 210, 14), [-half, EYE - 0.6], [-half, 1.1]];
  const shape = new Shape(points.map(([x, y]) => new Vector2(x, y)));
  shape.holes.push(pathOf(arc(0, EYE, 0.24, 360, 0, 16).slice(0, -1)));
  return shape;
}

/** The pin that the plate turns on comes out through the arm. The slot in it shows how far it has turned. */
const PIN = before + THICK / 2 + 0.16 - front;

const build: BuildModel = () => ({
  class: 'fixture',
  parts: [
    { name: 'arm', material: 'solid', castsShadow: false, geometry: craneArm(before) },
    {
      name: 'hook',
      material: 'solid',
      castsShadow: false,
      position: new Vector3(0, top, before),
      geometry: join(
        craneHook(RIM).translate(0, arm, 0),
        ink(plate(outline(RIM), THICK * 0.6, { bevel: 0.03 }), 'plum'),
        ink(plate(outline(0), THICK, { bevel: 0.05 }), 'vermilion', { tone: 0.12 }),
        ink(ring(LINK.outer, LINK.inner, LINK.thick, 24, 0.07).rotateY(Math.PI / 2).translate(0, LINK.y, 0), 'brass', { tone: 0.12 }),
        ink(ring(0.52, 0.36, 0.42, 28, 0.05), 'brass', { tone: 0.12 }),
      ),
    },
    {
      name: 'grip',
      material: 'solid',
      castsShadow: false,
      position: new Vector3(0, top, 0),
      geometry: join(
        ink(turned([[PLATE, 0], [PLATE, 0.14], [0.34, 0.24], [0.3, 0.4], [0.3, PIN - 0.05], [0.25, PIN], [0, PIN]], 32).rotateX(Math.PI / 2).translate(0, 0, front), 'brass', { tone: 0.3 }),
        ink(block(0.12, 0.44, 0.04, { bevel: 0.01 }).translate(0, -0.22, front + PIN), 'navy'),
        ink(block(0.34, bar.to - bar.from, 0.12, { bevel: 0.04 }).translate(0, bar.from, front + 0.05), 'brass', { tone: -0.1 }),
      ),
    },
    // They let go one up and one down.
    ...([['skirt', bar.from], ['eaves', bar.to]] as const).map(([name, y]) => ({
      name,
      material: 'solid' as const,
      castsShadow: false,
      position: new Vector3(0, top, 0),
      geometry: ink(block(0.9, 0.22, 0.34, { bevel: 0.05 }).translate(0, y - 0.1, front), 'brass', { tone: 0.12 }),
    })),
    { name: 'ropes', material: 'solid', castsShadow: false, position: new Vector3(0, CRANE.arm, before), geometry: craneRopes() },
  ],
});

export default build;
