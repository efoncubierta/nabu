import type { Room } from 'nabu/engine/figures/figure.ts';

/** The smallest letters there are, in pixels. */
const SMALLEST = 27;

/** How many pixels a unit is, for something this wide and high. If the author gave its width, it is that wide whatever its height. */
export const unitOf = ([w, h]: readonly [number, number], room: Room): number => room.given ? room.w / w : Math.min(room.w / w, room.h / h);
/** In how many columns some boxes that are alike go, so that each is as large as it can be, and how many pixels a unit is then. */
export function columns(n: number, [w, h]: readonly [number, number], gap: number, room: Room): { cols: number; unit: number } {
  const size = (c: number): [number, number] => { const r = Math.ceil(n / c); return [c * w + (c - 1) * gap, r * h + (r - 1) * gap]; }; let cols = 1, most = 0;
  for (let c = 1; c <= n; c++) { const u = unitOf(size(c), { w: room.w, h: room.h }); if (u > most + 1e-9) { most = u; cols = c; } }
  return { cols, unit: unitOf(size(cols), room) };
}
/** Letters as large as asked for, or as the smallest that are drawn, in units. */
export const letters = (size: number, unit: number): number => Math.max(size, SMALLEST / unit);
