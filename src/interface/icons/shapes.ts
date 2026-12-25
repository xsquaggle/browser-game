/** Small helpers for writing icon paths. */

export const round = (n: number): number => Math.round(n * 100) / 100;

export function disc(x: number, y: number, r: number): string {
  return `M${round(x - r)} ${round(y)}a${r} ${r} 0 1 1 ${r * 2} 0a${r} ${r} 0 1 1 ${-r * 2} 0Z`;
}

/** A disc with a hole. The hole runs the other way round, which leaves it empty. */
export function ring(x: number, y: number, r: number, hole: number): string {
  return `${disc(x, y, r)}M${round(x - hole)} ${round(y)}a${hole} ${hole} 0 1 0 ${hole * 2} 0a${hole} ${hole} 0 1 0 ${-hole * 2} 0Z`;
}

export function box(x: number, y: number, width: number, height: number): string {
  return `M${round(x)} ${round(y)}h${round(width)}v${round(height)}h${round(-width)}Z`;
}

/** Runs clockwise whatever the order given, like everything here, so that overlaps never cancel out. */
export function shape(...points: readonly (readonly [x: number, y: number])[]): string {
  const area = points.reduce((sum, [x, y], i) => {
    const [nextX, nextY] = points[(i + 1) % points.length]!;
    return sum + x * nextY - nextX * y;
  }, 0);
  if (area < 0) points = [...points].reverse();
  return `M${points.map(([x, y]) => `${round(x)} ${round(y)}`).join('L')}Z`;
}

/** A straight bar from one point to another. */
export function bar(x1: number, y1: number, x2: number, y2: number, width: number): string {
  const length = Math.hypot(x2 - x1, y2 - y1);
  const dx = ((y2 - y1) / length) * (width / 2);
  const dy = ((x2 - x1) / length) * (width / 2);
  return shape([x1 + dx, y1 - dy], [x2 + dx, y2 - dy], [x2 - dx, y2 + dy], [x1 - dx, y1 + dy]);
}

/** Points on a circle, the first one straight up. */
export function around(count: number, x: number, y: number, r: number, turn = 0): [number, number][] {
  return Array.from({ length: count }, (_, i) => {
    const angle = ((i + turn) / count) * Math.PI * 2;
    return [x + Math.sin(angle) * r, y - Math.cos(angle) * r];
  });
}

/** Spokes from the middle of a wheel. */
export function spokes(count: number, x: number, y: number, r: number, width: number, turn = 0): string {
  return around(count, x, y, r, turn).map(([px, py]) => bar(x, y, px, py, width)).join('');
}

/** A conifer standing on (x, y). */
export function conifer(x: number, y: number, height: number): string {
  const w = height * 0.36;
  const at = (share: number) => y - height * share;
  return shape(
    [x, at(1)], [x + w * 0.62, at(0.62)], [x + w * 0.34, at(0.62)], [x + w * 0.82, at(0.36)], [x + w * 0.46, at(0.36)],
    [x + w, at(0.1)], [x - w, at(0.1)], [x - w * 0.46, at(0.36)], [x - w * 0.82, at(0.36)], [x - w * 0.34, at(0.62)], [x - w * 0.62, at(0.62)],
  ) + box(x - height * 0.05, at(0.1), height * 0.1, height * 0.1);
}

/** A sheep, facing right: its wool, and its head with the legs. (x, y) is between its feet. */
export function sheep(x: number, y: number, size: number): { wool: string; dark: string } {
  const u = size / 24;
  const at = (px: number, py: number): [number, number] => [x + px * u, y + py * u];
  const puff = (px: number, py: number, r: number) => disc(...at(px, py), round(r * u));
  return {
    wool: puff(-6, -11, 5) + puff(0, -13, 6) + puff(5, -11, 5) + puff(-3, -8, 5) + puff(3, -8, 5),
    dark:
      shape(at(8, -16), at(12, -15), at(13.5, -10), at(11, -8), at(8, -10)) +
      bar(...at(-6, -5), ...at(-6, 0), 2.4 * u) + bar(...at(-2, -5), ...at(-2, 0), 2.4 * u) +
      bar(...at(3, -5), ...at(3, 0), 2.4 * u) + bar(...at(6.5, -5), ...at(6.5, 0), 2.4 * u),
  };
}
