// Fractions, and with them what the engine does for any figure: a few values become items that a board has already. What is measured here is what comes out, in the frame and in the checker.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { kit as clean } from '../../../packs/clean/src/kit.js';
import { kit as sketchbook } from '../../../packs/sketchbook/src/kit.js';
import { read } from '../../../tools/lib.ts';
import { withFigures } from '../../../packages/engine/src/figures/index.ts';
import { connect } from '../../../packages/engine/src/index.ts';
import { nearest } from '../../../packages/engine/src/dials.ts';
import { dress } from '../../../packages/engine/src/kits.ts';
import { shape } from '../../../packages/engine/src/shape.ts';
import { LANGS, speak } from '../../../packages/engine/src/words.ts';
import { set } from '../src/index.ts';

for (const k of [clean, sketchbook] as any[]) dress(k.style, { figures: [set] });
const raw = clean as any, kit: any = connect({ ...raw, films: {} }, {}), pencil: any = connect({ ...sketchbook as any, films: {} }, {});
const item = (w: object, more: object = {}) => ({ id: 'f', kind: 'figure', figure: 'fraction', with: w, ...more });
const board = (w: object, more: object = {}, rest: object = {}): any => ({ id: 'test', items: [item(w, more)], steps: [{ name: 'One', say: ['Look.'] }], ...rest });
const slider = (more: object = {}) => ({ name: 'It', with: 'f', from: 0, to: 8, step: 1, say: ['Move it.'], ...more });
const says = (s: object, pattern: RegExp) => assert.match(kit.checkScene(s).join('\n'), pattern);
const alt = (svg: string) => svg.match(/aria-label="([^"]*)"/)![1];
/** The pieces that can be chosen, and those that have colour. */
const pieces = (svg: string) => [...svg.matchAll(/<g data-id="([^"]+)"[^>]*>(.*?)(?=<g data-id|<\/svg>)/g)].map(m => ({ id: m[1], full: /opacity="0?\.6"/.test(m[2]) }));
const live = (s: object, values: object = {}, tall = false, k = kit) => { const f = k.sceneFilm(s); return f.frame(f.beats.at(-1).rest, tall, { values }); };
const full = (svg: string) => pieces(svg).filter(p => p.full).length;

test('a fraction has its parts and its colour, in every shape, style and layout', () => {
  for (const as of ['bar', 'circle', 'square'] as const) for (const [parts, taken] of [[1, 0], [1, 1], [2, 1], [3, 2], [7, 7], [8, 3], [12, 5], [24, 23]]) for (const tall of [false, true]) {
    const s = board({ parts, taken, as }), svg = live(s, {}, tall);
    assert.equal(pieces(svg).length, parts, `${as} ${taken}/${parts}`); assert.equal(full(svg), taken, `${as} ${taken}/${parts}`);
    for (const k of [kit, pencil]) { assert.deepEqual(k.checkScene(s), []); assert.doesNotMatch(live(s, {}, tall, k), /NaN|undefined|Infinity/); }
  }
});

test('equal parts are equal, whatever the shape and however many', () => {
  const area = (d: string) => { const p = d.slice(1, -1).split('L').map(q => q.split(' ').map(Number)); return Math.abs(p.reduce((n, a, i) => { const b = p[(i + 1) % p.length]; return n + a[0] * b[1] - b[0] * a[1]; }, 0)) / 2; };
  for (const as of ['bar', 'circle', 'square']) for (const parts of [1, 2, 3, 4, 5, 6, 8, 9, 12]) {
    const found = [...live(board({ parts, taken: parts, as })).matchAll(/<path d="(M[^"]+Z)" fill="var\([^"]*" opacity/g)].map(m => area(m[1])), middle = found.reduce((a, b) => a + b, 0) / parts;
    assert.equal(found.length, parts); for (const a of found) assert.ok(Math.abs(a / middle - 1) < .015, `${as} in ${parts}: ${found.map(Math.round)}`);
  }
});

test('sliders move how many are taken and in how many it is cut, to both ends', () => {
  const s = board({ parts: 'p', taken: 'min(t, p)' }, {}, { values: { p: 4, t: 3 }, dials: { p: slider({ from: 1 }), t: slider() } });
  assert.deepEqual(kit.checkScene(s), []);
  for (const [p, t] of [[1, 0], [1, 1], [2, 1], [5, 5], [8, 0], [8, 8]]) { const svg = live(s, { p, t }); assert.deepEqual([pieces(svg).length, full(svg)], [p, t], `${t} of ${p}`); assert.match(alt(svg), new RegExp(`${p === 1 ? 'Not cut' : `Equal parts: ${p}`}\\. Coloured: ${t}\\.`)); }
  // On its way from one number to another it is always whole pieces.
  const moving = board({ parts: 'p', taken: 't' }, {}, { values: { p: 4, t: 3 }, steps: [{ name: 'One' }, { name: 'Two', set: { p: 8, t: 6 } }] }), film = kit.sceneFilm(moving);
  for (let t = 0; t <= film.end; t += .05) { const n = pieces(film.frame(t, false, {})).length; assert.ok(n >= 4 && n <= 8); assert.doesNotMatch(film.frame(t, false), /NaN|Infinity/); }
  // The values of a board can have any name, and a figure never mixes them up with its own.
  const x = board({ parts: 'x', taken: 'f(x)', as: 'circle' }, {}, { values: { x: 6 }, functions: { 'f(x)': 'x - 2' } }); assert.deepEqual([pieces(live(x)).length, full(live(x))], [6, 4]);
});

test('a viewer can take hold of the end of the colour', () => {
  for (const as of ['bar', 'circle', 'square']) {
    const s = board({ parts: 8, taken: 't', as }, {}, { values: { t: 3 }, dials: { t: slider({ grab: 'f' }) } }); assert.deepEqual(kit.checkScene(s), []);
    for (const tall of [false, true]) { const [d] = kit.sceneFilm(s).dials(1, undefined, tall); for (let n = 0; n <= 8; n++) assert.equal(nearest(d, d.handle.where(n)), n, `${as} ${n}`); }
    assert.match(live(s), /data-dial="t" role="slider"/);
    const [two] = kit.sceneFilm(board({ parts: 4, taken: 't', as, wholes: 2 }, {}, { values: { t: 3 }, dials: { t: slider({ grab: 'f' }) } })).dials(1); for (let n = 0; n <= 8; n++) assert.equal(nearest(two, two.handle.where(n)), n, `${as} ${n} of two wholes`);
  }
  says(board({ parts: 8, taken: 3 }, {}, { values: { t: 3 }, dials: { t: slider({ grab: 'f' }) } }), /takes hold of f, and nothing there moves with t/);
  says(board({ compare: [{ parts: 8, taken: 't' }, { parts: 4, taken: 1 }] }, {}, { values: { t: 3 }, dials: { t: slider({ grab: 'f' }) } }), /say which: f\.row1 or f\.row2/);
});

test('fractions one below the other start and end together, and more than one whole goes beside', () => {
  const s = board({ compare: [{ parts: 4, taken: 3 }, { parts: 8, taken: 6 }] }), found = pieces(live(s));
  assert.deepEqual(kit.checkScene(s), []); assert.equal(found.length, 12); assert.equal(found[4].id, 'f.row2.part1');
  assert.equal(alt(live(s)), 'Row 1. A bar. Equal parts: 4. Coloured: 3. Row 2. A bar. Equal parts: 8. Coloured: 6.');
  const more = board({ parts: 4, taken: 5, wholes: 2 }); assert.deepEqual(kit.checkScene(more), []); assert.deepEqual([pieces(live(more)).length, full(live(more))], [8, 5]); assert.equal(alt(live(more)), '2 bars. Equal parts in each: 4. Coloured: 5.');
});

test('what makes no sense is refused, and it says what to change', () => {
  says(board({ parts: 8, taken: 9 }), /f has 9 of 8 parts in one bar.*"wholes": 2/); assert.throws(() => live(board({ parts: 8, taken: 9 })), /9 of 8/);
  says(board({ parts: 4, taken: -1 }), /taken of f is -1.*from 0 /); says(board({ parts: 2.5, taken: 1 }), /parts of f is 2.5.*whole number/); says(board({ parts: 0, taken: 0 }), /parts of f is 0.*from 1 to 24/);
  says(board({ parts: 40, taken: 1 }), /from 1 to 24.*square/); assert.deepEqual(kit.checkScene(board({ parts: 100, taken: 37, as: 'square' })), []);
  says(board({ parts: 4 }), /f needs parts and taken/); says(board({ parts: 4, taken: 1, compare: [] }), /can't be both/); says(board({ compare: [{ parts: 4, taken: 1 }] }), /from 2 to 6/); says(board({ parts: 4, taken: 1, wholes: 1.5 }), /wholes/);
  says(board({ parts: 'q', taken: 1 }), /f uses q, which has no value/); says(board({ parts: '4 +', taken: 1 }), /can't read the sum/);
  // Wherever a slider or a step can take it, and in which place.
  says(board({ parts: 'p', taken: 3 }, {}, { values: { p: 4 }, dials: { p: slider({ from: 1 }) } }), /f has 3 of 1 parts.*step 1 with p at 1/); says(board({ parts: 'p', taken: 3 }, {}, { values: { p: 4 }, steps: [{ name: 'One' }, { set: { p: 2 } }] }), /step 2/);
  says(board({ parts: 8, taken: 't' }, {}, { values: { t: 1 }, dials: { t: slider({ step: .5 }) } }), /taken of f is 0.5.*with t at 0.5/);
  // The other mistakes of the board are told too, and a part that is not there.
  says(board({ parts: 8, taken: 9 }, {}, { steps: [{ show: ['nobody'] }] }), /nobody[^]*9 of 8/); says(board({ parts: 8, taken: 3 }, {}, { steps: [{ highlight: ['f.part9'] }] }), /f\.part9, which does not exist/);
  assert.deepEqual([...new Set(kit.problems(board({ parts: 8, taken: 3 }, { at: [100, 400], size: 900 })).map((p: any) => p.path))], ['/items/0'], 'a problem of a piece is at the figure');
});

test('a step can show, hide and light a figure or one of its pieces, and all of it comes at once', () => {
  const s = board({ parts: 24, taken: 5, write: true }, {}, { steps: [{ name: 'One', say: ['Look.'], show: ['f'], hide: ['f.value'] }, { name: 'Two', highlight: ['f.part3'] }, { name: 'Three', show: ['f.value'] }, { name: 'Four', hide: ['f'] }] }), film = kit.sceneFilm(s), at = (n: number) => film.frame(film.beats[n].rest, false, {});
  assert.deepEqual(kit.checkScene(s), []); assert.ok(film.beats[1].from < 6, 'one by one it would take half a minute');
  assert.equal(at(1).match(/opacity="0?\.28"/g)!.length > 24, true); assert.doesNotMatch(at(0), />24</); assert.match(at(2), />24</); assert.equal(pieces(at(3)).length, 0);
  assert.equal(alt(at(0)), 'A bar. Equal parts: 24. Coloured: 5.'); assert.equal(alt(at(2)), 'A bar. Equal parts: 24. Coloured: 5. That is 5/24.', 'what is written can be heard'); assert.equal(alt(at(3)), '');
});

test('choosing a piece says nothing about the answer', () => {
  const s = board({ parts: 4, taken: 3 }, { choosable: true }), film = kit.sceneFilm(s), t = film.beats[0].rest;
  assert.deepEqual(film.thing('f.part4', t), { id: 'f.part4', what: 'part', name: 'Part 4', about: 'One of the equal parts.' }); assert.equal(film.thing('f.axes', t), undefined);
  assert.match(film.frame(t, false, { chosen: 'f.part4' }), /data-id="f\.part4" role="button" tabindex="0" aria-pressed="true" aria-label="Part 4"/);
});

test('it says itself in six languages, from its values, and gives the fraction only if it is asked to', () => {
  const seen = new Set<string>();
  for (const lang of LANGS) { const undo = speak(raw.style, lang), k: any = connect({ ...raw, films: {} }, {}); try {
    for (const as of ['bar', 'circle', 'square']) for (const [parts, taken, wholes] of [[8, 3, 1], [4, 7, 2], [1, 1, 1]]) {
      const look = alt(live(board({ parts, taken, wholes, as }), {}, false, k)), value = alt(live(board({ parts, taken, wholes, as }, { tells: 'value' }), {}, false, k));
      assert.doesNotMatch(look, /\/|[{}]|undefined/); assert.ok(look.includes(String(taken)) && (parts === 1 || look.includes(String(parts))), look); assert.ok(value.startsWith(look) && value.includes(`${taken}/${parts}`), value); assert.ok(!seen.has(look), look); seen.add(look);
    } } finally { undo(); } }
  // What an author wrote goes first, and a board without a figure still needs it.
  assert.equal(alt(live(board({ parts: 8, taken: 3 }, {}, { alt: 'Half a pizza is left' }))), 'Half a pizza is left. A bar. Equal parts: 8. Coloured: 3.');
  says({ id: 'x', items: [], steps: [{}] }, /no alt text/);
});

test('a quiet slider is kept quiet by the figure too', () => {
  const s = (more: object = {}) => board({ parts: 8, taken: 't', ...more }, { tells: 'value' }, { values: { t: 3 }, dials: { t: slider({ quiet: true }) } });
  assert.equal(alt(live(s())), 'A bar. Equal parts: 8.'); assert.deepEqual(kit.checkScene(s()), []); says(s({ write: true }), /f\.value writes t, which its slider keeps quiet/);
  const deep = board({ parts: 'n(t)', taken: 1 }, {}, { values: { t: 3 }, functions: { 'n(a)': 'a + 1' }, dials: { t: slider({ quiet: true }) } }); assert.equal(alt(live(deep)), 'A bar. In equal parts. Coloured: 1.');
});

test('it finds its place, wide and tall, and an author can give another', () => {
  const box = (svg: string) => { const xs = [...svg.matchAll(/<path d="(M[^"]+)" fill="none"/g)].flatMap(m => m[1].match(/-?[\d.]+ -?[\d.]+/g)!.map(p => +p.split(' ')[0])); return [Math.min(...xs), Math.max(...xs)].map(Math.round); };
  assert.deepEqual(box(kit.sceneStill(board({ parts: 4, taken: 1 }, { at: [640, 400], size: 700 }))), [290, 990]);
  assert.deepEqual(box(kit.sceneStill(board({ parts: 4, taken: 1 }, { at: [640, 400], size: 700 }, { tall: { f: { at: [360, 500], size: 400 } } }), 1, { tall: true })), [160, 560]);
  const two = { ...board({ parts: 4, taken: 1, as: 'circle' }), items: [item({ parts: 4, taken: 1, as: 'circle' }), { ...item({ parts: 3, taken: 1, as: 'square' }), id: 'g' }] };
  for (const k of [kit, pencil]) assert.deepEqual(k.checkScene(two), []); assert.equal(pieces(live(two)).length, 7);
});

test('the format knows a figure, and a board without one is drawn from the same object as before', () => {
  const schema = withFigures(JSON.parse(read('packages/engine/schema/board.json')), [{ id: 'maths', schema: JSON.parse(read('figures/maths/schema.json')) }]), wrong = (s: object) => shape(schema, s).map(p => p.message).join('\n');
  assert.equal(wrong({ nabu: 1, ...board({ parts: 8, taken: 3 }, { at: [640, 400], size: 700 }) }), ''); assert.match(wrong(board({ parts: 8, taken: 3, as: 'pie' })), /bar/); assert.match(wrong(board({ parts: 8, takes: 3 })), /did you mean taken/);
});

test('the crayon of a style stays inside a small circle, up to its left edge', () => {
  const s = board({ parts: 5, taken: 5, as: 'circle' }, { at: [640, 400], size: 80 }, { tall: { f: { at: [360, 500], size: 80 } } });
  for (const [tall, cx, cy] of [[false, 640, 400], [true, 360, 500]] as const) {
    const strokes = [...live(s, {}, tall, pencil).matchAll(/<path d="(M[^"]+)" fill="none" stroke="var\(--(?!outline|ink|muted)[^"]*" stroke-width="([\d.]+)"/g)]; assert.ok(strokes.length > 10);
    for (const [, d, w] of strokes) for (const p of d.match(/-?[\d.]+ -?[\d.]+/g)!) { const [x, y] = p.split(' ').map(Number); assert.ok(Math.hypot(x - cx, y - cy) + +w * .3 <= 40 + 1.5, `${x} ${y}`); }
  }
});

test('any parts can have the colour, and the next ones another', () => {
  for (const as of ['bar', 'circle', 'square']) for (const tall of [false, true]) {
    const s = board({ parts: 8, which: [6, 1, 4], as }), found = pieces(live(s, {}, tall)); assert.deepEqual(found.filter(p => p.full).map(p => p.id), ['f.part1', 'f.part4', 'f.part6']);
    const two = board({ parts: 8, taken: 't', second: { taken: 's', role: 'done' }, as }, {}, { values: { t: 3, s: 2 }, dials: { t: slider({ to: 6 }), s: slider({ to: 2 }) } }), of = (role: string, v: object) => (live(two, v, tall).match(new RegExp(`fill="var\\(--${role}\\)" opacity`, 'g')) ?? []).length, done = (v: object) => of('done', v);
    for (const x of [s, two]) assert.deepEqual(kit.checkScene(x), []); assert.deepEqual([of('main', { t: 6, s: 2 }), done({ t: 6, s: 2 }), done({ t: 0, s: 1 }), done({ s: 0 })], [6, 2, 1, 0]); assert.doesNotMatch(live(two, {}, tall, kit), /NaN/);
  }
  assert.equal(alt(live(board({ parts: 8, which: [6, 1, 4] }))), 'A bar. Equal parts: 8. Coloured: 3, in places 1, 4, 6.'); assert.equal(alt(live(board({ parts: 8, taken: 3, second: { taken: 2, role: 'done' } }))), 'A bar. Equal parts: 8. Coloured: 3. In another colour: 2.');
  says(board({ parts: 8, which: [9] }), /9 of 8/); says(board({ parts: 8, which: [1, 1] }), /each of them once/); says(board({ parts: 8, which: [1], taken: 2 }), /which says it all/); says(board({ parts: 8, taken: 7, second: { taken: 2, role: 'done' } }), /9 of 8/); says(board({ parts: 8, taken: 1, second: { taken: 1, role: 'gold' } }), /unknown role gold/);
});

/** What a step says. */
const told = (s: any, step = -1, values?: object) => { const f = kit.sceneFilm(s); return alt(f.frame(f.beats.at(step).rest, false, values ? { values } : undefined)); };
const good = (s: any) => { for (const k of [kit, pencil]) assert.deepEqual(k.checkScene(s), []); };

test('each whole, or each row, can have its colour, and a mixed number is written', () => {
  const s = board({ parts: 5, taken: 't', wholes: 2, colours: 'two', write: 'mixed' }, {}, { values: { t: 7 }, dials: { t: slider({ from: 0, to: 10 }) } }); good(s);
  assert.match(told(s), /Written: 7\/5 = 1 \+ 2\/5\. Written: 7\/5 = 1 2\/5\./); assert.match(told(s, 0, { t: 10 }), /Written: 10\/5 = 2\.$/); assert.doesNotMatch(told(s, 0, { t: 3 }), /Written/); assert.doesNotMatch(told({ ...s, items: [item({ parts: 5, taken: 't', wholes: 2, write: 'mixed' }, { hush: ['taken'] })] }), /Written|7/);
  good(board({ compare: [{ parts: 12, taken: 9 }, { parts: 12, taken: 8 }], colours: 'two', write: true })); assert.notEqual(live(board({ compare: [{ parts: 4, taken: 1 }, { parts: 4, taken: 1 }], colours: 'two' })), live(board({ compare: [{ parts: 4, taken: 1 }, { parts: 4, taken: 1 }] })));
  says(board({ compare: [{ parts: 4, taken: 1 }, { parts: 4, taken: 1 }], write: 'mixed' }), /mixed number, which is for one fraction/);
});

test('the same fraction several times, and all of it together', () => {
  const s = board({ parts: 3, taken: 2, times: 'n', write: 'mixed' }, {}, { values: { n: 4 }, dials: { n: slider({ from: 1, to: 4 }) } }); good(s); good(board({ parts: 12, taken: 11, times: 6, write: true }));
  assert.equal(told(s), 'A bar. Equal parts: 3. Coloured: 2. The same, this many times: 4. Put together: 8. Written: 4 × 2/3 = 8/3. Written: 8/3 = 2 + 2/3. Written: 8/3 = 2 2/3.'); assert.match(told(s, 0, { n: 3 }), /Written: 3 × 2\/3 = 6\/3\. Written: 6\/3 = 2\.$/);
  const later = { ...s, dials: undefined, steps: [{ name: 'One', hide: ['f.joined', 'f.value', 'f.sum', 'f.mixed'] }, { name: 'Two', show: ['f.joined'] }] }; assert.doesNotMatch(told(later, 0), /8/); assert.match(told(later), /together: 8/);
  says(board({ parts: 3, taken: 4, times: 2 }), /one whole or less/); says(board({ parts: 3, taken: 2, times: 2, as: 'circle' }), /for one bar/); says(board({ parts: 3, taken: 2, times: 7 }), /6/);
});

test('amounts fit the parts, and what is asked is not given away', () => {
  const s = board({ parts: 4, taken: 3, amounts: { whole: 20, taken: '?' } }); good(s); good(board({ parts: 10, taken: 4, amounts: { whole: 60, each: 6, taken: 24, unit: ' €' }, write: true }));
  assert.equal(told(s), 'A bar. Equal parts: 4. Coloured: 3. Over all of it: 20. Under the coloured parts: a question mark.'); assert.doesNotMatch(live(s), />15</);
  says(board({ parts: 4, taken: 3, amounts: { whole: 20, taken: 16 } }), /doesn't fit/); says(board({ parts: 4, taken: 3, as: 'square', amounts: { whole: 20 } }), /for one bar/);
});

test('a square is cut both ways, one after the other', () => {
  const s = board({ as: 'square', parts: 5, taken: 4, rows: { parts: 'q', taken: 's' }, write: true }, {}, { values: { q: 1, s: 0 }, steps: [{ name: 'One' }, { name: 'Two', set: { q: 3 } }, { name: 'Three', set: { s: 2 } }] }); good(s);
  assert.equal(told(s, 0), 'A square. Equal columns: 5. Coloured columns: 4.'); assert.match(told(s, 1), /Equal rows: 3\.$/); assert.match(told(s), /coloured: 2\. Written: 2\/3 × 4\/5 = 8\/15\.$/); says(board({ as: 'square', parts: 5, taken: 4, rows: { parts: 3, taken: 4 } }), /4 of 3 rows/); says(board({ parts: 5, taken: 4, rows: { parts: 3, taken: 2 } }), /for one square/);
});

test('a mixed number and a whole one are never there together, wherever a slider is', () => {
  for (const w of [{ parts: 4, taken: 't', wholes: 2, write: 'mixed' }, { parts: 4, taken: 3, times: 't', write: 'mixed' }]) { const s = board(w, {}, { values: { t: 1 }, dials: { t: slider({ from: 1, to: 'times' in w ? 4 : 8 }) } }); good(s); assert.deepEqual(kit.fits?.(s) ?? [], []); for (let t = 1; t <= 4; t += .25) { const svg = live(s, { t }); assert.ok(!(svg.includes('"f.sum"') && svg.includes('"f.mixed.whole"')), String(t)); } }
});
