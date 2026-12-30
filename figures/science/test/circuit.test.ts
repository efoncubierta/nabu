// Circuits. What a bulb does is worked out here once more, with the resistance of the whole circuit, which the figure never uses.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { currents } from '../src/circuit.ts';
import { alt, heard, kit, live, maker, near, pencil, pieces, refused, fills, sixTongues, slider, sound, told } from './bench.ts';

const board = maker('circuit'), paint = (svg: string) => Object.entries<any>(pieces(svg)).filter(([id]) => id.endsWith('.light')).map(([, p]) => p.paint), rays = (svg: string) => (svg.match(/<path|<line/g) ?? []).length;
const press = (name: string, grab: string) => ({ [name]: { kind: 'switch', name: 'It', with: 'f', grab, say: ['Press it.'] } });

test('the current is what the resistance of the whole circuit says, in one loop and in two branches', () => {
  for (const cells of [1, 2, 3]) {
    for (const n of [1, 2, 3, 4]) near(currents(cells, [{ bulbs: n, closed: true }], true).all, cells / n, 1e-12);
    for (const a of [1, 2, 3]) for (const b of [1, 2, 3]) {
      const all = 1 / (1 / a + 1 / b), now = currents(cells, [{ bulbs: a, closed: true }, { bulbs: b, closed: true }], true);
      near(now.all, cells / all, 1e-12); near(now.each[0] * a, now.each[1] * b, 1e-12, 'both branches have the same push');
      assert.deepEqual(currents(cells, [{ bulbs: a, closed: true }, { bulbs: b, closed: false }], true).each, [cells / a, 0], 'one branch does not care about the other'); assert.equal(currents(cells, [{ bulbs: a, closed: true }, { bulbs: b, closed: true }], false).all, 0);
    }
  }
});

test('equal bulbs in a row are equally bright, each one more dims all, and one beside another dims none', () => {
  const row = [1, 2, 3, 4].map(n => paint(live(board({ bulbs: n })))); for (const [i, r] of row.entries()) { assert.equal(r.length, i + 1); assert.equal(new Set(r).size, 1); assert.ok(r[0] > 0); if (i) assert.ok(r[0] < row[i - 1][0]); }
  const beside = paint(live(board({ branches: [{ bulbs: 1 }, { bulbs: 1 }] }))); assert.deepEqual(beside, [row[0][0], row[0][0]]);
  const mixed = paint(live(board({ branches: [{ bulbs: 1 }, { bulbs: 2 }] }))); assert.equal(mixed[0], row[0][0]); assert.equal(mixed[1], row[1][0]); assert.equal(mixed[2], row[1][0]);
  assert.ok(paint(live(board({ cells: 2, bulbs: 1 })))[0] > row[0][0]); assert.equal(paint(live(board({ cells: 2, bulbs: 2 })))[0], row[0][0]);
  // Not by the colour alone: more light has more rays.
  const lines = [[1, 2], [1, 1], [2, 1]].map(([cells, bulbs]) => rays(live(board({ cells, bulbs }))) - rays(live(board({ cells, bulbs, switch: 0 })))), dark = rays(live(board({ bulbs: 1, switch: 1 }))) - rays(live(board({ bulbs: 1, switch: 0 }))); assert.ok(dark > 0, String(lines));
});

test('it is right in words, and one way that is open does not stop the other', () => {
  assert.equal(heard(board({ bulbs: 2, switch: 1 })), 'A circuit with one loop. Cells: 1. The switch is closed. Bulbs, one after the other: 2. Bulb 1 is lit weakly. Bulb 2 is lit weakly.');
  const s = { branches: [{ bulbs: 1 }, { bulbs: 2, switch: 0 }] }; assert.match(heard(board(s)), /Branch 1\..*Bulb 1 is lit\. Branch 2\. The switch is open\..*Bulb 2 is off\. Bulb 3 is off\./);
  assert.match(alt(live(board({ cells: 3, bulbs: 2 }, { tells: 'value' }))), /Bulb 1 is lit strongly.*here the cells give 1\.5\./); assert.doesNotMatch(heard(board({ cells: 3, bulbs: 2 })), /1\.5/);
});

test('metals let the current through, and the rest does not', () => {
  for (const [m, on] of Object.entries({ copper: true, iron: true, aluminium: true, wood: false, plastic: false, glass: false, rubber: false, paper: false, nothing: false })) {
    const s = board({ bulbs: 1, piece: m }); assert.equal(paint(live(s))[0] > 0, on, m); assert.match(heard(s), on ? /Bulb 1 is lit\./ : /Bulb 1 is off\./); assert.equal(/There is a gap/.test(heard(s)), m === 'nothing'); sound(s);
  }
  const s = board({ bulbs: 1, piece: ['nothing', 'wood', 'copper'], which: 'm' }, {}, { values: { m: 1 }, dials: { m: slider(1, 3, 1, { digits: 0 }) } }); sound(s);
  for (const [m, on] of [[1, false], [2, false], [3, true]] as const) assert.equal(paint(live(s, { m }))[0] > 0, on);
});

test('every size of it is sound, in pictures and in symbols', () => {
  for (const as of ['pictures', 'symbols']) { for (const cells of [1, 3]) for (const bulbs of [1, 4]) sound(board({ cells, bulbs, switch: 1, piece: 'aluminium', as, write: true })); for (const [a, b] of [[1, 3], [3, 3]]) sound(board({ cells: 3, branches: [{ bulbs: a, switch: 1 }, { bulbs: b, switch: 0 }], switch: 1, piece: 'plastic', as, write: true })); }
  sound(board({ cells: 'c', bulbs: 'b', switch: 's' }, {}, { values: { c: 1, b: 1, s: 1 }, dials: { c: slider(1, 3, 1, { digits: 0 }), b: slider(1, 4, 1, { digits: 0 }), ...press('s', 'f.switch') } }));
  // On its way from one number to another it always has whole things.
  const film = kit.sceneFilm(board({ cells: 'c', bulbs: 'b' }, {}, { values: { c: 1, b: 1 }, steps: [{ name: 'One' }, { name: 'Two', set: { c: 3, b: 4 } }] })); for (let t = 0; t <= film.end; t += .05) { const n = paint(film.frame(t, false, {})).length; assert.ok(n <= 4); assert.doesNotMatch(film.frame(t, false), /NaN|Infinity/); }
});

test('it fills the page', () => { for (const w of [{ bulbs: 1 }, { bulbs: 4, cells: 3 }, { branches: [{ bulbs: 1, switch: 1 }, { bulbs: 3 }], switch: 1, write: true }, { bulbs: 2, as: 'symbols' }]) for (const tall of [false, true]) assert.ok(fills(board(w), tall) > .8, JSON.stringify(w)); });

test('its switches are pressed in the picture, each its own', () => {
  const s = board({ branches: [{ bulbs: 1 }, { bulbs: 1, switch: 'two' }], switch: 'all' }, {}, { values: { all: 1, two: 0 }, dials: { ...press('all', 'f.switch'), ...press('two', 'f.branch2') } }); sound(s);
  for (const k of [kit, pencil]) for (const tall of [false, true]) { const svg = live(s, {}, tall, k); assert.match(svg, /data-dial="all" role="switch"[^>]*aria-checked="true"/); assert.match(svg, /data-dial="two" role="switch"[^>]*aria-checked="false"/); }
  const lit = (values: object) => paint(live(s, values)).map(n => +(n > 0)); assert.deepEqual([lit({}), lit({ two: 1 }), lit({ all: 0, two: 1 })], [[1, 0], [1, 1], [0, 0]]);
  // A switch on its way is open.
  const film = kit.sceneFilm(board({ bulbs: 1, switch: 's' }, {}, { values: { s: 1 }, steps: [{ name: 'One' }, { name: 'Two', set: { s: 0 } }] })), seen: number[] = []; for (let t = film.beats[1].from; t < film.end; t += .05) seen.push(paint(film.frame(t, false, {}))[0]); assert.equal(seen.filter((n, i) => i && n !== seen[i - 1]).length, 1, 'it goes out at once');
});

test('what a page asks about is told by nothing', () => {
  const s = (bulbs: number, more: object = {}) => board({ branches: [{ bulbs: 1 }, { bulbs, switch: 0 }], ask: 1, ...more }, { tells: 'value', choosable: true }); sound(s(2));
  assert.doesNotMatch(told(live(s(2))), /\blit\b|is off|cells give/); assert.equal(live(s(2)).match(/>\?</g)!.length, 3); assert.deepEqual(paint(live(s(2))).filter(n => n > 0), []);
  const step = board({ bulbs: 2, ask: 'q' }, {}, { values: { q: 1 }, steps: [{ name: 'One' }, { name: 'Two', set: { q: 0 } }] }), film = kit.sceneFilm(step), at = (n: number) => film.frame(film.beats[n].rest, false, {}); assert.doesNotMatch(alt(at(0)), /lit/); assert.match(alt(at(1)), /lit weakly/); assert.doesNotMatch(at(1), />\?</);
  // A slider that is kept quiet gives nothing away, and neither does a piece that a step hides.
  assert.doesNotMatch(heard(board({ bulbs: 'b' }, { tells: 'value' }, { values: { b: 3 }, dials: { b: slider(1, 4, 1, { quiet: true, digits: 0 }) } })), /3|lit|0\.33/);
  assert.doesNotMatch(heard(board({ bulbs: 2 }, {}, { steps: [{ name: 'One', show: ['f'], hide: ['f.bulb2'] }] })), /Bulb 2/);
});

test('what makes no sense is refused, and it says what to change', () => {
  refused(board({ bulbs: 0 }), /without any bulb.*short circuit/); refused(board({}), /needs bulbs/); refused(board({ bulbs: 1, branches: [{ bulbs: 1 }, { bulbs: 1 }] }), /can't be both/); refused(board({ branches: [{ bulbs: 1 }] }), /it takes two/);
  refused(board({ bulbs: 5 }), /from 0 to 4|to 4/); refused(board({ cells: 4, bulbs: 1 }), /to 3/); refused(board({ bulbs: 1.5 }), /whole number/); refused(board({ bulbs: 1, piece: ['wood', 'iron'] }), /needs which/); refused(board({ bulbs: 1, piece: [] }), /empty list/);
});

test('it says itself in six languages', () => sixTongues([board({ cells: 2, bulbs: 2, switch: 1, piece: 'wood' }), board({ branches: [{ bulbs: 1 }, { bulbs: 2, switch: 0 }], piece: 'nothing' })]));
