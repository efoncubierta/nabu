// Solids: what is drawn has the faces, edges and cubes that the words and the formulas say, from wherever it is seen.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { kit as clean } from '../../../packs/clean/src/kit.js';
import { kit as sketchbook } from '../../../packs/sketchbook/src/kit.js';
import { connect } from '../../../packages/engine/src/index.ts';
import { dress } from '../../../packages/engine/src/kits.ts';
import { LANGS, speak } from '../../../packages/engine/src/words.ts';
import { set } from '../src/index.ts';
import { partsOf } from '../src/solid-shape.ts';

for (const k of [clean, sketchbook] as any[]) dress(k.style, { figures: [set] });
const raw = clean as any, kit: any = connect({ ...raw, films: {} }, {}), pencil: any = connect({ ...sketchbook as any, films: {} }, {});
const board = (w: object, more: object = {}, rest: object = {}): any => ({ id: 'test', items: [{ id: 's', kind: 'figure', figure: 'solid-shape', with: w, ...more }], steps: [{ name: 'One', say: ['Look.'] }], ...rest });
const live = (s: object, values: object = {}, tall = false, k = kit): string => { const f = k.sceneFilm(s); return f.frame(f.beats.at(-1).rest, tall, { values }); };
const alt = (s: object, k = kit) => live(s, {}, false, k).match(/aria-label="([^"]*)"/)![1], says = (s: object, pattern: RegExp) => assert.match(kit.checkScene(s).join('\n'), pattern);
const turning = { values: { t: 0 }, dials: { t: { name: 'Turn', with: 's', from: 0, to: 360, step: 15, drag: 'round', say: ['Turn it.'] } } };
const count = (svg: string, what: RegExp) => svg.match(what)?.length ?? 0, sides = (svg: string) => count(svg, /<path d="[^"]*Z" fill="(?:color-mix|var)[^"]*"[^>]* stroke="var\(--outline\)"/g);

test('every solid is fine in both styles, wide and tall, wherever it is turned', () => {
  const all: object[] = [...['cube', 'sphere'].map(shape => ({ shape, long: 3 })), ...['cuboid', 'prism', 'pyramid', 'cylinder', 'cone'].map(shape => ({ shape, high: 3, turn: 't' })), { shape: 'prism', sides: 6, glass: 1, turn: 't', mark: 'both' }, { shape: 'pyramid', numbers: true, turn: 't' }, { shape: 'cuboid', long: 6, wide: 3, high: 4, write: true, unit: 'cm', turn: 't' }, { shape: 'cuboid', long: 8, wide: 3, high: 5, write: true, unit: 'cm' }, { shape: 'cuboid', cubes: true, layers: true, turn: 't' }];
  for (const w of all) { const s = board(w, {}, 'turn' in w ? turning : {}); for (const k of [kit, pencil]) { assert.deepEqual(k.checkScene(s), [], JSON.stringify(w)); for (const tall of [false, true]) for (const t of [0, 45, 200]) assert.doesNotMatch(live(s, 'turn' in w ? { t } : {}, tall, k), /NaN|undefined|Infinity/); } }
});
test('faces, edges and vertices are as many as Euler says, and as many as are drawn', () => {
  for (const [shape, sides_, f, e, v] of [['cube', 0, 6, 12, 8], ['cuboid', 0, 6, 12, 8], ['prism', 3, 5, 9, 6], ['prism', 6, 8, 18, 12], ['pyramid', 4, 5, 8, 5], ['pyramid', 3, 4, 6, 4]] as const) {
    const w = { shape, ...(sides_ ? { sides: sides_ } : {}) }, n = partsOf(w as any); assert.deepEqual(n, { faces: f, edges: e, vertices: v }); assert.equal(n.faces - n.edges + n.vertices, 2);
    const s = board({ ...w, glass: 1, mark: 'both' }, { choosable: true }), svg = live(s); assert.equal(sides(svg), f, shape); assert.equal(new Set([...svg.matchAll(/data-id="s\.(vertex\d+)"/g)].map(m => m[1])).size, v);
  }
  assert.match(alt(board({ shape: 'pyramid' }, { tells: 'value' })), /Faces: 5\. Edges: 8\. Vertices: 5\./); assert.doesNotMatch(alt(board({ shape: 'pyramid' })), /\d/);
  for (const shape of ['cone', 'cylinder', 'prism', 'cube']) { const text = alt(board({ shape, unnamed: true })); assert.match(text, /^A solid shape\. ./); assert.ok(!text.toLowerCase().includes(shape), text); }
});
test('cubes fill a box by rows and layers, and one that is not there is not said to be', () => {
  const s = board({ shape: 'cuboid', long: 4, wide: 2, high: 3, cubes: 'n' }, {}, { values: { n: 0 }, dials: { n: { name: 'Cubes', with: 's', from: 0, to: 24, step: 1, say: ['Add one.'] } } }); assert.deepEqual(kit.checkScene(s), []);
  // Of a full box only the outside is drawn: 2 × (4 × 3 + 2 × 3) sides and 4 × 2 above, whatever is under them.
  assert.equal(sides(live(s, { n: 0 })), 0); assert.equal(sides(live(s, { n: 4 })), 4 + 4 + 4 + 2); assert.equal(sides(live(s, { n: 24 })), 44); assert.equal(sides(live(board({ shape: 'cuboid', long: 4, wide: 2, high: 3, cubes: true }))), 44);
  assert.match(live(s, { n: 13 }), /Cubes of 1 in it: 13\./); assert.doesNotMatch(alt(board({ shape: 'cuboid', cubes: true })), /24/);
  says(board({ shape: 'cuboid', long: 4, wide: 2, high: 3, cubes: 25 }), /has 25 cubes, and 24 fill it/); says(board({ shape: 'cuboid', long: 6, wide: 6, high: 6, cubes: true }), /216 cubes/);
});
test('what is behind is not drawn as in front: after half a turn it is the other side', () => {
  const s = board({ shape: 'cuboid', numbers: true, turn: 't', tilt: 0 }, {}, turning), seen = (t: number) => [...live(s, { t }).matchAll(/<text[^>]*>(\d)<\/text>/g)].map(m => m[1]).sort().join('');
  assert.equal(seen(0), '1'); assert.equal(seen(90), '4'); assert.equal(seen(180), '3'); assert.equal(seen(270), '2');
});
test('sizes stay beside their own edges in every quarter of a turn', () => {
  const s = board({ shape: 'cuboid', long: 6, wide: 3, high: 4, write: true, turn: 't' }, {}, turning);
  for (let t = 15; t < 360; t += 15) if (t % 90) assert.deepEqual([...live(s, { t }).matchAll(/<text[^>]*>(\d)<\/text>/g)].map(m => m[1]).sort(), ['3', '4', '6'], `${t}`);
});
test('it says itself in six languages, and refuses what makes no sense', () => {
  for (const w of [{ shape: 'prism' }, { shape: 'cuboid', long: 4, wide: 3, high: 2, cubes: 5 }, { shape: 'cone', glass: 1 }]) { const seen = new Set<string>(); for (const lang of LANGS) { const undo = speak(raw.style, lang); try { const text = alt(board(w), connect({ ...raw, films: {} }, {})); assert.doesNotMatch(text, /[{}]|undefined/); assert.ok(!seen.has(text), text); seen.add(text); } finally { undo(); } } }
  says(board({ shape: 'cone', sides: 5 }), /sides, which is for a prism or a pyramid/); says(board({ shape: 'prism', sides: 9 }), /from 3 to 8/); says(board({ shape: 'cube', high: 2 }), /high/); says(board({ shape: 'sphere', glass: 1 }), /not for a sphere/); says(board({ shape: 'cuboid', unit: 'cm' }), /goes with "write"/); says(board({}), /needs its shape/);
});
