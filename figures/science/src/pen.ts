import { type Piece, type Tools, sum } from 'nabu/engine/figures/figure.ts';
import type { Num } from 'nabu/engine/maths.ts';

/** What the figures of this set draw with, and how they write a number. */

export type Spot = [Num, Num];
type More = { when?: Num; name?: string; about?: string; tone?: 'light' | 'dark'; dashed?: boolean };
/** One number or sum inside another. */
export const inside = (n: Num): string => { const s = sum(n); return typeof s === 'string' ? `(${s})` : String(s); };
/** A sum with others in it, each in brackets of its own: q`${a} * ${b}`. */
export const q = (text: TemplateStringsArray, ...of: Num[]): Num => sum(text.reduce((all, part, i) => `${all}${inside(of[i - 1])}${part}`));
/** Calls a function that define made. */
export const call = (name: string, ...of: Num[]): string => `${name}(${of.map(n => sum(n)).join(', ')})`;
export const range = (n: number): number[] => Array.from({ length: n }, (_, i) => i + 1);
/** Turning things on and off: 1 if a is b, and less than 0 if not. Both are whole. */
export const same = (a: Num, b: Num): Num => q`1 - 2 * abs(${a} - ${b})`;
/** There if all of them are. */
export const both = (...of: (Num | undefined)[]): Num | undefined => { const all = of.filter(n => n !== undefined); return all.length > 1 ? sum(`min(${all.map(n => sum(n)).join(', ')})`) : all[0]; };

export function pen({ role }: Pick<Tools, 'role'>) {
  /** One dark, narrow line. */
  const line = (id: string, from: Spot, to: Spot, more: More = {}): Piece => ({ id, kind: 'line', role, thin: true, mute: true, from, to, ...more });
  return {
    line,
    /** A line with colour. It can be chosen if it has a name. */
    ray: (id: string, from: Spot, to: Spot, colour: string, more: More = {}): Piece => ({ id, kind: 'line', role: colour, mute: !more.name, from, to, ...more }),
    arrow: (id: string, from: Spot, to: Spot, colour: string, more: More = {}): Piece => ({ id, kind: 'vector', role: colour, mute: !more.name, from, to, ...more }),
    /** A line through several places. */
    along: (id: string, places: Spot[], more: More = {}): Piece[] => places.slice(1).map((p, i) => line(`${id}${i + 1}`, places[i], p, more)),
    ring: (id: string, [x, y]: Spot, r: Num, more: More = {}): Piece => ({ id, kind: 'path', role, thin: true, mute: true, at: [q`${x} + ${r} * cos(t)`, q`${y} + ${r} * sin(t)`], to: '2 * pi', ...more }),
    /** The inside of a circle. */
    disc: (id: string, [x, y]: Spot, r: Num, colour: string, more: More & { paint?: Num; dark?: boolean; from?: Num } = {}): Piece => { const high = `sqrt(max(0, ${inside(r)} ^ 2 - (x - ${inside(x)}) ^ 2))`; return { id, kind: 'area', role: colour, mute: !more.name, y: `${inside(y)} + ${high}`, base: `${inside(y)} - ${high}`, from: q`${x} - ${r}`, to: q`${x} + ${r}`, ...more }; },
    /** The inside of a box, and its edges. */
    box: (id: string, [x, y]: Spot, w: Num, h: Num, colour: string, more: More & { paint?: Num; dark?: boolean } = {}): Piece[] => {
      const [a, b, c, d] = [q`${x} - ${w} / 2`, q`${x} + ${w} / 2`, q`${y} - ${h} / 2`, q`${y} + ${h} / 2`], when = more.when === undefined ? {} : { when: more.when };
      return [{ id: `${id}.inside`, kind: 'area', role: colour, mute: !more.name, y: d, base: c, from: a, to: b, ...more }, line(`${id}.low`, [a, c], [b, c], when), line(`${id}.right`, [b, c], [b, d], when), line(`${id}.high`, [b, d], [a, d], when), line(`${id}.left`, [a, d], [a, c], when)];
    },
    /** A number with as few digits as it needs, and digits at the most: 20 and 27.7, as the words say it. It is there once for each, and one of them shows. */
    number: (id: string, at: Spot, size: number, value: Num, digits: number, unit: string, more: More = {}): Piece[] => {
      const all = q`round(${value} * ${10 ** digits})`, rest = (k: number) => q`${all} / ${10 ** k} - floor(${all} / ${10 ** k})`;
      return Array.from({ length: digits + 1 }, (_, d): Piece => { const fine = d < digits ? q`.001 - ${rest(digits - d)}` : undefined, short = d ? q`${rest(digits - d + 1)} - .001` : undefined; return { id: `${id}.digits${d}`, kind: 'equation', at, size, is: { value, digits: d, unit }, mute: true, ...more, when: both(more.when, fine, short) }; });
    },
    words: (id: string, at: Spot, size: number, is: Extract<Piece, { kind: 'equation' }>['is'], more: More = {}): Piece => ({ id, kind: 'equation', at, size, is, mute: true, ...more }),
  };
}

/** A text in lines of at most this many letters, where a word allows it. */
export function wrap(text: string, most: number): string[] { const out: string[] = []; for (const w of text.split(' ')) { const last = out.at(-1); if (last !== undefined && last.length + 1 + w.length <= most) out[out.length - 1] = `${last} ${w}`; else out.push(w); } return out; }
/** A number in a sentence, without zeros that say nothing. */
export const said = (n: number, digits: number, lang: string): string => { const s = String(Math.round(n * 10 ** digits) / 10 ** digits || 0).replace('-', '−'); return lang === 'en' ? s : s.replace('.', ','); };
/** Puts words in their places: {n}, {m}. */
export const put = (text: string, of: Record<string, string | number>): string => text.replace(/\{(\w+)\}/g, (_, k) => String(of[k]));
export const quiet = (hushed: Set<string>, ...names: string[]): boolean => names.some(n => hushed.has(n));
