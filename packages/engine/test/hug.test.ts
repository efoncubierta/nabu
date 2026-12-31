// A frame that hugs its drawing: how large the drawing gets, what stays where it was, and that a kit asks for it.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { kit as clean } from '../../../packs/clean/src/kit.js';
import { connect } from '../src/index.ts';
import { dress, join } from '../src/kits.ts';
import { framed } from '../src/filming.ts';
import type { Film } from '../src/player.ts';

const own = (more: object = {}): any => ({ id: 'mine', title: 'Mine', about: 'A kit', base: 'clean', ...more });
/** What draws, with frames that hug or without. */
const kitOf = (frame?: 'fit'): any => { const style: any = { ...clean.style }; dress(style, { kit: own(frame ? { frame } : {}) }); return connect({ ...clean, style, films: {} } as any, {}, {}, {}, false); };
const HUGS = kitOf('fit'), PLAIN = kitOf(), high = (svg: string) => +/viewBox="0 0 \S+ (\S+)"/.exec(svg)![1]!;
const put = (svg: string) => { const m = /<g transform="translate\((\S+) (\S+)\)(?: scale\((\S+)\))?">/.exec(svg.replace(/^<svg[^>]*>/, '')); return m ? { x: +m[1]!, y: +m[2]!, k: +(m[3] ?? 1) } : { x: 0, y: 0, k: 1 }; };
const caption = (svg: string) => [...svg.matchAll(/<text[^>]*>(?:One|It moves)[^<]*<\/text>/g)].map(m => m[0]).join('');
const G = (at: [number, number], size: [number, number], more: object = {}) => ({ id: 'g', kind: 'axes', name: 'Page', about: 'Where', at, size, x: [0, 10], y: [0, 10], ticks: [0, 0], ...more });
const dot = (x: number | string, y: number | string, id = 'b') => ({ id, kind: 'dot', on: 'g', role: 'main', at: [x, y], name: id, about: 'It is here' });
const board = (more: object = {}): any => ({ id: 'b', alt: 'Two dots', values: {}, items: [G([500, 300], [300, 200]), dot(0, 0), dot(10, 10, 'c')], steps: [{ show: ['b'], say: ['One'] }, { show: ['c'], say: ['It moves'] }], tall: { g: { at: [260, 400], size: [200, 200] } }, ...more });
const filmOf = (s: any, kit = HUGS): Film => kit.sceneFilm(s);

test('a drawing grows, the paper that is left over goes, and its frame is the same in all the steps', () => {
  for (const tall of [true, false]) {
    const f = filmOf(board()), was = filmOf(board(), PLAIN), all = f.beats.map(b => f.frame(b.rest, tall)), [a, b] = all as [string, string];
    assert.equal(high(a), high(b)); assert.ok(high(a) < high(was.frame(0, tall)) || !tall); assert.deepEqual(put(a), put(b), 'nothing jumps'); assert.ok(put(a).k > 1.5 && put(a).k <= 1.8, `${put(a).k}`);
    assert.equal(caption(a), caption(was.frame(was.beats[0]!.rest, tall)), 'the words of the step stay where they are, and as large');
  }
});
test('it stands in the middle, however wide it is', () => {
  for (let w = 120; w < 680; w += 13) { const s = board({ items: [G([500, 300], [300, 200]), { id: 'b', kind: 'area', on: 'g', from: 0, to: 10, y: 10, role: 'main', name: 'a', about: 'a' }, dot(5, 5, 'c')], tall: { g: { at: [30, 400], size: [w, 200] } } }), f = filmOf(s), it = f.bare!.extent(true, 1, 2), { x, k } = put(f.frame(9, true)), at = (it.x + it.w / 2) * k + x; assert.ok(it.w > 696 || Math.abs(at - 360) < 1, `${w}: ${at}`); }
});
test('it holds all that ever moves: on the way between two steps, by itself, and wherever a slider is left', () => {
  const s = (more: object, item: object) => board({ values: { x: 0 }, items: [G([500, 300], [300, 200]), item, dot(5, 0, 'c')], ...more }), ends = (svg: string) => { const { x, k } = put(svg); return [...svg.matchAll(/<circle cx="([\d.]+)"/g)].map(m => +m[1]! * k + x); };
  const slides = s({ dials: { x: { name: 'Place', from: 0, to: 30, step: 1, with: 'b', say: ['It moves'] } }, steps: [{ say: ['One'] }], tall: { g: { at: [60, 400], size: [200, 200] } } }, dot('x', 5)), f = filmOf(slides);
  for (const x of [0, 7, 30]) for (const at of ends(f.frame(f.beats[0]!.rest, true, { values: { x } }))) assert.ok(at > 10 && at < 710, `${x}: ${at}`);
  const goes = s({ steps: [{ say: ['One'] }, { set: { x: 10 }, say: ['It moves'] }], functions: { 'up(x)': 'sin(x / 10 * pi) * 19' } }, dot('x', 'up(x)')), g = filmOf(goes), { rest, from } = g.beats[1]!;
  for (let t = from; t < rest; t += .1) { const svg = g.frame(t, false), { y, k } = put(svg); for (const m of svg.matchAll(/<circle cx="[\d.]+" cy="(-?[\d.]+)"/g)) assert.ok(+m[1]! * k + y > 84 && +m[1]! * k + y < high(svg), `${t}`); }
});
test('the handle of a slider stays on what it holds', () => {
  const f = filmOf(board({ values: { x: 2 }, items: [G([500, 300], [300, 200]), dot('x', 5), dot(10, 10, 'c')], dials: { x: { name: 'Place', from: 0, to: 10, step: 1, with: 'b', grab: 'b', say: ['It moves'] } } })), t = f.beats[1]!.rest, [d] = f.dials!(t, {}, true), svg = f.frame(t, true, {}), { x, y, k } = put(svg), ring = /<circle cx="([\d.]+)" cy="([\d.]+)" r="40"/.exec(svg)!;
  assert.ok(Math.abs(+ring[1]! * k + x - d!.handle!.at[0]) < .2 && Math.abs(+ring[2]! * k + y - d!.handle!.at[1]) < .2); assert.notEqual(d!.handle!.where(9)[0], d!.handle!.at[0]);
});
test('words stop it, and what reaches both sides keeps its size', () => {
  const big = board({ items: [G([500, 300], [300, 200]), { id: 'b', kind: 'equation', name: 'n', about: 'a', at: [600, 300], size: 90, is: 'x' }, dot(10, 10, 'c')], tall: { g: { at: [260, 400], size: [200, 200] }, b: { at: [300, 500] } } }); assert.equal(put(filmOf(big).frame(9, true)).k, 1);
  const wide = board({ items: [G([0, 160], [1280, 300]), { id: 'b', kind: 'area', on: 'g', from: 0, to: 10, y: 10, role: 'main', name: 'Sea', about: 'a' }, dot(5, 5, 'c')], tall: { g: { at: [0, 300], size: [720, 300] } } }), now = filmOf(wide).frame(9, true); assert.deepEqual([put(now).k, put(now).x], [1, 0]); assert.ok(high(now) < 600, 'and only the paper below it goes');
  const full = board({ items: [G([0, 160], [1280, 560]), { id: 'b', kind: 'area', on: 'g', from: 0, to: 10, y: 10, role: 'main', name: 'Sea', about: 'a' }, dot(5, 5, 'c')], tall: { g: { at: [0, 160], size: [720, 800] } } }); assert.equal(filmOf(full).frame(9, true), filmOf(full, PLAIN).frame(9, true));
});
test('a diagram does the same, and one whose camera moves keeps its frame', () => {
  const s: any = { id: 'two', alt: 'Two', nodes: [{ id: 'a', kind: 'person', at: [0, 0] }, { id: 'b', kind: 'note', at: [1, 0] }], edges: [{ from: 'a', to: 'b', kind: 'flows' }], tall: { at: { a: [0, 0], b: [1, 0] } }, steps: [{ say: ['One'] }] }, now = filmOf(s).frame(9, true), was = filmOf(s, PLAIN).frame(9, true);
  assert.ok(high(now) < high(was)); assert.equal(caption(now), caption(was)); for (const b of filmOf(s).bits!(9, true)) if (b.place && b.id !== 'ground') assert.ok(b.place.y > 84, `${b.id} is below the words`);
  const moves = { ...s, steps: [{ say: ['One'] }, { say: ['It moves'], camera: { on: 'a', zoom: 2 } }] }; assert.equal(filmOf(moves).frame(9, true), filmOf(moves, PLAIN).frame(9, true));
});
test('a picture without its caption hugs too, and whoever wants the old frame can ask for it', () => {
  const s = board(), o = { tall: true, caption: false, trim: true }, now = HUGS.sceneFrame(s, 9, o), was = PLAIN.sceneFrame(s, 9, o); assert.ok(put(now).k > 1.4); assert.equal(HUGS.sceneFrame(s, 9, { ...o, whole: true }), was); assert.ok(high(HUGS.sceneStill(s, 2, { tall: false })) <= 720);
});
test('a slide is always as high, with the drawing as large in it, and a video fills its frame as before', () => {
  const a = filmOf(board()), b = filmOf(board(), PLAIN), say = clean.style.letters.say as any; for (const tall of [true, false]) { assert.equal(framed(a, say).frame(9, tall), framed(b, say).frame(9, tall)); const s = a.slide!.frame(9, tall), p = a.frame(9, tall); assert.equal(high(s), tall ? 960 : 720); assert.equal(put(s).k, put(p).k); assert.equal(caption(s), caption(p)); assert.ok(put(s).y >= put(p).y); } assert.equal(b.slide, undefined);
});
test('only a kit asks for it, also one of several, and it is gone when the kit is', () => {
  const style: any = { ...clean.style }, undo = dress(style, { kit: join([own(), own({ id: 'other', frame: 'fit' })]) }); assert.equal(style.frame, 'fit'); undo(); assert.equal(style.frame, undefined);
});
