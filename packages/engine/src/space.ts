import type { P } from './draw.ts';

/** Three numbers: across, deep and up. */
export type P3 = [number, number, number];
export interface Sight {
  /** Degrees. turn goes round the space, tilt lifts the eye above its floor. */ turn: number; tilt: number;
  /** How much smaller far things are. 0 is a flat drawing, with no near and far. */ lens: number;
}
export interface Lens {
  /** Where a point lands on the page, how much bigger it looks there, and how far away it is: negative is near. */
  see(p: P3): { at: P; k: number; far: number };
  /** How many pixels a unit is in the middle of the space. */ unit: number;
  /** A direction as the viewer has it: to the right, up, and away from them. */ facing(d: P3): P3;
  /** How far away a place on the floor is, whatever stands on it. */
  deep(x: number, y: number): number;
  /** The way from a point to the eye, one unit long. */
  toward(p: P3): P3;
  /** From 0 to 1: how much light falls on something that faces this way. The lamp stands behind the viewer's left shoulder, and turns with them. */
  light(faces: P3): number;
}

/**
 * A camera that looks at a box of space from outside. The box is as long as its longest side in every direction,
 * so one unit is the same length everywhere, and it fits the frame however it is turned.
 */
export function look(range: [P, P, P], [x, y]: P, [w, h]: P, { turn, tilt, lens }: Sight): Lens {
  const mid = range.map(([a, b]) => (a + b) / 2), half = Math.max(...range.map(([a, b]) => b - a)) / 2, R = Math.min(w / 3.1, h / 3.1), a = turn * Math.PI / 180, e = tilt * Math.PI / 180, unit = (p: P3): P3 => { const d = Math.hypot(...p) || 1; return p.map(n => n / d) as P3; };
  return {
    see(p) {
      const [X, Y, Z] = p.map((n, i) => (n - mid[i]) / half), side = X * Math.cos(a) - Y * Math.sin(a), deep = X * Math.sin(a) + Y * Math.cos(a);
      const up = Z * Math.cos(e) + deep * Math.sin(e), far = deep * Math.cos(e) - Z * Math.sin(e), k = 1 / (1 + far * lens);
      return { at: [x + w / 2 + side * R * k, y + h / 2 - up * R * k], k, far };
    },
    unit: R / half,
    facing([x, y, z]) { const d = Math.hypot(x, y, z) || 1, deep = x * Math.sin(a) + y * Math.cos(a); return [(x * Math.cos(a) - y * Math.sin(a)) / d, (z * Math.cos(e) + deep * Math.sin(e)) / d, (deep * Math.cos(e) - z * Math.sin(e)) / d]; },
    deep: (x, y) => ((x - mid[0]) * Math.sin(a) + (y - mid[1]) * Math.cos(a)) / half,
    toward(p) {
      // The eye is 1 / lens away. Without a lens it is infinitely far, and the way is the same from everywhere.
      const far = lens > 1e-6 ? 1 / lens : 1e6, deep = -far * Math.cos(e), eye = [deep * Math.sin(a), deep * Math.cos(a), far * Math.sin(e)];
      return unit(p.map((n, i) => eye[i] - (n - mid[i]) / half) as P3);
    },
    light(faces) {
      const [X, Y, Z] = unit(faces), lamp = unit([-.6, -.45, .85]);
      return Math.max(0, (X * Math.cos(a) - Y * Math.sin(a)) * lamp[0] + (X * Math.sin(a) + Y * Math.cos(a)) * lamp[1] + Z * lamp[2]);
    },
  };
}
/** The corners of the floor, in order round it. The ceiling is the same with the other height. */
export const corners = ([x, y]: [P, P, P], z: number): P3[] => [[x[0], y[0], z], [x[1], y[0], z], [x[1], y[1], z], [x[0], y[1], z]];

/** The heights of a surface, at the corners of n by n cells. */
export interface Ground { x: P; y: P; n: number; z: number[][] }
export const survey = (x: P, y: P, n: number, height: (x: number, y: number) => number): Ground => ({ x, y, n, z: Array.from({ length: n + 1 }, (_, i) => Array.from({ length: n + 1 }, (_, j) => height(x[0] + (x[1] - x[0]) * i / n, y[0] + (y[1] - y[0]) * j / n))) });
/** The height of the ground at a place, between the corners that were measured. Outside it there is none. */
export function heightAt(g: Ground, x: number, y: number): number | undefined {
  const u = (x - g.x[0]) / (g.x[1] - g.x[0]) * g.n, w = (y - g.y[0]) / (g.y[1] - g.y[0]) * g.n; if (!(u >= -1e-9 && u <= g.n + 1e-9 && w >= -1e-9 && w <= g.n + 1e-9)) return undefined;
  const i = Math.max(0, Math.min(g.n - 1, Math.floor(u))), j = Math.max(0, Math.min(g.n - 1, Math.floor(w))), a = u - i, b = w - j;
  return (g.z[i][j] * (1 - a) + g.z[i + 1][j] * a) * (1 - b) + (g.z[i][j + 1] * (1 - a) + g.z[i + 1][j + 1] * a) * b;
}
/** True if the ground is between a point and the eye. A point on the ground is not behind it. */
export function behind(g: Ground, lens: Lens, p: P3): boolean {
  const go = lens.toward(p), long = Math.max(g.x[1] - g.x[0], g.y[1] - g.y[0]), step = long / g.n / 2;
  for (let k = 1; k <= g.n * 4; k++) { const d = k * step, z = heightAt(g, p[0] + go[0] * d, p[1] + go[1] * d); if (z === undefined) return false; if (z > p[2] + go[2] * d + long * .012) return true; }
  return false;
}
/** One cell of a surface on the page. */
export interface Patch { at: P[]; /** How much light falls on it, from 0 to 1. */ light: number; /** How high it is in its space, from 0 to 1. */ high: number }
/** The cells of a surface, the far ones first, so that near ones are drawn over them. */
export function patches(g: Ground, lens: Lens, z: P): Patch[] {
  const X = (i: number) => g.x[0] + (g.x[1] - g.x[0]) * i / g.n, Y = (j: number) => g.y[0] + (g.y[1] - g.y[0]) * j / g.n, dx = X(1) - X(0), dy = Y(1) - Y(0), at = g.z.map((r, i) => r.map((h, j) => lens.see([X(i), Y(j), h]).at)), out: (Patch & { deep: number })[] = [];
  for (let i = 0; i < g.n; i++) for (let j = 0; j < g.n; j++) {
    const [a, b, c, d] = [g.z[i][j], g.z[i + 1][j], g.z[i + 1][j + 1], g.z[i][j + 1]];
    out.push({ at: [at[i][j], at[i + 1][j], at[i + 1][j + 1], at[i][j + 1]], light: lens.light([-(b + c - a - d) / 2 / dx, -(c + d - a - b) / 2 / dy, 1]), high: ((a + b + c + d) / 4 - z[0]) / (z[1] - z[0]), deep: lens.deep(X(i + .5), Y(j + .5)) });
  }
  return out.sort((a, b) => b.deep - a.deep);
}

/** How a flat side stands: how much light falls on it, and how much of it the viewer sees, from 0 for its edge to 1 for straight on. It has light on whichever of its two sides the viewer sees. */
export function slant(all: P3[], mid: P3, lens: Lens): { light: number; open: number } {
  // The way that it faces, worked out from every corner, so that two corners in one place do no harm.
  const n = all.reduce<P3>((s, a, k) => { const b = all[(k + 1) % all.length]; return [s[0] + (a[1] - b[1]) * (a[2] + b[2]), s[1] + (a[2] - b[2]) * (a[0] + b[0]), s[2] + (a[0] - b[0]) * (a[1] + b[1])]; }, [0, 0, 0]), eye = lens.toward(mid), to = (n[0] * eye[0] + n[1] * eye[1] + n[2] * eye[2]) / (Math.hypot(...n) || 1);
  return { light: lens.light(to < 0 ? n.map(x => -x) as P3 : n), open: Math.abs(to) };
}
