import { FAR, type P, f1, v } from './draw.ts';
import type { FigureSet } from './figures/figure.ts';
import type { Values } from './maths.ts';
import type { Problem } from './problems.ts';
import type { Art, Nature, Style, View } from './style.ts';
import { type Theme, contrast, luminance, mix, tokens } from './tokens.ts';
import { type Translation, langOf, speak } from './words.ts';

/**
 * Kits. A kit is a style with parts and colours of your own, written as data. The style draws them with its own pen,
 * so nobody's code runs, and a kit made for one style looks like it.
 */

/** A point: right and down from the middle. A part stands on y 50. */
type At = [x: number, y: number];
interface Drawn {
  /** Draws it a second time, as in a mirror that stands on x 0. */ mirror?: boolean;
  /** Degrees, clockwise. Or the name of a value that the part takes, and it turns with it. */ turn?: number | string;
  /** The point it turns about. Left out, a circle or a box turns about its own middle, and a line or a shape about 0, 0, the middle of the part. */ about?: At;
  /** Draws it again and again. */ repeat?: Repeat;
  /** The colour role that it lies on, such as the colour of a face for an eye or a mouth. Its line, and ink, are then dark or light by what can be seen on that colour. Left out, they are dark in the light theme and light in the dark one. */ on?: string;
}
/** How often a shape is drawn, and how far apart. */
export interface Repeat {
  /** How many there are in all, or the name of a value that the part takes. A fraction is rounded, and 0 draws nothing. */ times: number | string;
  /** From one to the next, right and down. */ step: At;
  /** How many go before the next row: then step is right within a row, and down from row to row. Left out, each one goes the whole step further than the last. */ columns?: number;
}
/** A value that a part takes. */
export interface Taken { from: number; to: number }
interface Filled { /** A colour role, page for the colour of the page, or ink for something dark and small, such as an eye. Left out, only the outline is drawn. */ fill?: string }
/** A line that isn't closed. */
export interface Stroke extends Drawn { kind: 'line'; /** @minItems 2 @maxItems 80 */ points: At[]; /** A curve through the points, instead of corners. */ smooth?: boolean; /** For details. */ thin?: boolean }
/** Any closed outline. */
export interface Outline extends Drawn, Filled { kind: 'shape'; /** @minItems 3 @maxItems 80 */ points: At[]; /** A curve through the points, instead of corners. */ smooth?: boolean }
/** A circle, or an oval if r has two numbers. */
export interface Round extends Drawn, Filled { kind: 'circle'; /** Its middle. */ at: At; /** Its radius, or one for each direction. */ r: number | [across: number, down: number] }
/** A box with straight or round corners. */
export interface Box extends Drawn, Filled { kind: 'box'; /** Its middle. */ at: At; size: [width: number, height: number]; /** Radius of the corners. */ round?: number }
export type Shape = Stroke | Outline | Round | Box;

/** A box that stands on the floor, or on another block. */
export interface SolidBox { kind: 'box'; /** Its middle on the floor: x to the lower right, y to the lower left. */ at: At; /** How high its bottom is. 0 is the floor. */ up?: number; size: [x: number, y: number, height: number]; role: string }
export interface Cylinder { kind: 'cylinder'; /** Its middle on the floor. */ at: At; /** How high its bottom is. 0 is the floor. */ up?: number; r: number; height: number; role: string }
export type Block = SolidBox | Cylinder;

/** One part. */
export interface OwnPart {
  /** What a viewer reads below it. One or two words. */
  name: string;
  /** Its colour, and the colour of its name. A role of the style, or one of this kit. */
  role: string;
  /** What it means and when to use it. Whoever writes scenes chooses by this. */
  use: string;
  /** Values that the drawing follows, by name, each with the range it works in, such as { "count": { "from": 0, "to": 10 } }. A shape names one in `turn` or in the `times` of `repeat`. A board says what they are. Anywhere else, the part is drawn with each of them at `to`. Blocks don't follow them. */
  takes?: Record<string, Taken>;
  /** The drawing, from back to front, inside x -74 to 74 and y -52 to 50. Use all the room. @minItems 1 @maxItems 60 */
  shapes: Shape[];
  /** The same part as blocks, for styles with a solid view. Inside x and y -60 to 60, and 120 high. Without them, the drawing stands there as a cut-out. @maxItems 40 */
  blocks?: Block[];
  /** Where it belongs, for styles where up is up. */
  level?: 'sky' | 'ground' | 'underground';
  /** One of the sections of the kit. */
  section?: string;
}
/** A colour with a meaning. Nabu works out a version for words, and what can be read on it. */
export interface OwnColour { /** Such as #5aa6e6. */ light: string; /** For the dark theme. Left out, it is the same. */ dark?: string; /** What it means. */ use: string; /** The section it is for. Colours of different sections may look alike, but not in one scene. */ section?: string }
/** Parts that belong together, such as the ones of a subject. */
export interface Section { title: string; /** What is in it, in a sentence. */ about: string }
/** A pattern: a drawing that repeats over the whole page. */
export interface Tile {
  /** How far apart it repeats, across and down. From 24 to 400. */
  size: [width: number, height: number];
  /** From back to front. 0, 0 is the middle of the tile, and what crosses an edge goes on in the next one. Lines are in the quiet colour of the style, and what has a fill has no outline. @minItems 1 @maxItems 12 */
  shapes: Shape[];
}
/** The paper that a scene is drawn on: a tint, a pattern, or both. It says nothing about the parts, and doesn't move with them. */
export interface OwnBackground {
  /** When to use it. Whoever writes scenes chooses by this. */
  use: string;
  /** A tint of a colour role for the whole page. Nabu makes it as pale as it has to be for the words. */
  fill?: string;
  tile?: Tile;
}
export interface OwnKit {
  /** Small letters, numbers and dashes. */
  id: string;
  title: string;
  /** What it is for, in a sentence or two. */
  about: string;
  /** The style it was made with, and the one that draws it if nobody names another. */
  base: string;
  /** Who made it. */
  by?: string;
  /** What others may do with it, such as CC-BY-4.0. */
  licence?: string;
  /** Where to find it, and newer versions of it. */
  home?: string;
  /** For a kit with many parts: groups by id, in order. */
  sections?: Record<string, Section>;
  /** Colours by role: new ones, or other values for the ones of the style. */
  colours?: Record<string, OwnColour>;
  /** Which colours are for what in figures and other drawings that choose none. first is the one they are drawn with, and second goes with it, such as the long hand of a clock. warm, cool, hot and glow are light, water, what is red with heat and what gives light itself. What is left out stays as the style has it. */
  nature?: Nature;
  /** fit makes the frame of every drawing hug what is drawn: it grows as far as its words allow, and paper that is left over goes. The frame is the same in all the steps. Left out, a frame always has the same height, and the drawing the size it was written in. */
  frame?: 'fit';
  /** Parts by id. One with the id of a part of the style takes its place. */
  parts?: Record<string, OwnPart>;
  /** Backgrounds by id, for any view. One with the id of a background of the style takes its place. */
  backgrounds?: Record<string, OwnBackground>;
  /** The language of the texts above. Left out, en. */
  lang?: string;
  /** The same texts in other languages, by language code. A project gets the ones of its own language. */
  words?: Record<string, Translation>;
}

/** The box a drawing fits in, and the one for blocks. */
const ROOM = { x: 74, top: -52, bottom: 50 }, MOST_SHAPES = 60, MOST_TILE = 12, FLOOR = { side: 60, height: 120 };
/** Enough for a school or a trade, and for what people add to it. */
const MOST_PARTS = 1000;
const NAME = /^[a-z][a-z0-9-]{0,39}$/, HEX = /^#[0-9a-f]{6}$/i, LEVELS = { sky: 0, ground: 1, underground: 2 };

/* ---------- from shapes to lines ---------- */
/** A curve through every point. */
function curve(p: P[], closed: boolean): P[] {
  const n = p.length, get = (i: number) => closed ? p[(i + n) % n] : p[Math.max(0, Math.min(n - 1, i))], out: P[] = [];
  for (let i = 0; i < (closed ? n : n - 1); i++) {
    const [a, b, c, d] = [get(i - 1), get(i), get(i + 1), get(i + 2)];
    for (let k = 0; k < 8; k++) { const t = k / 8, at = (j: 0 | 1) => .5 * (2 * b[j] + (c[j] - a[j]) * t + (2 * a[j] - 5 * b[j] + 4 * c[j] - d[j]) * t * t + (3 * b[j] - a[j] - 3 * c[j] + d[j]) * t ** 3); out.push([at(0), at(1)]); }
  }
  return closed ? out : [...out, p[n - 1]];
}
const arc = (x: number, y: number, rx: number, ry: number, from: number, to: number, n: number): P[] => Array.from({ length: n + 1 }, (_, i) => { const a = (from + (to - from) * i / n) * Math.PI / 180; return [x + rx * Math.cos(a), y + ry * Math.sin(a)]; });
type Of = Pick<OwnPart, 'shapes' | 'takes'>;
const turned = ([x, y]: P, [cx, cy]: P, degrees: number): P => { const a = degrees * Math.PI / 180, [cos, sin] = [Math.cos(a), Math.sin(a)]; return [cx + (x - cx) * cos - (y - cy) * sin, cy + (x - cx) * sin + (y - cy) * cos]; };
const pivot = (s: Shape): P => s.about ?? ('points' in s ? [0, 0] : s.at);
/** Whether a value only turns things, and all the way round. Then any number is somewhere on the circle. */
export const goesRound = (part: Of, name: string): boolean => part.takes![name].to - part.takes![name].from >= 360 && !part.shapes.some(s => s.repeat?.times === name);
/** The values that a part is drawn with: the ones it was given, no further than it takes, and the end of the range for the rest. */
const held = (part: Of, given: Values = {}): Values => Object.fromEntries(Object.entries(part.takes ?? {}).map(([name, { from, to }]) => { const n = given[name]; return [name, !Number.isFinite(n) ? to : goesRound(part, name) ? n : Math.max(from, Math.min(to, n))]; }));
const value = (n: number | string | undefined, v: Values, other: number): number => typeof n === 'string' ? v[n] ?? other : n ?? other;
/** A shape with nothing left to work out: turned, and once for every time it is there. */
function plain(s: Shape, v: Values): Shape[] {
  const { turn, about, repeat, ...rest } = s, a = value(turn, v, 0), c = pivot(s), move = (p: P, d: P): P => { const [x, y] = a ? turned(p, c, a) : p; return [x + d[0], y + d[1]]; };
  const one = (d: P): Shape => 'points' in rest ? { ...rest, points: rest.points.map(p => move(p, d)) } : { ...rest, at: move(rest.at, d), turn: a };
  if (!repeat) return [one([0, 0])];
  const { step: [x, y], columns } = repeat; return Array.from({ length: Math.max(0, Math.round(value(repeat.times, v, 0))) }, (_, i) => one(columns ? [i % columns * x, Math.floor(i / columns) * y] : [i * x, i * y]));
}
/** The end of what turns in a part, the point furthest from where it turns: what a viewer takes hold of. Nothing if no value turns it. */
export function tip(part: Of, given?: Values): P | undefined {
  const v = held(part, given), ends = part.shapes.filter(s => typeof s.turn === 'string').map(s => { const c = pivot(s), far = (p: P) => Math.hypot(p[0] - c[0], p[1] - c[1]), end = outline({ ...s, turn: 0 }).reduce((a, p) => far(p) > far(a) + 1e-9 ? p : a); return { far: far(end), at: () => turned(end, c, value(s.turn, v, 0)) }; });
  return ends.length ? ends.reduce((a, e) => e.far > a.far ? e : a).at() : undefined;
}
/** A shape as a line through its points. What names a value has to be worked out before. */
function outline(s: Shape): P[] {
  if (s.kind === 'line' || s.kind === 'shape') return s.smooth && s.points.length > 2 ? curve(s.points, s.kind === 'shape') : s.points;
  let p: P[];
  if (s.kind === 'circle') { const [rx, ry] = typeof s.r === 'number' ? [s.r, s.r] : s.r; p = arc(0, 0, rx, ry, 0, 360, 40).slice(0, -1); }
  else { const [w, h] = [s.size[0] / 2, s.size[1] / 2], r = Math.min(s.round ?? 0, w, h); p = r > 0 ? [arc(w - r, h - r, r, r, 0, 90, 6), arc(r - w, h - r, r, r, 90, 180, 6), arc(r - w, r - h, r, r, 180, 270, 6), arc(w - r, r - h, r, r, 270, 360, 6)].flat() : [[-w, -h], [w, -h], [w, h], [-w, h]]; }
  const a = value(s.turn, {}, 0) * Math.PI / 180, [cos, sin] = [Math.cos(a), Math.sin(a)];
  return p.map(([x, y]) => [s.at[0] + x * cos - y * sin, s.at[1] + x * sin + y * cos]);
}

/** The points of a line of a part that is drawn s times as large. A curve that is good for its usual size has corners when it fills a slide. */
export const close = ({ points, closed, round }: Art['strokes'][number], s: number): P[] => round && s > 2.5 && points.length > 2 ? curve(points, closed) : points;
/** What a style needs to draw a part: lines with all their points, from back to front, and the room they take. given are the values it takes, as they are now. */
export function art(part: Of & Pick<OwnPart, 'blocks'>, given?: Values): Art {
  const v = held(part, given), most = (s: Shape) => (s.repeat ? Math.round(value(s.repeat.times, held(part), 0)) : 1) * (s.mirror ? 2 : 1); let before = 0;
  const strokes = part.shapes.flatMap(shape => { const first = before; before += most(shape); return plain(shape, v).flatMap((s, i) => {
    const one = { ...((s.kind === 'circle' || 'smooth' in s && s.smooth) && { round: true as const }), points: outline(s), closed: s.kind !== 'line', fill: 'fill' in s && s.fill ? s.fill === 'page' ? 'bg' : s.fill : undefined, thin: s.kind === 'line' && !!s.thin, on: s.on, n: first + i * (s.mirror ? 2 : 1) };
    return s.mirror ? [one, { ...one, points: one.points.map(([x, y]): P => [-x, y]), n: one.n + 1 }] : [one];
  }); });
  const all = strokes.flatMap(s => s.points), xs = all.map(p => p[0]), ys = all.map(p => p[1]);
  return { strokes, blocks: part.blocks?.length ? part.blocks.map(b => b.kind === 'box' ? { at: b.at, up: b.up ?? 0, w: b.size[0], d: b.size[1], h: b.size[2], role: b.role } : { at: b.at, up: b.up ?? 0, r: b.r, w: 2 * b.r, d: 2 * b.r, h: b.height, role: b.role }) : undefined, half: Math.max(...xs.map(Math.abs)), top: Math.min(...ys), bottom: Math.max(...ys) };
}

/* ---------- backgrounds ---------- */
/** The pale version of a colour, to write on. No role can have this name, because of the line in the middle. */
const tint = (role: string) => role === 'page' ? 'bg' : `paper_${role}`;
/** A shape as a path that can start anywhere, as short as it can be. side is -1 for its mirror. */
function strand(s: Shape, side = 1): { from: P; rest: string } {
  const p = (s.kind === 'line' || s.kind === 'shape' ? s.points : s.kind === 'circle' ? outline(s).filter((_, i) => i % 5 === 0) : outline(s)).map(([x, y]): P => [f1(side * x), f1(y)]), closed = s.kind !== 'line', n = p.length;
  const get = (i: number) => closed ? p[(i + n) % n] : p[Math.max(0, Math.min(n - 1, i))], to = (q: P, from: P) => `${f1(q[0] - from[0])} ${f1(q[1] - from[1])}`; let rest = '';
  // The same curve as in a part, with the two points that hold it in place of the ones along it.
  for (let i = 0; i < (closed ? n : n - 1); i++) { const [a, b, c, d] = [get(i - 1), get(i), get(i + 1), get(i + 2)]; rest += s.kind === 'circle' || 'smooth' in s && s.smooth && n > 2 ? `c${to([b[0] + (c[0] - a[0]) / 6, b[1] + (c[1] - a[1]) / 6], b)} ${to([c[0] - (d[0] - b[0]) / 6, c[1] - (d[1] - b[1]) / 6], b)} ${to(c, b)}` : `l${to(c, b)}`; }
  return { from: p[0], rest: rest + (closed ? 'z' : '') };
}
/** Draws a background over a page. It is the same for every frame of a film, so it is only worked out once. */
export function ground(b: OwnBackground): (W: number, H: number) => string {
  const made = new Map<string, string>(), shapes = (b.tile?.shapes ?? []).flatMap(s => plain(s, {})).map(s => {
    const lines = [strand(s), ...s.mirror ? [strand(s, -1)] : []];
    const fill = 'fill' in s && s.fill ? `fill="${v(tint(s.fill))}"` : `fill="none" stroke="${v('line')}" stroke-width="${s.kind === 'line' && s.thin ? 1 : 1.5}" stroke-linecap="round" stroke-linejoin="round"`;
    // Small things that are far from each other are left out where there are words. A pattern stays whole.
    const all = outline(s), wide = (n: 0 | 1) => Math.max(...all.map(p => p[n])) - Math.min(...all.map(p => p[n])), [w, h] = b.tile!.size;
    return { fill: s.kind !== 'line' && !s.mirror && wide(0) < w / 20 && wide(1) < h / 20 ? `${fill} ${FAR}` : fill, lines };
  });
  return (W, H) => {
    const key = `${W} ${H}`; let out = made.get(key); if (out !== undefined) return out;
    out = b.fill ? `<rect width="${W}" height="${H}" fill="${v(tint(b.fill))}"/>` : '';
    // One more tile on every side, for what crosses an edge.
    if (b.tile) { const [w, h] = b.tile.size; for (const s of shapes) { let d = ''; for (let y = -h / 2; y < H + 1.5 * h; y += h) for (let x = -w / 2; x < W + 1.5 * w; x += w) for (const l of s.lines) d += `M${f1(x + l.from[0])} ${f1(y + l.from[1])}${l.rest}`; out += `<path d="${d}" ${s.fill}/>`; } }
    made.set(key, out); return out;
  };
}
/** A view that also has the backgrounds of a kit. */
function papered(view: View, own: Record<string, OwnBackground>): View {
  const mine = new Map(Object.entries(own).map(([id, b]) => [id, ground(b)]));
  return { ...view, backgrounds: [...new Set([...view.backgrounds, ...mine.keys()])], ground: (id, cam, W, H) => mine.get(id)?.(W, H) ?? view.ground(id, cam, W, H) };
}

/* ---------- several kits ---------- */
/**
 * Several kits as one, each with a section of its own, or the ones it has. The first keeps its names. A part, a colour or a section
 * of a later one that has a name already taken gets the id of its kit in front, so adding a kit at the end changes nothing before it.
 */
export function join(kits: OwnKit[]): OwnKit | undefined {
  if (kits.length < 2) return kits[0];
  const out = { id: kits.map(k => k.id).join('-'), title: kits.map(k => k.title).join(', '), about: kits.map(k => k.about).join(' '), base: kits[0].base, lang: kits[0].lang, sections: {} as Record<string, Section>, colours: {} as Record<string, OwnColour>, parts: {} as Record<string, OwnPart>, backgrounds: {} as Record<string, OwnBackground>, words: {} as Record<string, Translation>, nature: undefined as Nature | undefined, frame: undefined as OwnKit['frame'] } satisfies OwnKit;
  const langs = [...new Set(kits.flatMap(k => Object.keys(k.words ?? {})))];
  for (const k of kits) {
    const names = (all: object, taken: object) => { const to = new Map<string, string>(); for (const id of Object.keys(all)) { let name = id; while (Object.hasOwn(taken, name) || [...to.values()].includes(name)) name = `${k.id}-${name}`; to.set(id, name); } return (id: string) => to.get(id) ?? id; };
    const loose = [...Object.values(k.parts ?? {}), ...Object.values(k.colours ?? {})].some(x => !x.section), mine = { ...k.sections, ...loose && !Object.hasOwn(k.sections ?? {}, k.id) ? { [k.id]: { title: k.title, about: k.about } } : {} };
    const part = names(k.parts ?? {}, out.parts), role = names(k.colours ?? {}, out.colours), section = names(mine, out.sections), back = names(k.backgrounds ?? {}, out.backgrounds), to = <A, B>(all: Record<string, A> | undefined, name: (id: string) => string, f: (x: A) => B) => Object.fromEntries(Object.entries(all ?? {}).map(([id, x]) => [name(id), f(x)]));
    const filled = (s: Shape): Shape => 'fill' in s && s.fill ? { ...s, fill: role(s.fill) } : s;
    Object.assign(out.sections, to(mine, section, s => s));
    if (k.frame) out.frame = k.frame;
    if (k.nature) out.nature = { ...Object.fromEntries(Object.entries(k.nature).map(([what, r]) => [what, role(r)])), ...out.nature };
    Object.assign(out.colours, to(k.colours, role, c => ({ ...c, section: section(c.section ?? k.id) })));
    Object.assign(out.parts, to(k.parts, part, p => ({ ...p, role: role(p.role), section: section(p.section ?? k.id), shapes: p.shapes.map(filled), ...p.blocks && { blocks: p.blocks.map(b => ({ ...b, role: role(b.role) })) } })));
    Object.assign(out.backgrounds, to(k.backgrounds, back, b => ({ ...b, ...b.fill && { fill: role(b.fill) }, ...b.tile && { tile: { ...b.tile, shapes: b.tile.shapes.map(filled) } } })));
    for (const l of langs) {
      const t = k.words?.[l] ?? k.words?.[langOf(l)], all = out.words[l] ??= { parts: {}, arrows: {}, sections: {}, colours: {}, backgrounds: {} }; if (!t) continue; Object.assign(all.backgrounds!, to(t.backgrounds, back, x => x));
      Object.assign(all.parts!, to(t.parts, part, x => x)); all.arrows = { ...t.arrows, ...all.arrows }; Object.assign(all.colours!, to(t.colours, role, x => x));
      Object.assign(all.sections!, to({ ...Object.hasOwn(mine, k.id) && t.title && { [k.id]: { title: t.title, about: t.about ?? k.about } }, ...t.sections }, section, x => x));
    }
  }
  for (const l of langs) { const said = kits.map(k => k.words?.[l] ?? k.words?.[langOf(l)]); out.words[l].title = kits.map((k, i) => said[i]?.title ?? k.title).join(', '); out.words[l].about = kits.map((k, i) => said[i]?.about ?? k.about).join(' '); }
  return out;
}
const filling = (shapes: Shape[] = []) => shapes.map(s => 'fill' in s ? s.fill : undefined), named = (all: (string | undefined)[]) => new Set(all.filter((r): r is string => !!r));
/** Every colour that is in a part of a kit, and in a background. */
const inParts = (kit: OwnKit) => named(Object.values(kit.parts ?? {}).flatMap(p => [p.role, ...filling(p.shapes), ...(p.blocks ?? []).map(b => b.role)]));
const inPaper = (kit: OwnKit) => named(Object.values(kit.backgrounds ?? {}).flatMap(b => [b.fill, ...filling(b.tile?.shapes)]));
const inNature = (kit: OwnKit) => named(Object.values(kit.nature ?? {}));
/** The colours that a kit takes from its style and this one hasn't got. source has the tokens of the style. */
export function misfit(kit: OwnKit, source: string): string[] {
  const has = new Set([...tokens(source).roles, ...Object.keys(kit.colours ?? {}), 'page', 'ink']); return [...new Set([...inParts(kit), ...inPaper(kit), ...inNature(kit)])].filter(r => !has.has(r));
}

/** Gets a style ready: in a language, with the parts of a kit if there is one, and with the figures of any sets. words are the style's own translations, and elsewhere says which figures are in sets that are not here. The result puts it back. */
export function dress(style: Style, { kit, words, lang = kit?.lang ?? 'en', figures, elsewhere }: { kit?: OwnKit | null; words?: Record<string, Translation> | null; lang?: string; figures?: FigureSet[]; elsewhere?: Record<string, string> }): () => void {
  const undo = [speak(style, lang, words ?? {})];
  if (figures?.length || elsewhere) {
    const was = { figures: style.figures, elsewhere: style.elsewhere }, all = { ...style.figures };
    for (const { id, figures: more } of figures ?? []) for (const [name, f] of Object.entries(more)) { if (Object.hasOwn(all, name) && all[name] !== f) throw new Error(`there are two figures called ${name}, and one of them is in the set ${id}. Leave out one of the two sets`); all[name] = f; }
    style.figures = all; style.elsewhere = elsewhere; undo.push(() => { Object.assign(style, was); });
  }
  if (kit) {
    const parts = kit.parts ?? {}, was = { data: style.data, parts: style.parts, levels: style.levels, roles: style.roles, views: style.views, nature: style.nature, frame: style.frame }, each = <A>(of: (p: OwnPart) => A) => Object.fromEntries(Object.entries(parts).map(([id, p]) => [id, of(p)]));
    if (!style.own) throw new Error('this style can only draw its own parts');
    const forget = style.own(each(p => art(p)));
    style.data = { ...style.data, ...parts };
    style.parts = { ...style.parts, ...each(p => [p.name, p.role, p.use] as [string, string, string]) };
    if (style.levels) style.levels = { ...style.levels, ...each(p => LEVELS[p.level ?? 'ground']) };
    style.roles = [...style.roles ?? [], ...Object.keys(kit.colours ?? {})];
    if (kit.frame) style.frame = kit.frame;
    if (kit.nature) style.nature = { ...style.nature, ...kit.nature };
    if (kit.backgrounds) style.views = Object.fromEntries(Object.entries(style.views).map(([id, view]) => [id, papered(view, kit.backgrounds!)]));
    undo.push(() => { forget(); Object.assign(style, was); }, speak(style, lang, kit.words));
  }
  return () => { for (const f of undo.reverse()) f(); };
}
/** The title, use and colours of a kit in a language. */
export function told(kit: OwnKit, lang = kit.lang ?? 'en'): { title: string; about: string; colours: Record<string, string>; backgrounds: Record<string, string>; sections: Record<string, Section> } {
  const t = kit.words?.[lang] ?? kit.words?.[langOf(lang)];
  return { title: t?.title ?? kit.title, about: t?.about ?? kit.about, colours: Object.fromEntries(Object.entries(kit.colours ?? {}).map(([id, c]) => [id, t?.colours?.[id] ?? c.use])), backgrounds: Object.fromEntries(Object.entries(kit.backgrounds ?? {}).map(([id, b]) => [id, t?.backgrounds?.[id] ?? b.use])), sections: { ...kit.sections, ...t?.sections } };
}

/* ---------- colours ---------- */
const parts = (hex: string) => [1, 3, 5].map(i => parseInt(hex.slice(i, i + 2), 16));
/** How different two colours look. About 0.02 can just be seen side by side, and under ALIKE a viewer mixes them up. */
const ALIKE = .05;
function apart(a: string, b: string): number {
  const lab = (hex: string) => { const [r, g, b] = parts(hex).map(n => n / 255).map(c => c <= .04045 ? c / 12.92 : ((c + .055) / 1.055) ** 2.4), [l, m, s] = [.4122 * r + .5363 * g + .0515 * b, .2119 * r + .6807 * g + .1074 * b, .0883 * r + .2817 * g + .63 * b].map(Math.cbrt); return [.2105 * l + .7936 * m - .0041 * s, 1.978 * l - 2.4286 * m + .4506 * s, .0259 * l + .7828 * m - .8087 * s]; };
  const [x, y] = [lab(a), lab(b)]; return Math.hypot(...x.map((n, i) => n - y[i]));
}

/**
 * A colour as a tint that any words can be read on. They pass on bg and on raised, and how well a word can be read depends only on
 * how light both are. So the tint is as light as something between those two.
 */
function pale(fill: string, bg: string, raised: string): string {
  const [low, high] = [luminance(bg), luminance(raised)].sort((a, b) => a - b), toward = luminance(fill) > high ? '#000000' : '#ffffff';
  for (let k = 0; k <= 256; k++) { const x = mix(fill, toward, k / 256), l = luminance(x); if (l >= low && l <= high) return x; }
  return bg;
}
/** The tokens of a style with the colours of a kit in them. Words in the colour, and words on it, always pass WCAG AA. */
export function dye(source: string, kit: OwnKit): string {
  const paper = [...inPaper(kit)].filter(r => r !== 'page'); if (!Object.keys(kit.colours ?? {}).length && !paper.length) return source;
  const base = tokens(source), data = JSON.parse(source), themes: Theme[] = ['light', 'dark'], each = (f: (t: Theme) => string) => Object.fromEntries(themes.map(t => [t, f(t)]));
  for (const [role, c] of Object.entries(kit.colours ?? {})) {
    const fill = { light: c.light.toLowerCase(), dark: (c.dark ?? c.light).toLowerCase() }, inks = [base.colour('ink', 'light'), base.colour('ink', 'dark'), '#000000', '#ffffff'];
    const made = [
      { name: role, value: fill, usage: c.use },
      { name: `${role}-text`, value: each(t => { for (let k = 0; k < 1; k += .05) { const x = mix(fill[t], contrast(base.colour('bg', t), '#000000') > 4.5 ? '#000000' : '#ffffff', k); if (['bg', 'raised'].every(g => contrast(x, base.colour(g, t)) >= 4.5)) return x; } return base.colour('ink', t); }), usage: `The ${role} colour, for words.` },
      { name: `on-${role}`, value: each(t => inks.find(i => contrast(i, fill[t]) >= 4.5)!), usage: `Lines and words on ${role}.` },
    ];
    for (const token of made) { const i = data.color.tokens.findIndex((x: { name: string }) => x.name === token.name); if (i < 0) data.color.tokens.push(token); else data.color.tokens[i] = token; }
  }
  const dyed = tokens(JSON.stringify(data));
  // One that the style hasn't got is a misfit, which is said somewhere else.
  for (const role of paper) if (dyed.roles.includes(role)) data.color.tokens.push({ name: tint(role), value: each(t => pale(dyed.colour(role, t), base.colour('bg', t), base.colour('raised', t))), usage: `Paper in the colour ${role}.` });
  return JSON.stringify(data);
}

/** Colours of the kit that look like another one of the same scene. used has the roles, each with the place of the first thing that has it. */
export function lookalikes(kit: OwnKit, dyed: string, used: Map<string, string>): Problem[] {
  const t = tokens(dyed), own = kit.colours ?? {}, all = [...used];
  return all.flatMap(([a], i) => all.slice(i + 1).filter(([b]) => (Object.hasOwn(own, a) || Object.hasOwn(own, b)) && t.themes.some(x => apart(t.colour(a, x), t.colour(b, x)) < ALIKE)).map(([b, path]): Problem => ({ code: 'colour', path, message: `the colours ${a} and ${b} look the same and mean different things. They are from different sections, so use parts of one of them in this scene` })));
}

/* ---------- what is wrong with a kit ---------- */
/** The kit already follows the format. source has the tokens of its style. */
export function kitProblems(kit: OwnKit, style: Style, source: string): Problem[] {
  const out: Problem[] = [], base = tokens(source), say = (code: Problem['code'], path: string, message: string) => out.push({ code, path, message });
  const words = (path: string, text: string, most: number) => { if (!text.trim()) say('meaning', path, `${path} is empty`); else if (text.length > most) say('meaning', path, `${path} has ${text.length} letters, and ${most} fit`); };
  if (!NAME.test(kit.id)) say('meaning', '/id', 'the id has small letters, numbers and dashes, and starts with a letter');
  words('/title', kit.title, 60); words('/about', kit.about, 400);
  if (!style.own) say('meaning', '/base', `${kit.base} can only draw its own parts`);

  const roles = new Set(base.roles), taken = new Set(base.colours.map(c => c.name)), colours = Object.entries(kit.colours ?? {});
  if (colours.length > 24) say('meaning', '/colours', `there are ${colours.length} colours, and nobody can remember what more than 24 of them mean`);
  for (const [role, c] of colours) {
    const path = `/colours/${role}`;
    if (!NAME.test(role) || /-text$|^on-/.test(role) || taken.has(role) && !roles.has(role)) { say('meaning', path, `a colour can't be called ${role}: ${taken.has(role) ? 'the style uses that name for something else' : 'use small letters, numbers and dashes, without on- or -text'}`); continue; }
    words(`${path}/use`, c.use, 200);
    const wrong = (['light', 'dark'] as const).filter(t => c[t] !== undefined && !HEX.test(c[t]!)); for (const t of wrong) say('meaning', `${path}/${t}`, `${path}/${t} should be a colour such as #5aa6e6, not "${c[t]}"`);
    if (!wrong.length) roles.add(role);
  }
  for (const [what, r] of Object.entries(kit.nature ?? {})) if (!roles.has(r)) say('meaning', `/nature/${what}`, `there is no colour role called ${r}. There is: ${[...roles].join(', ')}`);
  if (kit.nature?.first && kit.nature.first === kit.nature.second) say('meaning', '/nature/second', `first and second are both ${kit.nature.first}, and they are there to tell two things apart`);
  const sections = kit.sections ?? {}, inSection = (path: string, s?: string) => { if (s !== undefined && !Object.hasOwn(sections, s)) say('meaning', `${path}/section`, `there is no section called ${s}. ${Object.keys(sections).length ? `There is: ${Object.keys(sections).join(', ')}` : 'This kit has none'}`); };
  for (const [id, s] of Object.entries(sections)) { if (!NAME.test(id)) say('meaning', `/sections/${id}`, `a section can't be called ${id}: use small letters, numbers and dashes, and start with a letter`); words(`/sections/${id}/title`, s.title, 40); words(`/sections/${id}/about`, s.about, 200); }
  for (const [role, c] of colours) inSection(`/colours/${role}`, c.section);
  // A colour that looks like another one says the wrong thing. The style's own only count if the kit draws with them: lookalikes finds the rest in a scene.
  if (!out.length) {
    const dyed = tokens(dye(source, kit)), own = new Set(colours.map(c => c[0])), used = inParts(kit), all = dyed.roles.filter(r => own.has(r) || used.has(r)), section = (r: string) => kit.colours?.[r]?.section, together = (a: string, b: string) => !section(a) || !section(b) || section(a) === section(b);
    for (const t of dyed.themes) all.forEach((a, i) => { for (const b of all.slice(i + 1)) if ((own.has(a) || own.has(b)) && together(a, b) && apart(dyed.colour(a, t), dyed.colour(b, t)) < ALIKE) { const mine = own.has(b) ? b : a; say('colour', `/colours/${mine}/${t}`, `${a} and ${b} look the same in the ${t} theme, so a viewer can't tell what the colour means`); } });
  }

  // Half a translation shows two languages in one picture.
  for (const [lang, t] of Object.entries(kit.words ?? {})) {
    const path = `/words/${lang}`; if (!/^[a-z]{2,3}(-[A-Za-z0-9]{2,8})*$/.test(lang)) { say('meaning', path, `${lang} is not a language code, such as es`); continue; }
    if (t.title !== undefined) words(`${path}/title`, t.title, 60); if (t.about !== undefined) words(`${path}/about`, t.about, 400);
    for (const [id, p] of Object.entries(t.parts ?? {})) { if (!Object.hasOwn(kit.parts ?? {}, id) && !Object.hasOwn(style.parts, id)) say('meaning', `${path}/parts/${id}`, `there is no part called ${id}`); words(`${path}/parts/${id}/name`, p.name, 30); if (p.use !== undefined) words(`${path}/parts/${id}/use`, p.use, 300); }
    for (const [id, s] of Object.entries(t.sections ?? {})) { if (!Object.hasOwn(sections, id)) say('meaning', `${path}/sections/${id}`, `there is no section called ${id}`); words(`${path}/sections/${id}/title`, s.title, 40); words(`${path}/sections/${id}/about`, s.about, 200); }
    for (const id of Object.keys(t.arrows ?? {})) if (!Object.hasOwn(style.arrows, id)) say('meaning', `${path}/arrows/${id}`, `there is no arrow called ${id}. There is: ${Object.keys(style.arrows).join(', ')}`);
    for (const id of Object.keys(t.backgrounds ?? {})) { if (!Object.hasOwn(kit.backgrounds ?? {}, id)) say('meaning', `${path}/backgrounds/${id}`, `there is no background called ${id}`); words(`${path}/backgrounds/${id}`, t.backgrounds![id], 200); }
    const missing = Object.keys(kit.parts ?? {}).filter(id => !Object.hasOwn(t.parts ?? {}, id) || !t.parts![id].use); if (missing.length) say('language', path, `${lang} has no name or no use for ${missing.join(', ')}. A viewer reads both, so a scene would mix two languages`);
  }

  /** What turns and what is repeated names values that are there, and there isn't too much of it. */
  const follows = (shapes: Shape[], path: string, takes: Record<string, Taken> = {}, who: string, limit: number) => {
    const names = Object.keys(takes), there = names.length ? `It takes: ${names.join(', ')}` : 'It takes none'; let all = 0;
    shapes.forEach((s, i) => {
      for (const [n, where] of [[s.turn, 'turn'], [s.repeat?.times, 'repeat/times']] as const) if (typeof n === 'string' && !Object.hasOwn(takes, n)) say('meaning', `${path}/${i}/${where}`, `${n} is not a value that ${who} takes. ${there}`);
      if (!s.repeat) { all++; return; }
      const { times, columns } = s.repeat, most = value(times, Object.fromEntries(names.map(n => [n, takes[n].to])), 0); all += Math.round(most);
      if (most < 0 || typeof times === 'string' && takes[times]?.from < 0) say('meaning', `${path}/${i}/repeat/times`, 'nothing can be drawn less than 0 times');
      if (columns !== undefined && !(Number.isInteger(columns) && columns > 0)) say('meaning', `${path}/${i}/repeat/columns`, `there can't be ${columns} columns: use a whole number from 1`);
    });
    if (all > limit) say('meaning', path, `${who} has ${all} shapes when all that repeats is there, and ${limit} fit`);
  };
  /** The room that a part takes, wherever its values are: at both ends, and on the way round. */
  const sweep = (p: OwnPart) => {
    const at = (k: number) => Object.fromEntries(Object.entries(p.takes ?? {}).map(([n, { from, to }]) => [n, from + (to - from) * k])), some = p.takes ? Array.from({ length: 25 }, (_, k) => art(p, at(k / 24))).filter(a => a.strokes.length) : [art(p)], xs = some.flatMap(a => a.strokes.flatMap(s => s.points.map(q => q[0])));
    return { half: Math.max(...some.map(a => a.half)), top: Math.min(...some.map(a => a.top)), bottom: Math.max(...some.map(a => a.bottom)), wide: Math.max(...xs) - Math.min(...xs) };
  };
  const list = Object.entries(kit.parts ?? {}), known = [...roles].join(', ');
  if (list.length > MOST_PARTS) say('meaning', '/parts', `there are ${list.length} parts, and a kit can have ${MOST_PARTS}`);
  for (const [id, p] of list) {
    const path = `/parts/${id}`, role = (r: string, where: string, more = '') => { if (!roles.has(r)) say('meaning', where, `there is no colour role called ${r}. There is: ${more}${known}`); }, before = out.length;
    if (!NAME.test(id)) say('meaning', path, `a part can't be called ${id}: use small letters, numbers and dashes, and start with a letter`);
    words(`${path}/name`, p.name, 30); words(`${path}/use`, p.use, 300); role(p.role, `${path}/role`); inSection(path, p.section);
    p.shapes.forEach((s, i) => { const at = `${path}/shapes/${i}`; if ('fill' in s && s.fill && !['page', 'ink'].includes(s.fill)) role(s.fill, `${at}/fill`, 'page, ink, '); if (s.on) role(s.on, `${at}/on`); if (s.kind === 'circle' && [s.r].flat().some(r => r <= 0) || s.kind === 'box' && s.size.some(n => n <= 0)) say('meaning', at, `${at} has no size`); });
    (p.blocks ?? []).forEach((b, i) => { const at = `${path}/blocks/${i}`; role(b.role, `${at}/role`); if ((b.kind === 'box' ? b.size : [b.r, b.height]).some(n => n <= 0)) say('meaning', at, `${at} has no size`); });
    for (const [name, { from, to }] of Object.entries(p.takes ?? {})) {
      const at = `${path}/takes/${name}`; if (!NAME.test(name)) say('meaning', at, `a value can't be called ${name}: use small letters, numbers and dashes, and start with a letter`);
      if (!(from < to)) say('meaning', at, `${name} goes from ${from} to ${to}, so there is nothing for it to change`);
      if (!p.shapes.some(s => s.turn === name || s.repeat?.times === name)) say('meaning', at, `${id} takes ${name}, and no shape uses it. Name it in the turn of a shape, or in the times of its repeat`);
    }
    follows(p.shapes, `${path}/shapes`, p.takes, id, MOST_SHAPES);
    if (out.length > before) continue;
    // Where a shape goes past the room, one by one, because that is what has to be moved.
    p.shapes.forEach((s, i) => {
      const { half, top, bottom } = sweep({ ...p, shapes: [s] }), over = [half > ROOM.x + 5 && `${Math.round(half)} to the side, and there is room for ${ROOM.x}`, top < ROOM.top - 5 && `up to y ${Math.round(top)}, and the top is ${ROOM.top}`, bottom > ROOM.bottom + 5 && `down to y ${Math.round(bottom)}, and it stands on ${ROOM.bottom}`].filter(Boolean);
      if (over.length) say('outside', `${path}/shapes/${i}`, `the ${s.kind} goes ${over.join('; ')}`);
    });
    for (const [i, b] of (art(p).blocks ?? []).entries()) if (Math.abs(b.at[0]) + b.w / 2 > FLOOR.side + .5 || Math.abs(b.at[1]) + b.d / 2 > FLOOR.side + .5 || b.up < 0 || b.up + b.h > FLOOR.height + .5) say('outside', `${path}/blocks/${i}`, `the block leaves its room: ${FLOOR.side} to every side of the middle, and from the floor to ${FLOOR.height}`);
    const { wide, top, bottom } = sweep(p), high = bottom - top;
    if (Math.max(wide, high) < 60) say('small', path, `${id} is ${Math.round(wide)} by ${Math.round(high)}, and there is room for ${2 * ROOM.x} by ${ROOM.bottom - ROOM.top}. Beside other parts it would look tiny`);
  }

  const papers = Object.entries(kit.backgrounds ?? {}), [LEAST, MOST, WEIGHT] = [24, 400, 60_000];
  if (papers.length > 12) say('meaning', '/backgrounds', `there are ${papers.length} backgrounds, and a kit can have 12`);
  for (const [id, b] of papers) {
    const path = `/backgrounds/${id}`, before = out.length, role = (r: string, where: string, more = '') => { if (r === 'ink') say('meaning', where, 'ink is too dark for a background: words go on it'); else if (r !== 'page' && !roles.has(r)) say('meaning', where, `there is no colour role called ${r}. There is: ${more}${known}`); };
    if (!NAME.test(id) || id === 'plain') say('meaning', path, id === 'plain' ? 'plain is the page without a background, so choose another name' : `a background can't be called ${id}: use small letters, numbers and dashes, and start with a letter`);
    words(`${path}/use`, b.use, 200); if (b.fill !== undefined) role(b.fill, `${path}/fill`);
    if (!b.fill && !b.tile) say('meaning', path, `${id} has no fill and no tile, so it would look like plain`);
    if (!b.tile) continue;
    const [w, h] = b.tile.size; if (![w, h].every(n => n >= LEAST && n <= MOST)) { say('meaning', `${path}/tile/size`, `a tile goes from ${LEAST} to ${MOST}, and this one is ${w} by ${h}`); continue; }
    follows(b.tile.shapes, `${path}/tile/shapes`, {}, id, MOST_TILE); if (out.length > before) continue;
    b.tile.shapes.forEach((s, i) => {
      const at = `${path}/tile/shapes/${i}`; if ('fill' in s && s.fill) role(s.fill, `${at}/fill`, 'page, ');
      if (s.kind === 'circle' && [s.r].flat().some(r => r <= 0) || s.kind === 'box' && s.size.some(n => n <= 0)) { say('meaning', at, `${at} has no size`); return; }
      if (plain(s, {}).flatMap(outline).some(([x, y]) => Math.abs(x) > w || Math.abs(y) > h)) say('outside', at, `the ${s.kind} reaches past the next tile. 0, 0 is the middle, so it has up to ${w} to each side and ${h} up and down`);
    });
    const size = out.length > before ? 0 : ground(b)(1280, 720).length;
    if (size > WEIGHT) say('meaning', `${path}/tile`, `${id} takes ${Math.round(size / 1000)} thousand characters to draw, and every frame of a film has it. At most ${WEIGHT / 1000}: make the tile larger, or its shapes simpler`);
  }
  return out;
}
