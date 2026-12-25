/**
 * The finished station, lying flat, as the gallery shows it. On the strip it is drawn from its six parts,
 * `station-1` to `station-6`, because it grows and goes round the wheels.
 */
import { CELL, BAY } from './measures.ts';
import { join } from './kit.ts';
import { awning, clock, house, platform, sign, stationRoof } from './parts/station.ts';
import type { BuildModel } from './types.ts';

const cells = BAY / CELL;

const build: BuildModel = () => ({
  class: 'fixture',
  parts: [
    { name: 'platform', material: 'solid', geometry: join(...Array.from({ length: cells }, (_, i) => platform().translate((i - (cells - 1) / 2) * CELL, 0, 0))) },
    { name: 'sign', material: 'solid', geometry: sign() },
    { name: 'house', material: 'solid', geometry: house() },
    { name: 'roof', material: 'solid', geometry: stationRoof() },
    { name: 'awning', material: 'solid', geometry: awning() },
    { name: 'clock', material: 'solid', geometry: clock() },
  ],
});

export default build;
