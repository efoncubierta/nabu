import { type P, clamp, ease, mixed } from './draw.ts';
import type { Letters } from './style.ts';

/** What the checkers look at. */
export type Box = { what: string; owner: string; /** An edge only has to stay in the frame. */ kind: 'text' | 'solid' | 'head' | 'path' | 'edge'; points: P[]; /** An arrow with no room to be drawn. */ short?: boolean; /** It is filled, so what was drawn before it can't be seen inside. */ hides?: boolean };
/** A number that changes at set moments. */
export type Key = { t: number; dur: number; to: number };
export type Track = { start: number; keys: Key[] };
export const track = (k: Track, t: number): number => { let x = k.start; for (const q of k.keys) if (t > q.t) x = mixed(x, q.to, ease((t - q.t) / q.dur)); return x; };

/** The frame, wide or tall, and the size of the words in it. */
export const size = (tall: boolean) => tall ? { W: 720, H: 960, name: 34, label: 28, say: 33, sayGap: 44, sayY: 72, sayX: 40, m: 36 } : { W: 1280, H: 720, name: 26, label: 21, say: 40, sayGap: 50, sayY: 84, sayX: 64, m: 48 };
export const wide = (text: string, px: number, face: Letters): number => (face.widths ? [...text].reduce((w, c) => w + (face.widths![c] ?? face.width), 0) : text.length * face.width) * px;
/** How many letters like these fit in some room. */
export const letters = (text: string, px: number, face: Letters, room: number): number => Math.floor(text.length * room / (wide(text, px, face) || 1));
/** A caption as it was written, if every line fits. Otherwise its words are put into lines again, `most` at the most. */
export function caption(say: string[], px: number, face: Letters, room: number, most: number): string[] {
  if (say.every(l => wide(l, px, face) <= room)) return say;
  const out = ['']; for (const w of say.join(' ').split(/\s+/)) { const longer = `${out.at(-1)} ${w}`.trim(); if (wide(longer, px, face) <= room || !out.at(-1)) out[out.length - 1] = longer; else out.push(w); }
  return out.length <= most && out.every(l => wide(l, px, face) <= room) ? out : say;
}
export const inside = (p: P, poly: P[]): boolean => { let sign = 0; for (let i = 0; i < poly.length; i++) { const a = poly[i], b = poly[(i + 1) % poly.length], c = (b[0] - a[0]) * (p[1] - a[1]) - (b[1] - a[1]) * (p[0] - a[0]); if (Math.abs(c) < 1e-6) continue; if (sign && Math.sign(c) !== sign) return false; sign = Math.sign(c); } return true; };
/** Points spread over a box of text. */
export const spread = (b: Box): P[] => { const [a, , c] = b.points, out: P[] = []; for (let i = 0; i <= 12; i++) for (let j = 0; j <= 3; j++) out.push([mixed(a[0], c[0], i / 12), mixed(a[1], c[1], j / 3)]); return out; };
/** How faded something is: dim goes from 0 to 1. */
export const faded = (on: number, dim: number) => { const o = clamp(on) * (1 - .72 * dim); return (g: string) => o > .995 ? g : `<g opacity="${Math.round(o * 100) / 100}">${g}</g>`; };
