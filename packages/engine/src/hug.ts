import { type Box, size } from './boxes.ts';
import type { Bit } from './change.ts';
import { type P, f1 } from './draw.ts';
import type { Handle } from './player.ts';
import type { Place } from './style.ts';

/** How a drawing is put in a frame that hugs it: how much larger it gets, where it goes, and how high the frame is. */
export interface Hug { k: number; dx: number; dy: number; H: number }
/** The most that a drawing grows, and less for a picture without a caption, which has something else beside it. The largest that its words get by growing, the room left round it, and the room below the caption. */
const MOST = 1.8, STILL = 1.5, BELOW = 38, WORDS = { tall: 60, wide: 56 }, SIDE = { tall: 20, wide: 32 };

/** Two corners of everything that was drawn, and how high the largest words are. */
export interface Reach { x0: number; y0: number; x1: number; y1: number; words: number }
export const nothing = (): Reach => ({ x0: Infinity, y0: Infinity, x1: -Infinity, y1: -Infinity, words: 0 });
/** Adds what is there at a moment. */
export function add(all: Reach, boxes: Box[]): Reach {
  for (const b of boxes) { let top = Infinity, end = -Infinity; for (const [x, y] of b.points) { all.x0 = Math.min(all.x0, x); all.x1 = Math.max(all.x1, x); top = Math.min(top, y); end = Math.max(end, y); } all.y0 = Math.min(all.y0, top); all.y1 = Math.max(all.y1, end); if (b.kind === 'text') all.words = Math.max(all.words, end - top); }
  return all;
}

/** Whether it reaches all the sides of a frame, so that whatever else it does changes nothing. */
export const filled = (all: Reach, tall: boolean): boolean => { const { W, H, m, sayY } = size(tall), side = SIDE[tall ? 'tall' : 'wide']; return all.x0 <= side && all.x1 >= W - side && all.y0 <= sayY + 24 && all.y1 >= H - m; };

/**
 * The frame that hugs a drawing. all is what it takes in all of its steps, so the frame is the same in each one and nothing jumps. says is where the longest caption ends, or nothing for a picture without one.
 * It never makes a drawing smaller or moves it down, and what reaches both sides on purpose, such as a photo, keeps its size and its place across.
 */
export function hug(all: Reach, tall: boolean, says?: number): Hug {
  const { W, H, m } = size(tall), side = tall ? SIDE.tall : SIDE.wide, w = all.x1 - all.x0, h = all.y1 - all.y0; if (!(w >= 0) || !(h >= 0)) return { k: 1, dx: 0, dy: 0, H };
  const full = all.x0 <= 4 && all.x1 >= W - 4; if (full && all.y1 >= H - 4 && says !== undefined) return { k: 1, dx: 0, dy: 0, H };
  const top = says === undefined ? side : Math.min(all.y0, says + BELOW), room = H - top - side, k = full ? 1 : Math.max(1, Math.min((W - 2 * side) / w, room / h, says === undefined ? STILL : MOST, all.words ? WORDS[tall ? 'tall' : 'wide'] / all.words : MOST));
  // One that is as wide as its frame already is only moved up.
  return { k, dx: full || w > W - 2 * side ? 0 : W / 2 - (all.x0 + all.x1) / 2 * k, dy: top - all.y0 * k, H: Math.min(says === undefined ? Infinity : H, Math.ceil((top + h * k + Math.max(side, says === undefined ? 0 : m / 2)) / 2) * 2) };
}
/** The same in a frame as high as any other, with the drawing in the middle of the room that was left over. */
export const asSlide = (h: Hug, tall: boolean): Hug => { const { H } = size(tall); return { ...h, dy: h.dy + (H - h.H) / 2, H }; };
/** Something of the drawing, in its place in the frame. */
export const put = (b: Bit, { k, dx, dy }: Hug): Bit => !b.art || k === 1 && !dx && !dy ? b : { ...b, art: `<g transform="translate(${f1(dx)} ${f1(dy)})${k === 1 ? '' : ` scale(${Math.round(k * 1e4) / 1e4})`}">${b.art}</g>`, ...(b.place ? { place: { x: b.place.x * k + dx, y: b.place.y * k + dy, w: b.place.w * k, h: b.place.h * k } as Place } : {}) };
/** A handle in the same place as what it holds. */
export const held = (h: Handle, { k, dx, dy }: Hug): Handle => { const to = ([x, y]: P): P => [x * k + dx, y * k + dy]; return { at: to(h.at), where: n => to(h.where(n)) }; };
