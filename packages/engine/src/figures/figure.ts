import type { Item } from '../board.ts';
import { type Functions, type Num, type Values, compile, num, signature } from '../maths.ts';
import type { Lang } from '../words.ts';

/**
 * A figure is a small program that turns a few values into items that a board has already, before anything else looks at the board.
 * So it knows nothing of styles, steps or time, and they know nothing of it.
 * There is none here. They come in sets, from outside, and a project asks for the sets it wants: see docs/decisions/0029-sets-of-figures.md.
 */

/** What every figure has in a board, besides its own values. */
export interface FigureBase {
  id: string; kind: 'figure';
  /** Its middle on the page, in pixels. Left out, it finds its own place, wide and tall. */ at?: [x: number, y: number];
  /** How wide it is, in pixels. Left out, as large as fits. */ size?: number;
  /** The colour of what it shows. Left out, the first one of the style. */ role?: string;
  /** What it says to whoever can't see it. 'look', the usual one, is what there is to see. 'value' says what that means too, so not where a page asks for it. */ tells?: 'look' | 'value';
  /** Names of its values that it doesn't tell, such as "each", where a page asks for one of them. Nothing in the picture changes. */ hush?: string[];
  /** True on a figure lets a viewer choose any of its pieces. Their names say which piece it is, and nothing about an answer. */ choosable?: boolean;
}

/** One number that a figure takes. */
export interface Value {
  /** Its name for the figure, such as parts2. */ name: string;
  /** What a person calls it: 'parts', or 'parts of row 2'. */ called: string;
  is: Num; from: number; to: number;
  /** A whole number wherever it stops. 'moves' is for one that flows from one number to the next, and 'builds' for one that decides how many things there are, so it goes in whole steps on the way too. Left out, it can be any number. */ whole?: 'moves' | 'builds';
  /** What to do when it is outside. */ hint?: string;
  /** Why it only goes forward, for what can't happen the other way round, such as 'heat only goes from the warmer to the cooler'. Then no value may take it back by going on by itself. A step and a viewer still can. */ onward?: string;
}

/** A figure in a board, as the engine sees it: values that only the figure itself understands. Each set says which figures it has, and what they take. */
export interface FigureItem extends FigureBase { /** Which figure. It is in a set, which the project has to ask for. */ figure: string; /** Its values, each of them a number or a sum. */ with: Record<string, any> }

type Known = Exclude<Item, { kind: 'figure' }>;
type Loose<A> = A extends unknown ? Omit<A, 'on' | 'name' | 'about'> & { name?: string; about?: string } : never;
/** What the engine knows about an item that came out of a figure, and no document can say. */
export interface Extra {
  /** It is there while this is more than 0. */ when?: Num;
  /** How much of its colour an area, a dot, a part or a line has, from 0 to 1. Without colour it can still be chosen: a dot keeps its edge, and a part or a line is faint. */ paint?: Num;
  /** An area in the colour that its role has for words, which stands out on the pale one: dark on a white page, and bright on a dark one. */ strong?: boolean;
  /** For a piece in three dimensions: the name of the piece of kind space that it is in, or of kind ball that it is on. A space has its place in the units of the figure: at is its left bottom corner. */ in?: string;
  /** Nobody can choose it: a line, or words. */ mute?: boolean;
  /** A dot in a space, without the line that goes down to the floor: a corner of a solid. */ free?: boolean;
  /** It stands on a photo, so it has an edge in the colour of the page. */ over?: boolean;
  /** The id of the figure it is a piece of. */ figure?: string;
}
export type Made = Known & Extra;
/** An item in the units of the figure. Its id is only its own name, such as part3. An equation has its size in those units too. */
export type Piece = Loose<Known> & Extra;

export interface Room { w: number; h: number; given?: boolean }
/** What a figure can use while it draws. */
export interface Tools {
  tall: boolean; role: string; lang: Lang;
  /** The room there is for it, in pixels: less if another figure shares the page. Its letters are never less than 26 high. given is true if the author said how wide it is. Then it is as wide as that whatever its height, and h is only the shape that suits the page. */ room: Room;
  /** How another figure of this kind is written, which is on screen whenever this one is and comes before it. So what both would say, such as a note, can be there once. */ before?: Record<string, any>;
  /** Colours for what has one by nature: light and fire, water and a clear sky. The style says which of its own they are. warm, hot and glow are the one an author gave, if there is one. hot is a red, such as the liquid of a thermometer, and glow what gives light itself, such as the Sun or a lamp. A style that says nothing has one colour for all, so never tell two things apart by these alone. */ warm: string; cool: string; hot: string; glow: string;
  /** The land and the sea of a globe. land is the one an author gave, if there is one. A style that doesn't say has its second colour and its cool one. */ land: string; sea: string;
  /** Another colour than role, for two things that are alike, such as the hands of a clock: the one of those two that role is not. */ second: string;
  /** The author lets viewers choose its pieces. What nobody would choose otherwise, such as each of a hundred marks, is mute without it, so that the keyboard doesn't stop at all of them. */ choosable: boolean;
  /** One of its values, as a sum for its items. */ of(name: string): Num;
  /** The most and the least that one of its values can be, in any step and wherever a slider goes. */ most(name: string): number; least(name: string): number;
  /** Makes a function for its sums, and gives its name. */ define(name: string, takes: string[], body: string): string;
}
export interface Drawing { /** How wide and high it is, in units of its own. */ size: [number, number]; /** From 0, 0 at the bottom left. The one called handle, or row2.handle, is a line whose end a slider can take hold of, and is never seen. Another one that moves with it is handle2, and its name says what it is. */ items: Piece[] }

export interface Figure<W = any> {
  /** It can be as wide as the page, and its room is too. Left out, some of a wide page stays free at the sides. */ full?: boolean;
  /** What is wrong with how it is written, before any number is worked out. */
  wrong(w: W): string[];
  values(w: W): Value[];
  /** What makes no sense about numbers that are fine one by one. */
  odd(now: Values, w: W): string | undefined;
  draw(w: W, tools: Tools): Drawing;
  /** What it says of itself. hushed are the values that a quiet slider keeps to itself, and there says if a piece is on screen, or anything whose name starts with that one, such as row2, value, or mark for any of the marks. So what a step hides is not told, and what is written is. */
  says(now: Values, w: W, o: { /** Which version is on screen, and its room, for a figure that draws less where there is less. */ tall: boolean; room: Room; lang: Lang; value: boolean; hushed: Set<string>; there(name: string): boolean; /** What a part of the style or its kits is called. */ called(part: string): string }): string;
}

/** Some figures that belong together. A set is a folder, figures/<id>, whose src/index.ts gives this as `set`. */
export interface FigureSet { id: string; figures: Record<string, Figure> }

/** A sum, worked out now if it uses no value. It can be written inside another one, so it never has an exponent. */
export const sum = (text: Num): Num => { if (typeof text === 'string' && compile(text).uses.length) return text; const n = Math.round(num(text, {}) * 1e9) / 1e9; return Math.abs(n) < 1e-6 ? 0 : n; };

/** Every value that a sum uses, also through the functions of the board. */
export function uses(n: Num, functions: Functions = {}, seen = new Set<string>()): string[] {
  if (typeof n !== 'string') return [];
  return compile(n).uses.flatMap(u => { if (!u.endsWith('()')) return [u]; if (seen.has(u)) return []; seen.add(u); const f = Object.keys(functions).find(k => k.startsWith(u.slice(0, -1))); if (!f) return []; const { takes } = signature(f); return uses(functions[f], functions, seen).filter(v => !takes.includes(v)); });
}
