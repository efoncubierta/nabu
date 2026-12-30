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
import { counted, layouts } from '../src/layouts.ts';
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

/** Every word of a picture, with the room it takes. */
const wordsAt = (svg: string) => [...svg.matchAll(/<text x="([-\d.]+)" y="([-\d.]+)"([^>]*)>([^<]*)</g)].map(m => ({ x: +m[1]!, y: +m[2]!, px: +(m[3]!.match(/font-size[=:]"?([\d.]+)/)?.[1] ?? 0), says: m[4]! }));
const fresh = (n: number, layout: string): any => layout === 'number' ? { layout, number: '97 %', title: 'x '.repeat(n) } : layout === 'quote' ? { layout, title: 'word '.repeat(n), by: 'An old joke' } : { layout, title: 'Cards', cards: Array.from({ length: 2 + n % 3 }, () => ({ name: 'A name', text: 'word '.repeat(n) })) };
test('a number, a quote and cards hold the longest words that the checker lets through', () => {
  for (const [i, style] of STYLES.entries()) for (const layout of ['number', 'quote', 'cards']) for (const more of [0, 1, 2]) {
    const { checkDeck, show } = make(style); let n = 1; while (n < 300 && !checkDeck(deck([fresh(n + 3, layout)])).length) n += 3;
    assert.ok(n > 3 && n < 300, `${layout} never fills`); const slide = fresh(n, layout); if (layout === 'cards') slide.cards.length = Math.min(slide.cards.length, 2 + more);
    if (checkDeck(deck([slide])).length) continue; const { film } = show(deck([slide], { sign: 'The sign' })).slides[0]!;
    for (const tall of [false, true]) { const all = wordsAt(film.frame(film.beats.at(-1)!.rest, tall)), sign = all.find(w => w.says === 'The sign')!, rest = all.filter(w => w !== sign && w.says.trim()); assert.ok(rest.length > 1); for (const w of rest) assert.ok(w.y > 40 && w.y < sign.y - 16, `${i} ${layout} ${tall}: ${w.says} at ${w.y}, the sign at ${sign.y}`); }
  }
});
test('cards arrive one at a time, and there are two to four', () => {
  const card = (name: string) => ({ name, text: 'It is so', part: 'note' }), cards = ['Ann', 'Bob', 'Cid'].map(card), { film, stops } = make().show(deck([{ layout: 'cards', title: 'Three', cards }])).slides[0]!; assert.deepEqual(stops, [0, 1, 2]);
  stops.forEach((n, i) => { const f = film.frame(film.beats[n]!.rest, false); assert.deepEqual(['Ann', 'Bob', 'Cid'].map(x => f.includes(`>${x}<`)), [true, i > 0, i > 1]); });
  for (const n of [1, 5]) assert.match(make().checkDeck(deck([{ layout: 'cards', title: 'x', cards: Array.from({ length: n }, () => card('a')) }])).join(), /room for two to four/);
  assert.match(make().checkDeck(deck([{ layout: 'cards', title: 'x', cards: [card('a'), { name: 'b', part: 'ghost' }] }])).join(), /no part called ghost/);
});
test('a number counts up to what is written, with its marks where they were', () => {
  for (const w of ['97 %', '-3.5 °C', '1,250,000', '1.250.000 €', '0.125', '+12,5 %', 'x40', '1 250', '1969', 'None', '3 in 4', '5–10', '12345678901234567890']) { assert.equal(counted(w, 1), w); assert.equal(counted(w, 2), w); }
  assert.equal(counted('97 %', 0), '0 %'); assert.equal(counted('97 %', .5), '49 %'); assert.equal(counted('-3.5 °C', 0), '-0.0 °C'); assert.equal(counted('0.125', .1), '0.013'); assert.equal(counted('1,250,000', .5), '625,000'); assert.equal(counted('1,250,000', .8), '1,000,000');
  for (const w of ['None', '3 in 4', '5–10', '12345678901234567890']) assert.equal(counted(w, .2), w);
  const { film, name } = make().show(deck([{ layout: 'number', number: '97 %', title: 'never ask' }])).slides[0]!; assert.equal(name, '97 % never ask'); assert.match(film.frame(0, false), />0 %</); assert.match(film.frame(0, false), /aria-label="97 % never ask"/); assert.match(film.frame(film.beats[0]!.rest, false), />97 %</);
  assert.match(make().checkDeck(deck([{ layout: 'number', number: '1,250,000,000,000,000 euros a year', title: 'x' }])).join(), /number in the wide version is too long/); assert.match(make().checkDeck(deck([{ layout: 'number', number: ' ', title: 'x' }])).join(), /no number/);
});
test('a style can draw a layout its own way, and one that knows nothing of them still works', () => {
  const own = { ...STYLES[0]!, more: { quote: (o: { tall: boolean }) => ({ ...layouts(STYLES[0]!).quote(o), art: '<g id="mine"/>' }) } } as Style; assert.match(make(own).show(deck([fresh(3, 'quote')])).slides[0]!.film.frame(9, false), /id="mine"/);
  const bare = { ...STYLES[0]!, board: { ...STYLES[0]!.board, part: undefined } } as Style; make(bare).show(deck([{ layout: 'cards', title: 'x', cards: [{ name: 'a', part: 'note' }, { name: 'b' }] }])).slides[0]!.film.frame(9, true);
});
