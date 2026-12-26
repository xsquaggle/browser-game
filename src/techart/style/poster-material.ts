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
  Vector2,
  Vector3,
  Vector4,
} from 'three';
import { GRAIN_SIZE, createGrain } from './grain.ts';
import { INK_NAMES, PLATES, inkNumber, parse, platesOf } from './inks.ts';
import { fragmentShader, shadowFragmentShader, shadowVertexShader, vertexShader } from './poster-shader.ts';
import type { Placement } from '../materials.ts';

/** How many points along a lamp row can name their nearest lamp. */
export const LAMP_CELLS = 512;
/** One row for each run of the strip that a lamp can stand on. */
export const LAMP_ROWS = 4;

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

/**
 * Every point along a row of lamps stores the lamp nearest to it. All off to begin with.
 * The rows come twice: first the lamps, then the ball of light that each of them fills.
 */
export function createLampTexture(): DataTexture {
  const data = new Float32Array(LAMP_CELLS * LAMP_ROWS * 2 * 4);
  const texture = new DataTexture(data, LAMP_CELLS, LAMP_ROWS * 2, RGBAFormat, FloatType);
  texture.wrapS = ClampToEdgeWrapping;
  texture.magFilter = texture.minFilter = NearestFilter;
  texture.needsUpdate = true;
  return texture;
}

/**
 * One set of values that every poster material shares. LightRig.use() writes them, so
 * nothing else should.
 */
export const look = {
  uPalette: { value: paletteTexture() },
  uGrain: { value: grainTexture() },
  uLamps: { value: createLampTexture() },
  /** Pixels per grain dot. */
  uDot: { value: 0.8 },
  uSun: { value: new Vector3(-0.45, 0.78, 0.44).normalize() },
  uStageMin: { value: new Vector3(-1e6, -1e6, -1e6) },
  uStageMax: { value: new Vector3(1e6, 1e6, 1e6) },
  uDoor: { value: new Vector3(-1e6, -1e6, 0) },
  uArch: { value: new Vector4(0, 1, 0, 1) },
  uCabinMin: { value: new Vector3(1e6, 1e6, 1e6) },
  uCabinMax: { value: new Vector3(1e6, 1e6, 1e6) },
  uStageFade: { value: 1.2 },
  uLampRows: { value: new Vector4(-50, 100, 0.42, 7) },
  uLampLevels: { value: new Vector3(-1e6, -1e6, -1e6) },
  uLampPool: { value: new Vector4(0.7, 1, 1, 1) },
  uLampStop: { value: 1e6 },
  uSway: { value: new Vector2(0, 0) },
  uCall: { value: new Vector4(0, 0, 0, 1) },
  uCallRow: { value: -1 },
  uMoon: { value: new Vector3(0, 1, 0) },
  uMoonAcross: { value: new Vector4(0, 0, 0, 0) },
  uMoonAcrossLow: { value: new Vector4(0, 0, 0, 0) },
  uMoonUp: { value: new Vector4(0, 0, 0, 0) },
  /** A window narrower than nothing: no moon shines. */
  uMoonWindow: { value: new Vector4(-1, 0, 1, 0) },
  uMoonWindowLow: { value: new Vector4(-1, 0, 1, 0) },
  uMoonRows: { value: new Vector4(0, 1e6, -1e6, 0) },
  uMoonCross: { value: new Vector2(-1e6, -1e6) },
  uMoonMin: { value: new Vector3(-1e6, -1e6, -1e6) },
  uMoonMax: { value: new Vector3(1e6, 1e6, 1e6) },
  uDarkMin: { value: new Vector3(1e6, 1e6, 1e6) },
  uDarkMax: { value: new Vector3(1e6, 1e6, 1e6) },
};

/** The one surface material. Everything solid uses it, so that everything belongs together. */
export function createPosterMaterial(placement?: Placement): ShaderMaterial {
  const material = new ShaderMaterial({
    name: 'poster',
    vertexShader: vertexShader(placement?.glsl ?? ''),
    fragmentShader: fragmentShader(inkNumber('paper'), [
      [inkNumber('bulb'), inkNumber('glow')],
      [inkNumber('globe'), inkNumber('glow')],
      [inkNumber('pane'), inkNumber('litPane')],
    ]),
    uniforms: UniformsUtils.clone(UniformsLib.lights),
    lights: true,
  });
  if (placement) material.defines['PLACED'] = '';
  Object.assign(material.uniforms, look, placement?.uniforms);
  // For meshes that say nothing about their copies: no livery, lamps lit, nothing special. And nothing hangs.
  Object.assign(material.defaultAttributeValues, { livery: [0, 0], instanceLook: [1, 0, 0, 0.5], sway: [0, 0, 0, 0] });
  return material;
}

/**
 * The building itself. It is printed like everything else, and moonlight falls on it through
 * the windows, which finds nothing of the works.
 */
export function createHallMaterial(placement?: Placement): ShaderMaterial {
  const material = createPosterMaterial(placement);
  material.name = 'poster hall';
  material.defines['MOONLIT'] = '';
  return material;
}

/**
 * For a cloth that is let down from above. Nothing of it is printed above the height in `uSlot`, so it seems to
 * come out of the dark under the gallery. The uniform belongs to this material alone.
 */
export function createLetDownMaterial(): ShaderMaterial {
  const material = createPosterMaterial();
  material.name = 'poster let down';
  material.defines['LET_DOWN'] = '';
  material.uniforms['uSlot'] = { value: 1e6 };
  return material;
}

/**
 * Shows where something would stand: a sprayed outline in cream, or in red where it cannot
 * go. `highlight` in instanceLook says which, 1 for fits and 0 for does not.
 */
export function createGhostMaterial(placement?: Placement): ShaderMaterial {
  const material = createPosterMaterial(placement);
  material.name = 'poster ghost';
  Object.assign(material.defines, { GHOST: '', GHOST_FITS: inkNumber('signal'), GHOST_BLOCKED: inkNumber('vermilion') });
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
