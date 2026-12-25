import { DoubleSide, Mesh, MeshBasicMaterial, Raycaster, Vector3 } from 'three';
import { expect, it } from 'vitest';
import { restMatrices } from '../bounds.ts';
import { FITTINGS } from '../measures.ts';
import { getModel, modelIds } from '../registry.ts';

const PREFIX = 'dust-sheet-';
const sheets = modelIds().filter((id) => id.startsWith(PREFIX));
/** Below this height the cloth hangs down in front of the machine. */
const SHOULDER = 2;
/** One look in every square of this size is enough. */
const SQUARE = 0.1;

it.each(sheets)('%s covers the machine, its drum and its lamp', (id) => {
  const inside = [
    { model: getModel(id.slice(PREFIX.length)), at: { x: 0, y: 0, z: 0 } },
    { model: getModel('peg-drum'), at: FITTINGS['peg-drum'] },
    { model: getModel('work-lamp'), at: FITTINGS['work-lamp'] },
  ];
  const highest = new Map<string, Vector3>();
  for (const { model: { parts }, at } of inside) {
    const rest = restMatrices(parts);
    for (const [n, { geometry }] of parts.entries()) {
      const position = geometry.getAttribute('position');
      for (let i = 0; i < position.count; i++) {
        const point = new Vector3().fromBufferAttribute(position, i).applyMatrix4(rest[n]!).add(at as Vector3);
        const square = `${Math.round(point.x / SQUARE)} ${Math.round(point.z / SQUARE)}`;
        if (point.y > Math.max(SHOULDER, highest.get(square)?.y ?? 0)) highest.set(square, point);
      }
    }
  }
  const cloth = new Mesh(getModel(id).parts[0]!.geometry, new MeshBasicMaterial({ side: DoubleSide }));
  for (const { x, y, z } of highest.values()) {
    const over = new Raycaster(new Vector3(x, 12, z), new Vector3(0, -1, 0)).intersectObject(cloth)[0]?.point.y ?? -Infinity;
    expect(y - over, `at ${x.toFixed(2)}, ${y.toFixed(2)}, ${z.toFixed(2)}`).toBeLessThan(0.03);
  }
});
