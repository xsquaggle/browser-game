import {
  ClampToEdgeWrapping,
  DataTexture,
  DoubleSide,
  FloatType,
  LinearFilter,
  NearestFilter,
  NoColorSpace,
  RGBAFormat,
  RedFormat,
  RepeatWrapping,
  ShaderMaterial,
  UniformsLib,
  UniformsUtils,
  Vector3,
  Vector4,
} from 'three';
import { GRAIN_SIZE, createGrain } from './grain.ts';
import { INK_NAMES, PLATES, inkNumber, parse, platesOf } from './inks.ts';
import { fragmentShader, shadowFragmentShader, shadowVertexShader, vertexShader } from './poster-shader.ts';
import type { Placement } from '../materials.ts';

/** How many points along the lamp row can name their nearest lamp. */
const LAMP_CELLS = 512;
const LAMP_ROWS = 4;

function paletteTexture(): DataTexture {
  const data = new Uint8Array(INK_NAMES.length * PLATES.length * 4);
  INK_NAMES.forEach((name, column) => {
    platesOf(name).forEach((hex, row) => {
      data.set([...parse(hex), 255], (row * INK_NAMES.length + column) * 4);
    });
  });
  const texture = new DataTexture(data, INK_NAMES.length, PLATES.length, RGBAFormat);
  texture.colorSpace = NoColorSpace;
  texture.magFilter = texture.minFilter = NearestFilter;
  texture.needsUpdate = true;
  return texture;
}

function grainTexture(): DataTexture {
  const texture = new DataTexture(createGrain(), GRAIN_SIZE, GRAIN_SIZE, RedFormat);
  texture.wrapS = texture.wrapT = RepeatWrapping;
  texture.magFilter = texture.minFilter = LinearFilter;
  texture.needsUpdate = true;
  return texture;
}

function lampTexture(): DataTexture {
  const texture = new DataTexture(new Float32Array(LAMP_CELLS * LAMP_ROWS * 4), LAMP_CELLS, LAMP_ROWS, RGBAFormat, FloatType);
  texture.wrapS = ClampToEdgeWrapping;
  texture.magFilter = texture.minFilter = NearestFilter;
  texture.needsUpdate = true;
  return texture;
}

/** One set of values that every poster material shares. The light rig writes them. */
export const look = {
  uPalette: { value: paletteTexture() },
  uGrain: { value: grainTexture() },
  uLamps: { value: lampTexture() },
  uDot: { value: 0.8 },
  uSun: { value: new Vector3(-0.45, 0.78, 0.44).normalize() },
  uStageMin: { value: new Vector3(-1e6, -1e6, -1e6) },
  uStageMax: { value: new Vector3(1e6, 1e6, 1e6) },
  uCabinMin: { value: new Vector3(1e6, 1e6, 1e6) },
  uCabinMax: { value: new Vector3(1e6, 1e6, 1e6) },
  uStageFade: { value: 1.2 },
  uLampRows: { value: new Vector4(-50, 100, 0.42, 7) },
  uLampLevels: { value: new Vector3(-1e6, -1e6, -1e6) },
};

export interface Lamp {
  x: number;
  y: number;
  z: number;
  /** 0 is off, 1 is a full-width cone. */
  power: number;
  /** Shines up, at land that hangs from a run above. */
  up?: boolean;
}

/** How far below its shade a lamp is aimed. Decides which run it belongs to. */
const AIM = 3;

/**
 * Lights any number of work lamps for the cost of one texture lookup. The world is cut
 * into rows by height, one for each run of the strip. Every point along a row stores
 * its nearest lamp, so two cones in a row never light the same spot.
 *
 * `levels` are the heights between rows, from the top.
 */
export function setLamps(lamps: readonly Lamp[], levels: readonly number[], left: number, length: number): void {
  const texture = look.uLamps.value;
  const data = texture.image.data as Float32Array;
  const edges = [0, 1, 2].map((i) => levels[i] ?? -1e6);
  const lit = lamps.filter((lamp) => lamp.power > 0);
  for (let row = 0; row < LAMP_ROWS; row++) {
    const inRow = lit.filter((lamp) => edges.filter((edge) => lamp.y + (lamp.up ? AIM : -AIM) <= edge).length === row);
    for (let i = 0; i < LAMP_CELLS; i++) {
      const x = left + ((i + 0.5) / LAMP_CELLS) * length;
      let nearest: Lamp | undefined;
      for (const lamp of inRow) if (!nearest || Math.abs(lamp.x - x) < Math.abs(nearest.x - x)) nearest = lamp;
      const at = (row * LAMP_CELLS + i) * 4;
      data.set(nearest ? [nearest.x, nearest.y, nearest.z, nearest.up ? -nearest.power : nearest.power] : [0, 0, 1e6, 1], at);
    }
  }
  texture.needsUpdate = true;
  look.uLampRows.value.x = left;
  look.uLampRows.value.y = length;
  look.uLampLevels.value.set(edges[0]!, edges[1]!, edges[2]!);
}

/** The one surface material. Everything solid uses it, so that everything belongs together. */
export function createPosterMaterial(placement?: Placement): ShaderMaterial {
  const material = new ShaderMaterial({
    name: 'poster',
    vertexShader: vertexShader(placement?.glsl ?? ''),
    fragmentShader: fragmentShader(inkNumber('paper'), [
      [inkNumber('bulb'), inkNumber('glow')],
      [inkNumber('pane'), inkNumber('litPane')],
    ]),
    uniforms: UniformsUtils.clone(UniformsLib.lights),
    lights: true,
  });
  if (placement) material.defines['PLACED'] = '';
  Object.assign(material.uniforms, look, placement?.uniforms);
  // For meshes that say nothing about their copies: no livery, lamps lit, nothing special.
  Object.assign(material.defaultAttributeValues, { livery: [0, 0], instanceLook: [1, 0, 0, 0.5] });
  return material;
}

/** Goes on `mesh.customDepthMaterial` wherever the mesh's material has the same placement. */
export function createPosterShadowMaterial(placement: Placement): ShaderMaterial {
  return new ShaderMaterial({
    name: 'poster shadow',
    vertexShader: shadowVertexShader(placement.glsl),
    fragmentShader: shadowFragmentShader,
    defines: { PLACED: '' },
    uniforms: { ...placement.uniforms },
    side: DoubleSide,
  });
}
