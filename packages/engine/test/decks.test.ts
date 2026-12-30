// What a deck does beyond its words: how one slide takes the place of another, scenes that fill a slide, pictures, and the newer layouts.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { kit as clean } from '../../../packs/clean/src/kit.js';
import { kit as sketchbook } from '../../../packs/sketchbook/src/kit.js';
import { root } from '../../../tools/lib.ts';
import { open } from '../../../tools/open.ts';
import { loadProject } from '../../../tools/project.ts';
import { connect } from '../src/index.ts';
import { CHANGES, between } from '../src/change.ts';
import { decks } from '../src/deck.ts';
import type { Style } from '../src/style.ts';

const STYLES = [clean, sketchbook].map(k => k.style as Style), make = (style = STYLES[0]!, films = {}) => decks(style, films), deck = (slides: object[], more: object = {}): any => ({ id: 'test', title: 'A test', slides, ...more });
const one = { layout: 'title', title: 'One' }, two = { layout: 'title', title: 'Two' };

test('a change starts with one picture and ends with the other, to the letter', () => {
  const { slides } = make().show(deck([one, two])), [a, b] = slides.map(s => s.film.frame(s.film.beats[0]!.rest, false)) as [string, string];
  for (const how of CHANGES) { assert.equal(between(a, b, how, 0), how === 'cut' ? b : a, how); assert.equal(between(a, b, how, 1), b, how); if (how !== 'cut') { const mid = between(a, b, how, .5); assert.match(mid, />One</); assert.match(mid, />Two</); assert.match(mid, /^<svg viewBox="0 0 1280 720" role="img" aria-label="Two">/); } }
  assert.match(between(a, b, 'fade', .5), /<g opacity="0.5">/); assert.match(between(a, b, 'push', .5), /translate\(-640 0\)[^]*translate\(640 0\)/); assert.match(between(a, b, 'push', .5, true), /translate\(640 0\)[^]*translate\(-640 0\)/);
});
test('the change of the deck is that of every slide but the first, unless one says its own', () => {
  const how = (d: object) => make().show(d as any).slides.map(s => s.change?.how); assert.deepEqual(how(deck([one, two, one])), [undefined, undefined, undefined]);
  assert.deepEqual(how(deck([one, two, { ...one, change: 'push' }, { ...two, change: 'cut' }], { change: 'fade' })), [undefined, 'fade', 'push', undefined]); assert.equal(make().show(deck([one, two], { change: 'fade' })).slides[1]!.change!.time, STYLES[0]!.motion.change);
  assert.match(make().checkDeck(deck([one], { change: 'spin' })).join(), /no change called spin/); assert.match(make().checkDeck(deck([{ ...one, change: 'spin' }])).join(), /slide 1: there is no change called spin/);
});

const lone = (extra: object = {}) => ({ id: 'lone', alt: 'Two parts', nodes: [{ id: 'a', kind: 'person', at: [0, 0], label: 'Anna' }, { id: 'b', kind: 'note', at: [1, 0], label: 'A note' }], edges: [], tall: { at: { a: [0, 0], b: [0, 1] } }, steps: [{ say: ['Anna is here.'], show: ['a'] }, { say: ['And so is a note.'], show: ['b'] }], ...extra });
const filmsOf = (scenes: Record<string, any>) => (connect({ ...clean, films: {} } as any, scenes, {}, {}, false) as any).films;
/** The films of a project, in its own style and kits. */
const opened = async (project: string): Promise<Record<string, any>> => { const p = await loadProject(`${root}/projects/${project}`), { films } = open(p).kit; return Object.fromEntries(Object.keys(p.scenes).map(id => [id, films[id]])); };
/** What the group that holds the drawing does to it. */
const drawn = (svg: string) => { const [, x, y, k] = svg.match(/<g transform="translate\((\S+) (\S+)\) scale\((\S+)\)">/)!; return { x: +x, y: +y, k: +k }; };
test('a scene that fills its slide is as large as it can be, and stays where it is from step to step', async () => {
  const all: Record<string, any> = { ...await opened('hands-on'), ...await opened('little-science'), ...await opened('how-it-works'), ...filmsOf({ lone: lone() }) }, films = all;
  for (const id of Object.keys(all)) for (const title of [undefined, 'A title']) {
    const { film, stops, name } = make(STYLES[0], films).show(deck([{ scene: id, fill: true, title }]), true).slides[0]!, bare = films[id].bare; if (title) assert.equal(name, title);
    for (const tall of [false, true]) {
      const [W, H] = tall ? [720, 960] : [1280, 720], frames = stops.map(n => film.frame(film.beats[n]!.rest, tall)), { x, y, k } = drawn(frames[0]!), it = bare.extent(tall, 1, stops.length), foot = /<rect x="0" y="([\d.]+)" width="\d+" height="[\d.]+" fill="var\(--ink\)"\/>/.exec(frames[0]!), floor = foot ? +foot[1]! : H;
      for (const f of frames) assert.deepEqual(drawn(f), { x, y, k }, `${id} moves`);
      const box = [it.x * k + x, it.y * k + y, (it.x + it.w) * k + x, (it.y + it.h) * k + y]; assert.ok(box[0]! >= 35 && box[1]! >= (title ? 110 : 27) && box[2]! <= W - 35 && box[3]! <= floor - 26, `${id} ${tall}: ${box}`);
      assert.ok(k === 3 || it.w * k > .85 * (W - 72) || it.h * k > .85 * (floor - (title ? 170 : 56) - 28), `${id} ${tall} is small`);
    }
  }
  const { film } = make(STYLES[0], films).show(deck([{ scene: 'lone', fill: true }])).slides[0]!, wide = film.frame(film.beats[1]!.rest, false); assert.equal(wide.match(/And so is a note\./g)!.length, 1, 'said once, in the band');
  assert.equal(make(STYLES[0], films).show(deck([{ scene: 'lone' }])).slides[0]!.film, films.lone, 'without it, as it was');
});
test('a handle is where the pointer finds it, also when the drawing is larger', async () => {
  const films = await opened('hands-on'), boards = films; let n = 0;
  for (const id of Object.keys(boards)) { const { film } = make(STYLES[0], films).show(deck([{ scene: id, fill: true }])).slides[0]!, t = film.beats.at(-1)!.rest, { x, y, k } = drawn(film.frame(t, false, { values: {} })); (film.dials?.(t, {}, false) ?? []).forEach((d, i) => { const was = films[id].dials(t, {}, false)[i]; if (!d.handle) return; n++; for (const [is, had] of [[d.handle.at, was.handle.at], [d.handle.where(d.to), was.handle.where(d.to)]] as const) { assert.ok(Math.abs(is[0] - had[0] * k - x) < .1); assert.ok(Math.abs(is[1] - had[1] * k - y) < .1); } }); }
  assert.ok(n > 0);
});
test('what can’t be read from the back is told', () => {
  const nodes = Array.from({ length: 54 }, (_, i) => ({ id: `n${i}`, kind: 'note', at: [i % 6, Math.floor(i / 6)], label: `Number ${i}` })), films = filmsOf({ many: { id: 'many', alt: 'Many', nodes, edges: [], tall: { at: Object.fromEntries(nodes.map((x, i) => [x.id, [i % 3, Math.floor(i / 3)]])) } }, lone: lone() });
  assert.match(make(STYLES[0], films).checkDeck(deck([{ scene: 'many', fill: true, title: 'All' }])).join(), /slide 1: its letters would be \d+ high in the \w+ version, and it takes 18/); assert.deepEqual(make(STYLES[0], films).checkDeck(deck([{ scene: 'lone', fill: true, title: 'Two' }])), []);
  assert.match(make(STYLES[0], films).checkDeck(deck([{ scene: 'lone', title: 'Two' }])).join(), /only if it fills/); assert.match(make(STYLES[0], films).checkDeck(deck([{ scene: 'lone', fill: true, title: 'A title that goes on and on, far beyond anything that somebody could say in one breath or read on a wall' }])).join(), /the title in the \w+ version is too long/);
});
