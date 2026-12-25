/**
 * The locomotive. It has not gone anywhere yet: its big wheels stand on rollers and turn the land.
 *
 * Its origin lies on the rails under its middle, as for a carriage, and its nose points at -x. The truck under
 * the nose is a `carriage-truck` at `LOCOMOTIVE.truck`. The pins on both sides go round together, so that each
 * pair of rods is one part.
 */
import { Vector3 } from 'three';
import type { BufferGeometry } from 'three';
import { DRIVE } from '../techart/drive.ts';
import { block, ink, join, plate, rod, turned } from './kit.ts';
import { LOCOMOTIVE, locomotiveBody } from './parts/locomotive-body.ts';
import { TRAIN, wheelset } from './parts/train-parts.ts';
import type { BuildModel } from './types.ts';

const { driver, side, cylinder, rear } = LOCOMOTIVE;
const { connecting } = DRIVE;
const SIDES = [-1, 1];

function arc(x: number, radius: number, from: number, to: number, steps: number): [number, number][] {
  return Array.from({ length: steps + 1 }, (_, i) => {
    const angle = from + ((to - from) * i) / steps;
    return [x + Math.cos(angle) * radius, Math.sin(angle) * radius];
  });
}

/** Two big wheels on an axle. The heavy side lies opposite the pin, which is at +x. */
function drivers(): BufferGeometry {
  const r = driver.radius;
  const pieces = [ink(turned([[0.12, -TRAIN.gauge], [0.12, TRAIN.gauge]], 10).rotateX(Math.PI / 2), 'navy')];
  for (const z of SIDES) {
    const place = (piece: BufferGeometry) => piece.rotateX((z * Math.PI) / 2).translate(0, 0, z * TRAIN.gauge);
    // Its inner edge is part of a larger circle, so that it is a crescent, like that of the great wheels.
    const heavy = [
      ...arc(0, r * 0.83, Math.PI - 1.15, Math.PI + 1.15, 18),
      ...arc(r * 0.72, r * 1.19, Math.PI + 0.66, Math.PI - 0.66, 12),
    ];
    pieces.push(
      ink(place(turned([[r * 0.84, -0.09], [r + 0.05, -0.09], [r + 0.05, -0.04], [r, -0.02], [r, 0.08], [r * 0.84, 0.1]], 40)), 'brass'),
      ink(place(turned([[0, -0.05], [r * 0.86, -0.05], [r * 0.86, 0.05], [r * 0.3, 0.02]], 40)), 'plum'),
      ink(plate(heavy, 0.09, { bevel: 0.03 }).translate(0, 0, z * (TRAIN.gauge + 0.05)), 'vermilion', { tone: 0.06 }),
      ink(place(turned([[r * 0.24, 0.0], [r * 0.24, 0.12], [r * 0.14, 0.16], [0, 0.16]], 16)), 'brass'),
    );
  }
  return join(...pieces);
}

/** A round end with a pin through it, facing outwards. */
function eye(x: number, radius: number, z: number, thick: number): BufferGeometry[] {
  const out = Math.sign(z);
  return [
    ink(turned([[0, -thick / 2], [radius, -thick / 2], [radius, thick / 2 - 0.02], [radius - 0.02, thick / 2], [0, thick / 2]], 18).rotateX((out * Math.PI) / 2).translate(x, 0, z), 'paper'),
    ink(turned([[radius * 0.52, 0], [radius * 0.52, 0.04], [radius * 0.36, 0.07], [0, 0.07]], 12).rotateX((out * Math.PI) / 2).translate(x, 0, z + (out * thick) / 2), 'navy'),
  ];
}

function couplingRods(): BufferGeometry {
  const from = driver.places[0]! - driver.places[1]!;
  return join(...SIDES.flatMap((z) => [
    ink(block(-from, 0.18, 0.08, { bevel: 0.025 }).translate(from / 2, -0.09, z * side.coupling), 'paper'),
    ...[from, 0].flatMap((x) => eye(x, 0.21, z * side.coupling, 0.1)),
  ]));
}

function connectingRods(): BufferGeometry {
  return join(...SIDES.flatMap((z) => [
    ink(plate([[-connecting, -0.08], [0, -0.13], [0, 0.13], [-connecting, 0.08]], 0.08, { bevel: 0.025 }).translate(0, 0, z * side.drive), 'paper'),
    ...eye(0, 0.25, z * side.drive, 0.12),
    ...eye(-connecting, 0.1, z * side.drive, 0.1),
  ]));
}

/** What slides: a block between two bars, and the rod that goes into the cylinder. */
function pistons(): BufferGeometry {
  return join(...SIDES.flatMap((z) => [
    ink(block(0.34, 0.5, 0.16, { bevel: 0.03 }).translate(0, -0.25, z * side.drive), 'vermilion'),
    ink(rod([[-1.0, 0, z * side.drive], [0, 0, z * side.drive]], 0.055, { sides: 8 }), 'paper'),
  ]));
}

const build: BuildModel = () => ({
  class: 'fixture',
  firstLook: { turn: 100 },
  parts: [
    { name: 'body', material: 'solid', geometry: locomotiveBody() },
    ...driver.places.map((x, i) => ({ name: `driver-${i + 1}`, material: 'solid' as const, castsShadow: false, position: new Vector3(x, driver.radius, 0), geometry: drivers() })),
    { name: 'coupling', material: 'solid', castsShadow: false, position: new Vector3(driver.places[1], driver.radius, 0), geometry: couplingRods() },
    { name: 'connecting', material: 'solid', castsShadow: false, position: new Vector3(driver.places[1], driver.radius, 0), geometry: connectingRods() },
    { name: 'pistons', material: 'solid', castsShadow: false, position: new Vector3(driver.places[1]! - connecting, cylinder.y, 0), geometry: pistons() },
    { name: 'rear', material: 'solid', castsShadow: false, position: new Vector3(rear, TRAIN.wheel, 0), geometry: wheelset(TRAIN.wheel) },
  ],
});

export default build;
