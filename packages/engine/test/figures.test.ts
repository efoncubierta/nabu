// Figures come from outside, in sets. What the engine does with one is in the tests of figures/maths. Here is what it does without, and with two sets.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { kit as clean } from '../../../packs/clean/src/kit.js';
import { kit as pencil } from '../../../packs/sketchbook/src/kit.js';
import { read } from '../../../tools/lib.ts';
import type { Figure, FigureSet } from '../src/figures/figure.ts';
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
  const lamp: Figure = { ...stick, draw: (_, o) => ({ size: [10, 2], items: [{ id: 'light', kind: 'line', role: o.warm, from: [0, 1], to: [5, 1] }, { id: 'sea', kind: 'line', role: o.cool, from: [5, 1], to: [9, 1] }, { id: 'far.end', kind: 'line', role: o.role, from: [0, 0], to: [9, 0] }] }), says: (_now, _w, { there }) => ['light', 'far', 'sea'].filter(there).join() };
  for (const [name, style] of [['clean', raw.style], ['sketchbook', (pencil as any).style]]) {
    const undo = dress(style, { figures: [{ id: 'lamps', figures: { lamp } }] }), was = style.nature; try {
      const kit: any = connect({ ...(name === 'clean' ? raw : pencil as any), films: {} }, {}), of = (more = {}) => ({ ...board('lamp'), id: `${name}${JSON.stringify(more)}`, items: [{ ...board('lamp').items[0], ...more }] }), colours = (s: object) => { const svg: string = kit.sceneStill(s); return [style.nature.warm, style.nature.cool].map(c => svg.includes(`var(--${c})`)); };
      assert.ok(style.nature.warm && style.nature.cool && style.nature.warm !== style.nature.cool); assert.deepEqual(kit.checkScene(of()), []); assert.deepEqual(colours(of()), [true, true], name);
      // The colour that an author gives is the one of what it shows, and a style without them has one colour for all.
      assert.deepEqual(colours(of({ role: style.nature.cool })), [false, true]); delete style.nature; assert.deepEqual(kit.checkScene({ ...of(), id: `${name} plain` }), []);
      style.nature = was; assert.equal(alt(kit, { ...of(), id: `${name} steps`, steps: [{ hide: ['f.far'] }] }), 'light,sea');
      // What is named more closely decides, whatever group it is in.
      assert.equal(alt(kit, { ...of(), id: `${name} all but one`, steps: [{ show: ['f'], hide: ['f.far'] }] }), 'light,sea');
    } finally { style.nature = was; undo(); }
  }
});

test('a figure hears how much room it has, and of one like it that is there before', () => {
  const got: any[] = [], box: Figure = { ...stick, draw: (_, o) => { got.push({ room: o.room, before: o.before }); return { size: [40, 10], full: true, items: [{ id: 'all', kind: 'area', role: o.role, strong: true, y: 10, from: 0, to: 40 }] }; } };
  const undo = dress(raw.style, { figures: [{ id: 'boxes', figures: { box } }] }); try {
    const one = board('box'), item = one.items[0], draw = (id: string, items: object[], rest: object = {}) => { got.length = 0; const svg: string = plain.sceneStill({ ...one, id, items, ...rest }); return svg; };
    const wide = (svg: string) => { const xs = [...svg.matchAll(/<path d="([^"]+)" fill="var\(--\w+-text\)/g)].map(m => [...m[1].matchAll(/(-?[\d.]+) -?[\d.]+/g)].map(p => +p[1])); return xs.map(x => Math.round(Math.max(...x) - Math.min(...x))); };
    assert.deepEqual(wide(draw('b1', [item])), [1140], 'as wide as the page, in the strong colour'); assert.deepEqual(got[0], { room: { w: 1140, h: 500 }, before: undefined });
    const second = { ...item, id: 'g', with: { long: 7 } }; assert.deepEqual(wide(draw('b2', [item, second])), [545, 545]); assert.deepEqual(got.slice(0, 2), [{ room: { w: 545, h: 500 }, before: undefined }, { room: { w: 545, h: 500 }, before: { long: 5 } }]);
    // One that a step hides, or that comes later, can't speak for the other.
    for (const [id, steps] of [['b3', [{}, { hide: ['f'] }]], ['b4', [{ show: ['g'] }, { show: ['f'] }]]] as const) { draw(id, [item, second], { steps }); assert.equal(got[1].before, undefined, id); }
    draw('b5', [{ ...item, size: 570 }]); assert.deepEqual(got[0].room, { w: 570, h: 250 });
  } finally { undo(); }
});

test('the format of a board takes the figures of its sets, and names that are the same in two of them stay apart', () => {
  const schema = JSON.parse(read('packages/engine/schema/board.json')), of = (figure: string, name: string, type: string): any => ({ $ref: '#/definitions/Item', definitions: { Item: { type: 'object', properties: { id: { type: 'string' }, kind: { type: 'string', const: 'figure' }, figure: { type: 'string', const: figure }, with: { $ref: '#/definitions/With' } }, required: ['id', 'with'], additionalProperties: false }, With: { type: 'object', properties: { [name]: { type } }, required: [name], additionalProperties: false } } });
  assert.equal(withFigures(schema, []), schema); const both = withFigures(schema, [{ id: 'sticks', schema: of('stick', 'long', 'number') }, { id: 'dots', schema: of('dot', 'wide', 'string') }]), wrong = (item: object) => shape(both, { id: 'x', items: [{ id: 'f', kind: 'figure', ...item }], steps: [{}] }).map(p => p.message).join();
  assert.equal(wrong({ figure: 'stick', with: { long: 1 } }), ''); assert.equal(wrong({ figure: 'dot', with: { wide: 'a' } }), ''); assert.match(wrong({ figure: 'dot', with: { long: 1 } }), /needs wide.*can't have long/s); assert.match(wrong({ figure: 'ball', with: {} }), /no figure called ball.*stick or dot/);
  assert.equal(shape(schema, board('anything')).length, 0, 'without a set the format takes any, and the check says what is missing');
});
