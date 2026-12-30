import assert from 'node:assert/strict';
import { test } from 'node:test';
import { type Maths, along, between, compile, lay, num, scope, spoken, written } from '../src/maths.ts';

const face = { font: 'x', weight: 400, width: .5, widths: { i: .3 }, italic: false };

test('sums follow the usual order', () => {
  const v = { n: 4, x: 3 };
  for (const [text, want] of [['1 + 2 * 3', 7], ['(1 + 2) * 3', 9], ['2 ^ 3 ^ 2', 512], ['-x ^ 2', -9], ['2 ^ -1', .5], ['8 / 4 / 2', 1], ['5 - 2 - 1', 2], ['1 / n', .25], ['-n', -4], ['cos(pi)', -1], ['max(n, x, 9) - min(n, x)', 6], ['.5 * n', 2]] as const) assert.ok(Math.abs(num(text, v) - want) < 1e-12, `${text} gave ${num(text, v)}`);
  assert.deepEqual(compile('n * cos(turn) + pi').uses, ['n', 'turn']);
});

test('a sum can only be a sum', () => {
  for (const text of ['', '1 +', '(1', '2 3', 'x.y', 'x[0]', 'f()', 'sum(1, 2)', 'x = 2', '"a"', '`a`']) assert.throws(() => compile(text), /can't read/, text);
});

test('functions, sums, slopes and areas are worked out, not drawn by hand', () => {
  const v = scope({ 'f(x)': 'x ^ 3', 'g(x, y)': 'f(x) + k * y' }, { k: 2 }), close = (text: string, want: number) => assert.ok(Math.abs(num(text, v) - want) < 1e-8, `${text} gave ${num(text, v)}`);
  close('g(2, 5)', 18); close('sum(i, 1, 10, i ^ 2)', 385); close('slope(x, 2, f(x))', 12); close('slope(t, 1, sin(t))', Math.cos(1)); close('repeat(x, 8, 3, x / 2)', 1); close('repeat(x, 8, 0, x / 2)', 8); close('repeat(x, 8, 1.5, x / 2)', 3); close('repeat(x, f(1), 2, f(x) - 1)', num('f(f(f(1)) - 1) - 1', v)); close('area(x, 0, 2, f(x))', 4); close('area(t, 0, pi, sin(t))', 2);
  close('exp(1) / sum(j, 1, 3, exp(j))', Math.E / (Math.E + Math.E ** 2 + Math.E ** 3));
  assert.deepEqual(compile('sum(i, 1, n, w * i) + f(i)').uses, ['n', 'w', 'f()', 'i']);
  for (const text of ['alert(1)', 'constructor(1)', 'toString(1)', 'k(1)']) assert.throws(() => num(text, v), /no function called/, text);
  assert.throws(() => num('sum(i, 0, 1 / 0, i)', v), /too long/);
});

test('an equation is as wide as its letters, and stacks what is above and below', () => {
  assert.equal(lay('ii', 100, {}, face).w, 60);
  const one = lay('a', 100, {}, face), half = lay({ over: ['a', 'b'] }, 100, {}, face), power = lay({ base: 'a', sup: 'b' }, 100, {}, face);
  assert.ok(half.up > one.up && half.down > one.down);
  assert.ok(power.up > one.up && power.w > one.w);
  const box = lay({ matrix: [['a', 'b'], ['c', 'd']] }, 100, {}, face), at = (t: string) => box.marks.find(m => 'text' in m && m.text === t)!;
  assert.ok(at('a').x < at('b').x && at('a').y < at('c').y && at('a').x === at('c').x);
  for (const m of [...half.marks, ...power.marks, ...box.marks]) assert.ok(Number.isFinite(m.x + m.y));
});

test('terms with the same id move, and the rest fades', () => {
  const term = (id: string, is: string): Maths => ({ id, is }), a = lay([term('p', 'a'), ' + ', term('q', 'b')], 100, {}, face), b = lay([term('q', 'b'), ' − ', term('p', 'a')], 100, {}, face);
  assert.deepEqual(between(a, b, 0).map(o => o.mark), a.marks); assert.deepEqual(between(a, b, 1).map(o => o.mark), b.marks);
  const mid = between(a, b, .4), find = (t: string) => mid.filter(o => 'text' in o.mark && o.mark.text === t);
  assert.equal(find('a').length, 1); assert.equal(find('a')[0].on, 1);
  const x = (l: typeof a, t: string) => l.marks.find(m => 'text' in m && m.text === t)!.x;
  assert.ok(find('a')[0].mark.x > x(a, 'a') && find('a')[0].mark.x < x(b, 'a'));
  assert.ok(find('+')[0].on < 1);
});

test('an equation can be read aloud', () => assert.equal(spoken(['share = ', { over: ['1', { value: 'n' }] }], { n: 64 }), 'share = 1 / 64'));

test('points along a curve are remembered, and never for another curve', () => {
  const at = (y: string | number, v: ReturnType<typeof scope>, a = 0, b = 2) => [...along(y, 'x', a, b, 2, v)], one = scope({ 'f(x)': 'k * x' }, { k: 1 });
  assert.deepEqual(at('f(x) + 1', one), [1, 2, 3]); assert.equal(along('f(x)', 'x', 0, 2, 2, one), along('f(x)', 'x', 0, 2, 2, scope({ 'f(x)': 'k * x' }, { k: 1 })), 'it was worked out twice');
  assert.deepEqual(at('f(x) + 1', scope({ 'f(x)': 'k * x' }, { k: 5 })), [1, 6, 11]); assert.deepEqual(at('f(x) + 1', scope({ 'f(x)': 'k - x' }, { k: 1 })), [2, 1, 0]);
  assert.deepEqual(at('f(x) + 1', one, 2, 4), [3, 4, 5]); assert.deepEqual([...along('t + k', 't', 0, 1, 1, one)], [1, 2]); assert.deepEqual(at(3, one), [3, 3, 3]);
});

test('a number can have something between its thousands', () => {
  assert.deepEqual([999, 1000, 1234567, -12345.5].map(n => written(n, n % 1 ? 1 : 0, '', false, ',')), ['999', '1,000', '1,234,567', '−12,345.5']);
  assert.deepEqual([1000, 10000, -1234567.25].map(n => written(n, n % 1 ? 2 : 0, ' m', true, ' ')), ['1000 m', '10 000 m', '−1 234 567,25 m']); assert.equal(written(12345, 0), '12345');
  assert.equal(spoken({ value: 'n', group: ',' }, scope({}, { n: 5000 })), '5,000');
});
