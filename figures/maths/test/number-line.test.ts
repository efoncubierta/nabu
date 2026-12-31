// Number lines: everything is where its number is, each language writes them its own way, and a hidden number stays hidden.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { kit as clean } from '../../../packs/clean/src/kit.js';
import { kit as sketchbook } from '../../../packs/sketchbook/src/kit.js';
import { nearest } from '../../../packages/engine/src/dials.ts';
import { connect } from '../../../packages/engine/src/index.ts';
import { dress } from '../../../packages/engine/src/kits.ts';
import { LANGS, speak } from '../../../packages/engine/src/words.ts';
import { set } from '../src/index.ts';

for (const k of [clean, sketchbook] as any[]) dress(k.style, { figures: [set] });
const raw = clean as any, kit: any = connect({ ...raw, films: {} }, {}), pencil: any = connect({ ...sketchbook as any, films: {} }, {});
const board = (w: object, more: object = {}, rest: object = {}): any => ({ id: 'test', items: [{ id: 'l', kind: 'figure', figure: 'number-line', with: w, ...more }], steps: [{ name: 'One', say: ['Look.'] }], ...rest });
const dial = (more: object = {}) => ({ name: 'It', with: 'l', from: 0, to: 10, step: 1, say: ['Move it.'], ...more });
const says = (s: object, pattern: RegExp) => assert.match(kit.checkScene(s).join('\n'), pattern);
const live = (s: object, values: object = {}, tall = false, k = kit) => { const f = k.sceneFilm(s); return f.frame(f.beats.at(-1).rest, tall, { values }); };
const alt = (s: object, k = kit, values: object = {}) => live(s, values, false, k).match(/aria-label="([^"]*)"/)![1];
/** Words in the picture, from left to right. */
const texts = (svg: string) => [...svg.matchAll(/<text x="([\d.-]+)"[^>]*>([^<]*)</g)].map(m => [+m[1], m[2]] as const).sort((a, b) => a[0] - b[0]).map(t => t[1]);

test('any line can be read, wide and tall, in every style', () => {
  const lines: object[] = [{}, { from: 0, to: 20 }, { from: 0, to: 100 }, { from: 0, to: 100, marks: 1 }, { from: -10, to: 10 }, { from: -10, to: 10, marks: 1 }, { from: -7, to: 8, marks: 1 }, { from: 0, to: 1, marks: .1 }, { from: -1, to: 1, marks: .25 }, { from: 2.5, to: 3.5, marks: .05 }, { from: 0, to: 2, marks: '1/4', as: 'fraction' }, { from: -1, to: 1, marks: '1/3', as: 'fraction' }, { from: 0, to: 1, marks: '1/12', as: 'fraction' }, { from: 0, to: 100000 }, { from: 1000, to: 2000, marks: 100 }, { from: 0, to: .001 }, { numbers: 'none' }, { numbers: 'ends' }, { from: 0, to: 1000000, numbers: [0, 500000, 1000000], marks: 100000 }, { from: 0, to: 3 }, { hidden: [0, 7, 10] }];
  for (const w of lines) for (const k of [kit, pencil]) { const s = board(w); assert.deepEqual(k.checkScene(s), [], JSON.stringify(w)); for (const tall of [false, true]) { const svg = live(s, {}, tall, k); assert.doesNotMatch(svg, /NaN|undefined|Infinity/); assert.equal(live(s, {}, tall, k), svg); } }
  // The ends are written, unless there is no room, and it says the same wide and tall.
  assert.deepEqual(texts(live(board({ from: -10, to: 10, marks: 1 }))).filter(t => /\d/.test(t)), ['−10', '−5', '0', '5', '10']); assert.ok(texts(live(board({ from: 0, to: 100, marks: 1 }))).includes('90'));
});

test('points and jumps are where their numbers are, at both ends, between and below zero', () => {
  const w = { from: -10, to: 10, marks: 1, numbers: 5, points: [{ at: 'p', name: 'A', write: true }, { at: 'q', name: 'B', write: true }], jumps: [{ from: 'p', by: 'b', times: 'n', write: true }] }, s = board(w, {}, { values: { p: 0, q: 2, b: 2, n: 2 }, dials: { p: dial({ from: -4, to: 4, grab: 'l.point1' }), q: dial({ from: -10, to: 10, grab: 'l.point2' }), b: dial({ from: -3, to: 3, grab: 'l.jump1' }), n: dial({ from: 0, to: 2 }) } });
  for (const k of [kit, pencil]) assert.deepEqual(k.checkScene(s).filter((x: string) => !/value|size|back|arc|head/.test(x)), []);
  for (const tall of [false, true]) {
    const d = kit.sceneFilm(s).dials(1, undefined, tall), [zero, one] = [0, 1].map(n => d[0].handle.where(n)[0]), at = (n: number) => zero + n * (one - zero);
    for (const [i, from, to] of [[0, -4, 4], [1, -10, 10]]) for (let n = from; n <= to; n++) { assert.ok(Math.abs(d[i].handle.where(n)[0] - at(n)) < 1e-6); assert.equal(nearest(d[i], d[i].handle.where(n)), n); }
    for (let b = -3; b <= 3; b++) { assert.ok(Math.abs(d[2].handle.where(b)[0] - at(2 * b)) < 1e-6); assert.equal(nearest(d[2], d[2].handle.where(b)), b); }
  }
  for (const p of [-4, 0, 4]) for (const b of [-3, 0, 3]) for (const n of [0, 1, 2]) { const svg = live(s, { p, b, n }), arcs = [...svg.matchAll(/data-id="l\.jump1\.arc\d"/g)].length; assert.equal(arcs, 0, 'nobody chooses a jump unless it is asked for'); assert.doesNotMatch(svg, /NaN|Infinity/); assert.equal(texts(svg).filter(t => t === '+').length, b > 0 ? n : 0); }
  // How many there are goes in whole steps, also on the way.
  const film = kit.sceneFilm(board({ jumps: [{ from: 0, by: 3, times: 'n' }] }, { choosable: true }, { values: { n: 1 }, steps: [{ name: 'One' }, { name: 'Two', set: { n: 3 } }] })), count = (t: number) => (film.frame(t, false, {}).match(/data-id="l\.jump1\.arc/g) ?? []).length;
  assert.equal(count(film.beats[0].rest), 1); assert.equal(count(film.end), 3);
});

test('several points that meet can be read, and so can jumps with their size', () => {
  const meet = board({ points: [{ at: 'p', name: 'A', write: true }, { at: 'q', name: 'B', write: true }, { at: 5, name: 'C' }] }, {}, { values: { p: 5, q: 5 }, dials: { p: dial({ grab: 'l.point1' }), q: dial({ grab: 'l.point2' }) } });
  const sums = [board({ to: 20, jumps: [{ from: 0, by: 8, write: true }, { from: 8, by: 5, write: true }] }), board({ jumps: [{ from: 3, by: 5, write: true }, { from: 8, by: -3, write: true }], points: [{ at: 5, name: 'A' }] }), board({ to: 12, jumps: [{ from: 0, by: 4, times: 3, write: true }] }), board({ from: -5, to: 5, marks: 1, jumps: [{ from: 3, by: -2, times: 4, write: true }] }), board({ to: 1, marks: '1/4', as: 'fraction', jumps: [{ from: 0, by: '1/4', times: 3, write: true }], points: [{ at: '3/4', write: true }] }), board({ to: 1, marks: .1, jumps: [{ from: .2, by: .5, write: true }] })];
  for (const k of [kit, pencil]) for (const s of [meet, ...sums]) assert.deepEqual(k.checkScene(s), [], JSON.stringify(s.items[0].with));
});

test('it says where things are by what is written, and the numbers only if it is asked to', () => {
  const w = { from: 0, to: 20, marks: 1, numbers: 5, points: [{ at: 7, name: 'A' }, { at: 10 }, { at: 12.5 }], jumps: [{ from: 0, by: 4, times: 3 }] };
  assert.equal(alt(board(w)), 'A number line from 0 to 20. Marks: 21. Numbers written: 0, 5, 10, 15, 20. Point A: 2 marks after 5. Point 2: at 10. Point 3: between 10 and 15. Jumps: 3. Start: at 0. End: 2 marks after 10.');
  assert.equal(alt(board(w, { tells: 'value' })), 'A number line from 0 to 20. Marks: 21. From one mark to the next: 1. Numbers written: 0, 5, 10, 15, 20. Point A: at 7. Point 2: at 10. Point 3: at 12.5. Jumps: 3. Start: at 0. End: at 12. Size of each: +4.');
  assert.match(alt(board({ numbers: 'none', points: [{ at: 3 }, { at: 3.5 }] })), /^A number line\. Marks: 11\. No number is written\. Point 1: on mark 4\. Point 2: between marks 4 and 5\.$/); assert.match(alt(board({ from: 0, to: 100 })), /Numbers written: 0, 10 and so on, up to 100/);
  assert.match(alt(board({ points: [{ at: 3, write: true }], numbers: 'ends' })), /Point 1: at 3\./, 'what is written can be heard'); assert.match(alt(board({ jumps: [{ from: 5, by: -2, write: true }] })), /Written on each: −2/);
  const quiet = (more: object, point: object = {}) => board({ points: [{ at: 'p', ...point }] }, more, { values: { p: 7 }, dials: { p: dial({ quiet: true, grab: 'l' }) } }); assert.match(alt(quiet({ tells: 'value' })), /Point 1\.$/); assert.deepEqual(kit.checkScene(quiet({})), []); says(quiet({}, { write: true }), /keeps quiet/);
});

test('a hidden number is given away by nothing', () => {
  for (const tells of ['look', 'value']) for (const w of [{ hidden: [7] }, { hidden: [7], points: [{ at: 7 }] }, { hidden: [7], numbers: 5, choosable: true }]) for (const lang of LANGS) {
    const undo = speak(raw.style, lang), k: any = connect({ ...raw, films: {} }, {}); try {
      const { choosable, ...values } = w as any, svg = live(board(values, { tells, ...(choosable ? { choosable } : {}) }), {}, false, k); assert.ok(texts(svg).includes('?')); assert.ok(!texts(svg).includes('7'), 'in the picture');
      for (const [, said] of svg.matchAll(/aria-label="([^"]*)"/g)) assert.ok(!/\b7\b/.test(said) || said === 'Mark 7' || choosable && /\D 7$/.test(said), said); assert.doesNotMatch(alt(board(values, { tells }), k), /\b7\b/);
      for (const [, id] of svg.matchAll(/data-id="([^"]*)"/g)) assert.ok(!/(number|hidden)7/.test(id));
    } finally { undo(); }
  }
  assert.match(alt(board({ hidden: [7] })), /5, 6, a hidden number, 8, 9.* A hidden number: one mark after 6\./); says(board({ hidden: [7], points: [{ at: 7, write: true }] }), /writes the number of point 1, which is the hidden 7/);
  // A step can show it, in the place where it was.
  const s = board({ hidden: [7] }, {}, { steps: [{ name: 'One' }, { name: 'Two', write: { 'l.hidden1': '7' } }] }), f = kit.sceneFilm(s); assert.deepEqual(kit.checkScene(s), []); assert.ok(!texts(f.frame(f.beats[0].rest, false)).includes('7')); assert.ok(texts(f.frame(f.end, false)).includes('7'));
});

test('each language writes its numbers its own way', () => {
  const want: Record<string, [string, string]> = { en: ['0.5', '50,000'], es: ['0,5', '50 000'], fr: ['0,5', '50 000'], it: ['0,5', '50.000'], de: ['0,5', '50.000'], pt: ['0,5', '50.000'] };
  for (const lang of LANGS) { const undo = speak(raw.style, lang), k: any = connect({ ...raw, films: {} }, {}); try {
    const small = board({ to: 1, marks: .1, points: [{ at: .5, name: 'A' }, { at: 'p', write: true }] }, {}, { values: { p: .3 } }), large = board({ to: 100000, points: [{ at: 'p', write: true }] }, {}, { values: { p: 50000 } });
    for (const s of [small, large]) assert.deepEqual(k.checkScene(s), [], lang); assert.ok(texts(live(small, {}, false, k)).includes(want[lang][0])); assert.ok(alt(small, k).includes(want[lang][0])); assert.ok(texts(live(large, {}, false, k)).includes(want[lang][1]), `${lang} ${texts(live(large, {}, false, k))}`); assert.ok(alt(large, k).includes(want[lang][1]));
    for (const w of [{ numbers: 'none', points: [{ at: 3.5 }] }, { numbers: [5], points: [{ at: 3.5 }, { at: 9.5 }, { at: 4 }, { at: 7 }], hidden: [2], jumps: [{ from: 1, by: 2, times: 2, write: true }] }]) for (const tells of ['look', 'value']) assert.doesNotMatch(alt(board(w, { tells }), k), /[{}]|undefined|NaN/);
  } finally { undo(); } }
});

test('what makes no sense is refused, and it says what to change', () => {
  for (const [w, pattern] of [[{ from: 5, to: 5 }, /smaller one/], [{ from: 'a' }, /stay where they are/], [{ marks: 3 }, /don't end there/], [{ marks: 0 }, /above 0/], [{ to: 1000, marks: 1 }, /1001 marks/], [{ to: 1, marks: '1/3' }, /"as": "fraction"/], [{ to: 1, marks: '2/5', as: 'fraction' }, /don't end there/], [{ numbers: [3.5] }, /write 3.5, and there is no mark/], [{ numbers: 1.5 }, /each 1.5/], [{ hidden: [11] }, /hides 11/], [{ points: [{ at: 11 }] }, /place of point 1 of l is 11.*from 0 to 10/], [{ points: Array(7).fill({ at: 1 }) }, /7 points/], [{ jumps: [{ from: 5, by: 4, times: 2 }] }, /end at 13/], [{ points: [{ at: 3.25, write: true }] }, /more "digits"/], [{ jumps: [{ from: 0, by: 1, times: 1.5 }] }, /whole number/], [{ points: [{ at: 1, name: 'a very long name' }] }, /longer than 12/]] as [object, RegExp][]) says(board(w), pattern);
  says(board({ points: [{ at: 'p', write: true }] }, {}, { values: { p: 1 }, dials: { p: dial({ step: .5 }) } }), /p at 0.5/); assert.deepEqual(kit.checkScene(board({ points: [{ at: 'p', write: true, digits: 1 }] }, {}, { values: { p: 1 }, dials: { p: dial({ step: .5 }) } })), []);
});

test('a viewer can choose a mark, if the author lets them', () => {
  const s = board({ hidden: [7] }, { choosable: true }), f = kit.sceneFilm(s); assert.deepEqual(kit.checkScene(s), []); assert.deepEqual(f.thing('l.mark3', 1), { id: 'l.mark3', what: 'part', name: 'Mark 3', about: 'One of the marks of the line.' }); assert.equal(f.thing('l.hidden1', 1).name, 'A hidden number');
  assert.equal(kit.sceneFilm(board({})).thing('l.mark3', 1), undefined);
});

test('on a phone the numbers are larger, and fewer if they do not fit, and it says what is there', () => {
  const sizes = (svg: string) => [...svg.matchAll(/<text [^>]*font-size="([\d.]+)"/g)].map(m => +m[1]), numbers = (svg: string) => texts(svg).filter(t => /\d/.test(t)), told = (svg: string) => svg.match(/aria-label="([^"]*)"/)![1];
  for (const k of [kit, pencil]) for (const w of [{ to: 20, marks: 1, numbers: 1 }, { from: 0, to: 100, marks: 1 }, { from: -20, to: 20, marks: 1, numbers: 2 }, { to: 1000000, marks: 100000, numbers: 100000 }, { to: 2, marks: '1/12', as: 'fraction' }]) assert.deepEqual(k.checkScene(board(w)), [], JSON.stringify(w));
  const s = board({ to: 12, marks: 1, numbers: 1 }), wide = live(s), tall = live(s, {}, true); assert.equal(numbers(wide).length, 13); assert.deepEqual(numbers(tall), ['0', '2', '4', '6', '8', '10', '12']); assert.ok(Math.min(...sizes(tall)) >= 33);
  assert.ok(told(tall).includes(`Numbers written: ${numbers(tall).join(', ')}.`), told(tall)); assert.notEqual(told(tall), told(wide));
  // A hundred marks are a grey band there, so the small ones are left out.
  const many = board({ to: 100, marks: 1, points: [{ at: 35 }, { at: 37 }] }), marks = (svg: string) => (svg.match(/<path/g) ?? []).length; assert.ok(marks(live(many, {}, true)) < marks(live(many)) - 70); assert.match(told(live(many)), /Marks: 101\. Numbers/);
  assert.match(told(live(many, {}, true)), /Marks: 21\. The smaller marks between them are not drawn\. .* Point 1: \d marks after \d+\. Point 2: between \d+ and \d+\./);
  // A step can name a number that only the wide page has, and each id is the same number on both.
  const steps = board({ to: 12, marks: 1, numbers: 1 }, {}, { steps: [{ name: 'One' }, { name: 'Two', hide: ['l.number2', 'l.mark2'] }] }), film = kit.sceneFilm(steps); assert.deepEqual(kit.checkScene(steps), []); assert.ok(!numbers(film.frame(film.end, false)).includes('1')); assert.deepEqual(numbers(film.frame(film.end, true)), numbers(tall));
});

test('every number that it says is written is in the picture, wide and tall', () => {
  for (const w of [{ to: 1000000, marks: 100000, numbers: 100000 }, { to: 1000000, marks: 100000 }, { from: -30, to: 30, marks: 1, numbers: 1 }, { from: -7, to: 8, marks: 1, numbers: 1 }, { to: 100, marks: 1, numbers: 5 }, { from: 1000, to: 2000, marks: 50, numbers: 50, hidden: [1500] }, { to: 24, marks: 1, numbers: 1, hidden: [5, 7] }]) for (const tall of [false, true]) {
    const svg = live(board(w), {}, tall), said = svg.match(/Numbers written: (.*?)\. (?:A hidden|Point)|Numbers written: (.*?)\."/)!, list = said[1] ?? said[2], drawn = texts(svg).filter(t => /\d|\?/.test(t));
    if (/and so on/.test(list)) { const [a, b, z] = list.match(/^(\S+), (\S+) and so on, up to (\S+)$/)!.slice(1); assert.deepEqual([drawn[0], drawn[1], drawn.at(-1)], [a, b, z], list); } else assert.deepEqual(drawn, list.split(', ').map(t => t === 'a hidden number' ? '?' : t), JSON.stringify([w, tall]));
  }
});

test('its numbers can be read from the back of a room, and get smaller before any is left out', () => {
  const letters = (w: object, sound = true, tall = false) => { const s: any = { id: `size ${JSON.stringify(w)}`, items: [{ id: 'l', kind: 'figure', figure: 'number-line', with: w }], steps: [{ name: 'One', say: ['Look.'] }] }; if (sound) assert.deepEqual(kit.checkScene(s), [], JSON.stringify(w)); const f = kit.sceneFilm(s); return Math.min(...[...f.bare.frame(f.beats.at(-1).rest, tall).matchAll(/font-size="([\d.]+)"/g)].map((m: any) => +m[1])); };
  assert.ok(letters({}) >= 46, `${letters({})}`); assert.ok(letters({ from: 0, to: 100, marks: 10 }) >= 40); assert.ok(letters({ from: 0, to: 2, marks: '1/4', as: 'fraction' }) >= 38, `${letters({ from: 0, to: 2, marks: '1/4', as: 'fraction' })}`);
  // The size of a jump keeps inside its jump.
  assert.ok(letters({ from: 0, to: 20, marks: 1, jumps: [{ from: 2, by: 1, times: 3, write: true }] }, false) < 40); assert.ok(letters({ from: 0, to: 12, jumps: [{ from: 2, by: 1, times: 3, write: true }] }) >= 40);
});

/** What the last step says, or another one, with some values. */
const said = (s: any, step = -1, values: object = {}, tall = false) => { const f = kit.sceneFilm(s); return f.frame(f.beats.at(step).rest, tall, { values }).match(/aria-label="([^"]*)"/)![1]; };

test('a bare line is cut in equal parts, and a point keeps its fraction while both move', () => {
  const s = board({ from: 0, to: 1, marks: 1, cut: 'n', as: 'fraction', spans: [{ from: 0, to: 'k / n' }], points: [{ at: 'k / n', write: true }] }, {}, { values: { n: 1, k: 0 }, dials: { n: dial({ from: 1, to: 12 }) }, steps: [{ name: 'One' }, { name: 'Two', set: { n: 5, k: 3 } }] });
  for (const k of [kit, pencil]) assert.deepEqual(k.checkScene({ ...s, dials: undefined }), []);
  const plain = { ...s, dials: undefined }; assert.match(said(plain, 0), /Marks: 2\./); assert.doesNotMatch(said(plain, 0), /stretch/); assert.match(said(plain), /Marks: 6\..*A stretch has colour\. Start: at 0\. End: 3 marks after 0\..*Point 1: at 3\/5\./);
  // The cuts are where the marks of a line in fifths are.
  const places = (s: any) => { const f = kit.sceneFilm(s); return [...new Set([...f.frame(f.beats.at(-1).rest, false).matchAll(/<path d="M([\d.]+) [\d.]+L\1 [\d.]+"/g)].map(m => Math.round(+m[1])))].sort((a, b) => a - b); };
  assert.deepEqual(places(plain), places(board({ from: 0, to: 1, marks: '1/5', as: 'fraction', numbers: 'ends' })));
  says(board({ from: 0, to: 10, cut: 11 }), /more than 100 can't be counted/); says(board({ from: 0, to: 1, marks: 1, cut: 5, as: 'fraction', points: [{ at: .5, write: true }] }), /no fraction of 5 parts/);
  says(board({ spans: [{ from: 5, to: 2 }] }), /The first has to be the smaller/);
});

test('marks and numbers that a step hides are not told', () => {
  const s = board({ from: 0, to: 2, marks: .5, numbers: [0, 1, 2], points: [{ at: .5 }] }, {}, { steps: [{ name: 'One', hide: ['l.mark', 'l.number3'] }, { name: 'Two', show: ['l.mark', 'l.number3'] }] });
  assert.match(said(s, 0), /^A number line\. Numbers written: 0, 1\. Point 1: between 0 and 1\.$/); assert.match(said(s), /from 0 to 2\. Marks: 5\..*Point 1: one mark after 0\./);
});

test('another row of words says the same places, and is told', () => {
  const s = board({ from: 0, to: 60, marks: 6, numbers: [0, 24, 60], labels: [{ at: 60, is: '100 %' }, { at: 24, is: '40 %' }, { at: 0, is: '0 %' }] });
  assert.match(said(s), /under the line: 0 %, at 0\..*40 %, at 24\..*100 %, at 60\./); for (const k of [kit, pencil]) assert.deepEqual(k.checkScene(s), []);
  says(board({ labels: [{ at: 12, is: 'x' }] }), /not a number on the line/); says(board({ labels: [{ at: 1, is: '' }] }), /empty/);
});

test('numbers are written with few decimals, and without a comma in four digits, if asked', () => {
  const row = (w: object) => said(board(w)).match(/Numbers written: ([^.]*(?:\.\d+[^.]*)*)\./)![1];
  assert.equal(row({ from: .62, to: .63, marks: .001, numbers: 'ends', digits: 'few' }), '0.62, 0.63'); const f = (w: object) => texts(live(board(w))); assert.ok(f({ from: .62, to: .63, marks: .001, numbers: 'ends' }).includes('0.620')); assert.ok(f({ from: .62, to: .63, marks: .001, numbers: 'ends', digits: 'few' }).includes('0.62'));
  assert.ok(f({ from: 0, to: 1000, marks: 100, numbers: 500 }).includes('1,000')); assert.ok(f({ from: 0, to: 1000, marks: 100, numbers: 500, thousands: 'long' }).includes('1000')); assert.ok(f({ from: 0, to: 10000, marks: 1000, numbers: 5000, thousands: 'long' }).includes('10,000'));
  says(board({ marks: 2, long: 5 }), /longer mark each 5/);
});

test('large letters on jumps that meet at a point that moves can be read, or are not there', () => {
  const s = (write: any) => board({ from: 60, to: 70, numbers: 10, points: [{ at: 'n', write: true }], jumps: [{ from: 'n', by: '60 - n', write }, { from: 'n', by: '70 - n', write }] }, {}, { values: { n: 63 }, dials: { n: dial({ from: 61, to: 69 }) } });
  for (const k of [kit, pencil]) assert.deepEqual(k.checkScene(s('large')), []); assert.match(said(s('large')), /−3.*\+7/); /** What is written, with how high its letters are. */ const high = (s: any, n: number, tall = false) => [...live(s, { n }, tall).matchAll(/<text [^>]*font-size[=:]"?([\d.]+)[^>]*>([^<]*)</g)].map(m => [m[2], +m[1]] as const);
  const size = (s: any, n: number, sign: string, tall = false) => high(s, n, tall).find(t => t[0] === sign)?.[1];
  assert.equal(size(s('large'), 61, '−', true), undefined); assert.equal(size(s('large'), 61, '+', true), size(s('large'), 61, '61', true)); assert.equal(size(s('large'), 63, '−'), size(s('large'), 63, '63')); assert.ok(size(s(true), 63, '+')! < .8 * size(s('large'), 63, '+')!);
});
