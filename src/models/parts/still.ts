/** A fixture frozen at one end of its movement, in one part. It costs one draw call for all the time in which nothing on it moves. */
import { Euler, Matrix4, Quaternion, Vector3 } from 'three';
import type { Animation, AnimationInput } from '../../techart/animation.ts';
import { restMatrix } from '../bounds.ts';
import { join } from '../kit.ts';
import type { BuildModel } from '../types.ts';

const RESTING: AnimationInput = {
  time: 0, travel: 0, speed: 0, phase: 0, beat: 0, striking: 0, sinceStrike: 1e6, cellsSinceStrike: 1e6, strikes: 0, charge: 1, working: 0,
  across: 0, rise: 0, amount: 0, padded: 0, sinceFitted: 1e6, under: 0, found: 0, seeks: 0, mood: 'looking', moodBefore: 'looking', sinceMood: 1e6, side: 1, toLever: 0,
  hangs: { x: 0, y: -1, z: 0 }, trails: { x: 0, y: -1, z: 0 },
};

export const still = (build: BuildModel, animation: Animation, amount: 0 | 1): BuildModel => () => {
  const places = new Map<string, Matrix4>();
  const pieces = build().parts.map((part) => {
    const pose = { position: new Vector3(), rotation: new Euler(), scale: new Vector3(1, 1, 1) };
    animation[part.name]?.(pose, { ...RESTING, amount });
    const moved = new Matrix4().compose(pose.position, new Quaternion().setFromEuler(pose.rotation), pose.scale);
    const place = restMatrix(part).multiply(moved);
    if (part.parent !== undefined) place.premultiply(places.get(part.parent)!);
    places.set(part.name, place);
    return part.geometry.clone().applyMatrix4(place);
  });
  return { class: 'fixture', parts: [{ name: 'still', material: 'solid', castsShadow: false, geometry: join(...pieces) }] };
};
