// Figures come from outside, in sets. What the engine does with one is in the tests of figures/maths. Here is what it does without, and with two sets.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { kit as clean } from '../../../packs/clean/src/kit.js';
import { kit as pencil } from '../../../packs/sketchbook/src/kit.js';
import { read } from '../../../tools/lib.ts';
import type { Figure, FigureSet } from '../src/figures/figure.ts';
import { nearest } from '../src/dials.ts';
import { strangers, withFigures } from '../src/figures/index.ts';
import { connect } from '../src/index.ts';
import { dress } from '../src/kits.ts';
import { shape } from '../src/shape.ts';

const raw = clean as any, plain: any = connect({ ...raw, films: {} }, {});
/** A figure that is one line, as long as its value. */
const stick: Figure<{ long: number | string }> = { wrong: () => [], values: w => [{ name: 'long', called: 'length', is: w.long, from: 1, to: 9 }], odd: () => undefined, draw: (_, o) => ({ size: [10, 2], items: [{ id: 'line', kind: 'line', from: [0, 1], to: [o.of('long'), 1] }] }), says: now => `A stick of ${now.long}.` };
const sticks: FigureSet = { id: 'sticks', figures: { stick } }, dots: FigureSet = { id: 'dots', figures: { dot: { ...stick, says: () => 'A dot.' } } };
const board = (figure: string): any => ({ id: 'test', items: [{ id: 'f', kind: 'figure', figure, with: { long: 5 } }], steps: [{ name: 'One' }] });
const alt = (kit: any, s: object) => kit.sceneStill(s).match(/aria-label="([^"]*)"/)[1];

test('the engine has no figure of its own, and says which set to ask for', () => {
  assert.match(plain.checkScene(board('stick')).join(), /f is a figure called stick, and there is none called that\. No set of figures was asked for/);
  const undo = dress(raw.style, { figures: [dots], elsewhere: { stick: 'sticks' } });
  try {
    assert.match(plain.checkScene({ ...board('stick'), id: 'a' }).join(), /which is in the set sticks, and nobody asked for that set\. Write it after the style: <style>,sticks/); assert.throws(() => plain.sceneStill(board('stick')), /<style>,sticks/);
    assert.match(plain.checkScene(board('stik')).join(), /There is dot\. After the style you can ask for stick in the set sticks/); assert.equal(alt(plain, board('dot')), 'A dot.');
    assert.deepEqual(strangers(board('stick'), raw.style).map(p => p.path), ['/items/0/figure']); assert.deepEqual(strangers(board('dot'), raw.style), []); assert.deepEqual(strangers({ items: 3 }, raw.style), []);
  } finally { undo(); }
  assert.equal(raw.style.figures, undefined, 'and afterwards the style is as it was');
});

test('several sets go together, unless two of them have a figure of the same name', () => {
  const undo = dress(raw.style, { figures: [sticks, dots] }); try { assert.equal(alt(plain, { ...board('stick'), id: 'b' }), 'A stick of 5.'); assert.deepEqual(plain.checkScene({ ...board('dot'), id: 'c' }), []); } finally { undo(); }
  assert.throws(() => dress(raw.style, { figures: [sticks, { id: 'others', figures: { stick: { ...stick } } }] }), /two figures called stick.*others/); assert.equal(raw.style.figures, undefined);
});

test('a figure can ask for a colour that is warm or cool by nature, and for what is on screen', () => {
  const seen: string[][] = [], lamp: Figure = { ...stick, draw: (_, o) => { seen.push([o.role, o.second]); return { size: [10, 2], items: [{ id: 'light', kind: 'line', role: o.warm, from: [0, 1], to: [5, 1] }, { id: 'sea', kind: 'line', role: o.cool, from: [5, 1], to: [9, 1] }, { id: 'far.end', kind: 'line', role: o.role, from: [0, 0], to: [9, 0] }, { id: 'fire', kind: 'line', role: o.hot, from: [0, 2], to: [5, 2] }, { id: 'sun', kind: 'dot', role: o.glow, at: [8, 2], size: 1 }] }; }, says: (_now, _w, { there }) => ['light', 'far', 'sea'].filter(there).join() };
  for (const [name, style] of [['clean', raw.style], ['sketchbook', (pencil as any).style]]) {
    const undo = dress(style, { figures: [{ id: 'lamps', figures: { lamp } }] }), was = style.nature, first = (Object.values(style.parts) as any)[0][1]; try {
      const kit: any = connect({ ...(name === 'clean' ? raw : pencil as any), films: {} }, {}), of = (more = {}) => ({ ...board('lamp'), id: `${name}${JSON.stringify(more)}`, items: [{ ...board('lamp').items[0], ...more }] }), colours = (s: object) => { const svg: string = kit.sceneStill(s); return [style.nature.warm, style.nature.cool].map(c => svg.includes(`var(--line_${c})`)); };
      assert.ok(style.nature.warm && style.nature.cool && style.nature.warm !== style.nature.cool); assert.deepEqual(kit.checkScene(of()), []); assert.deepEqual(colours(of()), [true, true], name);
      // Two things that are alike have two colours: the second one is the one of those that the first is not.
      seen.length = 0; kit.sceneStill({ ...of(), id: `${name} two` }); kit.sceneStill({ ...of({ role: style.nature.cool }), id: `${name} two of cool` }); assert.deepEqual(new Set(seen.map(([a, b]) => `${a} ${b}`)), new Set([`${first} ${first === style.nature.warm ? style.nature.cool : style.nature.warm}`, `${style.nature.cool} ${style.nature.warm}`]));
      // The colour that an author gives is the one of what it shows, and a style without them has one colour for all.
      assert.deepEqual(colours(of({ role: style.nature.cool })), [false, true]); delete style.nature; assert.deepEqual(kit.checkScene({ ...of(), id: `${name} plain` }), []);
      style.nature = was; assert.ok(was.hot); for (const [more, hot] of [[{}, true], [{ role: was.cool }, false]] as const) assert.equal(kit.sceneStill({ ...of(more), id: `${name} hot ${hot}` }).includes(`var(--line_${was.hot})`), hot);
      assert.equal(alt(kit, { ...of(), id: `${name} steps`, steps: [{ hide: ['f.far'] }] }), 'light,sea');
      // What is named more closely decides, whatever group it is in.
      assert.equal(alt(kit, { ...of(), id: `${name} all but one`, steps: [{ show: ['f'], hide: ['f.far'] }] }), 'light,sea');
      // What gives light has a yellow of its own if the style says so, else the warm one, and else the one there is.
      const sun = (more = {}) => (kit.sceneStill({ ...of(more), id: `${name} sun ${JSON.stringify([more, style.nature])}` }) as string).match(/<circle[^>]*fill="var\(--([\w-]+)\)"/)![1];
      assert.equal(sun(), was.glow ?? was.warm); assert.equal(sun({ role: was.cool }), was.cool); style.nature = { ...was, glow: undefined }; assert.equal(sun(), was.warm); style.nature = { ...was, glow: was.hot }; assert.equal(sun(), was.hot);
    } finally { style.nature = was; undo(); }
  }
});

test('a figure hears how much room it has, and of one like it that is there before', () => {
  const got: any[] = [], box: Figure = { ...stick, full: true, draw: (_, o) => { got.push({ room: o.room, before: o.before }); return { size: [40, 10], items: [{ id: 'all', kind: 'area', role: o.role, strong: true, y: 10, from: 0, to: 40 }] }; } };
  const undo = dress(raw.style, { figures: [{ id: 'boxes', figures: { box } }] }); try {
    const one = board('box'), item = one.items[0], draw = (id: string, items: object[], rest: object = {}) => { got.length = 0; const svg: string = plain.sceneStill({ ...one, id, items, ...rest }); return svg; };
    const wide = (svg: string) => { const xs = [...svg.matchAll(/<path d="([^"]+)" fill="var\(--\w+-text\)/g)].map(m => [...m[1].matchAll(/(-?[\d.]+) -?[\d.]+/g)].map(p => +p[1])); return xs.map(x => Math.round(Math.max(...x) - Math.min(...x))); };
    assert.deepEqual(wide(draw('b1', [item])), [1140], 'as wide as the page, in the strong colour'); assert.deepEqual(got[0], { room: { w: 1140, h: 500 }, before: undefined });
    const second = { ...item, id: 'g', with: { long: 7 } }; assert.deepEqual(wide(draw('b2', [item, second])), [545, 545]); assert.deepEqual(got.slice(0, 2), [{ room: { w: 545, h: 500 }, before: undefined }, { room: { w: 545, h: 500 }, before: { long: 5 } }]);
    // One that a step hides, or that comes later, can't speak for the other.
    for (const [id, steps] of [['b3', [{}, { hide: ['f'] }]], ['b4', [{ show: ['g'] }, { show: ['f'] }]]] as const) { draw(id, [item, second], { steps }); assert.equal(got[1].before, undefined, id); }
    draw('b5', [{ ...item, size: 570 }]); assert.deepEqual(got[0].room, { w: 570, h: 250, given: true });
    // Some of a wide page stays free, unless a figure asks for all of it, and what it hears is what it gets.
    box.full = false; assert.deepEqual(wide(draw('b6', [item])), [1080]); assert.deepEqual(got[0].room, { w: 1080, h: 500 });
  } finally { undo(); }
});

test('the format of a board takes the figures of its sets, and names that are the same in two of them stay apart', () => {
  const schema = JSON.parse(read('packages/engine/schema/board.json')), of = (figure: string, name: string, type: string): any => ({ $ref: '#/definitions/Item', definitions: { Item: { type: 'object', properties: { id: { type: 'string' }, kind: { type: 'string', const: 'figure' }, figure: { type: 'string', const: figure }, with: { $ref: '#/definitions/With' } }, required: ['id', 'with'], additionalProperties: false }, With: { type: 'object', properties: { [name]: { type } }, required: [name], additionalProperties: false } } });
  assert.equal(withFigures(schema, []), schema); const both = withFigures(schema, [{ id: 'sticks', schema: of('stick', 'long', 'number') }, { id: 'dots', schema: of('dot', 'wide', 'string') }]), wrong = (item: object) => shape(both, { id: 'x', items: [{ id: 'f', kind: 'figure', ...item }], steps: [{}] }).map(p => p.message).join();
  assert.equal(wrong({ figure: 'stick', with: { long: 1 } }), ''); assert.equal(wrong({ figure: 'dot', with: { wide: 'a' } }), ''); assert.match(wrong({ figure: 'dot', with: { long: 1 } }), /needs wide.*can't have long/s); assert.match(wrong({ figure: 'ball', with: {} }), /no figure called ball.*stick or dot/);
  assert.equal(shape(schema, board('anything')).length, 0, 'without a set the format takes any, and the check says what is missing');
});

test('a figure can have several handles that move together, and a hand that goes round twice stays in its turn', () => {
  const at = (r: number, by: number, t: any): [string, string] => [`2 + ${r} * sin(2 * pi * ${t} / ${by})`, `2 + ${r} * cos(2 * pi * ${t} / ${by})`];
  const face: Figure<{ time: number | string }> = { wrong: () => [], values: w => [{ name: 'time', called: 'time', is: w.time, from: 0, to: 1440 }], odd: () => undefined, says: () => 'A face.', draw: (_, o) => ({ size: [4, 4], items: [['handle', 'Long', 1.8, 60], ['handle2', 'Short', .9, 720]].map(([id, name, r, by]) => ({ id, name, kind: 'line', when: 0, from: [2, 2], to: at(+r, +by, o.of('time')) }) as any).concat({ id: 'value', kind: 'equation', at: [2, 2], is: [{ value: `floor(${o.of('time')} / 60)` }] }) }) };
  const undo = dress(raw.style, { figures: [{ id: 'faces', figures: { face } }] });
  try {
    const s = (more: object, value = 710): any => ({ id: 'test', values: { t: value }, items: [{ id: 'f', kind: 'figure', figure: 'face', with: { time: 't' } }], dials: { t: { name: 'Time', with: 'f', grab: 'f', from: 0, to: 1440, step: 5, say: ['Turn it.'], ...more } }, steps: [{ name: 'One' }] }), dial = (b: any, t?: number) => plain.sceneFilm(b).dials(1, t === undefined ? undefined : { values: { t } })[0];
    const d = dial(s({ as: 'time' })), svg = plain.sceneFilm(s({ as: 'time' })).frame(1, false, { values: {} }); assert.equal(d.more.length, 1); assert.equal(d.text, '11:50');
    assert.match(svg, /data-dial="t" role="slider" tabindex="0" aria-label="Time: Long"/); assert.match(svg, /data-dial="t" data-grip="1" role="slider"[^>]*aria-label="Time: Short"[^>]*aria-valuetext="11:50"/);
    // On past the top it is the next hour, and back again it is this one. The other hand gets there too.
    assert.equal(nearest(d, d.handle.where(5)), 725); assert.equal(nearest(dial(s({}), 725), d.handle.where(50)), 710); assert.equal(nearest({ ...d, handle: d.more[0] }, d.more[0].where(1080)), 360, 'the short way: 350 minutes back, and not 370 on');
    // At the ends it stops, and with a full turn it goes on.
    assert.equal(nearest(dial(s({}), 0), d.handle.where(50)), 0); assert.equal(nearest(dial(s({}), 1440), d.handle.where(10)), 1440); assert.equal(nearest(dial(s({ drag: 'round' }), 0), d.handle.where(50)), 1430); assert.equal(nearest(dial(s({ drag: 'round' }), 1435), d.handle.where(5)), 5);
    // Whatever a figure makes of a quiet value and writes gives it away.
    assert.match(plain.checkScene(s({ quiet: true })).join(), /f\.value writes t, which its slider keeps quiet/);
    assert.match(plain.checkScene(s({ as: 'time', unit: 'm' })).join(), /has no digits and no unit/);
  } finally { undo(); }
});

test('a dot can be something to count, with a size of its own, and it and a part can have some of their colour', () => {
  const tray: Figure<{ n: number | string }> = { wrong: () => [], values: w => [{ name: 'n', called: 'number', is: w.n, from: 0, to: 2, whole: 'moves' }], odd: () => undefined, says: (_, _w, o) => `Each one: ${o.called('person')}.`, draw: (_, o) => ({ size: [4, 2], items: [{ id: 'a', kind: 'dot', at: [1, 1], size: 1, role: o.role, paint: o.of('n') }, { id: 'b', kind: 'part', part: 'person', at: [3, 1], size: 1, paint: `${o.of('n')} - 1` }] }) };
  const undo = dress(raw.style, { figures: [{ id: 'trays', figures: { tray, nobody: { ...tray, draw: () => ({ size: [1, 1], items: [1, 2].map(n => ({ id: `x${n}`, kind: 'part', part: 'aple', at: [0, 0], size: 1 })) }) } } }] });
  try {
    const s = (n: number, figure = 'tray'): any => ({ id: `t${n}${figure}`, items: [{ id: 'f', kind: 'figure', figure, with: { n } }], steps: [{}] }); for (const n of [0, 1, 2]) assert.deepEqual(plain.checkScene(s(n)), []);
    const r = plain.sceneStill(s(2)).match(/<circle[^>]* r="([\d.]+)" fill="var\(--main\)" stroke/); assert.ok(+r[1] > 60, 'as wide as a unit of its axes'); assert.match(plain.sceneStill(s(0)), /fill-opacity="0"/); assert.equal(alt(plain, s(1)), 'Each one: Person.'); assert.match(plain.sceneStill(s(1)), /<g opacity="0?\.5"/); assert.doesNotMatch(plain.sceneStill(s(2)), /opacity/);
    assert.deepEqual(plain.checkScene(s(1, 'nobody')), ['f is made of aple, and there is no part called that in this style or its kits']);
  } finally { undo(); }
});

test('a figure can say that a value only goes forward, and why, and then nothing goes back by itself', () => {
  const years: Figure<{ age: number | string }> = { ...stick as any, draw: (_: any, o: any) => ({ size: [101, 2], items: [{ id: 'line', kind: 'line', from: [0, 1], to: [o.of('age'), 1] }] }), says: (now: any) => `A tree of ${now.age}.`, values: (w: any) => [{ name: 'age', called: 'age', is: w.age, from: 0, to: 100, onward: 'nobody gets younger' }] }, undo = dress(raw.style, { figures: [{ id: 'trees', figures: { tree: years as any } }] });
  try {
    const said = (age: string, run: object, more: object = {}) => plain.checkScene({ id: JSON.stringify([age, run, more]), values: { a: 10 }, runs: { a: { from: 0, to: 100, seconds: 20, ...run } }, items: [{ id: 'f', kind: 'figure', figure: 'tree', with: { age } }], steps: [{ name: 'One', say: ['Look.'] }], ...more }).join('\n'), no = /the age of f can't go back by itself, in step 1 while a goes on: nobody gets younger/;
    assert.doesNotMatch(said('a', { jump: true }), /go back/); assert.match(said('a', { back: true }), no); assert.match(said('100 - a', { jump: true }), no, 'a sum can turn it round');
    assert.doesNotMatch(said('10', { back: true }), /go back/, 'another value may'); assert.doesNotMatch(said('a', { back: true, steps: [2] }, { steps: [{ name: 'One', say: ['Look.'] }, { name: 'Two', say: ['Look.'], hide: ['f'] }] }), /go back/, 'nor where it is not there');
    assert.match(said('50 + b * (a - 50)', { jump: true }, { values: { a: 10, b: 1 }, dials: { b: { name: 'B', with: 'f', from: -1, to: 1, step: 1, say: ['Here.'] } } }), /can't go back by itself/, 'also where a slider turns it round');
    assert.equal(plain.checkScene({ id: 'hand', values: { a: 10 }, dials: { a: { name: 'Age', with: 'f', from: 0, to: 100, step: 1, say: ['Here.'] } }, items: [{ id: 'f', kind: 'figure', figure: 'tree', with: { age: 'a' } }], steps: [{ name: 'One', say: ['Look.'] }, { name: 'Two', say: ['Look.'], set: { a: 5 } }] }).join().includes('go back'), false, 'a viewer and a step may take it back');
  } finally { undo(); }
});
