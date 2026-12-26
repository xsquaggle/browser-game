import { Box3, InstancedMesh, Matrix4, Object3D } from 'three';
import { describe, expect, it, test } from 'vitest';
import { manifest } from '../content/manifest.ts';
import { ORGAN } from '../models/parts/organ-measures.ts';
import { stateWith } from '../sim/index.ts';
import { TEETH } from '../techart/gearing.ts';
import { findBay } from './bays.ts';
import { Drive } from './drive.ts';
import { nightAt } from './night.ts';
import type { Staging } from './staging.ts';
import { worksOf } from './works.ts';

/** How many sizes there are: the one that everybody starts with, and one for each that is bought. */
function sizes(upgrade: string): number {
  const design = manifest.find(({ id }) => id === upgrade)?.design;
  if (!design || 'notNeeded' in design) throw new Error(`"${upgrade}" has no prices`);
  return 1 + (design['prices'] as readonly number[]).length;
}

test('the organ has a pipe for every boiler, and the governor a wheel for every gearing', () => {
  expect(ORGAN.pipes).toHaveLength(sizes('boiler'));
  expect(TEETH.gearing).toHaveLength(sizes('gearing'));
});

describe('a loop with a machine on the stage and one on the floor', () => {
  const state = stateWith({
    phase: 'loop',
    sectionsPerMinute: 12,
    machines: [{ kind: 'crimper', run: 'stage', bay: 2 }, { kind: 'crimper', run: 'floor', bay: 2 }],
  });

  /** How many copies of each model are drawn. */
  function drawn(staging: Staging): Record<string, number> {
    const parent = new Object3D();
    const drive = new Drive(parent);
    drive.begin(state, worksOf(state), 1, { now: 0, passed: 0 }, 0, staging);
    for (const machine of state.machines) drive.machine(machine, findBay(state, machine)!, 1);
    drive.end(state);
    return Object.fromEntries(parent.children.filter((mesh) => mesh instanceof InstancedMesh).map(({ name, count }) => [name, count]));
  }

  it('has a drum and a flywheel on each of the four runs, and two bevels to a machine', () => {
    // A flywheel has a bevel of its own on the shaft.
    expect(drawn({})).toMatchObject({ 'main-drive': 1, 'run-drum': 4, 'run-flywheel': 4, 'flywheel-weight': 12, 'machine-foot': 2 * 2 + 4 });
  });

  it('gives the front of the stage to the train once it is cleared, and leaves the other runs alone', () => {
    expect(drawn({ cleared: true })).toMatchObject({ 'main-drive': 1, 'run-drum': 3, 'run-flywheel': 3, 'flywheel-weight': 9, 'machine-foot': 2 + 3 });
  });

  it('draws nothing out of doors, and nothing that a scene hides', () => {
    expect(Object.values(drawn({ outside: true })).filter((count) => count > 0)).toEqual([]);
    expect(drawn({ hidden: new Set(['organ-pipe']) })['organ-pipe'] ?? 0).toBe(0);
  });
});

it('leaves the night carriage its room wherever it can hang', () => {
  for (let night = 1; night <= 8; night++) {
    const state = stateWith({ phase: 'loop', sectionsPerMinute: 12, night, machines: [{ kind: 'shaker', run: 'return', bay: night > 4 ? 0 : 9 }] });
    const parent = new Object3D();
    const drive = new Drive(parent);
    drive.begin(state, worksOf(state), 1, { now: 0, passed: 0 }, 0, {});
    for (const machine of state.machines) drive.machine(machine, findBay(state, machine)!, 1);
    drive.end(state);
    const room = nightAt(state)!;
    const at = new Matrix4();
    const inTheWay = parent.children.flatMap((mesh) => {
      if (!(mesh instanceof InstancedMesh)) return [];
      mesh.geometry.computeBoundingBox();
      return Array.from({ length: mesh.count }, (_, copy) => {
        mesh.getMatrixAt(copy, at);
        return new Box3().copy(mesh.geometry.boundingBox!).applyMatrix4(at);
      }).filter((box) => box.intersectsBox(room)).map(() => mesh.name);
    });
    expect(inTheWay, `bay ${night}`).toEqual([]);
  }
});
