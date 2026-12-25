/**
 * The crane that brings the machines: a carriage on the arcade's upper edge, an arm that reaches
 * out over the stage, and one enormous hook. A machine hangs from it by `sling`, a model of its own,
 * so that the hook can also come back alone.
 *
 * The origin is on the strip in the middle of a bay of the stage. All heights count from there.
 */
import { Vector3 } from 'three';
import { craneArm, craneHook, craneRopes } from './parts/crane.ts';
import { CRANE } from './parts/crane-measures.ts';
import type { BuildModel } from './types.ts';

const build: BuildModel = () => ({
  class: 'fixture',
  parts: [
    { name: 'arm', material: 'solid', castsShadow: false, geometry: craneArm(0) },
    { name: 'hook', material: 'solid', position: new Vector3(0, CRANE.eye, 0), geometry: craneHook() },
    { name: 'ropes', material: 'solid', castsShadow: false, position: new Vector3(0, CRANE.arm, 0), geometry: craneRopes() },
  ],
});

export default build;
