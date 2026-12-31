import type { P } from './draw.ts';
import type { Lens, P3 } from './space.ts';

/** A round ball in a space, and what is drawn on it: places by their longitude and latitude, in degrees. */

const RAD = Math.PI / 180;
/** How the ball stands: where its middle is, how large it is, how far its axis leans to the right of the space, and how far it has turned round that axis. */
export interface Ball { at: P3; size: number; lean: number; spin: number }
/** A ball as the viewer sees it. A direction has three numbers: to the right, up, and away from the viewer. */
export interface Seen { at: P; r: number; far: number; /** From a direction in the space. */ turn(d: P3): P3; /** From a place on the ball. */ place(lon: number, lat: number): P3; /** Where a direction lands on the page. */ page(d: P3): P }

export function round(b: Ball, lens: Lens): Seen {
  const { at, k, far } = lens.see(b.at), r = b.size * lens.unit * k, L = b.lean * RAD;
  const turn = (d: P3) => lens.facing(d), page = ([x, y]: P3): P => [at[0] + x * r, at[1] - y * r];
  const place = (lon: number, lat: number) => { const a = (lon + b.spin) * RAD, h = lat * RAD, x = Math.cos(h) * Math.cos(a), y = Math.cos(h) * Math.sin(a), z = Math.sin(h); return turn([x * Math.cos(L) + z * Math.sin(L), y, z * Math.cos(L) - x * Math.sin(L)]); };
  return { at, r, far, turn, place, page };
}

/** The way over a ball from each place to the next, in small steps: the shortest one, or level, which keeps to what a flat map would draw. */
export function over(places: P[], level: boolean, closed = false): P[] {
  const all = closed ? [...places, places[0]] : places, out: P[] = [];
  for (let k = 0; k < all.length - 1; k++) {
    const [[a, b], [c, d]] = [all[k], all[k + 1]], u = unit(a, b), w = unit(c, d), angle = Math.acos(Math.max(-1, Math.min(1, u[0] * w[0] + u[1] * w[1] + u[2] * w[2]))), n = Math.max(1, Math.ceil(Math.max(angle / RAD, level ? Math.abs(c - a) * Math.cos(Math.min(Math.abs(b), Math.abs(d)) * RAD) : 0) / 4));
    for (let i = 0; i < n; i++) { const t = i / n; if (level || angle < 1e-6 || Math.PI - angle < 1e-6) { out.push([a + (c - a) * t, b + (d - b) * t]); continue; } const p = Math.sin((1 - t) * angle) / Math.sin(angle), q = Math.sin(t * angle) / Math.sin(angle), v = u.map((x, j) => x * p + w[j] * q); out.push([Math.atan2(v[1], v[0]) / RAD, Math.asin(Math.max(-1, Math.min(1, v[2]))) / RAD]); }
  }
  if (!closed) out.push(all.at(-1)!); return out;
}
const unit = (lon: number, lat: number): P3 => [Math.cos(lat * RAD) * Math.cos(lon * RAD), Math.cos(lat * RAD) * Math.sin(lon * RAD), Math.sin(lat * RAD)];
/** The places that are as far from one place all round it: a round patch. */
export function patch([lon, lat]: P, wide: number): P[] {
  const c = unit(lon, lat), e: P3 = [-Math.sin(lon * RAD), Math.cos(lon * RAD), 0], n: P3 = [c[1] * e[2] - c[2] * e[1], c[2] * e[0] - c[0] * e[2], c[0] * e[1] - c[1] * e[0]], a = wide * RAD;
  return Array.from({ length: 48 }, (_, k) => { const t = k * Math.PI / 24, v = c.map((x, j) => x * Math.cos(a) + (e[j] * Math.cos(t) + n[j] * Math.sin(t)) * Math.sin(a)); return [Math.atan2(v[1], v[0]) / RAD, Math.asin(Math.max(-1, Math.min(1, v[2]))) / RAD]; });
}

const rimmed = ([x, y, z]: P3): P3 => { if (z <= 0) return [x, y, z]; const d = Math.hypot(x, y) || 1; return [x / d, y / d, 0]; };
/** Where a line between two places goes over the edge of what is seen. */
const crossing = (a: P3, b: P3): P3 => { const t = a[2] / (a[2] - b[2]), p = [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t], d = Math.hypot(...p) || 1; return [p[0] / d, p[1] / d, 0]; };
/** The seen part of a closed shape, with the edge of the ball where the shape goes on behind it. Nothing if all of it is behind. It is for shapes that reach less than a quarter round the ball from their middle. */
export function front(shape: P3[], seen: Seen): P[] {
  if (!shape.some(d => d[2] < 0)) return [];
  return shape.flatMap((d, k) => { const next = shape[(k + 1) % shape.length]; return (d[2] < 0) === (next[2] < 0) ? [rimmed(d)] : [rimmed(d), crossing(d, next)]; }).map(seen.page);
}
/** The seen pieces of a line. */
export function pieces(line: P3[], seen: Seen): P[][] {
  const out: P[][] = []; let now: P[] = [];
  line.forEach((d, k) => { const was = line[k - 1]; if (was && (was[2] < 0) !== (d[2] < 0)) { const c = seen.page(crossing(was, d)); if (d[2] < 0) now = [c]; else { now.push(c); out.push(now); now = []; } } if (d[2] < 0) now.push(seen.page(d)); });
  if (now.length > 1) out.push(now); return out;
}
/** The dark half of a ball, for light that comes from a direction: what is seen of it. */
export function night(from: P3, seen: Seen): P[] {
  const s = seen.turn(from), flat = Math.hypot(s[0], s[1]), limb = (a: number): P => seen.page([Math.cos(a), Math.sin(a), 0]);
  if (flat < 1e-6) return s[2] < 0 ? [] : Array.from({ length: 64 }, (_, k) => limb(k * Math.PI / 32));
  // From one end of the edge of the night, round the rim that is dark, and back over the front.
  const a = Math.atan2(s[1], s[0]), t: P3 = [Math.cos(a + Math.PI / 2), Math.sin(a + Math.PI / 2), 0], m: P3 = [s[1] * t[2] - s[2] * t[1], s[2] * t[0] - s[0] * t[2], s[0] * t[1] - s[1] * t[0]], way = m[2] < 0 ? 1 : -1, d = Math.hypot(...m) || 1;
  return [...Array.from({ length: 33 }, (_, k) => limb(a + Math.PI / 2 + k * Math.PI / 32)), ...Array.from({ length: 31 }, (_, k): P => { const q = (k + 1) * Math.PI / 32; return seen.page([-t[0] * Math.cos(q) + way * m[0] / d * Math.sin(q), -t[1] * Math.cos(q) + way * m[1] / d * Math.sin(q), 0]); })];
}
