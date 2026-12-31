import type { Axes, Board, BoardStep, Dial, Item } from '../board.ts';
import { size } from '../boxes.ts';
import { type Num, type Values, num, scope } from '../maths.ts';
import { stepsOf } from '../dials.ts';
import { LANGS, type Lang, langOf } from '../words.ts';
import type { Schema } from '../shape.ts';
import type { Nature } from '../style.ts';
import { type Figure, type FigureItem, type Made, type Piece, type Value, uses } from './figure.ts';

/** The figures that there are to draw with, and those that are in a set nobody asked for, each with the name of its set. */
export interface Stock { figures?: Record<string, Figure>; elsewhere?: Record<string, string>; /** What there is to draw with in the style and its kits, with what it is called first. */ parts?: Record<string, readonly [name: string, ...unknown[]]> }
const has = <A>(all: Record<string, A> | undefined, name: string): A | undefined => all && Object.hasOwn(all, name) ? all[name] : undefined;

/** Why a figure can't be drawn here, and which set to ask for. Nothing if it can. */
export function absent(name: string, { figures = {}, elsewhere = {} }: Stock): string | undefined {
  if (has(figures, name)) return undefined;
  const set = has(elsewhere, name), here = Object.keys(figures), more = Object.entries(elsewhere).map(([f, s]) => `${f} in the set ${s}`);
  if (set) return `is a figure called ${name}, which is in the set ${set}, and nobody asked for that set. Write it after the style: <style>,${set}`;
  return `is a figure called ${name}, and there is none called that. ${here.length ? `There is ${here.join(', ')}` : 'No set of figures was asked for'}${more.length ? `. After the style you can ask for ${more.join(', ')}` : ''}`;
}
/** The figures of a board that can't be drawn here. Look at this before the format, which knows only the figures that are here. */
export const strangers = (doc: { items?: unknown }, stock: Stock): { path: string; message: string }[] => !Array.isArray(doc.items) ? [] : doc.items.flatMap((i, n) => {
  if (i?.kind !== 'figure' || typeof i.figure !== 'string') return [];
  const why = absent(i.figure, stock); return why ? [{ path: `/items/${n}/figure`, message: `${i.id} ${why}` }] : [];
});

/** The format of a board, with the figures of some sets in the place where any figure goes. Each set has a format of its own, and its names stay apart from the others. */
export function withFigures(board: Schema, sets: { id: string; schema: Schema }[]): Schema {
  if (!sets.length) return board;
  const definitions = { ...board.definitions }, any = sets.map(({ id, schema }) => {
    const own = (x: any): any => Array.isArray(x) ? x.map(own) : x && typeof x === 'object' ? Object.fromEntries(Object.entries(x).map(([k, y]) => [k, k === '$ref' && typeof y === 'string' ? y.replace('#/definitions/', `#/definitions/${id}.`) : own(y)])) : x;
    for (const [name, d] of Object.entries(schema.definitions ?? {})) definitions[`${id}.${name}`] = own(d);
    return { $ref: own(schema).$ref } as Schema;
  });
  return { ...board, definitions: { ...definitions, FigureItem: { anyOf: any } } };
}

/** A board without figures: they are items now, for the wide version or for the tall one. */
export type Plain = Omit<Board, 'items' | 'tall' | 'dials'> & { items: Made[]; tall: NonNullable<Board['tall']>; dials?: Record<string, Held> };
/** A slider, with what else it takes hold of besides grab: a figure can have several handles that move together. */
export type Held = Dial & { also?: string[] };
/** What a figure says at a moment, for the values that a board has then. */
export type Told = { id: string; /** On screen while this is. */ with: string; says(raw: Values, on: Record<string, number>): string };
export type Unfolded = { board: Plain; wrong: string[]; told: Told[] };

/** What a slider takes hold of: handle, and handle2 for another one that moves with it. */
const HANDLE = /(^|\.)handle\d*$/;
/** Whether a piece goes by a name: its own, that of what it belongs to, such as row2 for row2.part1, or the name that several have but for their number, such as mark for mark1 and mark2. */
const goesBy = (id: string, name: string): boolean => id === name || id.startsWith(`${name}.`) || !/\d$/.test(name) && id.startsWith(name) && /^\d+(\.|$)/.test(id.slice(name.length));
const isFigure = (i: Item): i is FigureItem => i.kind === 'figure';
/** How far a drawing keeps from the caption and the sides, and how wide it is at the most. */
const PAGE = { wide: { x: 70, y: 180, w: 1140, h: 500 }, tall: { x: 45, y: 210, w: 630, h: 700 } }, WIDEST = 1080, EDGE = .02;
/** Letters of an equation, in pixels. */
const LETTERS = [26, 56];
/** More places than this for sliders that move together, and only some of each are looked at. */
const PLACES = 4000;

/** All the values a board can have when nothing is moving: after each step, wherever the sliders that matter can be then, and wherever a value that goes on by itself can stop. */
function* places(s: Board, matter: Set<string>): Generator<{ values: Values; where: string }> {
  const now = { ...s.values }, dials = Object.entries(s.dials ?? {}).filter(([v]) => matter.has(v) && Object.hasOwn(now, v)).map(([v, d]) => {
    const [from, to, step] = d.kind === 'switch' ? [0, 1, 1] : [d.from!, d.to!, d.step!], { all } = stepsOf({ from, to, step }, from); return { v, at: (n: number) => n >= all ? to : from + n * step, all, steps: undefined as number[] | undefined };
  });
  // With a slider, that says where it stops. Without one and without a step, it stops anywhere, and what takes whole numbers finds out here.
  for (const [v, { from, to, step = (to - from) / 24, steps }] of Object.entries(s.runs ?? {})) if (matter.has(v) && Object.hasOwn(now, v) && !dials.some(d => d.v === v) && from < to && step > 0) { const { all } = stepsOf({ from, to, step }, from); dials.push({ v, at: n => n >= all ? to : from + n * step, all, steps }); }
  const few = dials.reduce((n, d) => n * (d.all + 1), 1) > PLACES ? Math.max(2, Math.floor(PLACES ** (1 / dials.length)) - 1) : Infinity, ways = dials.map(d => { const n = Math.min(d.all, few); return Array.from({ length: n + 1 }, (_, k) => Math.round(d.at(Math.round(d.all * k / n)) * 1e9) / 1e9); });
  for (const [i, q] of s.steps.entries()) {
    const old = scope(s.functions, { ...now }); for (const [k, n] of Object.entries(q.set ?? {})) now[k] = num(n, old);
    yield { values: { ...now }, where: `step ${i + 1}` };
    const spin = function* (k: number, moved: Values): Generator<Values> { if (k === dials.length) { if (Object.keys(moved).length) yield moved; return; } const { steps } = dials[k]; if (steps && !steps.includes(i + 1)) { yield* spin(k + 1, moved); return; } for (const n of ways[k]) yield* spin(k + 1, { ...moved, [dials[k].v]: n }); };
    for (const moved of spin(0, {})) yield { values: { ...now, ...moved }, where: `step ${i + 1} with ${Object.entries(moved).map(([v, n]) => `${v} at ${n}`).join(' and ')}` };
  }
}

/** Whether some of a figure is on screen after a step, counting from 0. */
function shown(s: Board, id: string, step: number): boolean {
  const some = (list?: string[]) => !!list?.some(i => i === id || i.startsWith(`${id}.`)), first = s.steps.find(q => q.show?.includes(id) || q.hide?.includes(id)); let on = !first?.show?.includes(id);
  for (const q of s.steps.slice(0, step + 1)) { if (q.hide?.includes(id)) on = false; if (some(q.show)) on = true; } return on;
}
/** Where a value goes back while another one goes on by itself, after some step or with a slider at one of its ends. A fall of nearly all its range is no way back: it starts again, as after midnight. */
function wayBack(s: Board, { is, from, to }: Value, matter: string[], there: (step: number) => boolean): { step: number; by: string } | undefined {
  const now = { ...s.values };
  for (const [i, q] of s.steps.entries()) {
    const old = scope(s.functions, { ...now }); for (const [k, n] of Object.entries(q.set ?? {})) now[k] = num(n, old); if (!there(i)) continue;
    for (const [v, r] of Object.entries(s.runs ?? {})) {
      if (!matter.includes(v) || r.steps && !r.steps.includes(i + 1)) continue;
      const others = Object.entries(s.dials ?? {}).filter(([d]) => d !== v && matter.includes(d)).flatMap(([d, { kind, from, to }]) => (kind === 'switch' ? [0, 1] : [from!, to!]).map(n => ({ [d]: n })));
      for (const more of [{}, ...others]) { const all = Array.from({ length: 97 }, (_, k) => num(is, scope(s.functions, { ...now, ...more, [v]: r.from + (r.to - r.from) * k / 96 }))), size = to - from; if (all.some((x, k) => { const by = k ? x - all[k - 1] : 0; return by < -1e-6 && -by < size * .4 || r.back && by > 1e-6; })) return { step: i + 1, by: v }; }
    }
  }
}

/** Whether one figure is on screen whenever another one is: no step hides any of it, and it comes no later. */
function always(s: Board, one: string, other: string): boolean {
  const first = (id: string) => s.steps.findIndex(q => q.show?.some(i => i === id || i.startsWith(`${id}.`)));
  return !s.steps.some(q => q.hide?.some(i => i === one || i.startsWith(`${one}.`))) && first(one) <= first(other);
}

/** Turns the figures of a board into items. Without any, the board comes back as it was. */
export function unfold(s: Board, { tall, role, roles = [], nature, lang, ...stock }: { tall: boolean; role: string; /** Other colours, for a figure that needs two. */ roles?: string[]; nature?: Nature; lang?: string } & Stock): Unfolded {
  const figures = s.items.filter(isFigure), of = new Map<string, string>(), wrong: string[] = [], told: Told[] = [];
  if (!figures.length) return { board: (s.tall ? s : { ...s, tall: {} }) as Plain, wrong, told };
  const values = new Set(Object.keys(s.values ?? {})), functions = { ...s.functions }, own = (LANGS as readonly string[]).includes(langOf(lang)) ? langOf(lang) as Lang : 'en';
  const taken = [...values, ...Object.keys(functions)]; let first = 'fig'; while (taken.some(n => n.startsWith(first))) first += '_';
  const loose = figures.filter(f => !(tall ? s.tall?.[f.id]?.at : f.at)), page = PAGE[tall ? 'tall' : 'wide'], made = new Map<string, Made[]>();
  const named = new Set(s.steps.flatMap(q => [...q.show ?? [], ...q.hide ?? [], ...q.highlight ?? [], ...Object.keys(q.write ?? {})]));
  /** The dials that keep a value quiet. */
  const quiet = new Set(Object.entries(s.dials ?? {}).filter(([, d]) => d.quiet).map(([v]) => v));

  figures.forEach((f, n) => {
    const say = (text: string) => { wrong.push(`${f.id} ${text}`); }, figure = has(stock.figures, f.figure);
    if (!figure) return say(absent(f.figure, stock)!);
    const bad = figure.wrong(f.with); if (bad.length) return bad.forEach(say);
    const all = figure.values(f.with), matter = new Set<string>();
    // A sum that can't be read, or that uses what is not there.
    try { for (const v of all) for (const u of uses(v.is, functions)) { if (!values.has(u)) return say(`uses ${u}, which has no value`); matter.add(u); } } catch (e) { return void wrong.push(`${f.id}: ${(e as Error).message}`); }
    const most = new Map<string, number>(), least = new Map<string, number>(), seen = new Set<string>(), once = (key: string, text: string) => { if (!seen.has(key)) { seen.add(key); say(text); } };
    try {
      for (const { values: now, where } of places(s, matter)) {
        const v = scope(s.functions, now), at: Values = {}; let fine = true;
        for (const { name, called, is, from, to, whole, hint } of all) {
          const x = num(is, v), near = Math.round(x), here = `the ${called} of ${f.id} is ${Math.round(x * 1000) / 1000}, in ${where}`; at[name] = whole ? near : x;
          if (!Number.isFinite(x) || whole && Math.abs(x - near) > 1e-6 || x < from - 1e-6 || x > to + 1e-6) { fine = false; if (!seen.has(name)) { seen.add(name); wrong.push(`${here}. It takes ${whole ? 'a whole number' : 'a number'} ${to === Infinity ? `from ${from} up` : `from ${from} to ${to}`}${x > to && hint ? `. ${hint}` : ''}`); } continue; }
          most.set(name, Math.max(most.get(name) ?? -Infinity, at[name])); least.set(name, Math.min(least.get(name) ?? Infinity, at[name]));
        }
        const odd = fine && figure.odd(at, f.with); if (odd) once('odd', `${odd}. Seen in ${where}`);
      }
    } catch (e) { return void wrong.push(`${f.id}: ${(e as Error).message}`); }
    if (seen.size || all.length && !most.size) return;
    for (const v of all) { const b = v.onward && wayBack(s, v, uses(v.is, functions), k => shown(s, f.id, k)); if (b) wrong.push(`the ${v.called} of ${f.id} can't go back by itself, in step ${b.step} while ${b.by} goes on: ${v.onward}`); }

    // Its values become functions, because a function reads the values of the board whatever letters the sum around it uses.
    const mark = `${first}${n}_`, define = (name: string, takes: string[], body: string) => { functions[`${mark}${name}(${takes.join(', ')})`] = body; return `${mark}${name}`; };
    const sums = new Map(all.map(({ name, is, whole }): [string, Num] => { const steady = !uses(is, functions).length, k = steady && num(is, scope(s.functions, {})); return [name, typeof k === 'number' ? whole ? Math.round(k) : k : `${define(name, [`${mark}x`], whole === 'builds' ? `round(${is})` : `${is}`)}(0)`]; }));
    // Those without a place share the page: side by side if it is wide, one below the other if it is tall.
    const k = Math.max(0, loose.indexOf(f)), parts = Math.max(1, loose.length), gap = 50, cell = tall ? { x: page.x, y: page.y + k * (page.h + gap) / parts, w: page.w, h: (page.h + gap) / parts - gap } : { x: page.x + k * (page.w + gap) / parts, y: page.y, w: (page.w + gap) / parts - gap, h: page.h };
    const there = tall ? s.tall?.[f.id] : f, given = typeof there?.size === 'number' ? there.size : undefined, widest = Math.min(cell.w, figure.full ? Infinity : WIDEST), room = given === undefined ? { w: widest, h: cell.h } : { w: given, h: given * cell.h / widest, given: true }, mine = f.role ?? nature?.first ?? role;
    const { size: [w, h], items } = figure.draw(f.with, { tall, room, before: figures.slice(0, n).find(g => g.figure === f.figure && always(s, g.id, f.id))?.with, role: mine, warm: f.role ?? nature?.warm ?? role, cool: nature?.cool ?? role, hot: f.role ?? nature?.hot ?? nature?.warm ?? role, glow: f.role ?? nature?.glow ?? nature?.warm ?? role, sea: nature?.sea ?? nature?.cool ?? role, land: f.role ?? nature?.land ?? [nature?.second, nature?.first, nature?.warm].find(r => r && r !== (nature?.sea ?? nature?.cool)) ?? role, second: [nature?.second, nature?.first, nature?.warm, nature?.cool, ...roles].find(r => r && r !== mine) ?? mine, lang: own, choosable: !!f.choosable, of: k => sums.get(k)!, most: k => most.get(k)!, least: k => least.get(k)!, define });
    const high = given ?? Math.min(room.w, room.h * w / h), unit = high / w, [x, y] = (there?.at as [number, number] | undefined) ?? [cell.x + cell.w / 2, cell.y + cell.h / 2], edge = EDGE * Math.max(w, h);
    const axes: Made = { id: `${f.id}.axes`, kind: 'axes', name: f.figure, about: f.figure, at: [x - (w / 2 + edge) * unit, y - (h / 2 + edge) * unit], size: [(w + 2 * edge) * unit, (h + 2 * edge) * unit], x: [-edge, w + edge], y: [-edge, h + edge], ticks: [0, 0], when: 0, mute: true, figure: f.id };
    const full = (i: Piece): Made => ({ name: f.figure, about: f.figure, ...i, id: `${f.id}.${i.id}`, on: i.in === undefined ? axes.id : `${f.id}.${i.in}`, figure: f.id, ...(i.kind === 'space' ? { on: undefined, at: [x + (i.at[0] - w / 2) * unit, y + (h / 2 - i.at[1] - i.size[1]) * unit], size: [i.size[0] * unit, i.size[1] * unit] } : {}), ...(i.kind === 'equation' ? { size: Math.round(Math.max(LETTERS[0], Math.min(LETTERS[1], (i.size ?? .1) * unit))) } : {}), ...(f.choosable && !i.mute ? { choosable: true } : {}) }) as Made;
    const missing = new Set(items.flatMap(i => i.kind === 'part' && !has(stock.parts, i.part) ? [i.part] : [])); for (const m of missing) say(`is made of ${m}, and there is no part called that in this style or its kits`); if (missing.size) return;
    // What is never there is left out, except for what a slider takes hold of, and what a step names: a figure can draw less on a tall page.
    const out = [axes, ...items.filter(i => i.kind === 'space' || typeof i.when !== 'number' || i.when > 0 || HANDLE.test(i.id) || named.has(`${f.id}.${i.id}`)).map(full)]; made.set(f.id, out); for (const i of out) of.set(i.id, f.id);

    const plain = (name: string) => name.replace(/\d+$/, ''), lost = f.hush?.find(h => !all.some(v => v.name === h || plain(v.name) === h)); if (lost !== undefined) say(`has "hush" with ${lost}, and it has no value called that. There is ${[...new Set(all.map(v => plain(v.name)))].join(', ') || 'none'}`);
    const hushed = new Set(all.filter(v => uses(v.is, s.functions).some(u => quiet.has(u)) || f.hush?.some(h => h === v.name || h === plain(v.name))).map(v => v.name));
    told.push({ id: f.id, with: axes.id, says: (raw, on) => { const v = scope(s.functions, raw); return figure.says(Object.fromEntries(all.map(a => [a.name, num(a.is, v)])), f.with, { tall, room, lang: own, value: f.tells === 'value', hushed, there: name => out.some(i => on[i.id] > 0 && goesBy(i.id, `${f.id}.${name}`)), called: part => has(stock.parts, part)?.[0] ?? part }); } });
  });

  // Where something is wrong, the rest of the board can still be checked: an empty place stands for the figure.
  const lost = figures.filter(f => !made.has(f.id)), stub = (f: FigureItem): Made[] => [{ id: f.id, kind: 'axes', name: f.id, about: f.id, at: [0, 0], size: [1, 1], x: [0, 1], y: [0, 1], when: 0 } satisfies Axes & { when: 0 } as Made], gone = (id: string) => lost.some(f => id.startsWith(`${f.id}.`));
  const ids = [...of.keys()], under = (id: string) => of.has(id) ? ids.filter(i => i.startsWith(`${id}.`)) : ids.filter(i => goesBy(i, id));
  /** A figure, a row of one, or something else that has a name. In a step that shows and hides, the one that is named more closely decides: all of it but one row. */
  const spread = (list: string[] | undefined, but: string[] = []) => list?.filter(id => !gone(id)).flatMap(id => { const all = under(id); return all.length ? all.filter(i => !but.some(b => b.length > id.length && goesBy(i, b))) : [id]; });
  const steps = s.steps.map((q): BoardStep => { const said = { show: q.show, hide: q.hide, highlight: q.highlight }, out = { ...q }; for (const k of ['show', 'hide', 'highlight'] as const) if (said[k]) out[k] = spread(said[k], k === 'show' ? q.hide : k === 'hide' ? q.show : []); return out; });
  const dials = s.dials && Object.fromEntries(Object.entries(s.dials).map(([v, d]) => {
    const out: Held = { ...d }, home = made.has(d.with) ? d.with : of.get(d.with); if (home) out.with = `${home}.axes`;
    if (d.grab !== undefined && gone(d.grab)) delete out.grab;
    const held = d.grab !== undefined && !lost.some(f => f.id === d.grab) ? under(d.grab).filter(i => HANDLE.test(i)).sort() : [], from = [...new Set(held.map(i => i.replace(HANDLE, '')))]; if (lost.some(f => f.id === d.grab)) delete out.grab;
    if (from.length > 1) { wrong.push(`the slider for ${v} takes hold of ${d.grab}, which has more than one place for that. You have to say which: ${from.join(' or ')}`); delete out.grab; }
    else if (held.length) { const i = made.get(of.get(held[0])!)!.find(x => x.id === held[0])!; if (i.kind === 'line' && !i.to.some(n => uses(n, functions).includes(v))) wrong.push(`the slider for ${v} takes hold of ${d.grab}, and nothing there moves with ${v}`); [out.grab, ...out.also] = held; }
    return [v, out];
  }));
  const items = s.items.flatMap((i): Made[] => isFigure(i) ? made.get(i.id) ?? stub(i) : [i]);
  return { board: { ...s, functions, items, steps, ...(dials ? { dials } : {}), tall: { ...s.tall, ...Object.fromEntries(items.flatMap(i => (i.kind === 'axes' || i.kind === 'space') && (of.has(i.id) || lost.some(f => f.id === i.id)) ? [[i.id, { at: i.at, size: i.size }]] : [])) } }, wrong, told };
}
