// Heat. Where two bodies end is found once more by handing over small bits of heat until neither is warmer.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { nearest } from '../../../packages/engine/src/dials.ts';
import { kit as clean } from '../../../packs/clean/src/kit.js';
import { kit as sketchbook } from '../../../packs/sketchbook/src/kit.js';
import { fahrenheit, marks, together } from '../src/heat.ts';
import { fills, heard, kit, pencil, live, maker, near, pieces, refused, sixTongues, slider, sound, told } from './bench.ts';

const board = maker('heat'), two = (a: number, ta: number, b: number, tb: number, more: object = {}) => ({ bodies: [{ amount: a, temperature: ta }, { amount: b, temperature: tb }], ...more });

test('what one gives the other takes, until both are the same', () => {
  for (const [a, ta, b, tb] of [[1, 80, 1, 20], [1, 80, 2, 20], [5, 5, 1, 100], [2, 40, 3, 40]]) {
    let [x, y] = [ta, tb]; for (let i = 0; i < 40000; i++) { const q = (x - y) * .001; x -= q / a; y += q / b; }
    const end = together([{ amount: a, temperature: ta }, { amount: b, temperature: tb }]); near(x, end, 1e-6); near(y, end, 1e-6); near(a * (ta - end), b * (end - tb), 1e-9); assert.ok(end >= Math.min(ta, tb) && end <= Math.max(ta, tb));
  }
  assert.equal(together([{ amount: 1, temperature: 80 }, { amount: 2, temperature: 20 }]), 40);
});

test('on the way, the heat that is there stays the same, and it always goes to the cooler one', () => {
  const at = (passed: number, w = two(1, 80, 2, 20)) => { const text = heard(board({ ...w, passed })); return { t: [...text.matchAll(/at (\d+) °C/g)].map(m => +m[1]), text }; };
  for (const p of [0, .25, .5, .75]) { const { t, text } = at(p); near(t[0] + 2 * t[1], 120, 1.5); assert.match(text, /Heat goes from left to right\./); } assert.deepEqual(at(1).t, [40, 40]); assert.match(at(1).text, /no heat goes/); assert.match(at(.5, two(1, 20, 2, 80)).text, /from right to left/);
  // The arrow in the picture points to the same side as the words, and is gone at the end.
  const arrow = (w: object) => pieces(live(board(w)))['f.heat.way']; for (const [w, dir] of [[two(1, 80, 2, 20), 1], [two(1, 20, 2, 80), -1]] as const) { const { at } = arrow(w); assert.equal(Math.sign(at.at(-1)![0] - at[0][0]), dir); } assert.equal(arrow(two(1, 80, 2, 20, { passed: 1 })), undefined); assert.equal(arrow(two(1, 30, 2, 30)), undefined);
  assert.ok(arrow(two(2, 90, 2, 10)).wide > arrow(two(2, 60, 2, 40)).wide); assert.doesNotMatch(told(live(board(two(1, 80, 2, 20), { tells: 'value', choosable: true }))), /\bcold\b/i);
});

test('warm and cool are told apart by colour and by waves, and it fills the page', () => {
  const s = board(two(1, 80, 2, 20)), svg = live(s), p = pieces(svg); assert.ok(p['f.body1.inside'].paint > .9 && p['f.body2.inside'].paint < .1);
  // How high the waves of each body are: the thin lines that are inside it.
  const waves = (w: object, body: string) => { const svg = live(board(w)), b = pieces(svg)[body], all = [...svg.matchAll(/<path d="(M[^"Z]+)" fill="none" stroke="var\(--outline\)"/g)].map(m => [...m[1].matchAll(/(-?[\d.]+) (-?[\d.]+)/g)].map(q => [+q[1], +q[2]])).filter(q => q.length > 30 && q.every(([x, y]) => x > b.left && x < b.right && y > b.high + b.tall * .25 && y < b.low)); assert.ok(all.length >= 2, String(all.length)); return Math.max(...all.map(q => Math.max(...q.map(o => o[1])) - Math.min(...q.map(o => o[1])))); };
  assert.ok(waves(two(1, 80, 2, 20), 'f.body1.inside') > 3 * waves(two(1, 80, 2, 20), 'f.body2.inside')); near(waves(two(1, 50, 2, 50), 'f.body1.inside'), waves(two(1, 50, 2, 50), 'f.body2.inside'), 1);
  for (const w of [{ temperature: 20 }, two(1, 80, 2, 20)]) for (const tall of [false, true]) assert.ok(fills(board(w), tall) > .8);
});

test('a body is as wide as there is of it', () => { const p = pieces(live(board(two(1, 80, 3, 20)))); near(p['f.body2.inside'].wide / p['f.body1.inside'].wide, 3, .02); near(p['f.body1.inside'].right, p['f.body2.inside'].left, .5); });

test('a thermometer ends at its mark, in Celsius and in Fahrenheit', () => {
  const top = (w: object) => pieces(live(board(w)))['f.tube.liquid'].high, [a, b, c] = [0, 25, 50].map(temperature => top({ temperature })); near(a - b, b - c, .3); assert.ok(a > b);
  assert.deepEqual([fahrenheit(0), fahrenheit(100), fahrenheit(-40)], [32, 212, -40]); near(top({ temperature: 72, unit: 'F' }) - top({ temperature: 32, unit: 'F' }), 40 * (top({ temperature: 60, unit: 'F' }) - top({ temperature: 50, unit: 'F' })) / 10, .5);
  for (const [from, to] of [[-10, 50], [0, 100], [10, 120], [35, 42], [-273, 1000]]) { const m = marks(from, to); assert.ok((to - from) / m.each <= 11 && m.each % m.small === 0); }
  assert.match(heard(board({ temperature: 20 })), /ends at 20\./); assert.match(heard(board({ temperature: 24 })), /ends 2 small marks above 20\./); assert.match(heard(board({ temperature: 25 })), /ends between 24 and 26\./); assert.doesNotMatch(heard(board({ temperature: 24 })), /24/);
  assert.match(heard(board({ temperature: 24 }, { tells: 'value' })), /It is at 24 °C\./); assert.match(heard(board({ temperature: 20, unit: 'both' }, { tells: 'value' })), /20 °C \(68 °F\)/);
});

test('it can be moved, and is sound at the ends and between them', () => {
  for (const unit of ['C', 'F', 'both']) { const [from, to] = unit === 'F' ? [10, 120] : [-10, 50], s = board({ temperature: 'v', unit, write: true }, {}, { values: { v: 20 }, dials: { v: slider(from, to, 2, { grab: 'f', digits: 0 }) } }); sound(s); for (const tall of [false, true]) { const [d] = kit.sceneFilm(s).dials(1, undefined, tall); for (let v = from; v <= to; v += 2) assert.equal(nearest(d, d.handle.where(v)), v); } }
  sound(board({ temperature: 37, from: 35, to: 42 })); for (const w of [two(1, 0, 5, 100), two(5, 100, 1, 0), two(1, 100, 1, 100), two(1, 0, 1, 0), two(3, 210, 2, 30, { unit: 'F' })]) for (const ask of [0, 1]) sound(board({ ...w, ask }));
  sound(board({ bodies: [{ amount: 'a', temperature: 't' }, { amount: 2, temperature: 50 }], passed: 'p' }, {}, { values: { a: 1, t: 0, p: 0 }, dials: { a: slider(1, 5, 1), t: slider(0, 100, 10), p: slider(0, 1, .1) } }));
});

test('what a page asks about is told by nothing', () => {
  const s = board(two(1, 80, 2, 20, { ask: 1 }), { tells: 'value', choosable: true }), svg = live(s); assert.match(svg, />\?</); assert.doesNotMatch(told(svg), /heat|Heat|40|goes/);
  const one = board({ temperature: 24, write: true, ask: 1 }, { tells: 'value' }); assert.doesNotMatch(told(live(one)), /\b24\b/); assert.match(live(one), />\?</);
  assert.doesNotMatch(heard(board({ bodies: [{ amount: 1, temperature: 't' }, { amount: 2, temperature: 20 }] }, { tells: 'value' }, { values: { t: 80 }, dials: { t: slider(0, 100, 10, { quiet: true }) } })), /80|40|Heat goes/);
});

test('what makes no sense is refused, and it says what to change', () => {
  refused(board({}), /temperature or bodies/); refused(board({ temperature: 60 }), /from and to/); refused(board({ bodies: [{ amount: 1, temperature: 20 }] }), /it takes two/); refused(board(two(6, 20, 1, 30)), /to 5/); refused(board(two(1, 20, 1, 30, { unit: 'both' })), /C or F/); refused(board({ temperature: 1, from: 5, to: 0 }), /goes up/); refused(board(two(1, 20, 1, 30, { passed: 2 })), /to 1/);
});

test('it says itself in six languages', () => sixTongues([board({ temperature: 24 }), board({ temperature: 21 }), board(two(1, 80, 2, 20)), board(two(1, 30, 2, 30))]));

test('a thermometer that shares the page writes fewer numbers, and says itself by those', () => {
  const one = board({ temperature: 30, from: 0, to: 60, write: true }), s = { ...one, id: 'shared', items: [one.items[0], { ...one.items[0], id: 'g' }] }; sound(s); sound({ ...one, items: [{ ...one.items[0], size: 200 }] });
  const says = (tall: boolean) => live(s, {}, tall).match(/aria-label="([^"]*)"/)![1];
  assert.match(says(false), /at 30\b/); assert.match(says(true), /above 20\b/, 'where 30 is not written');
});

test('heat never goes back by itself, and starts afresh', () => {
  const b = (run: object): any => ({ id: 'evens', values: { p: 0 }, runs: { p: { from: 0, to: 1, seconds: 8, wait: 2, ...run } }, items: [{ id: 'f', kind: 'figure', figure: 'heat', with: { bodies: [{ amount: 1, temperature: 80 }, { amount: 2, temperature: 20 }], passed: 'p' } }], steps: [{ name: 'One', say: ['Look.'] }] });
  assert.deepEqual(kit.checkScene(b({ jump: true })), []); assert.match(kit.checkScene(b({ back: true })).join(), /can't go back by itself.*heat only goes from the warmer to the cooler/);
});

test('the liquid is the red of the style, and the bodies are not', () => {
  for (const [k, { style }] of [[kit, clean], [pencil, sketchbook]] as any[]) for (const w of [{ temperature: 20 }, { bodies: [{ amount: 1, temperature: 80 }, { amount: 2, temperature: 20 }] }]) {
    const still = (more = {}) => k.sceneStill({ id: `red ${JSON.stringify([w, more])}`, items: [{ id: 'f', kind: 'figure', figure: 'heat', with: w, ...more }], steps: [{ name: 'One', say: ['Look.'] }] }), red = `var(--${style.nature.hot}-text)`;
    assert.ok(still().includes(red)); if ('bodies' in w) assert.ok(still().includes(`var(--${style.nature.warm})`)); assert.ok(!still({ role: style.nature.cool }).includes(red), 'an author can give it another one');
  }
});

test('the numbers of a thermometer can be read from the back of a room', () => {
  for (const w of [{ temperature: 20 }, { temperature: 72, unit: 'F' }, { temperature: 20, unit: 'both' }]) { const s: any = { id: `letters ${JSON.stringify(w)}`, items: [{ id: 'f', kind: 'figure', figure: 'heat', with: w }], steps: [{ name: 'One', say: ['Look.'] }] }, sizes = [...live(s).matchAll(/font-size="([\d.]+)"/g)].map(m => +m[1]).filter(n => n < 46); assert.ok(Math.min(...sizes, 99) >= 38, `${JSON.stringify(w)} ${sizes}`); }
});

test('a thermometer can have a mark at each degree, and says the marks that there are', () => {
  const s = board({ temperature: 23, marks: 1, from: 0, to: 40 }); assert.deepEqual(kit.checkScene(s), []);
  const f = kit.sceneFilm(s), alt = (tall: boolean) => f.frame(f.beats.at(-1).rest, tall).match(/aria-label="([^"]*)"/)![1]; assert.match(alt(false), /3 small marks above 20/);
  const body = board({ temperature: 37.4, marks: .1, from: 35, to: 42 }); assert.deepEqual(kit.checkScene(body), []);
  assert.match(alt(false), /0 to 40/); const two = board({ temperature: 24, marks: 2, from: 0, to: 50 }); assert.deepEqual(kit.checkScene(two), []); { const f = kit.sceneFilm(two); assert.match(f.frame(f.beats.at(-1).rest, false), /2 small marks above 20/); }
  assert.match(kit.checkScene(board({ temperature: 23, marks: 3 })).join(), /mark each 3 degrees/); assert.match(kit.checkScene(board({ temperature: 23, marks: .1 })).join(), /100 marks at the most/);
});
