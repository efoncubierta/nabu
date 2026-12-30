import { type P, clamp, esc, f1, v } from './draw.ts';
import type { Place } from './style.ts';

/** A photo or a screenshot that a deck shows. It is kept once, and any slide can name it. */
export interface Picture {
  /** The name of a file beside the deck. The command reads it, makes it smaller and writes it out in data, w and h. */
  file?: string;
  /** The picture itself, written out: data:image/jpeg;base64, and then its data. Also png and webp. Never an address, because a deck is whole by itself. */
  data?: string;
  /** Its size in dots. The longest side has 2,000 at most. */ w?: number; h?: number;
  /** What it shows, for whoever can't see it. */ alt: string;
  /** Whose it is and under which licence, which is written beside it. */ by?: string;
  /** True if it is the author's, and nobody has to be named. */ own?: boolean;
}
/** What a picture is shown in: the window of a program, a phone, or nothing. */
export type Frame = 'none' | 'window' | 'phone';
export const FRAMES: Frame[] = ['none', 'window', 'phone'];
/** All of the pictures of a deck together, in letters. A deck goes to the server in one request. */
export const HEAVIEST = 6_000_000, WIDEST = 2000;
const WHOLE = /^data:image\/(?:jpeg|png|webp);base64,[A-Za-z0-9+/]+={0,2}$/;

/** What is wrong with the pictures of a deck, in words. fits is true if it can be shown all the same. */
export function amiss(book: Record<string, Picture>): { message: string; fits: boolean }[] {
  const out: { message: string; fits: boolean }[] = [], say = (message: string, fits = false) => out.push({ message, fits });
  for (const [id, p] of Object.entries(book)) {
    if (!p.data) { say(p.file ? `the picture ${id} is still a file, ${p.file}: the command reads it from the folder of the deck, and nothing else does` : `the picture ${id} has no file`); continue; }
    if (!WHOLE.test(p.data)) say(`the picture ${id} has to be written out as JPEG, PNG or WebP, in data:. An address is not enough, and SVG can hold a program`);
    if (!(p.w! > 0 && p.h! > 0 && Number.isInteger(p.w) && Number.isInteger(p.h))) say(`the picture ${id} needs its size in dots, w and h`);
    else if (Math.max(p.w!, p.h!) > WIDEST) say(`the picture ${id} is ${p.w} by ${p.h} dots, and ${WIDEST} are the most on a side`);
    if (!p.alt?.trim()) say(`the picture ${id} needs alt: what it shows, for whoever can't see it`, true);
    if (!p.by?.trim() && !p.own) say(`the picture ${id} doesn't say whose it is: write by, with its licence, or own if it is yours`, true);
  }
  const all = Object.entries(book).map(([id, p]) => [id, p.data?.length ?? 0] as const), sum = all.reduce((n, [, x]) => n + x, 0);
  if (sum > HEAVIEST) say(`its pictures are too heavy together: ${sum} letters, and ${HEAVIEST} are the most. The heaviest are ${all.sort((a, b) => b[1] - a[1]).slice(0, 3).map(([id, n]) => `${id} (${n})`).join(', ')}`);
  return out;
}

const mix = (a: number, b: number, k: number) => a + (b - a) * k, blend = (a: Place, b: Place, k: number): Place => ({ x: mix(a.x, b.x, k), y: mix(a.y, b.y, k), w: mix(a.w, b.w, k), h: mix(a.h, b.h, k) });
/** The largest place inside another with the proportions of a picture. */
export const inside = (all: Place, w: number, h: number): Place => { const k = Math.min(all.w / w, all.h / h); return { x: all.x + (all.w - w * k) / 2, y: all.y + (all.h - h * k) / 2, w: w * k, h: h * k }; };
/** What is seen of a picture that fills a place: the middle of it, and how much is lost. */
export const cover = (all: Place, w: number, h: number): { seen: Place; lost: number } => { const k = Math.min(w / all.w, h / all.h), W = all.w * k, H = all.h * k; return { seen: { x: (w - W) / 2, y: (h - H) / 2, w: W, h: H }, lost: 1 - W * H / (w * h) }; };
const view = (at: Place, seen: Place, body: string) => `<svg x="${f1(at.x)}" y="${f1(at.y)}" width="${f1(at.w)}" height="${f1(at.h)}" viewBox="${f1(seen.x)} ${f1(seen.y)} ${f1(seen.w)} ${f1(seen.h)}" preserveAspectRatio="none">${body}</svg>`;
const image = (p: Picture) => `<image x="0" y="0" width="${p.w}" height="${p.h}" href="${esc(p.data!)}"/>`;
export const placed = (p: Picture, at: Place, seen: Place = { x: 0, y: 0, w: p.w!, h: p.h! }) => view(at, seen, image(p));

/** The whole picture and then each mark: how near it comes, what stays light, and how dark the rest is. */
function near(p: Picture, marks: P4[], n: number): { seen: Place; light: Place; dark: number } {
  const all: Place = { x: 0, y: 0, w: p.w!, h: p.h! }; if (n < 0) return { seen: all, light: all, dark: 0 };
  const [x, y, w, h] = marks[n]!, light = { x: x * p.w!, y: y * p.h!, w: w * p.w!, h: h * p.h! };
  // Never nearer than twice its size: whoever looks has to know where they are.
  const k = Math.max(.5, Math.min(1, Math.max(w, h) * 1.5)), W = p.w! * k, H = p.h! * k;
  return { seen: { x: clamp((light.x + light.w / 2 - W / 2) / (p.w! - W || 1)) * (p.w! - W), y: clamp((light.y + light.h / 2 - H / 2) / (p.h! - H || 1)) * (p.h! - H), w: W, h: H }, light, dark: .55 };
}
export type P4 = [x: number, y: number, w: number, h: number];

/** A picture with some of it pointed at. come says how far each mark has come, from 0 to 1. */
export function pointed(p: Picture, at: Place, marks: P4[], come: number[]): string {
  let now = near(p, marks, -1); come.forEach((k, n) => { if (k > 0) { const to = near(p, marks, n); now = { seen: blend(now.seen, to.seen, k), light: blend(now.light, to.light, k), dark: mix(now.dark, to.dark, k) }; } });
  const { seen, light: l, dark } = now, thick = seen.w / at.w; if (!dark) return placed(p, at, seen);
  const box = (b: Place) => `M${f1(b.x)} ${f1(b.y)}h${f1(b.w)}v${f1(b.h)}h${f1(-b.w)}z`;
  return view(at, seen, image(p) + `<path d="${box({ x: 0, y: 0, w: p.w!, h: p.h! })}${box(l)}" fill="#000" fill-rule="evenodd" opacity="${Math.round(dark * 100) / 100}"/><path d="${box(l)}" fill="none" stroke="#fff" stroke-width="${f1(4 * thick)}" opacity="${Math.round(dark / .55 * 100) / 100}"/>`);
}

/** The room that a frame takes around a picture: above, and on the other sides. */
export const rim = (frame: Frame): [top: number, side: number] => frame === 'window' ? [36, 2] : frame === 'phone' ? [16, 16] : [0, 0];
export function framed(frame: Frame, { x, y, w, h }: Place): { under: string; over: string } {
  if (frame === 'window') { const top = y - 36, r = 10, body = `M${f1(x)} ${f1(y + h)}V${f1(top + r)}Q${f1(x)} ${f1(top)} ${f1(x + r)} ${f1(top)}H${f1(x + w - r)}Q${f1(x + w)} ${f1(top)} ${f1(x + w)} ${f1(top + r)}V${f1(y + h)}z`; return { under: `<path d="${body}" fill="${v('raised')}"/>` + [0, 1, 2].map(i => `<circle cx="${f1(x + 20 + i * 20)}" cy="${f1(y - 18)}" r="6" fill="${v('line')}"/>`).join(''), over: `<path d="${body}" fill="none" stroke="${v('outline')}" stroke-width="2"/>` }; }
  // Its border is thick enough to hide the corners of what it holds.
  if (frame === 'phone') return { under: '', over: `<rect x="${f1(x - 7)}" y="${f1(y - 7)}" width="${f1(w + 14)}" height="${f1(h + 14)}" rx="32" fill="none" stroke="#14181d" stroke-width="16"/><rect x="${f1(x - 15)}" y="${f1(y - 15)}" width="${f1(w + 30)}" height="${f1(h + 30)}" rx="40" fill="none" stroke="${v('muted')}" stroke-width="1.5"/>` };
  return { under: '', over: '' };
}

/** How much of the colour of the page lies over a picture where there are words. With this, words in ink can be read on a white picture and on a black one, in both themes. */
export const WASH = .84;
/** A picture behind words: all of the slide, with the colour of the page over it, which thins out where there are no words. */
export function behind(p: Picture, tall: boolean): string {
  const all: Place = tall ? { x: 0, y: 0, w: 720, h: 960 } : { x: 0, y: 0, w: 1280, h: 720 }, id = `nabu-wash-${tall ? 'tall' : 'wide'}`, solid = tall ? .62 : .64;
  return placed(p, all, cover(all, p.w!, p.h!).seen) + `<defs><linearGradient id="${id}"${tall ? ' x2="0" y2="1"' : ''}><stop offset="${solid}" stop-color="${v('bg')}" stop-opacity="${WASH}"/><stop offset="${solid + .09}" stop-color="${v('bg')}" stop-opacity="${WASH - .16}"/><stop offset="${solid + .25}" stop-color="${v('bg')}" stop-opacity="0.2"/><stop offset="1" stop-color="${v('bg')}" stop-opacity="0.08"/></linearGradient></defs><rect width="${all.w}" height="${all.h}" fill="url(#${id})"/>`;
}
/** Where words over a picture end, so that they never leave the part that is made quiet for them. */
export const QUIET = { wide: 780, tall: 560 };
/** The colour of the page under a line of small words that lies on a picture. */
export const chip = (at: P, w: number, size: number) => `<rect x="${f1(at[0] - 10)}" y="${f1(at[1] - size - 4)}" width="${f1(w + 20)}" height="${f1(size + 14)}" rx="4" fill="${v('bg')}" opacity="0.9"/>`;
