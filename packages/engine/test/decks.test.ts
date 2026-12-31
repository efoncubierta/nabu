// What a deck does beyond its words: how one slide takes the place of another, scenes that fill a slide, pictures, and the newer layouts.
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { test } from 'node:test';
import { kit as clean } from '../../../packs/clean/src/kit.js';
import { kit as sketchbook } from '../../../packs/sketchbook/src/kit.js';
import { root } from '../../../tools/lib.ts';
import { open } from '../../../tools/open.ts';
import { loadProject } from '../../../tools/project.ts';
import { connect } from '../src/index.ts';
import { wide } from '../src/boxes.ts';
import { CHANGES, between } from '../src/change.ts';
import { decks } from '../src/deck.ts';
import { counted, layouts } from '../src/layouts.ts';
import { sheets } from '../src/slides.ts';
import { WASH } from '../src/photos.ts';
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
test('a style that puts no parts on a board draws the ones of cards as in a flat scene, and one that has neither says so', () => {
  const style = STYLES[0]!, cards = deck([{ layout: 'cards', title: 'x', cards: [{ name: 'a', part: 'note' }, { name: 'b' }] }]), board = { ...style.board, part: undefined }, flat = { ...style, board } as Style, frame = (s: Style) => { const { film } = make(s).show(cards).slides[0]!; return film.frame(film.end, false); };
  assert.ok(frame(flat).includes(style.views.flat!.part({ s: 1.7 } as any, [0, 0], 'note', { here: 1, rise: 1, face: 1 }).match(/<path[^>]*>/)![0]));
  assert.deepEqual(make(flat).checkDeck(cards), []);
  assert.match(make({ ...flat, views: {} } as Style).checkDeck(cards).join(), /draws no parts on cards/);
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

const DOT = 'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==', shot = (more: object = {}) => ({ data: DOT, w: 1600, h: 1000, alt: 'A screen', own: true, ...more }), book = (more: object = {}) => ({ pictures: { it: shot(more) } });
const said = (slides: object[], more: object) => make().checkDeck(deck(slides, more)).join('\n'), alone = { layout: 'picture', picture: 'it' };
test('a picture is written out in the deck, says what it shows and whose it is, and is not too heavy', () => {
  assert.equal(said([alone], book()), ''); assert.match(said([alone], {}), /no picture called it/); assert.match(said([{ ...alone, picture: 'toString' }], book()), /no picture called toString/);
  for (const data of ['https://x.org/a.png', 'data:image/svg+xml;base64,AAAA', 'data:image/png;base64,"><script>']) assert.match(said([alone], book({ data })), /JPEG, PNG or WebP/);
  assert.match(said([alone], book({ data: undefined, file: 'a.png' })), /still a file, a.png/); assert.match(said([alone], book({ alt: ' ' })), /needs alt/); assert.match(said([alone], book({ own: false })), /whose it is/); assert.equal(said([alone], book({ own: undefined, by: 'NASA, public domain' })), '');
  assert.match(said([alone], book({ w: 2400 })), /2000 are the most/); assert.match(said([alone], book({ h: undefined })), /size in dots/); assert.match(said([alone], book({ data: `data:image/png;base64,${'A'.repeat(6_000_000)}` })), /too heavy together.*it \(6000022\)/);
  assert.match(said([{ layout: 'title', title: 'x', picture: 'it', part: 'note' }], book()), /not both/); assert.match(said([{ layout: 'points', title: 'x', points: ['a'], picture: 'it' }], book()), /points are not read well/); assert.match(said([{ ...alone, frame: 'tv' }], book()), /no frame called tv/);
});
/** Where a picture is on the slide, and what is seen of it. */
const shown = (svg: string) => { const m = svg.match(/<svg x="(\S+)" y="(\S+)" width="(\S+)" height="(\S+)" viewBox="(\S+) (\S+) (\S+) (\S+)"/)!.slice(1).map(Number) as number[]; return { at: m.slice(0, 4), seen: m.slice(4) }; };
test('a picture keeps its proportions, and stays on the slide with its title and its frame', () => {
  for (const [w, h] of [[1600, 1000], [1000, 2000], [2000, 400], [1000, 1000]]) for (const frame of [undefined, 'window', 'phone']) for (const title of [undefined, 'A title']) for (const tall of [false, true]) {
    const { film, name } = make().show(deck([{ ...alone, frame, title }], book({ w, h }))).slides[0]!, f = film.frame(9, tall), { at, seen } = shown(f), [x, y, W, H] = at as [number, number, number, number], [SW, SH] = tall ? [720, 960] : [1280, 720]; assert.equal(name, title ?? 'A screen');
    assert.ok(Math.abs(W / H - seen[2]! / seen[3]!) < .02, 'nothing is stretched'); assert.ok(x >= 0 && y >= 0 && x + W <= SW! + .1 && y + H <= SH! + .1); if (title) assert.ok(y - (frame === 'window' ? 36 : frame ? 23 : 0) > 125, `${y} is over the title`);
    assert.match(f, title ? /aria-label="A title. A screen"/ : /aria-label="A screen"/);
  }
});
test('marks come one at a time, with their words beside the picture and never over it', () => {
  const marks = [{ at: [.1, .1, .2, .1], say: 'Here it starts to go wrong, a little after noon' }, { at: [.7, .8, .3, .2], say: 'And here it ends' }], of = (m: object[]) => [{ ...alone, title: 'A screen', marks: m, notes: ['a', 'b', 'c'].slice(0, m.length + 1) }];
  const { film, stops, notes } = make().show(deck(of(marks), book())).slides[0]!; assert.deepEqual([stops.length, notes], [3, ['a', 'b', 'c']]); assert.match(said([{ ...of(marks)[0], notes: ['a'] }], book()), /3 stops and 1 notes/);
  for (const tall of [false, true]) stops.forEach(n => {
    const f = film.frame(film.beats[n]!.rest, tall), { at, seen } = shown(f), [x, y, w, h] = at as [number, number, number, number], say = wordsAt(f).filter(t => t.px >= 28 && t.y > 170); assert.equal(say.length > 0, n > 0); assert.equal(/fill-rule="evenodd"/.test(f), n > 0);
    for (const t of say) assert.ok(tall ? t.y - t.px > y + h : t.x > x + w, `${t.says} lies on the picture`);
    if (n) { const [mx, my, mw, mh] = marks[n - 1]!.at as [number, number, number, number]; assert.ok(seen[0]! <= mx * 1600 + 1 && seen[1]! <= my * 1000 + 1 && seen[0]! + seen[2]! >= (mx + mw) * 1600 - 1 && seen[1]! + seen[3]! >= (my + mh) * 1000 - 1, 'the mark is in sight'); assert.ok(seen[2]! < 1600); }
  });
  for (const at of [[.9, 0, .2, .1], [0, 0, 0, .1], [-.1, 0, .2, .1], [0, 0, 1], ['a', 0, 1, 1]]) assert.match(said(of([{ at, say: 'x' }]), book()), /mark 1 is not inside/);
  assert.match(said(of([{ at: [0, 0, 1, 1], say: 'word '.repeat(80) }]), book()), /what is said about mark 1 in the wide version is too long/);
});
test('words over a picture can be read, on a white one and on a black one', async () => {
  const lum = (c: number[]) => { const [r, g, b] = c.map(n => { const s = n / 255; return s <= .04045 ? s / 12.92 : ((s + .055) / 1.055) ** 2.4; }) as [number, number, number]; return .2126 * r + .7152 * g + .0722 * b; }, hex = (s: string) => [1, 3, 5].map(i => parseInt(s.slice(i, i + 2), 16));
  for (const pack of ['clean', 'sketchbook']) { 
    for (const theme of ['light', 'dark']) { const text = await readFile(`${root}/packs/${pack}/tokens.json`, 'utf8'), of = (name: string) => hex(new RegExp(`"name": "${name}",[^}]*?"${theme}": "(#[0-9a-fA-F]{6})"`).exec(text)![1]!), ink = lum(of('ink')), bg = of('bg');
      for (const under of [0, 255]) for (const wash of [WASH, .9]) { const back = lum(bg.map(c => c * wash + under * (1 - wash))), ratio = (Math.max(ink, back) + .05) / (Math.min(ink, back) + .05); assert.ok(ratio >= 4.5, `${pack} ${theme} on ${under}: ${ratio}`); } } }
  for (const [i, style] of STYLES.entries()) for (const layout of ['title', 'section', 'statement', 'close']) { const s = { layout, title: 'Some words that go on', text: 'And then a few more, to see where they end when there are many of them', picture: 'it' }, d = deck([s], book({ by: 'Somebody, CC BY 4.0' })); if (make(style).checkDeck(d).length) assert.fail(make(style).checkDeck(d).join());
    for (const tall of [false, true]) { const f = make(style).show(d).slides[0]!.film.frame(9, tall); assert.match(f, /url\(#nabu-wash-/); for (const w of wordsAt(f).filter(w => !w.says.startsWith('Somebody'))) assert.ok(tall ? w.y <= 595 : w.x + wide(w.says, w.px, style.letters.name) < 819, `${i} ${layout}: ${w.says}`); } }
});

/** The places that a change gives to what both slides have. */
const goes = (svg: string) => [...svg.matchAll(/<g transform="translate\((\S+) (\S+)\) scale\((\S+)\) translate\((\S+) (\S+)\)">/g)].map(m => ({ to: [+m[1]!, +m[2]!], k: +m[3]!, from: [-m[4]!, -m[5]!] }));
test('what is in a picture is all of the picture, and the long example has no problems', async () => {
  const all: Record<string, any> = { ...await opened('hands-on'), ...await opened('little-science'), ...await opened('how-it-works') };
  for (const film of Object.values(all)) for (const tall of [false, true]) for (const t of [film.beats[0].rest, film.beats.at(-1).from + .3, film.end]) assert.ok(film.frame(t, tall).endsWith(`>${film.bits(t, tall).map((b: any) => b.art).join('')}</svg>`));
  const { kit } = open(await loadProject(`${root}/projects/why-caches-lie`)) as any, talk = JSON.parse(await readFile(`${root}/projects/why-caches-lie/decks/why-caches-lie.json`, 'utf8')); assert.equal(talk.slides.length, 15); assert.deepEqual(decks(kit.style, kit.films).checkDeck(talk), []);
  const words = make().show(deck([two, fresh(4, 'cards'), fresh(4, 'quote'), { layout: 'code', title: 'x', code: 'a\nb', marks: [{ lines: 1, say: 'y' }] }])).slides; for (const { film } of words) assert.ok(film.frame(.4, false).endsWith(`>${film.bits!(.4, false).map(b => b.art).join('')}</svg>`));
});
test('what both slides have goes in a straight line to its new place and size, and the rest fades', () => {
  const films = filmsOf({ one: lone({ id: 'one' }), two: lone({ id: 'two', nodes: [{ id: 'b', kind: 'note', at: [0, 0], label: 'A note' }, { id: 'a', kind: 'note', at: [1, 0], label: 'Anna' }, { id: 'c', kind: 'person', at: [2, 0], label: 'New' }], steps: [{ say: ['Now'] }], tall: { at: { a: [0, 0], b: [0, 1], c: [0, 2] } } }) }), { slides } = make(STYLES[0], films).show(deck([{ scene: 'one' }, { scene: 'two', fill: true }], { change: 'carry' })); assert.equal(slides[1]!.change!.how, 'carry');
  const [a, b] = slides.map(s => s.film) as [any, any], ta = a.beats.at(-1).rest, tb = b.beats[0].rest, parts = { from: a.bits(ta, false), to: b.bits(tb, false) }, at = (k: number) => between(a.frame(ta, false), b.frame(tb, false), 'carry', k, false, parts);
  assert.equal(at(0), a.frame(ta, false)); assert.equal(at(1), b.frame(tb, false));
  const middle = (all: any[], id: string) => { const { place: p } = all.find(x => x.id === id); return [p.x + p.w / 2, p.y + p.h / 2, p.w]; }, [x0, y0, w0] = middle(parts.from, 'part:b') as [number, number, number], [x1, y1, w1] = middle(parts.to, 'part:b') as [number, number, number];
  const near = (k: number) => goes(at(k)).find(g => Math.abs(g.from[0]! - x1) < .2 && Math.abs(g.from[1]! - y1) < .2)!, half = near(.5); assert.ok(Math.hypot(half.to[0]! - (x0 + x1) / 2, half.to[1]! - (y0 + y1) / 2) < .3); assert.ok(Math.abs(half.k - (w0 / w1 + 1) / 2) < .01); assert.ok(Math.abs(near(.001).to[0]! - x0) < .5 && Math.abs(near(.001).k - w0 / w1) < .01);
  // Anna was a person and is a note now, so only her name goes with her, and nobody is there twice at full strength.
  const both = parts.to.filter((x: any) => x.place && parts.from.some((y: any) => y.id === x.id && y.like === x.like)).map((x: any) => x.id); assert.deepEqual(both, ['part:b', 'name:b', 'name:a']); assert.equal(goes(at(.5)).length, 3); assert.ok(!/>New</.test(at(.4)) && />New</.test(at(.9)));
});
test('in scenes that build on each other, an arrow that was there stays, and so does the band at the foot', () => {
  const edges = [{ from: 'a', to: 'b', kind: 'flows', label: 'gives' }], films = filmsOf({ one: lone({ id: 'one', edges }), two: lone({ id: 'two', nodes: [...lone().nodes, { id: 'c', kind: 'note', at: [2, 0], label: 'More' }], edges: [...edges, { from: 'b', to: 'c', kind: 'flows' }], tall: { at: { a: [0, 0], b: [0, 1], c: [0, 2] } }, steps: [{ say: ['All of it, said in other words'] }] }) }), { slides } = make(STYLES[0], films).show(deck([{ scene: 'one', fill: true }, { scene: 'two', fill: true }])), [a, b] = slides.map(s => s.film) as [any, any];
  const f = between(a.frame(a.end, false), b.frame(b.end, false), 'carry', .5, false, { from: a.bits(a.end, false), to: b.bits(b.end, false) }); assert.equal(f.match(/>gives</g)!.length, 1); assert.equal(f.match(/fill="var\(--ink\)"\/>/g)!.length, 1); assert.equal(goes(f).length, 7, 'two parts, their names, the arrow, its label and the band');
});
test('a title with the same words moves, and without anything in common it fades', () => {
  const { slides } = make().show(deck([{ layout: 'title', title: 'Two' }, { layout: 'cards', title: 'Two', cards: [{ name: 'a' }, { name: 'b' }] }, one])), [a, b, c] = slides.map(s => ({ svg: s.film.frame(s.film.beats[0]!.rest, false), bits: s.film.bits!(s.film.beats[0]!.rest, false) })) as [any, any, any], go = (x: any, y: any, how: 'carry' | 'fade', k = .5) => between(x.svg, y.svg, how, k, false, { from: x.bits, to: y.bits });
  assert.equal(goes(go(a, b, 'carry')).length, 1); assert.equal(go(a, b, 'carry').match(/>Two</g)!.length, 1); assert.equal(go(b, c, 'carry'), go(b, c, 'fade')); assert.equal(between(a.svg, b.svg, 'carry', .5), between(a.svg, b.svg, 'fade', .5));
});
test('zoom goes into the part that both slides have', () => {
  const films = filmsOf({ one: lone({ id: 'one' }), two: lone({ id: 'two', nodes: [{ id: 'b', kind: 'note', at: [0, 0], label: 'A note' }, { id: 'z', kind: 'person', at: [1, 1], label: 'Z' }], tall: { at: { b: [0, 0], z: [0, 1] } }, steps: [{}] }) }), [a, b] = ['one', 'two'].map(id => films[id]) as [any, any], ta = a.beats.at(-1).rest, tb = b.beats[0].rest, parts = { from: a.bits(ta, false), to: b.bits(tb, false) }, p = parts.from.find((x: any) => x.id === 'part:b').place, [first] = goes(between(a.frame(ta, false), b.frame(tb, false), 'zoom', .5, false, parts));
  assert.ok(Math.abs(first!.to[0]! - p.x - p.w / 2) < .1 && Math.abs(first!.to[1]! - p.y - p.h / 2) < .1);
});
test('no sheet for paper has an id of the page or of another sheet', () => {
  // The slides on the screen are hidden while it prints, and what is painted with something hidden is not painted.
  const show = make().show(deck([{ layout: 'title', title: 'One', picture: 'it' }, { layout: 'close', title: 'Two', picture: 'it' }], book())), ids = (s: string) => [...s.matchAll(/ id="([^"]+)"/g)].map(m => m[1]!), page = show.slides[0]!.film, all = [page.frame(page.end, false), ...sheets(show)].map(ids);
  assert.ok(all.every(x => x.length)); assert.equal(new Set(all.flat()).size, all.flat().length); for (const s of sheets(show)) for (const [, id] of s.matchAll(/url\(#([^)]+)\)/g)) assert.ok(ids(s).includes(id!));
});
test('a scene whose camera moves can fill its slide, and what leaves its frame does not cover the title', () => {
  const films = filmsOf({ it: lone({ steps: [{ say: ['Anna is here.'], show: ['a', 'b'] }, { say: ['Look at this.'], camera: { on: 'a', zoom: 2 } }] }) }), { checkDeck, show } = make(STYLES[0], films);
  assert.deepEqual(checkDeck(deck([{ scene: 'it', fill: true }])), []);
  assert.match(show(deck([{ scene: 'it', fill: true }])).slides[0]!.film.frame(99, false), /<svg [^>]*viewBox="0 0 1280 720"[^>]*><g|<svg x=/);
  assert.match(checkDeck(deck([{ scene: 'it', fill: true, title: 'With a title' }])).join(), /its camera moves, so all of its frame has to fit/);
});
test('whose a picture is and the sign of the deck never lie over each other', () => {
  const by = 'Photograph by Somebody Quite Long, Museum, CC BY-SA 4.0';
  for (const style of STYLES) for (const tall of [false, true]) for (const sign of ['Nabu', 'Annual meeting of the society for things that go wrong, Valencia, 12 March 2027']) for (const marks of [undefined, [{ at: [.1, .1, .3, .3], say: 'Look' }]]) {
    const d = deck([{ layout: 'picture', title: 'It', picture: 'it', ...(marks ? { marks } : {}) }], { sign, ...book({ by, own: undefined }) }), words = wordsAt(make(style).show(d).slides[0]!.film.frame(99, tall)), credit = words.find(w => w.says === by)!, mine = words.find(w => w.says === sign)!;
    assert.ok(credit && mine); assert.ok(Math.abs(credit.y - mine.y) > 24 || mine.x + wide(sign, mine.px, style!.letters.note) + 20 < credit.x || credit.x + wide(by, credit.px, style!.letters.note) + 20 < mine.x, `${tall} ${sign}`);
  }
});
test('in a carry, what is quiet on one slide only gets quiet little by little, and a background both have stays and reaches the edges', () => {
  const split = (steps: object[], more: object = {}) => { const films = filmsOf({ it: lone({ steps, ...more }) }), [a, b] = make(STYLES[0], films).show(deck([{ scene: 'it', to: 1, fill: true }, { scene: 'it', from: 2, fill: true }], { change: 'carry' })).slides.map(s => s.film) as [any, any], ta = a.beats[0].rest, tb = b.beats[1].rest; return (k: number) => between(a.frame(ta, false), b.frame(tb, false), 'carry', k, false, { from: a.bits(ta, false), to: b.bits(tb, false) }); };
  /** How much of Anna's name is there: all the groups around it, one times the other. */
  const seen = (svg: string) => { const open: number[] = []; for (const m of svg.matchAll(/<g([^>]*)>|<\/g>|>Anna</g)) { if (m[0] === '>Anna<') return open.reduce((x, y) => x * y, 1); if (m[0] === '</g>') open.pop(); else open.push(+(/opacity="([^"]+)"/.exec(m[1]!)?.[1] ?? 1)); } return 0; };
  const show = { show: ['a', 'b'] }, dim = split([show, { highlight: ['b'] }]), back = split([{ ...show, highlight: ['b'] }, {}]);
  assert.ok(seen(dim(.001)) > .97 && seen(dim(.5)) < .8 && seen(dim(.5)) > .45 && seen(dim(.999)) < .32); assert.ok(seen(back(.001)) < .32 && seen(back(.5)) > .45 && seen(back(.5)) < .8 && seen(back(.999)) > .97);
  // From one edge of the slide to the other, and in the middle of the change as at its end. A tall column makes the drawing smaller.
  const squares = split([{ show: ['a'] }, { show: ['b'] }], { background: 'squares' }), grid = (s: string) => s.match(/<path d="M20 0V720[^>]*>/)?.[0]; assert.ok(grid(squares(0))); assert.ok(squares(.5).includes(grid(squares(1))!)); assert.ok(!/<g opacity="[^"]*"><g transform[^>]*><rect/.test(squares(.5)));
  const five = ['a', 'b', 'c', 'd', 'e'], column = filmsOf({ it: lone({ background: 'squares', nodes: five.map((id, i) => ({ id, kind: 'note', at: [i, 0], label: id })), tall: { at: Object.fromEntries(five.map((id, i) => [id, [0, i]])) }, steps: [{ say: ['All'] }] }) }), f = make(STYLES[0], column).show(deck([{ scene: 'it', fill: true, title: 'Five' }])).slides[0]!.film.frame(99, true);
  assert.match(f, /^<svg[^>]*><rect[^>]*\/><rect[^>]*\/><path d="M20 0V960/);
});
test('what gets much smaller on its way is never drawn with lines that are too thick', () => {
  const bit = (w: number, art: string): any => ({ id: 'part:moon', like: 'moon', place: { x: 0, y: 0, w, h: w }, art }), was = [bit(400, '<g id="big"/>')], is = [bit(20, '<g id="little"/>')], page = (b: any[]) => `<svg viewBox="0 0 1280 720" role="img" aria-label="Moon">${b[0].art}</svg>`;
  for (const [from, to] of [[was, is], [is, was]] as const) for (let k = .05; k < 1; k += .05) { const art = between(page(from), page(to), 'carry', k, false, { from, to }), little = /scale\(([\d.]+)\)[^>]*>(?:<g opacity="([\d.]+)">)<g id="little"/.exec(art); assert.match(art, /id="big"/); if (little) assert.ok(+little[1]! < 2, `it is drawn ${little[1]} times larger`); }
});
