/**
 * Pieces cut from the strip, two sections long: what the model room puts on its table for the
 * land itself, which has no model of its own in the game. Everything on them is the game's own.
 */
import { BufferAttribute, BufferGeometry, Triangle, Vector3 } from 'three';
import { inkNumber } from '../../techart/style/inks.ts';
import type { InkName } from '../../techart/style/inks.ts';
import { block, ink, join } from '../kit.ts';
import { BAY, CELL, STRIP_THICKNESS } from '../measures.ts';
import type { FixtureModel, SceneryModel } from '../types.ts';
import { cut, fan } from './cutting.ts';
import { fieldLine, hedgerow } from './fields.ts';
import type { Field } from './fields.ts';
import { surface } from './ironwork.ts';
import type { Landform } from './relief.ts';
import { SLAT, slat } from './slats.ts';

/** From end to end, in metres. */
export const SAMPLE = BAY * 2;

/** The slats under the strip, as in the game. Those before `bare` lie open and are solid. */
function boards(width: number, bare: number): BufferGeometry {
  const { long, high, below, over, bevel } = SLAT;
  return join(...Array.from({ length: SAMPLE / CELL }, (_, i) => {
    const x = (i + 0.5) * CELL - SAMPLE / 2;
    const solid = () => ink(block(long, high, width + over * 2, { bevel }).translate(x, -below, 0), 'timber');
    return x < bare ? solid() : trimmed(dyed(slat(width).translate(x, 0, 0), ['timber', 'timber']), SAMPLE / 2);
  }));
}

/** A meadow just large enough for one house, on boards of its own. */
export function plot(): BufferGeometry {
  const { long, high, below, over, bevel } = SLAT;
  const [count, wide] = [5, 2.5];
  return join(
    ...Array.from({ length: count }, (_, i) => ink(block(long, high, wide + over * 2, { bevel }).translate((i - (count - 1) / 2) * CELL, -below, 0), 'timber')),
    ink(block(count * CELL, STRIP_THICKNESS, wide, { bevel: 0.01 }).translate(0, -STRIP_THICKNESS, 0), 'meadow', { to: 'plum', blend: ({ y }) => (y > -0.02 ? 0 : 1) }),
  );
}

/** Flat land from one end to the other. `fields` share it evenly, and meet along the lines of the game. */
export function flatLand(width: number, fields: readonly Field[]): BufferGeometry {
  const [columns, rows] = [(SAMPLE / CELL) * 2, 8];
  const soil = fields.every(({ ink: name }) => name === 'paper') ? 'paper' : 'plum';
  // Cut off straight at both ends, whatever the lines do in between.
  const at = (column: number, across: number): Vector3 => {
    const x = (column / columns - 0.5) * SAMPLE;
    return new Vector3(x + fieldLine(across) * (1 - ((2 * x) / SAMPLE) ** 4), 0, across);
  };
  const pieces = fields.map(({ ink: name, furrowed }, i) => {
    const [from, to] = [(i / fields.length) * columns, ((i + 1) / fields.length) * columns];
    const positions: number[] = [];
    const tones: number[] = [];
    for (let column = from; column <= to; column++) {
      for (let row = 0; row <= rows; row++) {
        positions.push(...at(column, (row / rows - 0.5) * width).toArray());
        tones.push(!furrowed ? 0 : column % 2 ? -0.42 : 0.1);
      }
    }
    const index: number[] = [];
    for (let column = 0; column < to - from; column++) {
      for (let row = 0; row < rows; row++) {
        const a = column * (rows + 1) + row;
        index.push(a, a + 1, a + rows + 1, a + 1, a + rows + 2, a + rows + 1);
      }
    }
    const geometry = new BufferGeometry();
    geometry.setAttribute('position', new BufferAttribute(new Float32Array(positions), 3));
    geometry.setAttribute('normal', new BufferAttribute(new Float32Array(positions.map((_, k) => (k % 3 === 1 ? 1 : 0))), 3));
    geometry.setIndex(index);
    let vertex = 0;
    return ink(geometry, name, { tone: () => tones[vertex++]! });
  });
  return join(...pieces, ink(block(SAMPLE, STRIP_THICKNESS - 0.004, width).translate(0, -STRIP_THICKNESS, 0), soil));
}

/** A hill or a mountain with its middle at x and z. Without inks it is bare. */
interface Raised {
  landform: Landform;
  x: number;
  z: number;
  inks?: readonly [InkName, InkName];
  /** Makes faces in the first of its inks lighter or darker than in the game. */
  tone?: number;
}

/**
 * Hills and mountains, cut off straight where the sample ends. A cut through one shows the earth
 * in it, or the hollow paper of a bare one.
 */
export function highLand(width: number, land: readonly Raised[]): BufferGeometry {
  const rise = (x: number) => (z: number) => Math.max(...land.map(({ landform, x: at, z: across }) => landform.height(x - at, z - across)));
  return join(
    ...land.map(({ landform, x, z, inks, tone }) => {
      const geometry = (inks ? landform.grassed('near') : landform.bare('near')).clone().translate(x, 0, z);
      return trimmed(dyed(geometry, inks ?? ['paper', 'paper'], tone), SAMPLE / 2);
    }),
    ...([1, -1] as const).map((side) => ink(profile(width, (side * SAMPLE) / 2, side, rise((side * SAMPLE) / 2)), 'plum', { tone: 0.4 })),
  );
}

/** The upright face at one end of a sample, from inside the soil to as high as the land is there. */
function profile(width: number, x: number, side: 1 | -1, height: (z: number) => number): BufferGeometry {
  return surface(48, 1, (u, v) => {
    const z = side * (0.5 - u) * width;
    // A hair further out than the cut, whose edge would show through.
    return [x + side * 0.003, -0.05 + (height(z) + 0.05) * v, z];
  });
}

/** What lies between -half and half along the strip. */
function trimmed(geometry: BufferGeometry, half: number): BufferGeometry {
  const { position, normal, ink: inks } = (geometry.index ? geometry.toNonIndexed() : geometry).attributes as Record<string, BufferAttribute>;
  const corners: number[] = [];
  const facings: number[] = [];
  const dyes: number[] = [];
  for (let i = 0; i < position!.count; i += 3) {
    const [a, b, c] = [0, 1, 2].map((k) => new Vector3().fromBufferAttribute(position!, i + k)) as [Vector3, Vector3, Vector3];
    const face = new Triangle(a, b, c);
    const kept = fan(cut(cut([a, b, c], 'x', half, -1), 'x', -half, 1));
    for (let k = 0; k < kept.length; k += 3) {
      const share = face.getBarycoord(new Vector3().fromArray(kept, k), new Vector3());
      // A face without any width has nothing to share out.
      const [p, q, r] = share ? share.toArray() : [1, 0, 0];
      const mix = (from: BufferAttribute, component: number) =>
        p * from.getComponent(i, component) + q * from.getComponent(i + 1, component) + r * from.getComponent(i + 2, component);
      corners.push(...kept.slice(k, k + 3));
      facings.push(mix(normal!, 0), mix(normal!, 1), mix(normal!, 2));
      dyes.push(inks!.getX(i), Math.round(mix(inks!, 1)), inks!.getZ(i), Math.round(mix(inks!, 3)));
    }
  }
  const result = new BufferGeometry();
  result.setAttribute('position', new BufferAttribute(new Float32Array(corners), 3));
  result.setAttribute('normal', new BufferAttribute(new Float32Array(facings), 3));
  return result.setAttribute('ink', new BufferAttribute(new Uint8Array(dyes), 4));
}

/** The hedge between two flat fields. */
export const hedge = (x: number): BufferGeometry => hedgerow('near').translate(x, 0, 0);

/** Something that stands on the land in the game, on a spot of the sample. Its cellar ends in the soil, or it would show between the boards. */
export function placed(model: SceneryModel, x: number, z: number, { size = 1, turn = 0 } = {}): BufferGeometry {
  const geometry = model.parts[0].geometry.clone().scale(size, size, size).rotateY((turn * Math.PI) / 180).translate(x, 0, z);
  const position = geometry.getAttribute('position');
  for (let i = 0; i < position.count; i++) position.setY(i, Math.max(position.getY(i), 0.02 - STRIP_THICKNESS));
  return geometry;
}

interface Sample {
  width: number;
  ground: BufferGeometry;
  /** What `highLand` returned. It casts no shadow, which would only leave specks on its own slopes. */
  land?: BufferGeometry;
  things?: readonly BufferGeometry[];
  /** Up to here the slats have no land on them. */
  bare?: number;
}

export function sample({ width, ground, land, things = [], bare = -SAMPLE }: Sample): FixtureModel {
  return {
    class: 'fixture',
    parts: [
      // Hollow inside, so their shadow would leave specks on them.
      { name: 'boards', material: 'solid', geometry: boards(width, bare), castsShadow: false },
      { name: 'ground', material: 'solid', geometry: ground },
      ...(land ? [{ name: 'land', material: 'solid' as const, geometry: land, castsShadow: false }] : []),
      ...(things.length > 0 ? [{ name: 'things', material: 'solid' as const, geometry: join(...things) }] : []),
    ],
  };
}

/** Puts inks where a geometry only says which of the two of its copy it takes. */
function dyed(geometry: BufferGeometry, [a, b]: readonly [InkName, InkName], tone = 0): BufferGeometry {
  const attribute = geometry.getAttribute('ink').clone();
  const dyes = new Map([[inkNumber('liveryA'), inkNumber(a)], [inkNumber('liveryB'), inkNumber(b)]]);
  for (let i = 0; i < attribute.count; i++) {
    if (attribute.getX(i) === inkNumber('liveryA')) attribute.setY(i, Math.max(0, attribute.getY(i) + Math.round(tone * 127)));
    attribute.setX(i, dyes.get(attribute.getX(i)) ?? attribute.getX(i));
    attribute.setZ(i, dyes.get(attribute.getZ(i)) ?? attribute.getZ(i));
  }
  return geometry.setAttribute('ink', attribute);
}
