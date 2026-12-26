/**
 * Gets ready what the player has yet to see. A shader that is compiled, or a model that is built, in the moment in which it
 * is first needed stops the picture for as long as that takes, and the game shows something new every few seconds.
 */
import { Mesh } from 'three';
import type { Camera, InstancedBufferGeometry, InstancedMesh, Scene, WebGLRenderer } from 'three';
import { getModel, modelIds } from '../models/registry.ts';
import type { World } from './world.ts';

/** These come first: the crane brings them in the first minutes, and they take the longest. */
const SOON = /^dust-sheet-/;
/** Shapes for tests, which no player sees. */
const NEVER = /^test-/;

/** One step per call of next(). Each takes a few milliseconds, or a few hundredths of a second for a large model. */
export function* warmUp(renderer: WebGLRenderer, world: World, camera: Camera): Generator<void, void, void> {
  const { scene } = world.stage;
  world.prepare();
  // Most browsers compile these side by side while the game goes on. The others are asked for them all the same, and have
  // some of them done by the time they are needed.
  let compiling = renderer.getContext().getExtension('KHR_parallel_shader_compile') !== null;
  if (compiling) void renderer.compileAsync(scene, camera).finally(() => (compiling = false));
  else renderer.compile(scene, camera);
  yield;
  while (compiling) yield;
  drawEmpties(renderer, scene, camera);
  yield;
  const ids = modelIds().filter((id) => !NEVER.test(id));
  for (const id of [...ids.filter((id) => SOON.test(id)), ...ids.filter((id) => !SOON.test(id))]) {
    const began = performance.now();
    getModel(id);
    // Most are built already, or quickly.
    if (performance.now() - began > 2) yield;
  }
}

/** Three.js compiles the shaders of a shadow only when it draws one. Pools with nothing in them will do, and show nothing. */
function drawEmpties(renderer: WebGLRenderer, scene: Scene, camera: Camera): void {
  const empty: Mesh[] = [];
  scene.traverse((object) => {
    if (object instanceof Mesh && !object.visible && isEmpty(object)) empty.push(object);
  });
  for (const mesh of empty) mesh.visible = true;
  renderer.render(scene, camera);
  for (const mesh of empty) mesh.visible = false;
}

function isEmpty(mesh: Mesh): boolean {
  return (mesh as InstancedMesh).count === 0 || (mesh.geometry as InstancedBufferGeometry).instanceCount === 0;
}
