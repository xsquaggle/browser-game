/**
 * The night carriage: the night print of the day train. Blue for red, lamplight for sunlight, and in the works it hangs
 * upside down. It is modelled standing on its wheels, with the same origin as `carriage`, and rolls on two `carriage-truck`.
 */
import { Vector3 } from 'three';
import type { BufferGeometry } from 'three';
import { block, ink, join, plate } from './kit.ts';
import { carriageBody, underframe } from './parts/carriage-body.ts';
import { BERTH, NIGHT_COACH, NIGHT_FLOOR } from './parts/night-measures.ts';
import { windowShape } from './parts/train-parts.ts';
import type { BuildModel } from './types.ts';

const { body, width, eaves, window: pane } = NIGHT_COACH;

/** One long berth, all the way across. */
function berth(): BufferGeometry[] {
  return [
    ink(block(body - 0.2, BERTH - 0.14, width - 0.3, { bevel: 0.02 }), 'timber'),
    ink(block(body - 0.2, 0.16, width - 0.26, { bevel: 0.05 }).translate(0, BERTH - 0.16, 0), 'paper'),
  ];
}

/**
 * The lamplight. It is all that one sees through the windows, from any side: the panes towards the land, and boards
 * that face inwards in front of every wall.
 */
function lamplight(): BufferGeometry {
  // Well clear of the far wall, whose window reveals would come through as dots.
  const [x, z] = [body / 2 - 0.12, width / 2 - 0.32];
  const [low, high] = [BERTH, eaves - 0.02];
  const board = (wide: number, tall: number) => plate([[-wide / 2, 0], [wide / 2, 0], [wide / 2, tall], [-wide / 2, tall]], 0.02, { bevel: 0 });
  const front = width / 2 - 0.2;
  const long = z + front;
  return join(...[
    board(x * 2, high - low).translate(0, low, -z),
    board(x * 2, long).rotateX(Math.PI / 2).translate(0, high, -z),
    // Over the berth, which would be a dark bar across the top of the windows when one looks up at them.
    board(x * 2, long).rotateX(-Math.PI / 2).translate(0, low + 0.005, front),
    ...[-1, 1].map((side) => board(long, high - low).rotateY(Math.PI / 2).translate(side * x, low, (front - z) / 2)),
    ...pane.places.map((at) => plate(windowShape(at, pane.height, pane.width, pane.tall, pane.round, pane.steps), 0.03, { bevel: 0 }).translate(0, 0, -width / 2 + 0.05)),
    // One flat yellow, whichever way a board faces.
  ].map((board) => ink(board, 'glow', { tone: 1 })));
}

const build: BuildModel = () => {
  const position = new Vector3(0, NIGHT_FLOOR, 0);
  const still = { material: 'solid', castsShadow: false, position } as const;
  return {
    class: 'fixture',
    parts: [
      { ...still, name: 'car', geometry: join(...underframe(NIGHT_COACH), carriageBody(NIGHT_COACH), ...berth()) },
      { ...still, name: 'lamplight', geometry: lamplight() },
    ],
  };
};

export default build;
