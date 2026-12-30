/** The page that a figure can fill, in pixels, and the smallest letters there are. An author can give less, and then the check says if something doesn't fit. */
const PAGE = { wide: [900, 500], tall: [630, 700] } as const, SMALLEST = 27;

/** In how many columns some boxes that are alike go, so that each is as large as it can be, and how many pixels a unit is then. */
export function columns(n: number, [w, h]: readonly [number, number], gap: number, tall: boolean): { cols: number; unit: number } {
  const [W, H] = PAGE[tall ? 'tall' : 'wide']; let cols = 1, unit = 0;
  for (let c = 1; c <= n; c++) { const r = Math.ceil(n / c), u = Math.min(W / (c * w + (c - 1) * gap), H / (r * h + (r - 1) * gap)); if (u > unit + 1e-9) { unit = u; cols = c; } }
  return { cols, unit };
}
/** Letters as large as asked for, or as the smallest that are drawn, in units. */
export const letters = (size: number, unit: number): number => Math.max(size, SMALLEST / unit);
