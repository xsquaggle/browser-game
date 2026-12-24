/** A stand-in for the game's strip of land with the four runs of the shed, to judge the look on. */
import { BufferGeometry, ClampToEdgeWrapping, DataTexture, FloatType, InstancedBufferAttribute, InstancedBufferGeometry, Mesh, NearestFilter, RGBAFormat } from 'three';
import type { Object3D } from 'three';
import { materialFor } from '../src/techart/materials.ts';

type Piece = { run: number } | { wheel: number; turn: 1 | -1 };
const SAMPLES = 4096;

const glsl = (bent: boolean) => /* glsl */ `
  uniform sampler2D uPath;
  uniform float uTravel;
  uniform float uLength;
  attribute vec4 spot; // along, across, lift, turn
  attribute vec3 spotSize;
  void frameAt(float along, out vec2 at, out vec2 ahead) {
    float t = mod(along, uLength) / uLength * ${SAMPLES}.0;
    vec4 a = texelFetch(uPath, ivec2(int(t), 0), 0);
    vec4 b = texelFetch(uPath, ivec2(min(int(t) + 1, ${SAMPLES}), 0), 0);
    vec4 m = mix(a, b, fract(t));
    at = m.xy; ahead = normalize(m.zw);
  }
  void place(inout vec3 position, inout vec3 normal) {
    float c = cos(spot.w), s = sin(spot.w);
    vec3 p = position * spotSize;
    vec3 n = normal / spotSize;
    p = vec3(c * p.x + s * p.z, p.y, -s * p.x + c * p.z);
    n = vec3(c * n.x + s * n.z, n.y, -s * n.x + c * n.z);
    vec2 at, ahead;
    ${bent ? 'frameAt(spot.x + uTravel + p.x, at, ahead); p.x = 0.0;' : 'frameAt(spot.x + uTravel, at, ahead);'}
    vec2 up = vec2(-ahead.y, ahead.x);
    position = vec3(at + ahead * p.x + up * (p.y + spot.z), p.z + spot.y);
    normal = vec3(ahead * n.x + up * n.y, n.z);
  }
`;

export interface Spot { along: number; across: number; lift?: number; turn?: number; size?: number | [number, number, number] }

export class Strip {
  readonly length: number;
  readonly uniforms;
  readonly #id: string;
  readonly #at: (d: number) => [number, number, number];
  readonly parent: Object3D;
  constructor(parent: Object3D, id: string, start: [number, number], pieces: Piece[]) {
    this.parent = parent;
    this.#id = id;
    const lengths = pieces.map((p) => ('run' in p ? p.run : Math.PI * p.wheel));
    this.length = lengths.reduce((a, b) => a + b, 0);
    const at = (d: number): [number, number, number] => {
      let [x, y, a] = [start[0], start[1], 0];
      for (const [i, p] of pieces.entries()) {
        const l = Math.min(d, lengths[i]!);
        if ('run' in p) { x += Math.cos(a) * l; y += Math.sin(a) * l; }
        else {
          const b = a - (p.turn * l) / p.wheel;
          x += -p.turn * p.wheel * (Math.sin(b) - Math.sin(a)); y -= -p.turn * p.wheel * (Math.cos(b) - Math.cos(a)); a = b;
        }
        d -= l;
        if (d <= 0) break;
      }
      return [x, y, a];
    };
    this.#at = at;
    const data = new Float32Array((SAMPLES + 1) * 4);
    for (let i = 0; i <= SAMPLES; i++) { const [x, y, a] = at((i / SAMPLES) * this.length); data.set([x, y, Math.cos(a), Math.sin(a)], i * 4); }
    const tex = new DataTexture(data, SAMPLES + 1, 1, RGBAFormat, FloatType);
    tex.minFilter = tex.magFilter = NearestFilter; tex.wrapS = ClampToEdgeWrapping; tex.needsUpdate = true;
    this.uniforms = { uPath: { value: tex }, uTravel: { value: 0 }, uLength: { value: this.length } };
  }
  at(d: number) { return this.#at(d); }
  scatter(geometry: BufferGeometry, spots: Spot[], bent = false): Mesh | null {
    if (spots.length === 0) return null;
    const g = new InstancedBufferGeometry();
    g.index = geometry.index;
    for (const [k, v] of Object.entries(geometry.attributes)) g.setAttribute(k, v);
    g.instanceCount = spots.length;
    const a = new Float32Array(spots.length * 4), b = new Float32Array(spots.length * 3);
    spots.forEach((s, i) => {
      a.set([s.along, s.across, s.lift ?? 0, s.turn ?? 0], i * 4);
      const z = s.size ?? 1;
      b.set(typeof z === 'number' ? [z, z, z] : z, i * 3);
    });
    g.setAttribute('spot', new InstancedBufferAttribute(a, 4));
    g.setAttribute('spotSize', new InstancedBufferAttribute(b, 3));
    const m = materialFor('solid', { name: `${this.#id}-${bent}`, glsl: glsl(bent), uniforms: this.uniforms });
    const mesh = new Mesh(g, m.surface);
    mesh.customDepthMaterial = m.shadow!;
    mesh.castShadow = mesh.receiveShadow = true;
    mesh.frustumCulled = false;
    this.parent.add(mesh);
    return mesh;
  }
}
