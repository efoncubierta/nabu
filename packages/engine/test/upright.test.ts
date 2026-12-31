// The tall version of a board can put what stands on axes in another place, so that a phone gets a drawing of its own.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { kit as clean } from '../../../packs/clean/src/kit.js';
import { connect } from '../src/index.ts';

const kit = (s: any) => connect({ ...clean, films: {} } as any, { [s.id]: s }, {}, {}, false) as any;
const on = { name: 'A thing', about: 'A thing of the drawing.', on: 'g', role: 'main' };
const board = (tall: object = {}): any => ({ id: 'way', alt: 'A way', values: { n: 0 }, functions: { 'hill(x)': '4 + sin(x)' }, items: [
  { id: 'g', kind: 'axes', name: 'Page', about: 'Where', at: [100, 200], size: [1000, 400], x: [0, 10], y: [0, 10], ticks: [0, 0] },
  { ...on, id: 'hill', kind: 'area', y: 'hill(x)', base: 0 }, { ...on, id: 'l', kind: 'line', from: [1, 1], to: [9, 1] }, { ...on, id: 'd', kind: 'dot', at: ['1 + n', 5] },
  { id: 'w', name: 'Words', about: 'Words of the drawing.', on: 'g', kind: 'equation', at: ['1 + n', 8], size: 30, is: 'here' }],
  steps: [{ say: ['Here it is'], hide: ['g'] }, { say: ['Off it goes'], set: { n: 7 } }], tall: { g: { at: [60, 200], size: [600, 600] }, ...tall } });
const still = (s: any, tall: boolean, step = 2): string => { const f = kit(s).films[s.id]; return f.frame(f.beats[step - 1].rest, tall); };

test('what stands on axes can have another place when tall, and the wide version stays as it was', () => {
  const plain = board();
  for (const [id, other] of Object.entries({ d: { at: [2, '1 + n'], size: .5 }, w: { at: [5, 'n + 2'], size: 44 }, l: { from: [2, 1], to: [2, 9] }, hill: { y: 'hill(x) / 2', from: 2, to: 7 } })) {
    const s = board({ [id]: { on: 'g', ...other } }); assert.equal(still(s, false), still(plain, false), `${id}, wide`); assert.notEqual(still(s, true), still(plain, true), `${id}, tall`);
  }
  const up = board({ d: { on: 'g', at: [2, '1 + n'] } }); assert.notEqual(still(up, true, 1), still(up, true, 2), 'it moves with the value, on its own way');
  assert.equal(still(board({ d: { nudge: [0, 9] } }), true), still(plain, true), 'and only what is written changes');
  assert.equal(still(board({ d: { at: [360, 500], size: 300 } }), true), still(plain, true), 'a place without its axes, as in files of before, counts for nothing');
});
test('a mistake in the tall place is found, and says that it is there', () => {
  const told = (tall: object): string[] => kit(board()).checkScene(board(tall)); assert.deepEqual(told({}), []);
  assert.match(told({ d: { on: 'g', at: [2, 'm + 1'] } }).join(), /in the tall version d uses m, which has no value/);
  assert.match(told({ d: { on: 'l', at: [1, 1] } }).join(), /d says on l when tall, and has to stand on the same axes in both versions/);
  assert.match(told({ l: { on: 'g', from: [1, 2, 3], to: [1, 1] } }).join(), /in the tall version l needs two numbers on axes/);
});
