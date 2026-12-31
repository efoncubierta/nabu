import { paced } from './filming.ts';
import { type Box, type Track, faded, caption as lines, inside, letters, size, spread, track, wide } from './boxes.ts';
import type { Bit } from './change.ts';
import { type P, T, clamp, dPath, ease, esc, even, f1, mixed, rect, svg, v as v0 } from './draw.ts';
import { type Functions, type Maths, type Num, type Scope, type Values, between, along, compile, lay, num, reserved, roles, scope, signature, spoken, sums, timeOf, written } from './maths.ts';
import { type P3, behind, corners, heightAt, look, patches, slant, survey } from './space.ts';
import { dotsOf, standing } from './over.ts';
import { type Reach, type Hug, add, asSlide, filled, held, hug, nothing as blank, put } from './hug.ts';
import { front, night, over, patch, pieces, round } from './globe.ts';
import { stepsOf } from './dials.ts';
import { type Loop, loopAt, parted, roundOf, stopAt, tremble } from './loops.ts';
import { type FigureItem, type Made, uses } from './figures/figure.ts';
import { type Held, type Plain, type Unfolded, unfold } from './figures/index.ts';
import { art as artOf, goesRound, tip } from './kits.ts';
import type { DialState, Film, RunState, Thing, Viewer } from './player.ts';
import type { FrameOptions } from './scene.ts';
import { type Code, type Finding, said } from './problems.ts';
import type { Motion, Place, Style } from './style.ts';
import { wordsIn } from './words.ts';

/**
 * Boards: maths described as data. Equations, axes, curves, vectors and grids, tied to a few
 * named values. A step changes a value, and everything that uses it moves.
 */

/** Across and down, in pixels. */
type At = [x: number, y: number];
type Shown = {
  id: string; /** What it is called, for a viewer who chooses it. It is also its name for a screen reader, so it must not give an answer away. */ name: string; /** What a viewer reads once they choose it, so it must not give an answer away either. */ about: string;
  /** For a page that asks which of these: true marks what a viewer may choose, with a click, a tap, Enter or Space, and it reports with the same choose event as a part of a scene. Once any item says it, only those items can be chosen. If none does, all of them can. */ choosable?: boolean;
};
type Drawn = { /** The id of the axes, the space or the photo it is drawn on. */ on: string; role: string; label?: Maths; /** Moves the label from its place beside the end, in pixels. */ nudge?: At };

/** Two sums on axes, three in a space. */
export type Spot = [Num, Num] | [Num, Num, Num];

export interface Axes extends Shown { kind: 'axes'; /** Top left corner and size, in pixels. */ at: At; size: At; x: [from: number, to: number]; y: [from: number, to: number]; /** Distance between numbers. 0 for none. */ ticks?: At; /** Distance between fine lines across the chart, behind everything: [0, 5] draws one at each 5 of the y axis. 0 for none. */ rules?: At; labels?: [x: string, y: string] }
/** A box of space, seen by a camera. turn, tilt and lens can use the values, so a step or a slider can move the camera. */
export interface Space extends Shown {
  kind: 'space'; at: At; size: At;
  /** Across, deep and up. A unit has the same length in all three. */
  x: [from: number, to: number]; y: [from: number, to: number]; z: [from: number, to: number];
  /** Degrees round the space. 0 looks along y, so y can't be seen. */ turn?: Num;
  /** Degrees above the floor. */ tilt?: Num;
  /** 0 is flat, 0.1 a calm lens. Not much more, or it bends. */ lens?: Num;
  /** Distance between the lines on the floor. */ tick?: number;
  /** Only the floor, without the box around it. */ open?: boolean;
  /** What across, deep and up are called. They keep to the edges nearest the viewer. One letter looks as it does in an equation. */ labels?: [x: string, y: string, z: string];
}
export interface Curve extends Shown, Drawn { kind: 'curve'; /** A sum of x and the values. */ y: Num; from?: Num; to?: Num }
export interface Vector extends Shown, Drawn { kind: 'vector'; from?: Spot; to: Spot; /** The id of a grid that carries it along. */ by?: string }
export interface Dot extends Shown, Drawn { kind: 'dot'; at: Spot; by?: string; /** How wide it is, in units of its axes, for something to count. Left out, a point: as large as the style draws one. Not in a space. */ size?: number }
/** A straight line between two places. */
export interface Line extends Shown, Drawn { kind: 'line'; from: Spot; to: Spot; /** A heavy one, to tell it from another that it meets, such as the hour hand of a clock from the minute hand. */ thick?: boolean; /** One dark, narrow line, without its colour: the side of a shape, or a mark on a scale. */ thin?: boolean; /** Told apart from another line without its colour, on any ground and in both themes: light with a dark edge, or dark with a light edge. A little of its colour stays in it. */ tone?: 'light' | 'dark'; /** In pieces, with gaps. */ dashed?: boolean }
/** The way of a moving point: two or three sums of t and the values. */
export interface Path extends Shown, Drawn { kind: 'path'; at: Spot; from?: Num; to: Num; /** One dark, narrow line, without its colour, such as the edge of a circle. */ thin?: boolean }
/** Ground over the floor of a space. What is behind a hill is drawn faintly, so it is never lost. */
export interface Surface extends Shown { kind: 'surface'; on: string; role: string; /** Its height: a sum of x, y and the values. */ z: Num; /** How many cells along each side. */ cells?: number }
/** One flat side of a solid in a space, such as a side of a box. Its corners are sums, so sides can fold and turn. What is nearer covers what is behind it. Its label is written in its middle, while nothing covers that and it isn't seen from its edge. */
export interface Face extends Shown, Drawn { kind: 'face'; /** Three or more, in order round the side. */ corners: Spot[]; /** Glass: what is behind it can be seen. */ clear?: boolean; /** A piece of a curved side, such as that of a cylinder: no line is drawn round it. */ smooth?: boolean }
/** A round ball in a space, such as the Earth. What is drawn on it are items of kind mark. */
export interface Ball extends Shown {
  kind: 'ball'; on: string; role: string; /** Its middle. */ at: Spot; /** From its middle to its edge, in units of the space. */ size: Num;
  /** Degrees that its axis leans to the right, along x. Left out, it is upright. */ lean?: Num;
  /** Degrees that it has turned round its axis, towards the east. */ spin?: Num;
  /** The place that light comes from. The other half of the ball is then dark, with what is on it. */ sun?: Spot;
}
/** Something drawn on a ball, by longitude and latitude in degrees: east and north are more than 0. Write one of round, shape, way or at. What is behind isn't drawn. */
export interface Mark extends Shown {
  kind: 'mark'; /** The id of the ball. */ on: string; role: string;
  /** A round patch: its middle, and how many degrees it reaches from there. All that reach as far have the same area. */ round?: [lon: Num, lat: Num, wide: Num];
  /** A shape with colour, such as an island: its corners in order. It reaches less than 90 degrees from its middle: make a larger one of several. */ shape?: [lon: number, lat: number][];
  /** A line from each place to the next, by the shortest way over the ball. */ way?: [lon: Num, lat: Num][];
  /** With way: along the map and not the shortest, so that a circle of latitude is level. */ level?: boolean;
  /** One dark, narrow line, without its colour. With way. */ thin?: boolean;
  /** With way, and as for a line. */ tone?: 'light' | 'dark'; dashed?: boolean;
  /** A point. */ at?: [lon: Num, lat: Num]; /** A larger point, with a larger label. With at. */ big?: boolean;
  /** Beside a point, or at the end of a way. */ label?: Maths; nudge?: At;
}
/** The arc between two directions, in radians from the x axis. */
export interface Arc extends Shown, Drawn { kind: 'arc'; from: Num; to: Num; radius: number }
/** One bar for each name, at 1, 2, 3 along the x axis. */
export interface Bars extends Shown { kind: 'bars'; on: string; role: string; /** Written under the bars. */ names: string[]; /** A sum of i, the number of the bar, and the values. */ y: Num; /** Writes each bar's number on it. */ digits?: number; unit?: string; /** What to write, if it isn't y itself: the same number in other units. */ write?: Num }
/** The ground between a curve and a base, which is zero unless it says otherwise. The label goes in the middle. */
export interface Area extends Shown, Drawn { kind: 'area'; y: Num; base?: Num; from?: Num; to?: Num; /** Dark, whatever its colour, such as a shadow. */ dark?: boolean }
/** A grid that a matrix can bend. Its columns are where the two unit arrows land. */
export interface Grid extends Shown { kind: 'grid'; on: string; matrix?: [[Num, Num], [Num, Num]] }
export interface Equation extends Shown {
  kind: 'equation';
  /** The axes it stands on, so that it can follow a value, or a photo. Left out, it is on the page. */ on?: string;
  /** On the page, two numbers in pixels: its middle, on the baseline. On axes, two sums in their units: its middle, across and up. */ at: [Num, Num];
  /** How large its letters are, in pixels, on axes too. */ size?: number; is: Maths;
}
/** A photograph, or any picture made of dots, below everything else on the board. Words, arrows, lines, circles and dots can stand on it, with its id as their `on`: from 0 to 1 across, and up in the same units, so up to 0.75 for a photo of 4 by 3. They get an edge in the colour of the page, so that they are seen on any picture. */
export interface Photo extends Shown {
  kind: 'photo'; /** Top left corner and size, in pixels. Give it the proportions of the picture, or some of it is cut off. */ at: At; size: At;
  /** Which part of the picture is shown, if not all of it: from the left, from the bottom, how wide and how high, in the units of what stands on it, so a whole photo of 4 by 3 is [0, 0, 1, 0.75]. Its place then has the proportions of that part. What stands on it keeps its place on the picture. The tall version can show another part. */ crop?: Crop;
  /** The picture itself, written out: data:image/jpeg;base64, and then its data. Also png and webp. Never an address, because a file of Nabu is whole by itself. Some 700 dots across are enough, and 600,000 letters are the most. */ source: string;
  /** Whose it is, as its licence asks, such as 'Photo: NASA'. It is written below the picture. */ credit: string;
}
/** A part of a kit or of the style. */
export interface PartItem extends Shown {
  kind: 'part'; /** Which part. */ part: string;
  /** The axes it stands on. Left out, it is on the page. */ on?: string;
  /** Its middle: on axes two sums in their units, and on the page two numbers in pixels. */ at: [Num, Num];
  /** How wide the room of a part is, from side to side: in units of the x axis, or in pixels on the page. Not every part fills it. */ size: number;
  /** What each value that the part takes is: a sum of the values of the board, such as { "angle": "m * 6" }. */ with?: Record<string, Num>;
  /** Another colour, in place of the part's own. Only for a part of a kit. */ role?: string;
}
export type Item = FigureItem | PartItem | Photo | Axes | Space | Line | Path | Surface | Face | Ball | Mark | Curve | Vector | Dot | Arc | Bars | Area | Grid | Equation;

export interface BoardStep {
  name?: string; say?: string[]; show?: string[]; hide?: string[]; highlight?: string[];
  /** New values, or sums that work them out from the old ones. Everything that uses them moves. */
  set?: Record<string, Num>;
  /** New equations, by id. Terms with the same id move to their new place. */
  write?: Record<string, Maths>;
  /** How what this step shows or hides does it. Leave it out for most: lines are drawn, bars grow and equations fade, because of what they are. With draw and grow, what lies on axes still comes along its own way. */
  motion?: Motion;
  hold?: number;
}
/** A value that viewers can move with a slider, or turn on and off with a switch. Pictures and video never show it. */
export interface Dial {
  /** What the slider is called. */ name: string;
  /** The item it belongs to. The slider works while that is on screen. */ with: string;
  /** A switch has two states, 0 for off and 1 for on, and is operated by a tap, Space or Enter. Leave out from, to, step, digits, unit, as, quiet and drag, and say what is true in both states. With grab it is on that item too, and a tap there turns it over. A slider is the default. */ kind?: 'switch';
  /** Where the slider starts and ends, and how much it moves at a time. A switch has none. */ from?: number; to?: number; step?: number;
  digits?: number; unit?: string; role?: string;
  /** 'time' is for a value that counts minutes from midnight. It is written and said as a time of day: 445 is 7:25. Leave out digits and unit. */ as?: 'time';
  /** True keeps the number to itself, for a page that asks for a place, such as 'put the point at 37'. It is not written beside the slider, and a screen reader says how many steps from the start it is, such as 'Step 7 of 20'. The turn event still has it. Write it nowhere else on the board. */ quiet?: true;
  /** Dragging sideways on the picture moves it too. 'round' starts again after the end, for a full turn. */ drag?: true | 'round';
  /**
   * The id of what the viewer can take hold of and move: a dot on axes, the tip of a line or a vector on axes, or the end of what turns in a part. It goes to the step of the slider that puts it nearest to the pointer, and the arrows, Home and End move it too.
   * Give the slider a full turn of the value and `drag: 'round'` for a hand that turns.
   */
  grab?: string;
  /** Takes the place of the step's caption once it moves, so it has to be true everywhere on the slider. */
  say: string[];
}
export interface Board {
  id: string;
  /** What it shows, for whoever can't see it. A board needs it, unless it has a figure, which says itself. Beside a figure, write only what that can't know. */ alt?: string;
  view?: string; background?: string;
  values?: Values;
  /** Functions of its own, such as 'loss(x)': '(x - 2) ^ 2'. */
  functions?: Functions;
  /** Values a viewer can move, by name. */
  dials?: Record<string, Dial>;
  /** Values that go on by themselves, by name, such as the hour of a day that goes round. A picture shows the value of its step, and a viewer can stop them. */
  runs?: Record<string, Loop>;
  /** Drawn in this order. */
  items: Item[];
  steps: BoardStep[];
  /**
   * Where axes, spaces, photos, equations, figures and the parts on the page go in the portrait version. Only a figure finds its own place there.
   * What stands on axes keeps its place on them, unless it says another here, with `on`.
   */
  tall?: Record<string, Upright>;
}
/** From the left, from the bottom, how wide and how high. */
export type Crop = [left: number, bottom: number, width: number, height: number];
/** The place of something in the portrait version. What is left out is as in the wide one. */
export interface Upright {
  /** For what stands on axes: the same axes again. Then the rest is in their units, and can use the values. Without it, what stands on axes keeps its place on them. */ on?: string;
  /** In pixels, or with `on` two sums in the units of the axes. */ at?: [Num, Num]; size?: At | number;
  /** For a photo: which part of it is shown when tall. [0, 0, 1, …] is all of its width. */ crop?: Crop;
  /** Where a line or a vector on axes starts and ends, or where an area does. */ from?: [Num, Num] | Num; to?: [Num, Num] | Num;
  /** The other edges of an area on axes. */ y?: Num; base?: Num;
  /** Moves its label there, instead of the nudge of the wide version. */ nudge?: At;
}

type Plan = { /** When each step has settled. */ still: number[]; end: number; beats: { from: number; rest: number; name?: string; say: string[] }[]; on: Record<string, Track>; dim: Record<string, Track>; values: Record<string, Track>; writes: { id: string; t: number; to: Maths }[]; motions: { id: string; t: number; motion?: Motion }[] };
/** From side to side in the room of a part. */
const ROOM = 148;
/** How much is left of something behind a hill. */
const GHOST = .3, /** How much of a part or a line can be seen while it has no colour. Less, and nobody could count them on a dark page. */ FAINT = .5;
/** A picture that is written out. Nothing else gets in, so a file can't make a page ask anybody for anything. */
const PHOTO = /^data:image\/(?:jpeg|png|webp);base64,[A-Za-z0-9+/]+={0,2}$/, HEAVY = 600000;
/** What comes along its own way, for each motion that lets it. Everything else is brought in whole by the style. */
const LINES = ['axes', 'curve', 'line', 'path', 'arc', 'vector', 'area'], ALONG: Record<Motion, string[]> = { draw: LINES, grow: [...LINES, 'bars', 'surface'], fade: [], slide: [] };
const ORDER = { photo: -1, axes: 0, space: 0, line: 2.5, path: 2.5, surface: 1.6, face: 4, ball: 4, mark: 4, grid: 1, area: 1.5, bars: 2, curve: 2, arc: 2, vector: 3, part: 3.5, dot: 4, equation: 5 };

/** words are what the player says, for what is said in the picture. */
export function board(style: Style, words: { step: string } = wordsIn(style.lang)) {
  const M = style.motion, B = style.board, { say: SAY, label: LABEL, maths: MATHS } = style.letters, everyRole = new Set([...Object.values(style.parts).map(p => p[1]), ...style.roles ?? []]);
  /** A part that is data, if it is one. */
  const dataOf = (id: string) => style.data && Object.hasOwn(style.data, id) ? style.data[id] : undefined;
  const viewOf = (s: Plain) => style.views[s.view ?? Object.keys(style.views)[0]];

  /** Boards with their figures as items, wide and tall. Everything below draws and checks those. */
  /** What of its place each kind can have again when tall. The rest of a board is the same in both. */
  const AGAIN: Partial<Record<Item['kind'], (keyof Upright)[]>> = { part: ['at', 'size'], dot: ['at', 'size'], equation: ['at'], line: ['from', 'to'], vector: ['from', 'to'], area: ['from', 'to', 'y', 'base'] };
  const upright = (tall: boolean, u: Unfolded): Unfolded => {
    if (!tall) return u; let some = false; const on = new Set(u.board.items.filter(i => i.kind === 'axes').map(i => i.id));
    const items = u.board.items.map(i => { const own = u.board.tall[i.id], again = own && 'on' in i && own.on === i.on && on.has(i.on!) ? (AGAIN[i.kind] ?? []).filter(k => own[k] !== undefined) : []; if (!again.length) return i; some = true; return { ...i, ...Object.fromEntries(again.map(k => [k, own[k]])) } as typeof i; });
    return some ? { ...u, board: { ...u.board, items } } : u;
  };
  const opened = new WeakMap<Board, [Unfolded?, Unfolded?]>(), speaking = new WeakSet<Plain>();
  const open = (s: Board, tall = false): Unfolded => { const both = opened.get(s) ?? []; opened.set(s, both); const u = both[+tall] ??= upright(tall, unfold(standing(s, tall), { tall, role: Object.values(style.parts)[0][1], roles: Object.values(style.parts).map(p => p[1]), nature: style.nature, lang: style.lang, parts: style.parts, figures: style.figures, elsewhere: style.elsewhere })); if (u.told.length || u.wrong.length) speaking.add(u.board); return u; };
  const made = (s: Board, tall = false): Plain => { const u = open(s, tall); if (u.wrong.length) throw new Error(`Scene ${s.id}: ${mistakes(s).join('; ')}`); return u.board; };
  /** What can't be drawn. The figures say what is wrong with them, and the rest is checked without them. */
  const mistakes = (s: Board): string[] => { const u = open(s), wide = validate(u.board), t = u.board.tall && Object.values(u.board.tall).some(x => x.on !== undefined || x.crop !== undefined) ? validate(open(s, true).board) : []; return [...wide, ...t.filter(x => !wide.includes(x)).map(x => `in the tall version ${x}`), ...u.wrong]; };
  /** What is said to whoever can't see it, at a moment, about the wide version or the tall one: what the author wrote, and then every figure on screen. */
  const heardOf = (s: Board, st: State, tall = false): string => { const all = open(s, tall).told.filter(f => st.on[f.with] > 0).map(f => f.says(st.raw, st.on)), own = s.alt?.trim() ?? ''; return !all.length ? s.alt ?? '' : [...(own ? [/[.!?…]$/.test(own) ? own : `${own}.`] : []), ...all].join(' '); };

  function validate(s: Plain): string[] {
    const out: string[] = [], ids = new Map(s.items.map(i => [i.id, i])), values = new Set(Object.keys(s.values ?? {})), made = new Map<string, number>();
    const sum = (n: Num | undefined, who: string, more: string[] = []) => { if (typeof n !== 'string') return; try { for (const u of compile(n).uses) if (u.endsWith('()') ? !made.has(u) : !values.has(u) && !more.includes(u)) out.push(`${who} uses ${u}, which ${u.endsWith('()') ? 'is not defined' : 'has no value'}`); } catch (e) { out.push(`${who}: ${(e as Error).message}`); } };
    const maths = (m: Maths | undefined, who: string) => { if (m === undefined) return; sums(m).forEach(n => sum(n, who)); for (const r of roles(m)) if (!everyRole.has(r)) out.push(`${who} has an unknown role ${r}`); };
    for (const [f, body] of Object.entries(s.functions ?? {})) try {
      const { name, takes } = signature(f); if (values.has(name) || made.has(`${name}()`) || [name, ...takes].some(reserved)) out.push(`the function ${f} uses a name that is taken`);
      sum(body, `the function ${f}`, takes); made.set(`${name}()`, takes.length);
    } catch (e) { out.push((e as Error).message); }
    if (!s.alt && !speaking.has(s)) out.push('no alt text');
    if (ids.size < s.items.length) out.push('two things have the same id');
    if (!viewOf(s)) return [...out, `there is no view called ${s.view}`];
    if (s.background && s.background !== 'plain' && !viewOf(s).backgrounds.includes(s.background)) out.push(`there is no background called ${s.background}`);
    for (const i of s.items) {
      if (!i.name || !i.about) out.push(`${i.id} needs a name and an about`);
      if (i.kind === 'part') {
        const part = dataOf(i.part), takes = Object.keys(part?.takes ?? {}), given = Object.keys(i.with ?? {});
        if (!Object.hasOwn(style.parts, i.part)) out.push(`${i.id} is a ${i.part}, and there is no part called that`);
        else if (!B.part) out.push(`${i.id} can't be drawn: this style puts no parts on a board`);
        for (const n of given) if (!takes.includes(n)) out.push(`${i.id} gives ${n} to ${i.part}, which takes ${takes.join(' and ') || 'no values'}`);
        const missing = takes.filter(n => !given.includes(n)); if (missing.length) out.push(`${i.id} doesn't say what ${missing.join(' and ')} is, which ${i.part} takes: "with": { "${missing[0]}": … }`);
        if (!(i.size > 0)) out.push(`${i.id} has no size`);
        for (const n of [...i.at, ...Object.values(i.with ?? {})]) sum(n, i.id);
        if (i.on === undefined) { if (i.at.some(n => typeof n === 'string')) out.push(`${i.id} is on the page, so its place is two numbers. Put it on axes to move it with a value`); if (!s.tall[i.id]) out.push(`${i.id} has no place in the tall version`); }
        if (i.role && !part) out.push(`${i.id} can't have another colour: ${i.part} is a drawing of the style`);
      }
      if ('on' in i && i.on !== undefined) {
        const under = ids.get(i.on)?.kind, deep = under === 'space';
        if (i.kind === 'mark') { if (under !== 'ball') out.push(`${i.id} is on ${i.on}, which is not a ball`); }
        else if (under === 'ball') out.push(`${i.id} can't be on a ball: only marks can`);
        else if (deep ? !['dot', 'line', 'vector', 'path', 'surface', 'face', 'ball'].includes(i.kind) : under !== 'axes') out.push(deep ? `${i.id} can't be in a space: only dots, lines, vectors, paths, surfaces, faces and balls can` : `${i.id} is on ${i.on}, which is not a set of axes`);
        if (!deep && (i.kind === 'surface' || i.kind === 'face' || i.kind === 'ball')) out.push(`${i.id} needs a space`);
        for (const p of i.kind === 'ball' ? [i.at, i.sun] : i.kind === 'dot' || i.kind === 'path' ? [i.at] : i.kind === 'line' || i.kind === 'vector' ? [i.from, i.to] : i.kind === 'face' ? i.corners : []) if (p && p.length !== (deep ? 3 : 2)) out.push(`${i.id} needs ${deep ? 'three numbers in a space' : 'two numbers on axes'}`);
        if (deep && 'by' in i && i.by) out.push(`${i.id} can't be carried by a grid in a space`);
      }
      if (i.kind === 'space') { sum(i.turn, i.id); sum(i.tilt, i.id); sum(i.lens, i.id); for (const r of [i.x, i.y, i.z]) if (!(r[0] < r[1])) out.push(`${i.id} has a side with no length`); if (i.labels && (i.labels.length !== 3 || i.labels.some(l => !l))) out.push(`${i.id} needs three labels`); }
      if ('by' in i && i.by && ids.get(i.by)?.kind !== 'grid') out.push(`${i.id} is carried by ${i.by}, which is not a grid`);
      if ('role' in i && i.role !== undefined && !everyRole.has(i.role)) out.push(`${i.id} has an unknown role ${i.role}`);
      if ('label' in i) maths(i.label, i.id);
      if (i.kind === 'axes') i.rules?.forEach((step, k) => { const [a, b] = k ? i.y : i.x; if (step < 0 || step && (b - a) / step > 40) out.push(`${i.id} has too many fine lines ${k ? 'up its y axis' : 'along its x axis'}. Put more distance between them`); });
      if ('thin' in i && i.thin && 'thick' in i && i.thick) out.push(`${i.id} can't be thin and thick`);
      if ('thin' in i && i.thin && 'tone' in i && i.tone) out.push(`${i.id} can't be thin and have a tone: a thin line is always dark`);
      if (i.kind === 'curve') { sum(i.y, i.id, ['x']); sum(i.from, i.id); sum(i.to, i.id); }
      if (i.kind === 'bars') { sum(i.y, i.id, ['i']); sum(i.write, i.id, ['i']); if (!i.names.length) out.push(`${i.id} has no bars`); }
      if (i.kind === 'area') { sum(i.y, i.id, ['x']); sum(i.base, i.id, ['x']); sum(i.from, i.id); sum(i.to, i.id); }
      if (i.kind === 'vector' || i.kind === 'line') [...(i.from ?? []), ...i.to].forEach(n => sum(n, i.id));
      if (i.kind === 'surface') { sum(i.z, i.id, ['x', 'y']); if (i.cells !== undefined && !(i.cells >= 4 && i.cells <= 60)) out.push(`${i.id} needs from 4 to 60 cells`); }
      if (i.kind === 'face') { i.corners.flat().forEach(n => sum(n, i.id)); if (i.corners.length < 3) out.push(`${i.id} needs three corners or more`); if (!style.board.face) out.push(`${i.id} can't be drawn: this style has no faces`); }
      if (i.kind === 'ball') { for (const n of [...i.at, ...i.sun ?? [], i.size, i.lean, i.spin]) sum(n, i.id); if (typeof i.size === 'number' && !(i.size > 0)) out.push(`${i.id} has no size`); if (!B.globe) out.push(`${i.id} can't be drawn: this style has no balls`); }
      if (i.kind === 'mark') {
        for (const n of [...i.round ?? [], ...i.way?.flat() ?? [], ...i.at ?? []]) sum(n, i.id);
        if ([i.round, i.shape, i.way, i.at].filter(x => x !== undefined).length !== 1) out.push(`${i.id} needs one of round, shape, way or at`);
        if (i.shape && i.shape.length < 3) out.push(`${i.id} needs three corners or more`); if (i.way && i.way.length < 2) out.push(`${i.id} needs two places or more`);
        if (!i.way && (i.level || i.thin || i.tone || i.dashed)) out.push(`${i.id} has level, thin, tone or dashed, which are for a way`); if (!i.at && i.big) out.push(`${i.id} is big, which is for a point`);
        if (i.label !== undefined && !i.at && !i.way) out.push(`${i.id} has a label, which is for a point or a way`);
      }
      if (i.kind === 'path') { i.at.forEach(n => sum(n, i.id, ['t'])); sum(i.from, i.id); sum(i.to, i.id); }
      if (i.kind === 'dot') { i.at.forEach(n => sum(n, i.id)); if (i.size !== undefined && !(i.size > 0 && ids.get(i.on)?.kind === 'axes')) out.push(`${i.id} has a size, which has to be more than 0, and on axes`); }
      if (i.kind === 'arc') { sum(i.from, i.id); sum(i.to, i.id); }
      if (i.kind === 'grid') i.matrix?.flat().forEach(n => sum(n, i.id));
      if (i.kind === 'equation') { maths(i.is, i.id); for (const n of i.at) sum(n, i.id); if (i.on === undefined && i.at.some(n => typeof n === 'string')) out.push(`${i.id} is on the page, so its place is two numbers. Put it on axes to move it with a value`); }
      if (i.kind === 'photo') {
        if (i.source.length > HEAVY) out.push(`${i.id} is too heavy: it has ${i.source.length} letters, and ${HEAVY} are the most. Make the picture smaller`); else if (!PHOTO.test(i.source)) out.push(`${i.id} needs its picture written out, as data:image/jpeg;base64, or png or webp, and not an address`);
        if (!i.credit.trim()) out.push(`${i.id} doesn't say whose picture it is`);
        const t = (s.tall[i.id]?.size ?? i.size) as At; if (![...i.size, ...[t].flat()].every(n => n > 0) || !Array.isArray(t)) out.push(`${i.id} has no size`); else if (!i.crop && !s.tall[i.id]?.crop && Math.abs(i.size[0] / i.size[1] / (t[0] / t[1]) - 1) > .02) out.push(`${i.id} has other proportions in the tall version, so one of them cuts it. Say with crop which piece of it each one shows`);
        if (i.crop) { const [l, b, w, h] = i.crop, dots = dotsOf(i.source); if (!dots) out.push(`${i.id} shows a part of its picture, and the picture doesn't say how many dots it has`); else if (i.crop.length !== 4 || !(l >= 0 && b >= 0 && w > 0 && h > 0 && l + w <= 1.001 && b + h <= dots[1] / dots[0] + .001)) out.push(`${i.id} shows a part that is not in its picture, which goes from 0 to 1 across and from 0 to ${Math.round(dots[1] / dots[0] * 1000) / 1000} up`); }
      }
      if ((i.kind === 'axes' || i.kind === 'space' || i.kind === 'photo' || i.kind === 'equation' && i.on === undefined) && !s.tall[i.id]) out.push(`${i.id} has no place in the tall version`);
    }
    for (const [id, own] of Object.entries(s.tall ?? {})) if (own.on !== undefined) { const i = ids.get(id), was = i && 'on' in i ? i.on : undefined; if (was !== own.on || ids.get(own.on)?.kind !== 'axes') out.push(`${id} says on ${own.on} when tall, and has to stand on the same axes in both versions`); }
    for (const [v, d] of Object.entries(s.dials ?? {})) {
      const who = `the slider for ${v}`;
      if (!values.has(v)) out.push(`${who} moves nothing: ${v} has no value`);
      if (!ids.has(d.with)) out.push(`${who} goes with ${d.with}, which is not an item; "with" is the id of what has to be on screen for the slider to work`);
      if (!d.name) out.push(`${who} needs a name`);
      if (d.kind !== undefined && d.kind !== 'switch') out.push(`${who} is a ${d.kind}, and there are only sliders and switches`);
      if (d.kind === 'switch') { if ([d.from, d.to, d.step, d.digits, d.unit, d.as, d.quiet, d.drag].some(x => x !== undefined)) out.push(`${who} is a switch, so it has no range, digits, unit, as, quiet or drag`); }
      else if (!(d.from! < d.to! && d.step! > 0 && d.step! <= d.to! - d.from!)) out.push(`${who} has nowhere to go`);
      if (d.as !== undefined && (d.as !== 'time' || d.digits !== undefined || d.unit !== undefined)) out.push(`${who} can be written "as": "time", and then it has no digits and no unit`);
      if (d.role && !everyRole.has(d.role)) out.push(`${who} has an unknown role ${d.role}`);
      if (d.grab !== undefined) { const g = ids.get(d.grab); if (!g) out.push(`${who} takes hold of ${d.grab}, which is not an item`); else if (g.kind === 'part') { const p = dataOf(g.part); if (!p || !tip(p)) out.push(`${who} can't take hold of ${d.grab}, because no value turns anything in ${g.part}`); } else if (!['dot', 'line', 'vector'].includes(g.kind) || ids.get((g as Dot).on)?.kind !== 'axes') out.push(`${who} can only take hold of a dot, a line or a vector on axes, or of a part that turns`); else if ('by' in g && g.by) out.push(`${who} can't take hold of ${d.grab}, which a grid carries along`); }
      if (!d.say?.length || d.say.length > 2) out.push(`${who} needs a caption of one or two lines`);
    }
    for (const [v, r] of Object.entries(s.runs ?? {})) {
      const who = `the movement of ${v}`, d = s.dials?.[v];
      if (!values.has(v)) { out.push(`${who} moves nothing: ${v} has no value`); continue; }
      if (!(r.from < r.to && r.seconds > 0)) out.push(`${who} has nowhere to go: it needs "from" less than "to", and "seconds" more than 0`);
      if (r.wait !== undefined && !(r.wait >= 0)) out.push(`${who} can't wait for less than 0 seconds`);
      if (r.step !== undefined && !(r.step > 0 && r.step <= r.to - r.from)) out.push(`${who} has a step that doesn't fit between ${r.from} and ${r.to}`);
      if (r.back && r.jump) out.push(`${who} goes there and back, so it never jumps. Leave out one of them`);
      if (d?.kind === 'switch') out.push(`${who} can't turn a switch over`); else if (d && (r.from < d.from! || r.to > d.to!)) out.push(`${who} goes from ${r.from} to ${r.to}, and its slider only from ${d.from} to ${d.to}`);
      for (const n of r.steps ?? []) if (!s.steps[n - 1]) out.push(`${who} goes on in step ${n}, which does not exist`);
      if (r.say && (!r.say.length || r.say.length > 2)) out.push(`${who} needs a caption of one or two lines, or none`);
    }
    s.steps.forEach((q, n) => {
      const who = `step ${n + 1}`;
      if (q.name && s.steps.findIndex(x => x.name === q.name) < n) out.push(`two steps are called ${q.name}`);
      for (const id of [...(q.show ?? []), ...(q.hide ?? []), ...(q.highlight ?? [])]) if (!ids.has(id)) out.push(`${who} mentions ${id}, which does not exist`);
      for (const [v, n] of Object.entries(q.set ?? {})) { if (!values.has(v)) out.push(`${who} sets ${v}, which has no value`); sum(n, who); }
      for (const [id, m] of Object.entries(q.write ?? {})) { if (ids.get(id)?.kind !== 'equation') out.push(`${who} writes ${id}, which is not an equation`); maths(m, `${who}, ${id}`); }
      if ((q.say ?? []).length > 2) out.push(`${who} has more than two caption lines`);
    });
    return out;
  }

  const plans = new WeakMap<Plain, Plan>();
  /** Within a step: things leave, then arrive one by one, then change. */
  function plan(s: Plain): Plan {
    const old = plans.get(s); if (old) return old;
    const wrong = validate(s); if (wrong.length) throw new Error(`Scene ${s.id}: ${wrong.join('; ')}`);
    const p: Plan = { still: [], end: 0, beats: [], on: {}, dim: {}, values: {}, writes: [], motions: [] }, first = new Map<string, 'show' | 'hide'>();
    for (const q of s.steps) { for (const id of q.show ?? []) if (!first.has(id)) first.set(id, 'show'); for (const id of q.hide ?? []) if (!first.has(id)) first.set(id, 'hide'); }
    const vis: Record<string, boolean> = {}, never = new Set(s.steps[0]?.hide); // What the first step hides was never there: nobody is to see it go.
    for (const { id } of s.items) { vis[id] = first.get(id) !== 'show' && !never.has(id); p.on[id] = { start: vis[id] ? 1 : 0, keys: [] }; p.dim[id] = { start: 0, keys: [] }; }
    const now = { ...s.values }; for (const [k, n] of Object.entries(now)) p.values[k] = { start: n, keys: [] };
    let t = 0, dimmed = new Set<string>();
    s.steps.forEach((q, i) => {
      const from = t; let at = from + (i ? .2 : .3);
      const gone = (q.hide ?? []).filter(id => vis[id]), fresh = (q.show ?? []).filter(id => !vis[id]);
      const fall = q.motion === 'draw' ? M.grow : M.fall, how = (id: string) => p.motions.push({ id, t: at, motion: q.motion });
      for (const id of gone) { vis[id] = false; how(id); p.on[id].keys.push({ t: at, dur: fall, to: 0 }); } if (gone.length) at += fall;
      const long = (id: string) => { const { kind } = s.items.find(x => x.id === id)!; return ['curve', 'grid', 'bars', 'area', 'surface', 'path'].includes(kind) && (!q.motion || ALONG[q.motion].includes(kind)) ? M.change : M.grow; };
      // What a figure is made of comes together, and everything else one after the other.
      const figure = (id: string | undefined) => id === undefined ? undefined : s.items.find(x => x.id === id)?.figure; let wait = 0;
      fresh.forEach((id, k) => { vis[id] = true; how(id); p.on[id].keys.push({ t: at, dur: long(id), to: 1 }); wait = Math.max(wait, long(id) * .8); if (figure(id) === undefined || figure(id) !== figure(fresh[k + 1])) { at += wait; wait = 0; } });
      const old = scope(s.functions, now), set = Object.entries(q.set ?? {}).map(([k, n]) => [k, num(n, old)] as const).filter(([k, n]) => now[k] !== n), write = Object.entries(q.write ?? {});
      const slow = set.length ? paced(q, at - from, M.change) : M.change; // equations take what they always do
      for (const [k, n] of set) { now[k] = n; p.values[k].keys.push({ t: at, dur: slow, to: n }); }
      for (const [id, to] of write) p.writes.push({ id, t: at, to });
      if (set.length || write.length) at += slow;
      const focus = new Set(q.highlight ?? []), back = new Set(focus.size ? s.items.map(x => x.id).filter(id => !focus.has(id)) : []);
      for (const { id } of s.items) if (back.has(id) !== dimmed.has(id)) p.dim[id].keys.push({ t: from + .2, dur: M.grow, to: back.has(id) ? 1 : 0 });
      dimmed = back;
      p.still.push(at); t = from + Math.max(q.hold ?? M.beat, at - from + 1.5);
      p.beats.push({ from, rest: t - .05, name: q.name, say: q.say ?? [] });
    });
    p.end = t; plans.set(s, p); return p;
  }

  type State = { raw: Values; on: Record<string, number>; dim: Record<string, number>; v: Scope; eq: Record<string, { a: Maths; b: Maths; k: number }>; motion: Record<string, Motion | undefined> };
  function stateAt(s: Plain, t: number, moved: Record<string, number> = {}, gone: Record<string, number> = {}): State {
    const p = plan(s), all = (r: Record<string, Track>) => Object.fromEntries(Object.entries(r).map(([k, x]) => [k, track(x, t)])), raw = { ...all(p.values), ...gone, ...within(s, moved) }, st: State = { raw, on: all(p.on), dim: all(p.dim), v: scope(s.functions, raw), eq: {}, motion: {} };
    for (const m of p.motions) if (t > m.t) st.motion[m.id] = m.motion;
    for (const i of s.items) if (i.kind === 'equation') st.eq[i.id] = { a: i.is, b: i.is, k: 1 };
    for (const w of p.writes) if (t > w.t) st.eq[w.id] = { a: st.eq[w.id].b, b: w.to, k: ease((t - w.t) / M.change) };
    return st;
  }

  /** The values that each thing uses, in every equation it is ever written as. */
  const used = new WeakMap<Plain, Map<string, Set<string>>>();
  const usedBy = (s: Plain) => {
    const old = used.get(s); if (old) return old;
    const plain = new Set(['id', 'kind', 'name', 'about', 'labels', 'names', 'source', 'credit', 'part', 'figure', 'role', 'on', 'by', 'unit']), walk = (x: unknown): string[] => typeof x === 'string' ? uses(x, s.functions) : Array.isArray(x) ? x.flatMap(walk) : x && typeof x === 'object' ? Object.values(x).flatMap(walk) : [];
    const maths = (m: Maths | undefined) => m === undefined ? [] : sums(m).flatMap(n => uses(n, s.functions));
    const all = new Map(s.items.map(i => [i.id, new Set([...Object.entries(i).flatMap(([k, x]) => plain.has(k) ? [] : k === 'label' || k === 'is' ? maths(x as Maths) : walk(x)), ...s.steps.flatMap(q => maths(q.write?.[i.id]))])]));
    used.set(s, all); return all;
  };
  /** Whether a value goes on by itself in a step, counting from 0: where the author says, and only if something shows it. */
  const goesOn = (s: Plain, v: string, n: number): boolean => {
    const all = going.get(s) ?? {}, key = `${n} ${v}`; going.set(s, all);
    return all[key] ??= (() => { const r = s.runs?.[v], { on } = stateAt(s, plan(s).beats[n].rest); return !!r && (!r.steps || r.steps.includes(n + 1)) && s.items.some(i => on[i.id] > 0 && usedBy(s).get(i.id)!.has(v)); })();
  };
  const going = new WeakMap<Plain, Record<string, boolean>>();
  const beatOf = (s: Plain, t: number) => { const { beats } = plan(s); let n = 0; beats.forEach((b, k) => { if (t >= b.from) n = k; }); return n; };
  /** The stretches of a film in which a value goes on by itself: from when a step has settled, for as long as no step sets it or stops it. */
  const stretches = (s: Plain, v: string): { from: number; to: number; began: number }[] => {
    const p = plan(s), out: { from: number; to: number; began: number }[] = []; let open = false;
    p.beats.forEach((b, n) => {
      if (open && p.values[v].keys.some(k => k.t >= b.from && k.t <= b.rest)) { out.at(-1)!.to = b.from; open = false; }
      const goes = goesOn(s, v, n); if (goes && !open) out.push({ from: p.still[n], to: Infinity, began: track(p.values[v], b.rest) }); if (!goes && open) out.at(-1)!.to = b.from; open = goes;
    });
    return out;
  };
  /** The values that go on by themselves, where they are after that. None in a picture. */
  function gone(s: Plain, t: number, viewer?: Viewer): Record<string, number> {
    const { ran } = viewer ?? {}; if (!s.runs || ran === undefined) return {};
    return Object.fromEntries(Object.entries(s.runs).flatMap(([v, r]): [string, number][] => {
      const own = track(plan(s).values[v], t);
      if (ran !== 'film') return goesOn(s, v, beatOf(s, t)) ? [[v, loopAt(r, viewer!.began?.[v] ?? own, ran)]] : [];
      const last = stretches(s, v).findLast(x => x.from <= t); if (!last) return [];
      // After that it goes from wherever it was to what the next step says.
      return t < last.to ? [[v, loopAt(r, last.began, t - last.from)]] : t < last.to + M.change ? [[v, mixed(loopAt(r, last.began, last.to - last.from), own, ease((t - last.to) / M.change))]] : [];
    }));
  }
  /** What a viewer sees, moved and gone. */
  const seenAt = (s: Plain, t: number, viewer?: Viewer) => stateAt(s, t, viewer?.values, gone(s, t, viewer));
  const runsAt = (s: Plain, t: number, viewer?: Viewer): RunState[] => {
    const { raw } = seenAt(s, t, viewer), n = beatOf(s, t);
    return Object.entries(s.runs ?? {}).map(([value, r]) => ({ value, on: viewer?.ran === 'film' ? stretches(s, value).some(x => x.from <= t && t < x.to) : goesOn(s, value, n), at: raw[value], stop: stopAt(r, r.step ?? s.dials?.[value]?.step, raw[value], r.step ? r.from : s.dials?.[value]?.from), ...(r.say ? { say: r.say } : {}) }));
  };
  /** The caption at a moment: of the last slider that was moved, of what goes on by itself, or of the step. */
  const sayAt = (s: Plain, t: number, viewer?: Viewer): string[] => { const moved = Object.keys(within(s, viewer?.values)), { ran } = viewer ?? {}; return moved.length ? s.dials![moved.at(-1)!].say : (ran === undefined ? undefined : runsAt(s, t, viewer).flatMap(r => { const say = r.on && s.runs![r.value].say; return say ? [say] : []; })[0]) ?? plan(s).beats[beatOf(s, t)].say; };

  /** What a viewer moved, if it can be moved, and no further than it goes. */
  /** How far a dial goes: a switch is 0 or 1. */
  const range = (d: Dial) => d.kind === 'switch' ? { from: 0, to: 1, step: 1 } : { from: d.from!, to: d.to!, step: d.step! };
  /** Where a quiet dial is, in words. */
  const quietly = (d: Dial, at: number) => { const n = stepsOf(range(d), at); return { ...n, text: words.step.replace('{n}', String(n.at)).replace('{all}', String(n.all)) }; };
  /** The number of a dial as it is written beside it. */
  const read = (d: Dial, at: number) => d.as === 'time' ? timeOf(at) : written(at, d.digits ?? 0, d.unit, MATHS.comma);
  const within = (s: Plain, moved: Record<string, number> = {}) => Object.fromEntries(Object.entries(moved).flatMap(([k, n]) => { const d = s.dials?.[k]; if (!d) return []; const { from, to } = range(d); return [[k, d.kind === 'switch' ? +(n >= .5) : Math.max(from, Math.min(to, n))]]; }));
  const spotOf = (s: Plain, i: Axes | Space | Photo | Equation | PartItem, tall: boolean) => ({ at: i.at, size: i.size, ...(tall ? s.tall[i.id] : {}) });
  /** Where an item of axes goes on the page, and the edges of its frame. */
  const frameOf = (s: Plain, i: Axes, tall: boolean) => {
    const { at, size: [w, h] } = spotOf(s, i, tall) as { at: At; size: At }, to = (x: number, y: number): P => [at[0] + (x - i.x[0]) / (i.x[1] - i.x[0]) * w, at[1] + h - (y - i.y[0]) / (i.y[1] - i.y[0]) * h];
    return { i, to, x0: at[0], y0: at[1], x1: at[0] + w, y1: at[1] + h };
  };
  /** Where a part is on the page, how large, and with which values. */
  const partOf = (s: Plain, i: PartItem, v: Scope, tall: boolean) => {
    const on = s.items.find((x): x is Axes => x.id === i.on && x.kind === 'axes'), f = on && frameOf(s, on, tall), { at, size } = on ? i : spotOf(s, i, tall), p = at.map(n => num(n, v)) as P;
    return { at: f ? f.to(p[0], p[1]) : p, s: (size as number) / ROOM * (f ? (f.x1 - f.x0) / (f.i.x[1] - f.i.x[0]) : 1), values: Object.fromEntries(Object.entries(i.with ?? {}).map(([k, n]) => [k, num(n, v)])) };
  };
  /** Where the handle of a slider is, with the values as they are in a state. */
  const handleAt = (s: Plain, v: Scope, tall: boolean, id: string): P | undefined => {
    const i = s.items.find(x => x.id === id);
    if (i?.kind === 'part') { const { at, s: k, values } = partOf(s, i, v, tall), end = tip(dataOf(i.part)!, values); return end && [at[0] + end[0] * k, at[1] + end[1] * k]; }
    const on = i && 'on' in i && s.items.find(x => x.id === i.on);
    if (!on || on.kind !== 'axes' || (i.kind !== 'dot' && i.kind !== 'line' && i.kind !== 'vector')) return;
    const [x, y] = (i.kind === 'dot' ? i.at : i.to).map(n => num(n, v)); return frameOf(s, on, tall).to(x, y);
  };
  /** All that the slider takes hold of. */
  const holds = (d: Held) => d.grab === undefined ? [] : [d.grab, ...d.also ?? []];
  const dials = (s: Plain, t: number, viewer?: Viewer, tall = false): DialState[] => {
    const st = seenAt(s, t, viewer);
    return Object.entries(s.dials ?? {}).map(([value, d]) => {
      const at = num(value, st.v), [handle, ...more] = holds(d).flatMap(id => { const spot = handleAt(s, st.v, tall, id); return spot ? [{ at: spot, where: (to: number) => handleAt(s, scope(s.functions, { ...st.raw, [value]: to }), tall, id)! }] : []; });
      return { value, name: d.name, role: d.role, ...range(d), drag: d.drag, at, text: d.kind === 'switch' || d.quiet ? '' : read(d, at), ...(d.quiet ? { quiet: quietly(d, at).text } : {}), on: st.on[d.with] > 0, ...(d.kind ? { kind: d.kind } : {}), ...(handle ? { handle } : {}), ...(more.length ? { more } : {}) };
    });
  };

  /** The pieces of a line that are inside a frame. */
  function clip(pts: P[], x0: number, y0: number, x1: number, y1: number): P[][] {
    const out: P[][] = []; let run: P[] = [];
    const end = () => { if (run.length > 1) out.push(run); run = []; };
    for (let i = 1; i < pts.length; i++) {
      const [a, b] = [pts[i - 1], pts[i]], d = [b[0] - a[0], b[1] - a[1]]; let lo = 0, hi = 1;
      for (const [p, q] of [[-d[0], a[0] - x0], [d[0], x1 - a[0]], [-d[1], a[1] - y0], [d[1], y1 - a[1]]]) { if (p === 0) { if (!(q >= 0)) hi = -1; } else if (p < 0) lo = Math.max(lo, q / p); else if (p > 0) hi = Math.min(hi, q / p); else hi = -1; }
      if (!(lo < hi)) { end(); continue; }
      const at = (k: number): P => [a[0] + d[0] * k, a[1] + d[1] * k];
      if (lo > 0 || !run.length) { end(); run = [at(lo)]; }
      run.push(at(hi)); if (hi < 1) end();
    }
    end(); return out;
  }
  /** The first part of some lines, by length. */
  const share = (all: P[][], on: number): P[][] => {
    if (on >= 1) return all;
    let left = on * all.reduce((a, l) => a + even(l, 4).L, 0); const out: P[][] = [];
    for (const l of all) { const e = even(l, 2), n = Math.floor(left / (e.L / (e.length - 1))); left -= e.L; if (n >= 2) out.push(e.slice(0, Math.min(e.length, n + 1))); if (left <= 0) break; }
    return out;
  };

  /** A line in pieces. It ends with one, so that both of its ends are seen. */
  const dashes = (all: P[][], long = 26, gap = 20): P[][] => all.flatMap(l => { const e = even(l, 2), step = e.L / (e.length - 1), n = Math.max(1, Math.round((e.L + gap) / (long + gap))), one = (e.L - gap * (n - 1)) / n; return n < 2 || !(step > 0) ? [l] : Array.from({ length: n }, (_, k) => e.slice(Math.round(k * (one + gap) / step), Math.round((k * (one + gap) + one) / step) + 1)).filter(p => p.length > 1); });

  /** What each thing looked like in the last picture while values go on, and with which values. Most of a picture stays as it is from one moment to the next. */
  const grounded = new WeakMap<Made, { mark: string; top: P[]; bottom: P[]; art: string }>(), last = new WeakMap<Made, { key: string; eq: unknown; boxes: Box[]; bit: [number, Bit] }>();
  /** Everything on screen at one moment: the markup, and the boxes the checker looks at. */
  /** What a check draws with: it only asks where things are. */
  const nothing = Object.fromEntries(Object.entries(B).map(([k, x]) => [k, typeof x === 'function' ? () => '' : x])) as unknown as typeof B;
  function place(s: Plain, st: State, tall: boolean, viewer?: Viewer, bare = false) {
    const B = bare ? nothing : style.board;
    const Z = size(tall), boxes: Box[] = [], v = st.v, drawn: [number, Bit][] = [];
    const spot = (i: Axes | Space | Photo | Equation) => spotOf(s, i, tall);
    const frames = new Map(s.items.flatMap(i => i.kind === 'axes' ? [[i.id, frameOf(s, i, tall)] as const] : []));
    const spaces = new Map(s.items.flatMap(i => {
      if (i.kind !== 'space') return [];
      const { at, size: z } = spot(i) as { at: At; size: At }, tilt = num(i.tilt ?? 20, v);
      return [[i.id, { i, tilt, ...look([i.x, i.y, i.z], at, z, { turn: num(i.turn ?? 30, v), tilt, lens: num(i.lens ?? .1, v) }) }] as const];
    }));
    const three = (p: Spot) => p.map(n => num(n, v)) as P3;
    /** The motion of something that is on its way, if the style has to bring it in whole. */
    const whole = (i: Made): Motion | undefined => { const m = st.motion[i.id]; return m && style.arrive && st.on[i.id] < 1 && !ALONG[m].includes(i.kind) ? m : undefined; };
    // Ground comes up out of the floor. If it comes whole, it hides things little by little.
    const grounds = s.items.flatMap(i => { const f = i.kind === 'surface' && st.on[i.id] > 0 && spaces.get(i.on); return f ? [{ id: i.id, on: i.on, there: whole(i) ? st.on[i.id] : 1, ...land(i as Surface, f.i, v, whole(i) ? 1 : st.on[i.id]) }] : []; });
    /** The balls that are there, as they are seen. */
    const balls = new Map(s.items.flatMap(i => { const f = i.kind === 'ball' && spaces.get(i.on); if (!f) return []; const b = i as Ball; return [[b.id, { b, seen: round({ at: three(b.at), size: num(b.size, v), lean: num(b.lean ?? 0, v), spin: num(b.spin ?? 0, v) }, f) }] as const]; }));
    /** The flat sides that are there, with how far away each is. */
    const faces = s.items.flatMap(i => { const f = i.kind === 'face' && st.on[i.id] > 0 && (i.when === undefined || num(i.when, v) > 0) && spaces.get(i.on); if (!f) return []; const all = (i as Face).corners.map(three), seen = all.map(p => f.see(p)); return [{ id: i.id, on: (i as Face).on, clear: !!(i as Face).clear, all, at: seen.map(q => q.at), far: seen.reduce((n, q) => n + q.far, 0) / seen.length }]; });
    const hidden = (on: string, p: P3) => Math.max(0, ...grounds.map(g => g.on === on && behind(g, spaces.get(on)!, p) ? g.there : 0));
    /** How much of a ball is behind a hill, from 0 to 1, so that it fades as it goes. */
    const lost = (on: string, p: P3) => { const { x } = spaces.get(on)!.i, r = (x[1] - x[0]) * .04; return [0, .25, .5, .75, 1].reduce((n, k) => n + hidden(on, [p[0], p[1], p[2] + r * k]), 0) / 5; };
    /** The floor, or the ground if there is some below a point. */
    const under = (on: string, [x, y, z]: P3, floor: number) => Math.max(floor, ...grounds.flatMap(g => { const h = g.on === on ? heightAt(g, x, y) : undefined; return h !== undefined && h <= z + (g.x[1] - g.x[0]) * .02 ? [mixed(floor, Math.min(h, z), g.there)] : []; }));
    /** A line in a space, with the pieces behind a hill drawn faintly. */
    const through = (on: string, pts: P3[], draw: (l: P[]) => string) => {
      const page = pts.map(p => spaces.get(on)!.see(p).at); if (!grounds.some(g => g.on === on)) return draw(page);
      const lost = pts.map(p => hidden(on, p)), runs: [number, P[]][] = []; let from = 0;
      for (let k = 1; k <= pts.length; k++) if (k === pts.length || lost[k] !== lost[from]) { runs.push([lost[from], page.slice(from, Math.min(k + 1, pts.length))]); from = k; }
      return runs.sort((a, b) => b[0] - a[0]).filter(r => r[1].length > 1).map(([l, r]) => faded(l ? mixed(1, GHOST, l) : 1, 0)(draw(r))).join('');
    };
    const bend = (id: string | undefined, [x, y]: P): P => { const g = s.items.find(i => i.id === id) as Grid | undefined; if (!g?.matrix) return [x, y]; const [[a, b], [c, d]] = g.matrix.map(r => r.map(n => num(n, v))); return [a * x + b * y, c * x + d * y]; };
    /** An equation or a label. middle is where on the page its middle, left or right end goes. */
    const write = (id: string, eq: { a: Maths; b: Maths; k: number }, px: number, [x, y]: P, anchor: number, colour: string, halo: boolean) => {
      const a = lay(eq.a, px, v, MATHS), b = eq.a === eq.b ? a : lay(eq.b, px, v, MATHS), w = mixed(a.w, b.w, eq.k), left = x - w * anchor;
      const art = between(a, b, eq.k).map(({ mark: m, on }) => {
        const c = m.role ? `${m.role}-text` : colour, g = 'text' in m ? T(left + m.x, y + m.y, esc(m.text), { f: MATHS.font, s: Math.round(m.px * 100) / 100, w: MATHS.weight, c, halo: halo ? 'bg' : undefined }) : B.stroke(m.path.map(q => [left + m.x + q[0], y + m.y + q[1]]), px, c);
        return on < 1 ? `<g opacity="${Math.round(on * 100) / 100}">${g}</g>` : g;
      }).join('');
      const up = mixed(a.up, b.up, eq.k), down = mixed(a.down, b.down, eq.k), points: P[] = [[left, y - up], [left + w, y - up], [left + w, y + down], [left, y + down]];
      return { art, points };
    };
    const words = (what: string, owner: string, x: number, y: number, text: string, px: number, a: 'start' | 'middle' | 'end') => {
      const w = wide(text, px, LABEL), l = a === 'end' ? x - w : a === 'middle' ? x - w / 2 : x;
      boxes.push({ what, owner, kind: 'text', points: [[l, y - px * .75], [l + w, y - px * .75], [l + w, y + px * .22], [l, y + px * .22]] });
      return T(x, y, esc(text), { f: LABEL.font, s: px, w: LABEL.weight, c: 'muted', a, halo: 'bg' });
    };
    /** The name of a thing, with its numbers if it writes any. */
    const heard = (i: Made) => i.kind === 'equation' ? `${i.name}: ${spoken(st.eq[i.id].b, v, MATHS.comma)}` : i.kind === 'bars' && i.digits !== undefined ? `${i.name}: ${i.names.map((n, k) => `${n} ${written(num(i.write ?? i.y, { ...v, i: k + 1 }), i.digits!, i.unit, MATHS.comma)}`).join(', ')}` : i.name;
    const button = (i: Made, art: string, area: string) => {
      const show = faded(1, st.dim[i.id])(art);
      return viewer && choosable(s, i) ? `<g data-id="${esc(i.id)}" role="button" tabindex="0" aria-pressed="${viewer.chosen === i.id}" aria-label="${esc(heard(i))}">${area}${show}</g>` : show;
    };
    const band = (ls: P[][]) => !viewer ? '' : `<path d="${ls.map(l => dPath(l)).join('')}" fill="none" stroke="none" stroke-width="${tall ? 44 : 32}" pointer-events="stroke"/>`, block = (p: P[]) => !viewer ? '' : `<path d="${dPath(p, null, true)}" fill="none" pointer-events="all"/>`;

    for (const i of s.items) {
      const here = st.on[i.id], motion = whole(i), on = motion ? 1 : here, before = boxes.length; if (here <= 0 || i.when !== undefined && !(num(i.when, v) > 0)) continue;
      // Only what depends on nothing but its own values: in a space things hide each other.
      const same = typeof viewer?.ran === 'number' && !motion && (st.eq[i.id]?.k ?? 1) >= 1 && !('by' in i && i.by) && !('on' in i && i.on !== undefined && !frames.has(i.on)) && i.kind !== 'space';
      const key = same ? JSON.stringify([tall, here, st.dim[i.id], viewer!.chosen === i.id, ...[...usedBy(s).get(i.id)!].map(n => v[n])]) : '', old = same ? last.get(i) : undefined;
      if (old && old.key === key && old.eq === st.eq[i.id]?.b) { boxes.push(...old.boxes); drawn.push(old.bit); continue; }
      const late = clamp(on * 2 - 1), soft = faded(on, 0), px = Z.label * 1.35;
      let art = '', area = '', order = ORDER[i.kind];
      /** What stands on a photo has an edge in the colour of the page, so that it is seen on any picture. */
      const rimmed = (ls: P[][], wide = 11) => i.over ? ls.map(l => `<path d="${dPath(l)}" fill="none" stroke="${v0('bg')}" stroke-width="${wide}" stroke-linecap="round" stroke-linejoin="round" opacity="0.9"/>`).join('') : '';
      const plate = ([a, , c]: P[]) => i.over ? `<rect x="${f1(a[0] - 10)}" y="${f1(a[1] - 5)}" width="${f1(c[0] - a[0] + 20)}" height="${f1(c[1] - a[1] + 10)}" rx="6" fill="${v0('bg')}" opacity="0.92"/>` : '';
      const line = (what: string, ls: P[][]) => { for (const l of ls) boxes.push({ what, owner: i.id, kind: 'path', points: even(l, 6) }); area += band(ls); };
      const name = (d: Pick<Drawn, 'label' | 'nudge' | 'role'>, at: P, dir: P, much = 1) => {
        if (!d.label || late <= 0) return;
        const n = (tall && s.tall[i.id]?.nudge) || d.nudge || [0, 0], anchor = dir[0] > .35 ? 0 : dir[0] < -.35 ? 1 : .5, high = px * much, w = write(i.id, { a: d.label, b: d.label, k: 1 }, high, [at[0] + dir[0] * 20 * much + n[0], at[1] + dir[1] * 20 * much + high * (dir[1] > .35 ? .74 : dir[1] < -.35 ? -.1 : .28) + n[1]], anchor, `${d.role}-text`, true);
        boxes.push({ what: `the label of ${i.id}`, owner: i.id, kind: 'text', points: w.points });
        art += faded(late, 0)(plate(w.points) + w.art); area += block(w.points);
      };
      if (i.kind === 'axes') {
        const { to, x0, y0, x1, y1 } = frames.get(i.id)!, [ox, oy] = to(clamp0(i.x), clamp0(i.y)), run = 22;
        i.rules?.forEach((step, k) => { if (step > 0 && on > .1) for (let n = Math.ceil(i[k ? 'y' : 'x'][0] / step - 1e-9); n * step <= i[k ? 'y' : 'x'][1] + 1e-9; n++) { const at = n * step, a = k ? to(i.x[0], at) : to(at, i.y[0]), b = k ? to(i.x[1], at) : to(at, i.y[1]); art += B.rule([a, [mixed(a[0], b[0], on), mixed(a[1], b[1], on)]], true); } });
        const ends: [P, P][] = [[[x0, oy], [x1 + run, oy]], [[ox, y1], [ox, y0 - run]]];
        for (const [a, b] of ends) { const e: P = [mixed(a[0], b[0], on), mixed(a[1], b[1], on)]; if (on > .1) art += B.axis(a, e); line(`the axes ${i.id}`, [[a, b]]); }
        const [tx, ty] = i.ticks ?? [0, 0], places = (n: number) => Math.max(0, -Math.floor(Math.log10(n) + 1e-9)), low = Z.label, both = ox > x0 + 4; let marks = '';
        const each = (step: number, [a, b]: [number, number], fn: (n: number) => void) => { if (step) for (let k = Math.ceil(a / step - 1e-9); k * step <= b + 1e-9; k++) fn(k * step); };
        each(tx, i.x, n => { const p = to(n, clamp0(i.y)); if (Math.abs(n) < 1e-9 && both) return; marks += B.tick(p, true) + words(`the number ${written(n, places(tx), '', MATHS.comma)} under ${i.id}`, i.id, p[0], p[1] + low + 12, written(n, places(tx), '', MATHS.comma), low, 'middle'); });
        each(ty, i.y, n => { const p = to(clamp0(i.x), n); if (Math.abs(n) < 1e-9) return; marks += B.tick(p, false) + words(`the number ${written(n, places(ty), '', MATHS.comma)} beside ${i.id}`, i.id, p[0] - 14, p[1] + low * .34, written(n, places(ty), '', MATHS.comma), low, 'end'); });
        if (i.labels?.[0]) marks += words(`the name of the x axis`, i.id, x1 + run, oy + (tx ? 2 * low + 22 : low + 14), i.labels[0], low, 'end');
        if (i.labels?.[1]) marks += words(`the name of the y axis`, i.id, ox + 18, y0 - run + low * .6, i.labels[1], low, 'start');
        if (late > 0) art += faded(late, 0)(marks);
      } else if (i.kind === 'photo') {
        const [x, y] = spot(i).at as At, [w, h] = spot(i).size as At, low = Z.label * (tall ? 1 : .8);
        const dots = i.crop && dotsOf(i.source), k = i.crop ? w / i.crop[2] : 0;
        art += soft(i.crop && dots ? `<svg x="${f1(x)}" y="${f1(y)}" width="${f1(w)}" height="${f1(h)}"><image x="${f1(-i.crop[0] * k)}" y="${f1(h - (dots[1] / dots[0] - i.crop[1]) * k)}" width="${f1(k)}" height="${f1(k * dots[1] / dots[0])}" preserveAspectRatio="none" href="${esc(i.source)}"/></svg>` : `<image x="${f1(x)}" y="${f1(y)}" width="${f1(w)}" height="${f1(h)}" preserveAspectRatio="xMidYMid slice" href="${esc(i.source)}"/>`) + faded(late, 0)(words(`the credit of ${i.id}`, i.id, x, y + h + low * 1.15, i.credit, low, 'start'));
        const rim: P[] = [[x, y], [x + w, y], [x + w, y + h], [x, y + h]]; boxes.push({ what: `the picture ${i.id}`, owner: i.id, kind: 'edge', points: rim }); area += block(rim);
      } else if (i.kind === 'part') {
        const { at, s: k, values } = partOf(s, i, v, tall), part = dataOf(i.part), made = part && artOf(part, values), to = ([x, y]: P): P => [at[0] + x * k, at[1] + y * k], half = made ? 0 : viewOf(s).foot(i.part, 0)[0];
        if (made && i.role) for (const q of made.strokes) { if (q.fill === part.role) q.fill = i.role; if (q.on === part.role) q.on = i.role; }
        art += faded(on * (i.paint === undefined ? 1 : mixed(FAINT, 1, clamp(num(i.paint, v)))), 0)(B.part!(i.part, at, k, made));
        const solid = on === 1 && i.paint === undefined, ls = made ? made.strokes.map(q => (q.closed ? [...q.points, q.points[0]] : q.points).map(to)) : [([[-half, -52], [half, -52], [half, 50], [-half, 50], [-half, -52]] as P[]).map(to)];
        ls.forEach((l, n) => { const q = made?.strokes[n]; boxes.push({ what: `the part ${i.id}`, owner: i.id, kind: 'path', points: even(l, 6), ...(solid && q?.closed && q.fill ? { hides: true } : {}) }); });
        if (viewer) area += `<path d="${ls.map(l => dPath(l)).join('')}" fill="none" stroke="none" stroke-width="${tall ? 32 : 24}" pointer-events="all"/>`;
      } else if (i.kind === 'space') {
        const { see, tilt } = spaces.get(i.id)!, low = corners([i.x, i.y, i.z], i.z[0]).map(p => see(p).at), high = corners([i.x, i.y, i.z], i.z[1]).map(p => see(p).at), edges: P[][] = low.flatMap((p, k) => [[p, low[(k + 1) % 4]], [high[k], high[(k + 1) % 4]], [p, high[k]]]);
        if (Math.abs(tilt) > .5) {
          const step = i.tick ?? (i.x[1] - i.x[0]) / 5; art += B.plane(low);
          for (const [[a, b], other] of [[i.x, i.y], [i.y, i.x]]) for (let k = a + step; k < b - 1e-9; k += step) art += B.rule(other.map(o => see(a === i.x[0] && other === i.y ? [k, o, i.z[0]] : [o, k, i.z[0]]).at), false);
        }
        art = soft(art + (i.open ? '' : edges.map(e => B.rule(e, false)).join(''))); boxes.push({ what: `the space ${i.id}`, owner: i.id, kind: 'edge', points: i.open ? low : [...low, ...high] }); area += block(low) + (i.open ? '' : band(edges));
        if (i.labels) {
          const { deep } = spaces.get(i.id)!, low3 = Z.label, call = (what: string, text: string, [x, y]: P, a: 'start' | 'middle' | 'end') => {
            if ([...text].length > 1) return words(`the name of ${what}`, i.id, x, y, text, low3, a);
            const w = write(i.id, { a: text, b: text, k: 1 }, px, [x, y], a === 'start' ? 0 : a === 'end' ? 1 : .5, 'muted', true); boxes.push({ what: `the name of ${what}`, owner: i.id, kind: 'text', points: w.points }); return w.art;
          };
          const middle: P = [(low[0][0] + low[2][0]) / 2, (low[0][1] + low[2][1]) / 2], c = corners([i.x, i.y, i.z], 0); let names = '';
          // Corners 0 and 1 end the edge across, 1 and 2 the edge on its right. The other two are opposite.
          for (const [text, what, near, away] of [[i.labels[0], 'across', [0, 1], [2, 3]], [i.labels[1], 'deep', [1, 2], [3, 0]]] as const) {
            const far = (e: readonly number[]) => (deep(c[e[0]][0], c[e[0]][1]) + deep(c[e[1]][0], c[e[1]][1])) / 2, gap = far(near) - far(away), [p, q] = (gap <= 0 ? near : away).map(k => low[k]);
            // Seen end on, an edge changes sides, so its name fades out and comes back on the other one.
            const there = clamp(Math.abs(gap) / .35); if (there < .02) continue;
            const m: P = [(p[0] + q[0]) / 2, (p[1] + q[1]) / 2], l = Math.hypot(q[0] - p[0], q[1] - p[1]) || 1; let n: P = [-(q[1] - p[1]) / l, (q[0] - p[0]) / l]; if (n[0] * (m[0] - middle[0]) + n[1] * (m[1] - middle[1]) < 0 || (Math.abs(tilt) < .5 && n[1] < 0)) n = [-n[0], -n[1]];
            names += faded(there, 0)(call(what, text, [m[0] + n[0] * low3 * .8, m[1] + n[1] * low3 * .8 + low3 * (.35 + .4 * n[1])], n[0] > .3 ? 'start' : n[0] < -.3 ? 'end' : 'middle'));
          }
          // Up is written over the corner on the left, and away from what stands on the floor. Between two corners it slides from one to the other.
          const left = Math.min(...low.map(p => p[0])), wide1 = Math.max(...low.map(p => p[0])) - left, pull = low.map(p => clamp(1 - (p[0] - left) / wide1 / .08)), all = pull.reduce((a, b) => a + b, 0), top = high.reduce<P>((a, p, k) => [a[0] + p[0] * pull[k] / all, a[1] + p[1] * pull[k] / all], [0, 0]);
          if (i.open) names += pull.map((k, n) => k > .02 ? faded(k, 0)(B.rule([low[n], high[n]], true)) : '').join('');
          names += call('up', i.labels[2], [top[0] + low3 * .3, top[1] - low3 * .6], 'end');
          if (late > 0) art += faded(late, 0)(names);
        }
      } else if ('on' in i && i.on !== undefined && spaces.has(i.on)) {
        const f = spaces.get(i.on)!;
        if (i.kind === 'dot') {
          const p = three(i.at), { at, k, far } = f.see(p), r = 15 * k, floor: P3 = [p[0], p[1], under(i.on, p, f.i.z[0])], foot = f.see(floor).at, w = (f.i.x[1] - f.i.x[0]) * .018; order = 4 - far * .4;
          // From level with the floor, a line down to it would say nothing.
          const ring = Array.from({ length: 17 }, (_, n) => f.see([floor[0] + w * Math.cos(n * Math.PI / 8), floor[1] + w * Math.sin(n * Math.PI / 8), floor[2]]).at);
          art += faded(on * clamp(f.tilt / 12), 0)(f.tilt > .5 && !i.free ? B.rule([at, foot], true) + B.rule(ring, true) : '') + soft(faded(mixed(1, GHOST, lost(i.on, p)), 0)(B.ball(at, r, i.role)));
          const box: P[] = [[at[0] - r, at[1] - r], [at[0] + r, at[1] - r], [at[0] + r, at[1] + r], [at[0] - r, at[1] + r]];
          boxes.push({ what: `the dot ${i.id}`, owner: i.id, kind: 'solid', points: box }); area += block(box.map(q => [at[0] + (q[0] - at[0]) * 1.7, at[1] + (q[1] - at[1]) * 1.7])); name(i, at, [.8, -.6]);
        } else if (i.kind === 'line' || i.kind === 'vector') {
          const a = f.see(i.from ? three(i.from) : [0, 0, 0]), b = f.see(three(i.to)), e: P = [mixed(a.at[0], b.at[0], on), mixed(a.at[1], b.at[1], on)], d = Math.hypot(b.at[0] - a.at[0], b.at[1] - a.at[1]); order = 4 - Math.max(a.far, b.far) * .4 - .01;
          if (i.kind === 'line') art += grounds.some(g => g.on === i.on) ? through(i.on, Array.from({ length: 49 }, (_, k) => three(i.from).map((n, c) => mixed(n, three(i.to)[c], on * k / 48)) as P3), l => B.curve(l, i.role, i.thick, i.thin, i.tone)) : (i.dashed ? dashes([[a.at, e]]) : [[a.at, e]]).map(l => B.curve(l, i.role, i.thick, i.thin, i.tone)).join(''); else if (d * on > 24) art += B.vector(a.at, e, i.role);
          line(`the line ${i.id}`, [[a.at, b.at]]); if (i.kind === 'line') name(i, [(a.at[0] + b.at[0]) / 2, (a.at[1] + b.at[1]) / 2], [0, -1]); else name(i, b.at, d ? [(b.at[0] - a.at[0]) / d, (b.at[1] - a.at[1]) / d] : [1, 0]);
        } else if (i.kind === 'path') {
          const pts = way(i, v, on) as P3[], page = pts.map(p => f.see(p).at); if (long(page) > 2) { art += through(i.on, pts, l => B.curve(l, i.role, false, i.thin)); line(`the path ${i.id}`, [page]); name(i, page.at(-1)!, [1, 0]); }
        } else if (i.kind === 'face') {
          const me = faces.find(x => x.id === i.id)!, mid = me.all[0].map((_, c) => me.all.reduce((n, p) => n + p[c], 0) / me.all.length) as P3, at = f.see(mid).at, how = slant(me.all, mid, f), read = clamp((how.open - .25) / .15); order = 4 - me.far * .4;
          art += soft(B.face!(me.at, how.light, i.role, !!i.clear, i.smooth)); boxes.push({ what: `the face ${i.id}`, owner: i.id, kind: 'edge', points: me.at }); area += block(me.at);
          if (i.label && read > 0 && !faces.some(x => x !== me && x.on === me.on && !x.clear && x.far < me.far && inside(at, x.at))) {
            const n = (tall && s.tall[i.id]?.nudge) || i.nudge || [0, 0], w = write(i.id, { a: i.label, b: i.label, k: 1 }, px, [at[0] + n[0], at[1] + n[1] + px * .3], .5, 'ink', false);
            boxes.push({ what: `the label of ${i.id}`, owner: i.id, kind: 'text', points: w.points }); art += faded(late * read, 0)(w.art);
          }
        } else if (i.kind === 'ball') {
          // Its marks are drawn between it and its night.
          const { seen } = balls.get(i.id)!, r = seen.r, rim = Array.from({ length: 33 }, (_, k): P => [seen.at[0] + r * Math.cos(k * Math.PI / 16), seen.at[1] + r * Math.sin(k * Math.PI / 16)]); order = 4 - seen.far * .4;
          art += soft(B.globe!('ball', [], i.role, seen.at, r, !i.sun)); boxes.push({ what: `the ball ${i.id}`, owner: i.id, kind: 'edge', points: rim }); area += block(rim);
          if (i.sun) { const [a, b] = [three(i.sun), three(i.at)], dark = night(a.map((n, k) => n - b[k]) as P3, seen); if (dark.length) drawn.push([order + 2e-6, { art: faded(on, st.dim[i.id])(B.globe!('night', dark, i.role, seen.at, r)) }]); }
        } else if (i.kind === 'surface') {
          const g = grounds.find(x => x.id === i.id)!, cells = patches(g, f, f.i.z), rim = [...g.z.keys()].flatMap(k => ([[k, 0], [g.n, k], [k, g.n], [0, k]] as P[]).map(([a, b]) => f.see([mixed(g.x[0], g.x[1], a / g.n), mixed(g.y[0], g.y[1], b / g.n), g.z[a][b]]).at));
          art += faded(clamp(on * 5), 0)(B.surface(cells, i.role)); boxes.push({ what: `the surface ${i.id}`, owner: i.id, kind: 'edge', points: rim });
          area += `<path d="${cells.map(c => dPath(c.at, null, true)).join('')}" fill="none" pointer-events="all"/>`;
        }
      } else if (i.kind === 'mark') {
        const { b, seen } = balls.get(i.on)!; if (!(st.on[b.id] > 0)) continue; const place = (l: P[]) => l.map(([x, y]) => seen.place(x, y)), two = (p: readonly Num[]) => p.map(n => num(n, v)) as P;
        // Shapes are the ground, and lines and points stand on it. A point and its label are over the night too, because they are signs.
        order = 4 - seen.far * .4 + (i.at ? 3e-6 : i.way ? 1.5e-6 : 1e-6);
        if (i.at) {
          const d = seen.place(...two(i.at)); if (d[2] < 0) { const p = seen.page(d), r = i.big ? 15 : 10; art += soft(i.big ? B.dot(p, i.role, r) : B.dot(p, i.role)); const box: P[] = [[p[0] - r, p[1] - r], [p[0] + r, p[1] - r], [p[0] + r, p[1] + r], [p[0] - r, p[1] + r]]; boxes.push({ what: `the dot ${i.id}`, owner: i.id, kind: 'solid', points: box }); area += block(box.map(q => [p[0] + (q[0] - p[0]) * 2, p[1] + (q[1] - p[1]) * 2])); name(i, p, [p[0] < seen.at[0] ? -.7 : .7, -.7], i.big ? 1.5 : 1); }
        } else if (i.way) {
          const ls = share(pieces(place(over(i.way.map(two), !!i.level)), seen), on); art += (i.dashed ? dashes(ls) : ls).map(l => B.curve(l, i.role, false, i.thin, i.tone)).join(''); line(`the way ${i.id}`, ls); const last = ls.at(-1)?.at(-1); if (last) name(i, last, [1, 0]);
        } else {
          const shape = i.round ? patch(two(i.round), num(i.round[2], v)) : over(i.shape!, true, true), page = front(place(shape), seen);
          if (page.length) { art += soft(B.globe!('shape', page, i.role, seen.at, seen.r)); boxes.push({ what: `the shape ${i.id}`, owner: i.id, kind: 'edge', points: page }); area += block(page); }
        }
      } else if (i.kind === 'equation') {
        // On axes it is centred on its place both ways, because that is where something is. A line of maths is .27 of its size above the baseline.
        const { at, size: own } = spot(i), high = (own as number) ?? (tall ? 52 : 56), f = i.on !== undefined && frames.get(i.on), there = f && f.to(...i.at.map(n => num(n, v)) as P), w = write(i.id, st.eq[i.id], high, there ? [there[0], there[1] + high * .27] : at as P, .5, 'ink', true);
        boxes.push({ what: `the equation ${i.id}`, owner: i.id, kind: 'text', points: w.points }); art += soft(plate(w.points) + w.art); area += block(w.points);
      } else {
        const f = frames.get(i.on)!, inFrame = (l: P[]) => clip(l, f.x0, f.y0, f.x1, f.y1), up = (p: P): P => f.to(p[0], p[1]);
        if (i.kind === 'grid') {
          // Enough lines to fill the frame after it has been turned or squashed.
          const r = Math.ceil(Math.max(...f.i.x.map(Math.abs), ...f.i.y.map(Math.abs))) * 3, all: P[][] = [];
          for (let k = -r; k <= r; k++) for (const flip of [false, true]) { const ls = inFrame([[-r, k], [r, k]].map(p => up(bend(i.id, flip ? [p[1], p[0]] : p as P)))); if (!ls.length) continue; art += ls.map(l => B.rule(l, k === 0)).join(''); if (k === 0) all.push(...ls); }
          art = soft(art); area += band(all);
        } else if (i.kind === 'curve') {
          const a = i.from === undefined ? f.i.x[0] : num(i.from, v), b = i.to === undefined ? f.i.x[1] : num(i.to, v), pts = along(i.y, 'x', a, b, 240, v).map((y, k): P => up([mixed(a, b, k / 240), y]));
          const ls = inFrame(pts), some = share(ls, on); art += some.map(l => B.curve(l, i.role)).join(''); line(`the curve ${i.id}`, ls);
          const last = ls.at(-1)?.at(-1); if (last) name(i, last, [1, 0]);
        } else if (i.kind === 'bars') {
          const low = Z.label, [y0, y1] = f.i.y, floor = up([0, clamp0(f.i.y)])[1]; let marks = '';
          i.names.forEach((n, k) => {
            const at = { ...v, i: k + 1 }, y = num(i.y, at), a = up([k + 1 - .34, 0])[0], b = up([k + 1 + .34, 0])[0], end = up([0, Math.max(y0, Math.min(y1, y * on))])[1], top = Math.min(end, floor), h = Math.abs(end - floor), mid = (a + b) / 2;
            if (h > .5) { art += B.bar(a, top, b - a, h, i.role); boxes.push({ what: `the bar ${n}`, owner: i.id, kind: 'solid', points: [[a, top], [b, top], [b, top + h], [a, top + h]] }); }
            boxes.push({ what: `the end of the bar ${n}`, owner: i.id, kind: 'head', points: [up([k + 1, y])] });
            area += block([[a, top - 2 * low], [b, top - 2 * low], [b, floor + 2 * low], [a, floor + 2 * low]]);
            marks += words(`the name ${n}`, i.id, mid, floor + low + 12, n, low, 'middle');
            if (i.digits === undefined) return;
            const m = { value: num(i.write ?? i.y, at), digits: i.digits, unit: i.unit }, w = write(i.id, { a: m, b: m, k: 1 }, px, [mid, y < 0 ? end + px * .74 + 10 : end - 12], .5, `${i.role}-text`, true);
            boxes.push({ what: `the number on the bar ${n}`, owner: i.id, kind: 'text', points: w.points }); marks += w.art;
          });
          if (late > 0) art += faded(late, 0)(marks);
        } else if (i.kind === 'area') {
          const [x0, x1] = f.i.x, a = Math.max(x0, i.from === undefined ? x0 : num(i.from, v)), b = Math.min(x1, i.to === undefined ? x1 : num(i.to, v)), hold = ([x, y]: P): P => [x, Math.max(f.y0, Math.min(f.y1, y))];
          const edge = (y: Num, share: number) => { const z = a + (b - a) * share; return along(y, 'x', a, z, 120, v).map((n, k): P => hold(up([mixed(a, z, k / 120), n]))); };
          if (b > a) {
            // Where only its colour changes from one moment to the next, the shape is still there.
            const mark = same ? JSON.stringify([tall, on, ...[i.y, i.base, i.from, i.to].flatMap(n => n === undefined ? [] : uses(n, s.functions)).map(n => v[n])]) : '', was = same ? grounded.get(i) : undefined, shape = was?.mark === mark ? was : { mark, top: edge(i.y, 1), bottom: edge(i.base ?? 0, 1), art: B.area(edge(i.y, on), edge(i.base ?? 0, on), i.strong ? `${i.role}-text` : i.role, i.dark) }; if (same) grounded.set(i, shape);
            const { top } = shape, bottom = [...shape.bottom], paint = i.paint === undefined ? 1 : num(i.paint, v); if (paint > 0) art += faded(paint, 0)(shape.art);
            line(`the edge of ${i.id}`, [top, bottom]); area += block([...top, ...bottom.reverse()]); bottom.reverse();
            if (i.label && late > 0) {
              // The middle of the ground, by weight.
              let all = 0, x = 0, y = 0; top.forEach((p, k) => { const h = Math.abs(bottom[k][1] - p[1]); all += h; x += h * p[0]; y += h * (p[1] + bottom[k][1]) / 2; });
              const n = (tall && s.tall[i.id]?.nudge) || i.nudge || [0, 0], w = write(i.id, { a: i.label, b: i.label, k: 1 }, px, [(all ? x / all : top[60][0]) + n[0], (all ? y / all : top[60][1]) + px * .28 + n[1]], .5, 'ink', true);
              boxes.push({ what: `the label of ${i.id}`, owner: i.id, kind: 'text', points: w.points }); art += faded(late, 0)(w.art);
            }
          }
        } else if (i.kind === 'arc') {
          const a = num(i.from, v), b = num(i.to, v), l = Array.from({ length: 41 }, (_, k): P => { const q = mixed(a, b, k / 40); return up([i.radius * Math.cos(q), i.radius * Math.sin(q)]); }), q = (a + b) / 2;
          art += share([l], on).map(x => B.curve(x, i.role)).join(''); line(`the arc ${i.id}`, [l]); name(i, l[20], [Math.cos(q), -Math.sin(q)]);
        } else if (i.kind === 'vector') {
          const a = up(bend(i.by, (i.from ?? [0, 0]).map(n => num(n, v)) as P)), b = up(bend(i.by, i.to.map(n => num(n, v)) as P)), d = Math.hypot(b[0] - a[0], b[1] - a[1]), dir: P = d ? [(b[0] - a[0]) / d, (b[1] - a[1]) / d] : [1, 0];
          const e: P = [mixed(a[0], b[0], on), mixed(a[1], b[1], on)]; if (d * on > 24) art += rimmed([[a, e]], 14) + B.vector(a, e, i.role);
          line(`the arrow ${i.id}`, [[a, b]]); boxes.push({ what: `the end of ${i.id}`, owner: i.id, kind: 'head', points: [b] }); name(i, b, dir);
        } else if (i.kind === 'path') {
          const page = way(i, v, on).map(p => up(p as P)), ls = inFrame(page); if (long(page) > 2) { art += rimmed(ls) + ls.map(l => B.curve(l, i.role, false, i.thin)).join(''); line(`the path ${i.id}`, ls); const last = ls.at(-1)?.at(-1); if (last) name(i, last, [1, 0]); }
        } else if (i.kind === 'line') {
          const a = up(i.from.map(n => num(n, v)) as P), b = up(i.to.map(n => num(n, v)) as P); art += faded(i.paint === undefined ? 1 : mixed(FAINT, 1, clamp(num(i.paint, v))), 0)(rimmed(share([[a, b]], on)) + (i.dashed ? dashes(share([[a, b]], on)) : share([[a, b]], on)).map(l => B.curve(l, i.role, i.thick, i.thin, i.tone)).join('')); line(`the line ${i.id}`, [[a, b]]); name(i, [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2], [0, -1]);
        } else if (i.kind === 'dot') {
          const p = up(bend(i.by, i.at.map(n => num(n, v)) as P)), own = i.size === undefined ? undefined : i.size * (f.x1 - f.x0) / (f.i.x[1] - f.i.x[0]) / 2, r = own ?? 12;
          art += soft(B.dot(p, i.role, own, i.paint === undefined ? undefined : clamp(num(i.paint, v)))); const box: P[] = [[p[0] - r, p[1] - r], [p[0] + r, p[1] - r], [p[0] + r, p[1] + r], [p[0] - r, p[1] + r]];
          boxes.push({ what: `the dot ${i.id}`, owner: i.id, kind: 'solid', points: box }); area += block(box.map(q => [p[0] + (q[0] - p[0]) * (own ? 1.1 : 2), p[1] + (q[1] - p[1]) * (own ? 1.1 : 2)])); name(i, p, [.7, -.7]);
        }
      }
      if (motion) {
        const f = 'on' in i && i.on !== undefined && frames.get(i.on), own = boxes.slice(before).flatMap(b => b.points), pts: P[] = own.length ? own : f ? [[f.x0, f.y0], [f.x1, f.y1]] : [[0, 0]], xs = pts.map(p => p[0]), ys = pts.map(p => p[1]), x = Math.min(...xs), y = Math.min(...ys);
        art = style.arrive!(art, { x, y, w: Math.max(...xs) - x, h: Math.max(...ys) - y }, here, motion);
      }
      const xs = boxes.slice(before).flatMap(b => b.points), x = Math.min(...xs.map(p => p[0])), y = Math.min(...xs.map(p => p[1])), like = i.kind === 'part' ? `${i.part} ${i.role ?? ''} ${JSON.stringify(partOf(s, i, v, tall).values ?? {})}` : i.kind === 'equation' && !motion && st.eq[i.id].k >= 1 ? spoken(st.eq[i.id].b, v, MATHS.comma) : undefined;
      drawn.push([order, { ...(like !== undefined && xs.length ? { id: `${i.kind}:${i.id}`, like, place: { x, y, w: Math.max(...xs.map(p => p[0])) - x, h: Math.max(...xs.map(p => p[1])) - y }, on: 1 - .72 * st.dim[i.id] } : {}), art: button(i, art, area) }]);
      if (same) last.set(i, { key, eq: st.eq[i.id]?.b, boxes: boxes.slice(before), bit: drawn.at(-1)! });
    }
    // A handle is above everything else, so that it is the first thing that a pointer finds.
    if (viewer) for (const [value, d] of Object.entries(s.dials ?? {})) holds(d).forEach((id, n, all) => {
      const at = st.on[d.with] > 0 && st.on[id] > 0 ? handleAt(s, v, tall, id) : undefined; if (!at) return;
      // Where there are several, each says what it is too.
      const name = all.length > 1 ? `${d.name}: ${s.items.find(i => i.id === id)!.name}` : d.name;
      if (d.kind === 'switch') { drawn.push([9, { art: `<g data-dial="${esc(value)}"${n ? ` data-grip="${n}"` : ''} role="switch" tabindex="0" aria-label="${esc(name)}" aria-checked="${num(value, v) >= .5}" style="cursor:pointer">${ring(at, tall)}</g>` }]); return; }
      const here = num(value, v), q = d.quiet && quietly(d, here), [low, high, now, text] = q ? [0, q.all, q.at, q.text] : [d.from, d.to, here, read(d, here)];
      drawn.push([9, { art: `<g data-dial="${esc(value)}"${n ? ` data-grip="${n}"` : ''} role="slider" tabindex="0" aria-label="${esc(name)}" aria-valuemin="${low}" aria-valuemax="${high}" aria-valuenow="${now}" aria-valuetext="${esc(text)}" style="touch-action:none;cursor:grab">${ring(at, tall)}</g>` }]);
    });
    const bits = drawn.sort((a, b) => a[0] - b[0]).map(d => d[1]);
    return { art: bits.map(b => b.art).join(''), bits, boxes };
  }
  /** What a viewer can take hold of or press, with room round it for a finger. */
  const ring = ([x, y]: P, tall: boolean) => `<circle cx="${f1(x)}" cy="${f1(y)}" r="${tall ? 40 : 34}" fill="none" pointer-events="all"/><circle cx="${f1(x)}" cy="${f1(y)}" r="18" fill="none" stroke="var(--muted)" stroke-width="2" stroke-dasharray="5 4"/>`;
  /** The ground of a surface, as far as it has come up. */
  function land(i: Surface, f: Space, v: Scope, on: number) { const own: Scope = { ...v }; return survey(f.x, f.y, i.cells ?? 24, (x, y) => { own.x = x; own.y = y; return mixed(f.z[0], num(i.z, own), on); }); }
  /** Points along a path, as far as it has been walked. */
  function way(i: Path, v: Scope, on: number): number[][] { const a = num(i.from ?? 0, v), b = mixed(a, num(i.to, v), on), all = i.at.map(n => along(n, 't', a, b, 120, v)); return Array.from({ length: 121 }, (_, k) => all.map(l => l[k])); }
  function long(l: P[]) { return l.reduce((d, p, k) => k ? d + Math.hypot(p[0] - l[k - 1][0], p[1] - l[k - 1][1]) : 0, 0); }
  /** Zero, or the nearest end of the range. */
  function clamp0([a, b]: [number, number]) { return Math.max(a, Math.min(b, 0)); }

  /** What a viewer may choose: what is marked, or everything if nothing is. */
  const choosable = (s: Plain, i: Made) => !i.mute && (s.items.some(x => x.choosable) ? !!i.choosable : true);
  const thing = (s: Plain, t: number, id: string): Thing | undefined => { const i = s.items.find(x => x.id === id); return i && choosable(s, i) && stateAt(s, t).on[id] > 0 ? { id, what: 'part', name: i.name, about: i.about } : undefined; };
  function spotlight(s: Plain, id: string) {
    const me = s.items.find(i => i.id === id)!, near = (i: Made) => ('on' in i && i.on === id) || ('on' in me && me.on === i.id) || ('by' in i && i.by === id) || ('by' in me && me.by === i.id);
    return Object.fromEntries(s.items.map(i => [i.id, i.id === id ? 0 : near(i) ? .4 : 1]));
  }
  const fits = new WeakMap<Plain, Record<string, [number, number]>>();
  /** For a trimmed still: the top of the drawing and its height, the same in every step. */
  function trimmed(s: Plain, tall: boolean): [number, number] {
    const all = fits.get(s) ?? {}, key = String(tall); if (all[key]) return all[key];
    const ys = plan(s).beats.flatMap(b => place(s, stateAt(s, b.rest), tall, undefined, true).boxes.flatMap(x => x.points.map(p => p[1]))), top = Math.floor(Math.min(...ys)) - 28;
    all[key] = [top, Math.ceil((Math.max(...ys) + 28 - top) / 2) * 2]; fits.set(s, all); return all[key];
  }

  const hugs = new WeakMap<Plain, Record<string, Hug>>();
  /** The frame that hugs a board, if the kit wants that. */
  function hugged(s: Plain, tall: boolean, { caption, trim, whole, slide }: FrameOptions): Hug | undefined {
    if (style.frame !== 'fit' || whole || caption === false && !trim) return; const all = hugs.get(s) ?? {}, key = `${tall} ${caption === false}`; hugs.set(s, all);
    const h = all[key] ??= (() => { const Z = size(tall), says = caption === false ? undefined : Math.max(0, ...[...plan(s).beats.map(b => b.say), ...Object.values(s.dials ?? {}).map(d => d.say), ...Object.values(s.runs ?? {}).flatMap(r => r.say ? [r.say] : [])].map(say => lines(say, Z.say, SAY, Z.W - Z.sayX - (tall ? 20 : 36), 2).length)); return hug(reach(s, tall), tall, says ? Z.sayY + (says - 1) * Z.sayGap : says); })(); return slide ? asSlide(h, tall) : h;
  }
  const reaches = new WeakMap<Plain, Record<string, Reach>>();
  /** All that a board ever takes: in each step, on the way to it, wherever its values go by themselves, and wherever a viewer can leave its sliders, also two at once. */
  function reach(s: Plain, tall: boolean): Reach {
    const kept = reaches.get(s) ?? {}, key = String(tall); reaches.set(s, kept); if (kept[key]) return kept[key]; const all = blank(), see = (t: number, v?: Record<string, number>, g?: Record<string, number>) => { add(all, place(s, stateAt(s, t, v, g), tall, undefined, true).boxes); };
    // What stands still says the most, so it goes first: a drawing that fills its frame already can't get any larger, and the rest needn't be worked out.
    for (const b of plan(s).beats) see(b.rest);
    if (!filled(all, tall)) plan(s).beats.forEach((b, n) => {
      for (const t of new Set(Object.values(plan(s).values).flatMap(v => v.keys.filter(q => q.t >= b.from && q.t <= b.rest).flatMap(q => [.35, .5, .65].map(k => q.t + q.dur * k))))) see(t);
      const on = dials(s, b.rest).filter(d => d.on), at = (d: DialState, all: number) => d.kind === 'switch' ? [0, 1] : Array.from({ length: all + 1 }, (_, k) => d.from + Math.round((d.to - d.from) * k / all / d.step) * d.step), goes = Object.entries(s.runs ?? {}).filter(([v]) => goesOn(s, v, n));
      on.forEach((d, i) => { for (const x of at(d, 4)) see(b.rest, { [d.value]: x }); for (const e of on.slice(i + 1)) for (const x of at(d, 2)) for (const y of at(e, 2)) see(b.rest, { [d.value]: x, [e.value]: y }); });
      for (const [v, r] of goes) { for (let k = 0; k <= 8; k++) see(b.rest, undefined, { [v]: mixed(r.from, r.to, k / 8) }); for (const d of on) if (d.value !== v) for (const x of at(d, 1)) for (let k = 0; k <= 4; k++) see(b.rest, { [d.value]: x }, { [v]: mixed(r.from, r.to, k / 4) }); }
    });
    return kept[key] = all;
  }

  /** The board at a moment, as SVG. Same board, same time, same picture. */
  function sceneFrame(s: Board, seconds: number, o: FrameOptions = {}): string {
    const { W, H, bits, live, alt } = picture(s, seconds, o), all = svg(W, H, esc(alt()), bits.map(b => b.art).join(''));
    return live ? all.replace('role="img"', 'role="group"') : all;
  }
  /** What a picture is made of, from back to front, and what it says. */
  function picture(board: Board, seconds: number, o: FrameOptions = {}): { W: number; H: number; bits: Bit[]; live: boolean; alt: () => string } {
    const tall = !!o.tall, s = made(board, tall), p = plan(s), t = clamp(seconds / p.end) * p.end, Z = size(tall), st = seenAt(s, t, o.viewer), chosen = o.viewer?.chosen, h = hugged(s, tall, o), [top, H] = h ? [0, h.H] : o.trim ? trimmed(s, tall) : [0, Z.H];
    if (chosen && st.on[chosen] > 0) st.dim = spotlight(s, chosen);
    const say = o.caption === false ? '' : lines(sayAt(s, t, o.viewer), Z.say, SAY, Z.W - Z.sayX - (tall ? 20 : 36), 2).map((l, i) => T(Z.sayX, Z.sayY + i * Z.sayGap, esc(l), { f: SAY.font, s: Z.say, w: SAY.weight, halo: 'bg' })).join('');
    const live = !!o.viewer && !o.viewer.plain, { bits } = place(s, st, tall, live ? o.viewer : undefined), back = s.background && s.background !== 'plain' ? viewOf(s).ground(s.background, { x: 0, y: 0, s: 1 }, Z.W, H) : '';
    const ground = rect(0, 0, Z.W, H, 'bg') + back;
    return { W: Z.W, H, live, alt: () => heardOf(board, st, tall), bits: [{ id: 'ground', like: ground, art: ground }, ...(h ? bits.map(b => put(b, h)) : top ? [{ art: `<g transform="translate(0 ${f1(-top)})">${bits.map(b => b.art).join('')}</g>` }] : bits), { art: say }] };
  }
  const sceneStill = (s: Board, step?: number, o: FrameOptions = {}) => { const b = plan(made(s)).beats; return sceneFrame(s, b[(step ?? b.length) - 1].rest, { caption: false, trim: true, ...o }); };

  /** What gives away the number of a quiet dial at a moment: a label, an equation or a bar that writes it, wherever the dial goes. */
  function told(s: Plain, t: number, value: string, d: Dial): string[] {
    if (!(stateAt(s, t).on[d.with] > 0)) return [];
    const { from, to, step } = range(d), { all } = stepsOf(range(d), from), some = Math.min(all, 8), places = Array.from({ length: some + 1 }, (_, k) => Math.min(to, from + Math.round(all * k / some) * step)).map(at => ({ at, st: stateAt(s, t, { [value]: at }) }));
    type Live = { value: Num; digits?: number }; const live = (m: Maths): Live[] => typeof m !== 'object' ? [] : Array.isArray(m) ? m.flatMap(live) : 'value' in m ? [m] : (Object.values(m) as (Maths | Maths[][])[]).flatMap(x => live(x as Maths));
    // A figure works its numbers out for itself, such as the hours and the minutes of a time, so there every sum of the value counts.
    const makes = (i: Made, n: Num) => i.figure !== undefined && uses(n, s.functions).includes(value), tells = ({ value: n, digits = 0 }: Live, more: Values = {}) => typeof n === 'string' && places.every(({ at, st }) => written(num(n, { ...st.v, ...more }), digits) === written(at, digits));
    return s.items.filter(i => places[0].st.on[i.id] > 0 && (i.kind === 'bars' ? i.digits !== undefined && i.names.some((_, k) => tells({ value: i.write ?? i.y, digits: i.digits }, { i: k + 1 })) : live(i.kind === 'equation' ? places[0].st.eq[i.id].b : 'label' in i && i.label || '').some(l => makes(i, l.value) || tells(l)))).map(i => i.id);
  }
  /** What there is to see of a thing at a moment, as a few numbers: whether it is there, its colour, and where it is. 1 is all of its colour, or 200 pixels. */
  function signs(s: Plain, i: Made, v: Scope): [string, number][] {
    const n = (x: Num | undefined, more?: Values) => x === undefined ? 0 : num(x, more ? { ...v, ...more } : v), there = i.when === undefined || n(i.when) > 0 ? 1 : 0, out: [string, number][] = [[`${i.id} there`, there]]; if (!there) return out;
    if ('paint' in i && i.paint !== undefined) out.push([`${i.id} paint`, clamp(n(i.paint))]);
    const on = 'on' in i ? s.items.find((x): x is Axes | Space => x.id === i.on && (x.kind === 'axes' || x.kind === 'space')) : undefined, unit = (k: number) => on ? (k === 2 ? 0 : on.size[k]) / Math.abs([on.x, on.y][k][1] - [on.x, on.y][k][0]) / 200 : 1 / 200, put = (what: string, all: Num[] | undefined, more?: Values) => all?.forEach((x, k) => out.push([`${i.id} ${what}${k}`, n(x, more) * (k === 2 ? unit(1) : unit(k))]));
    if (i.kind === 'dot' || i.kind === 'equation' || i.kind === 'part') put('at', i.at as Num[]);
    if (i.kind === 'line' || i.kind === 'vector') { put('from', i.from); put('to', i.to); }
    if (i.kind === 'face') i.corners.forEach((c, k) => put(`corner${k}`, c));
    if (i.kind === 'part') { const takes = dataOf(i.part)?.takes ?? {}; for (const [k, x] of Object.entries(i.with ?? {})) if (takes[k]) out.push([`${i.id} ${k}`, n(x) / (takes[k].to - takes[k].from)]); }
    if (i.kind === 'arc') for (const x of ['from', 'to'] as const) out.push([`${i.id} ${x}`, n(i[x]) * i.radius * unit(0)]);
    if (i.kind === 'bars') i.names.forEach((_, k) => out.push([`${i.id} bar${k}`, n(i.y, { i: k + 1 }) * unit(1)]));
    if ((i.kind === 'curve' || i.kind === 'area') && on) { const [a, b] = on.x; for (const k of [0, .3, .5, .7, 1]) { out.push([`${i.id} up${k}`, n(i.y, { x: mixed(a, b, k) }) * unit(1)]); if (i.kind === 'area') out.push([`${i.id} base${k}`, n(i.base, { x: mixed(a, b, k) }) * unit(1)]); } for (const x of ['from', 'to'] as const) if (i[x] !== undefined) out.push([`${i.id} ${x}`, n(i[x]) * unit(0)]); }
    if (i.kind === 'path') { const [a, b] = [n(i.from), n(i.to)]; for (const k of [0, .3, .5, .7, 1]) put(`way${k}`, i.at, { t: mixed(a, b, k) }); }
    if (i.kind === 'grid') i.matrix?.flat().forEach((x, k) => out.push([`${i.id} arrow${k}`, n(x) * unit(k > 1 ? 1 : 0)]));
    if (i.kind === 'ball') { i.at.forEach((x, k) => out.push([`${i.id} at${k}`, n(x)])); for (const x of ['lean', 'spin'] as const) out.push([`${i.id} ${x}`, n(i[x]) / 90]); }
    if (i.kind === 'mark') [i.round, i.at, ...i.way ?? []].forEach((p, j) => p?.forEach((x, k) => out.push([`${i.id} place${j}.${k}`, n(x) / 90])));
    if (i.kind === 'space') for (const x of ['turn', 'tilt'] as const) out.push([`${i.id} ${x}`, n(i[x]) / 90]);
    return out;
  }
  /** Whether a value turns a space. */
  const turns = (s: Plain, v: string) => s.items.some(i => (i.kind === 'space' ? [i.turn, i.tilt, i.lens] : i.kind === 'ball' ? [i.spin, i.lean, ...i.at] : []).some(x => typeof x === 'string' && uses(x, s.functions).includes(v)));
  /** What a reader would trip over, in every step, wide and tall, and wherever a viewer can leave a slider. */
  function findings(board: Board): Finding[] {
    const wrong = mistakes(board); if (wrong.length) return wrong.map(text => ({ code: 'meaning', text }));
    // The pieces of a figure are nowhere in the file, so what is found about them is at the figure.
    const s = made(board), found: Finding[] = [];
    for (const tall of [false, true]) for (const i of made(board, tall).items) if (i.kind === 'photo') { const dots: P | undefined = i.crop ? [i.crop[2], i.crop[3]] : dotsOf(i.source), at = (tall && s.tall[i.id]?.size || i.size) as At; if (dots && (i.crop || !tall) && Math.abs(at[0] / at[1] / (dots[0] / dots[1]) - 1) > .02) found.push({ code: 'outside', text: `${i.id} is ${i.crop ? `a part of ${dots[0]} by ${dots[1]}` : `a picture of ${dots[0]} by ${dots[1]} dots`} in a place of ${at[0]} by ${at[1]}${tall ? ' when tall' : ''}, so some of it is cut off. Give its place the same proportions`, owner: i.id }); }
    for (const [v, d] of Object.entries(s.dials ?? {})) if (!plan(s).beats.some(b => stateAt(s, b.rest).on[d.with] > 0)) found.push({ code: 'slider', text: `the slider for ${v} never works, because ${d.with} is never on screen` });
    for (const [v, d] of Object.entries(s.dials ?? {})) if (d.grab && !plan(s).beats.some(b => { const st = stateAt(s, b.rest); return st.on[d.with] > 0 && st.on[d.grab!] > 0; })) found.push({ code: 'slider', text: `the slider for ${v} has no handle to take hold of, because ${d.grab} is never on screen with ${d.with}` });
    for (const [v, d] of Object.entries(s.dials ?? {})) if (d.quiet) plan(s).beats.forEach((b, n) => { for (const i of told(s, b.rest, v, d)) found.push({ code: 'slider', text: `${i} writes ${v}, which its slider keeps quiet`, owner: i, step: n + 1 }); });
    for (const [v, r] of Object.entries(s.runs ?? {})) {
      const own = (text: string, step?: number) => found.push({ code: 'movement', text, owner: v, step }), all = plan(s).beats.map((_, n) => n).filter(n => goesOn(s, v, n));
      for (const n of r.steps ?? []) if (!all.includes(n - 1)) own(`${v} never goes on in step ${n}, because nothing that it moves is on screen there`, n);
      if (!all.length && !r.steps) own(`${v} never goes on, because nothing that it moves is ever on screen`);
      for (const n of all) {
        const { rest } = plan(s).beats[n], at = track(plan(s).values[v], rest), here = (x: number) => stateAt(s, rest, {}, { [v]: x });
        if (at < r.from || at > r.to) { own(`${v} is ${at}, and its movement goes from ${r.from} to ${r.to}, so it can't start there`, n + 1); continue; }
        if (!r.back && !r.jump) {
          // Just at the join something can be on an edge, and there or not by a hair, such as a place that goes behind the Earth. So a hair further on may be the same too.
          const jumps = (hair: number) => { const [a, b] = [r.to + hair, r.from + hair].map(x => place(s, here(x), false).art); return parted(a, b); };
          if (jumps(0) && jumps((r.to - r.from) / 2000)) own(`the picture jumps when ${v} starts again, because at ${r.to} it looks different from ${r.from}. "back": true goes back the way it came, and "jump": true lets it jump`, n + 1); }
        // Only what the value moves, and only where it is.
        const { on, raw } = here(r.from), few = s.items.filter(i => on[i.id] > 0 && usedBy(s).get(i.id)!.has(v)), thing = tremble(roundOf(r), sec => { const w = scope(s.functions, { ...raw, [v]: loopAt(r, r.from, sec) }); return new Map(few.flatMap(i => signs(s, i, w))); });
        if (thing) own(`${s.items.find(i => i.id === thing)?.figure ?? thing} would flash or shake more than three times a second while ${v} goes on. Give it more seconds`, n + 1);
      }
    }
    for (const [tall, s] of [[false, made(board)], [true, made(board, true)]] as const) plan(s).beats.flatMap((beat, n) => [{ say: beat.say, st: stateAt(s, beat.rest), step: n + 1, with: undefined as string | undefined, round: false }, ...dials(s, beat.rest).filter(d => d.on).flatMap(d => {
      if (d.at < d.from || d.at > d.to || (d.kind === 'switch' && d.at !== 0 && d.at !== 1)) found.push({ code: 'slider', text: `${d.value} is ${d.at}, which its slider can't reach`, step: n + 1 });
      return (d.kind === 'switch' ? [0, 1] : Array.from({ length: 9 }, (_, k) => Math.round((d.from + (d.to - d.from) * k / 8) * 1000) / 1000)).map(to => { return { say: s.dials![d.value].say, st: stateAt(s, beat.rest, { [d.value]: to }), step: n + 1, with: `${d.value} at ${to}`, round: turns(s, d.value) }; });
    }), ...Object.entries(s.runs ?? {}).filter(([v]) => goesOn(s, v, n)).flatMap(([v, r]) => {
      // All the way round, and at some places of every slider that can be somewhere else meanwhile.
      const say = r.say ?? beat.say, others = dials(s, beat.rest).filter(d => d.on && d.value !== v), at = (k: number, all: number) => Math.round(mixed(r.from, r.to, k / all) * 1000) / 1000, one = (x: number, d?: DialState, to?: number) => ({ say: d ? s.dials![d.value].say : say, st: stateAt(s, beat.rest, d ? { [d.value]: to! } : {}, { [v]: x }), step: n + 1, with: `${v} at ${x}${d ? ` and ${d.value} at ${to}` : ''}`, round: turns(s, v) || !!d && turns(s, d.value) });
      return [...Array.from({ length: 17 }, (_, k) => one(at(k, 16))), ...others.flatMap(d => [d.from, d.to].flatMap(to => Array.from({ length: 5 }, (_, k) => one(at(k, 4), d, to))))];
    })]).forEach(beat => {
      const { st } = beat, Z = size(tall), say = (code: Code, text: string, owner?: string) => { found.push({ code, text, owner, layout: tall ? 'tall' : 'wide', step: beat.step, with: beat.with }); }, { boxes } = place(s, st, tall, undefined, true), floor = beat.say.length ? Z.sayY + (lines(beat.say, Z.say, SAY, Z.W - Z.sayX - (tall ? 20 : 36), 2).length - 1) * Z.sayGap + 14 : 0;
      const room = Z.W - Z.sayX - (tall ? 20 : 36), told = lines(beat.say, Z.say, SAY, room, 2), whole = beat.say.join(' ');
      // What goes on keeps the caption of its step, which was looked at already.
      if ((!beat.with || beat.say !== plan(s).beats[beat.step - 1].say) && told.some(l => wide(l, Z.say, SAY) > room)) say('caption', `the caption "${whole}" is too long: it has ${whole.length} letters, and 2 lines of about ${letters(whole, Z.say, SAY, room)} fit`);
      // A letter nobody measured would be placed by guesswork.
      const all = s.items.flatMap(i => i.kind === 'equation' ? [st.eq[i.id].b] : 'label' in i && i.label ? [i.label] : []);
      for (const m of all) for (const k of lay(m, 10, st.v, MATHS).marks) if ('text' in k) for (const c of k.text) if (MATHS.widths[c] === undefined) found.push({ code: 'letter', text: `the style has not measured the letter ${c}, so it may be out of place in labels and equations; use another one there` });
      for (const i of s.items) {
        const f = 'on' in i && st.on[i.id] > 0 && s.items.find(x => x.id === i.on);
        if (!f || f.kind !== 'space') continue;
        const out = (p: Spot | number[]) => p.some((n, k) => { const [a, b] = [f.x, f.y, f.z][k], q = num(n, st.v), room = (b - a) * 1e-6; return !(q >= a - room && q <= b + room); });
        if (i.kind === 'surface' ? land(i, f, st.v, 1).z.flat().some(z => out([f.x[0], f.y[0], z])) : (i.kind === 'path' ? way(i, st.v, 1) : i.kind === 'dot' ? [i.at] : i.kind === 'line' || i.kind === 'vector' ? [i.from ?? [0, 0, 0], i.to] : i.kind === 'face' ? i.corners : []).some(out)) say('outside', `${i.id} leaves its space`, i.id);
        // Whoever turns a space may lose sight of something. A step may not.
        if (i.kind !== 'dot' || beat.round) continue;
        const lens = look([f.x, f.y, f.z], [0, 0], [1, 1], { turn: num(f.turn ?? 30, st.v), tilt: num(f.tilt ?? 20, st.v), lens: num(f.lens ?? .1, st.v) }), p = i.at.map(n => num(n, st.v)) as P3;
        for (const g of s.items) if (g.kind === 'surface' && g.on === i.on && st.on[g.id] > 0 && behind(land(g, f, st.v, 1), lens, p)) say('hidden', `${i.id} is hidden behind ${g.id}`, i.id);
      }
      for (const i of s.items) {
        const part = i.kind === 'part' && st.on[i.id] > 0 ? dataOf(i.part) : undefined; if (!part?.takes) continue;
        for (const [n, x] of Object.entries(partOf(s, i as PartItem, st.v, tall).values)) { const { from, to } = part.takes[n]; if (!Number.isFinite(x) || !goesRound(part, n) && (x < from - 1e-6 || x > to + 1e-6)) say('outside', `the ${n} of ${i.id} is ${Math.round(x * 1000) / 1000}, and ${(i as PartItem).part} takes ${from} to ${to}`, i.id); }
      }
      const texts = boxes.filter(b => b.kind === 'text');
      for (const b of boxes) { if (b.points.some(p => p[0] < 6 || p[0] > Z.W - 6 || p[1] > Z.H - 6)) say('outside', `${b.what} leaves the frame`, b.owner); if (b.points.some(p => p[1] < floor)) say('caption', `${b.what} runs into the caption`, b.owner); }
      for (const b of boxes) if (b.kind === 'head') { const i = s.items.find(x => x.id === b.owner) as Vector, f = s.items.find(x => x.id === i.on) as Axes, { at, size: z } = { at: f.at, size: f.size, ...(tall ? s.tall[f.id] : {}) } as { at: At; size: At }, [x, y] = b.points[0]; if (x < at[0] - 1 || x > at[0] + z[0] + 1 || y < at[1] - 1 || y > at[1] + z[1] + 1) say('outside', `${b.what} leaves its axes`, b.owner); }
      // Whoever turns a space sees things pass in front of each other. That is what depth looks like.
      const deep = (id: string) => { const i = s.items.find(x => x.id === id)!; return i.kind === 'space' || 'on' in i && ['space', 'ball'].includes(s.items.find(x => x.id === i.on)?.kind ?? ''); }, pass = (a: Box, b: Box) => beat.round && deep(a.owner) && deep(b.owner);
      // Words on a card: what the card hides is not in their way. A card is drawn after everything of an earlier order, and after the items before it.
      const nth = new Map(s.items.map((i, n) => [i.id, ORDER[i.kind] * 1e4 + n])), back = (b: Box) => (nth.get(b.owner) ?? Infinity) * 1e4 + boxes.indexOf(b) / 1e4;
      texts.forEach((a, k) => {
        const pts = spread(a), card = Math.max(-Infinity, ...boxes.filter(b => b.hides && pts.every(p => inside(p, b.points))).map(back));
        for (const b of texts.slice(k + 1)) if (!pass(a, b) && (pts.some(p => inside(p, b.points)) || spread(b).some(p => inside(p, a.points)))) say('overlap', `${a.what} overlaps ${b.what}`, a.owner);
        for (const b of boxes) { if (pass(a, b)) continue; if (b.kind === 'path' && b.points.some(p => inside(p, a.points)) && back(b) > card) say('overlap', `${a.what} sits on ${b.what}`, a.owner); if (b.kind === 'solid' && b.points.some(p => inside(p, a.points))) say('overlap', `${a.what} covers ${b.what}`, a.owner); }
      });
    });
    return found.map(f => { const figure = f.owner && s.items.find(i => i.id === f.owner)?.figure; return figure ? { ...f, owner: figure } : f; });
  }
  const checkScene = (s: Board): string[] => [...new Set(findings(s).map(said))];
  /** The room that the board takes in some steps, without its caption, and wherever a viewer can move it. */
  function extent(s: Plain, tall: boolean, from: number, to: number, played = false): Place {
    const moved = Object.entries(played ? {} : s.dials ?? {}).flatMap(([v, d]) => Array.from({ length: 5 }, (_, k) => { const r = range(d); return { [v]: r.from + Math.round((r.to - r.from) * k / 4 / r.step) * r.step }; })), gone = Object.entries(s.runs ?? {}).flatMap(([v, r]) => Array.from({ length: 13 }, (_, k) => ({ [v]: mixed(r.from, r.to, k / 12) })));
    /** Two corners of each moment, because all of its points in all of them are more than a function takes. */
    const around = (all: P[]): P[] => { const c = [[Infinity, Infinity], [-Infinity, -Infinity]] as [P, P]; for (const [x, y] of all) { c[0] = [Math.min(c[0][0], x), Math.min(c[0][1], y)]; c[1] = [Math.max(c[1][0], x), Math.max(c[1][1], y)]; } return all.length ? c : []; };
    const between = !played ? [] : plan(s).beats.slice(from - 1, to).flatMap((b, n) => s.steps[from - 1 + n].set ? Array.from({ length: 11 }, (_, k) => around(place(s, stateAt(s, mixed(b.from, b.rest, (k + 1) / 12)), tall, undefined, true).boxes.flatMap(x => x.points))) : []).flat();
    const pts = plan(s).beats.slice(from - 1, to).flatMap((b, n) => [[], ...moved.map(v => [v]), ...gone.filter(g => goesOn(s, Object.keys(g)[0], from - 1 + n)).map(g => [undefined, g])].flatMap(([v, g]) => around(place(s, stateAt(s, b.rest, v, g), tall, undefined, true).boxes.flatMap(x => x.points)))).concat(between), { W, H } = size(tall); if (!pts.length) return { x: 0, y: 0, w: W, h: H };
    const xs = pts.map(p => p[0]), ys = pts.map(p => p[1]), x = Math.min(...xs) - 8, y = Math.min(...ys) - 8; return { x, y, w: Math.max(...xs) + 8 - x, h: Math.max(...ys) + 8 - y };
  }
  const sceneFilm = (b: Board, slide = false): Film => { const s = made(b), p = plan(s), said = (from: number, to: number) => [...p.beats.slice(from - 1, to).map(b => b.say), ...Object.values(s.runs ?? {}).flatMap(r => r.say ? [r.say] : [])]; return { ...(style.frame === 'fit' && !slide ? { slide: sceneFilm(b, true) } : {}), bits: (t, tall, viewer) => picture(b, t, { tall, viewer, slide }).bits, bare: { ...(s.dials ? { dials: (t: number, viewer?: Viewer, tall?: boolean) => dials(made(b, tall), t, viewer, tall) } : {}), bits: (t, tall, viewer) => picture(b, t, { tall, viewer, caption: false }).bits, frame: (t, tall, viewer) => sceneFrame(b, t, { tall, viewer, caption: false }), words: (t, viewer) => sayAt(s, t, viewer), sayings: (from, to) => [...said(from, to), ...Object.values(s.dials ?? {}).map(d => d.say)], extent: (tall, from, to) => extent(made(b, tall), tall, from, to), played: { sayings: said, extent: (tall, from, to) => extent(made(b, tall), tall, from, to, true) } }, end: p.end, beats: p.beats, frame: (t: number, tall: boolean, viewer?: Viewer) => sceneFrame(b, t, { tall, viewer, slide }), thing: (id: string, t: number) => thing(s, t, id), ...(s.dials ? { dials: (t: number, viewer?: Viewer, tall?: boolean) => { const u = made(b, tall), all = dials(u, t, viewer, tall), h = hugged(u, !!tall, { slide }); return h ? all.map(d => ({ ...d, ...(d.handle ? { handle: held(d.handle, h) } : {}), ...(d.more ? { more: d.more.map(m => held(m, h)) } : {}) })) : all; } } : {}), ...(Object.keys(s.runs ?? {}).length ? { runs: (t: number, viewer?: Viewer) => runsAt(s, t, viewer) } : {}), ...(open(b).told.length ? { heard: (t: number) => { const st = stateAt(s, t); return { alt: heardOf(b, st), figures: Object.fromEntries(open(b).told.filter(f => st.on[f.with] > 0).map(f => [f.id, f.says(st.raw, st.on)])) }; } } : {}) }; };
  return { sceneFrame, sceneStill, sceneFilm, checkScene, findings };
}
