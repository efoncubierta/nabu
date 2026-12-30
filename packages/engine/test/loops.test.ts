// Values that go on by themselves: where they are, what a picture and a film show, and what the check refuses.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { kit as clean } from '../../../packs/clean/src/kit.js';
import { kit as pencil } from '../../../packs/sketchbook/src/kit.js';
import '../../../tools/lib.ts';
import { connect } from '../src/index.ts';
import { loopAt, parted, roundOf, stopAt, tremble } from '../src/loops.ts';
import { clip } from '../src/player.ts';

const kit: any = connect({ ...clean as any, films: {} }, {}), rough: any = connect({ ...pencil as any, films: {} }, {}), role = (Object.values((clean as any).style.parts) as any)[0][1];
const axes = { id: 'axes', kind: 'axes', name: 'Axes', about: 'A line.', at: [200, 250], size: [900, 300], x: [0, 10], y: [0, 4] };
const dot = (at: unknown[], more = {}) => ({ id: 'dot', kind: 'dot', name: 'The dot', about: 'It moves.', on: 'axes', role, at, ...more });
const ring = (more: object = {}): any => ({ id: `t${JSON.stringify(more)}`, alt: 'A dot.', values: { x: 2 }, runs: { x: { from: 0, to: 10, seconds: 5, back: true } }, items: [axes, dot(['x', 2])], tall: { axes: { at: [80, 300], size: [560, 400] } }, steps: [{ name: 'One', say: ['Here.'] }], ...more });
const slider = { name: 'Place', with: 'axes', from: 0, to: 10, step: 1, say: ['Moved.'] };
const where = (svg: string) => Number(svg.match(/<circle cx="([\d.]+)"/)![1]), at = (n: number) => 200 + 90 * n;

test('a value goes on from where it is, and the same seconds are the same place', () => {
  const on = { from: 0, to: 10, seconds: 5 }; assert.equal(loopAt(on, 2, 0), 2); assert.equal(loopAt(on, 2, 1), 4); assert.equal(loopAt(on, 2, 4.5), 1); assert.equal(loopAt(on, 2, 5), 2);
  const back = { ...on, back: true as const }; assert.equal(loopAt(back, 2, 5), 8); assert.equal(loopAt(back, 2, 10), 2); assert.equal(roundOf(back), 10);
  const rests = { ...back, wait: 1 }; assert.equal(loopAt(rests, 0, 5.5), 10); assert.equal(loopAt(rests, 0, 7), 8); assert.equal(loopAt(rests, 0, 11.5), 0); assert.equal(loopAt(rests, 0, 12.5), 1);
  const stays = { ...on, wait: 1 }; assert.equal(loopAt(stays, 0, 5.9), 10); assert.equal(loopAt(stays, 0, 6.9), 0); assert.equal(loopAt(stays, 0, 8), 2); assert.equal(roundOf(stays), 7);
  assert.equal(stopAt(on, 1, 3.4), 3); assert.equal(stopAt(on, undefined, 3.4), 3.4); assert.equal(stopAt({ from: 1, to: 10, seconds: 5 }, 2, 4.2), 5);
});

test('a picture shows the value of the board, and with seconds the one it has gone on to', () => {
  const f = kit.sceneFilm(ring()); assert.equal(where(f.frame(1, false)), at(2)); assert.equal(where(f.frame(1, false, {})), at(2)); assert.equal(where(kit.sceneFrame(ring(), 1)), at(2));
  assert.equal(where(f.frame(1, false, { ran: 1 })), at(4)); assert.equal(f.frame(1, false, { ran: 1 }), kit.sceneFilm(ring({ id: 'again' })).frame(1, false, { ran: 1 })); assert.equal(where(f.frame(1, false, { ran: 1, began: { x: 6 } })), at(8));
  assert.deepEqual(f.runs(1, { ran: 1 }), [{ value: 'x', on: true, at: 4, stop: 4 }]); assert.equal(kit.sceneFilm(ring({ runs: undefined })).runs, undefined);
});

test('what a viewer moved is stronger, and it stops on a step of its slider', () => {
  const f = kit.sceneFilm(ring({ dials: { x: slider } })); assert.equal(where(f.frame(1, false, { ran: 1, values: { x: 7 } })), at(7));
  assert.deepEqual(f.runs(1, { ran: .7 }).map((r: any) => [r.at, r.stop]), [[3.4, 3]]); assert.equal(f.dials(1, { ran: 1 })[0].at, 4); assert.equal(f.runs(1, { ran: 1, values: { x: 7 } })[0].at, 7);
});

test('it goes on in the steps that say so, and only while something that it moves is there', () => {
  const steps = [{ name: 'One', hide: ['dot'] }, { name: 'Two', show: ['dot'] }, { name: 'Three', set: { x: 5 } }], f = kit.sceneFilm(ring({ steps })), on = (g: any) => g.beats.map((b: any) => g.runs(b.rest)[0].on);
  assert.deepEqual(on(f), [false, true, true]); assert.deepEqual(on(kit.sceneFilm(ring({ steps, runs: { x: { from: 0, to: 10, seconds: 5, back: true, steps: [3] } } }))), [false, false, true]);
  assert.deepEqual(on(clip(f, 2, 3)), [true, true]); assert.equal(typeof clip(f, 2, 3).bits, 'function');
});

test('its caption takes the place of the one of the step while it goes on', () => {
  const f = kit.sceneFilm(ring({ runs: { x: { from: 0, to: 10, seconds: 5, back: true, say: ['Always.'] } } }));
  assert.match(f.frame(1, false), /Here\./); assert.match(f.frame(1, false, { ran: 1 }), /Always\./); assert.doesNotMatch(f.frame(1, false, { ran: 1 }), /Here\./); assert.deepEqual(f.bare.words(1, { ran: 0 }), ['Always.']); assert.ok(f.bare.sayings(1, 1).some((s: string[]) => s[0] === 'Always.'));
});

test('in a film it starts once the step has settled, and never leaps', () => {
  for (const [k, style] of [[kit, (clean as any).style], [rough, (pencil as any).style]]) {
    const r = (Object.values(style.parts) as any)[0][1], s = ring({ id: 'film', items: [axes, { ...dot(['x', 2]), role: r }], steps: [{ name: 'One', hold: 4 }, { name: 'Two', hold: 4 }, { name: 'Three', hold: 4, set: { x: 5 } }], runs: { x: { from: 0, to: 10, seconds: 5, back: true, steps: [1, 3] } } }), f = k.sceneFilm(s), xs: number[] = [];
    for (let t = 0; t <= f.end; t += 1 / 30) xs.push(f.runs(t, { ran: 'film' })[0].at);
    assert.equal(xs[0], 2); assert.ok(Math.max(...xs) > 7); xs.slice(1).forEach((x, i) => assert.ok(Math.abs(x - xs[i]) < .8, `from ${xs[i]} to ${x} at ${i / 30}`));
    assert.equal(f.runs(f.beats[1].rest, { ran: 'film' })[0].at, 2, 'where it may not go on, the step has its own value'); assert.equal(f.frame(6, true, { plain: true, ran: 'film' }), k.sceneFilm({ ...s, id: 'other' }).frame(6, true, { plain: true, ran: 'film' }));
  }
});

test('a picture made from the last one is the same as one made from nothing', () => {
  const s = ring({ dials: { x: { ...slider, grab: 'dot' } }, items: [axes, dot(['x', 2]), { id: 'c', kind: 'curve', name: 'A curve', about: 'It moves.', on: 'axes', role, y: '2 + sin(x)' }, { id: 'e', kind: 'equation', name: 'The value', about: 'It counts.', at: [640, 200], is: ['x = ', { value: 'x', digits: 1 }] }], tall: { axes: { at: [80, 300], size: [560, 400] }, e: { at: [300, 250] } } }), f = kit.sceneFilm(s);
  for (const more of [{}, { chosen: 'dot' }, { values: { x: 3 } }, {}]) for (const ran of [0, .1, 3, 3]) for (const tall of [false, true]) assert.equal(f.frame(1, tall, { ran, ...more }), kit.sceneFilm(structuredClone(s)).frame(1, tall, { ran, ...more }));
});

test('the check says what a movement can not do', () => {
  const said = (runs: object, more = {}) => kit.checkScene(ring({ runs, ...more })).join('\n'), x = { from: 0, to: 10, seconds: 5, back: true };
  assert.equal(said({ x }), ''); assert.match(said({ y: x }), /the movement of y moves nothing: y has no value/); assert.match(said({ x: { ...x, from: 10 } }), /nowhere to go/); assert.match(said({ x: { ...x, seconds: 0 } }), /nowhere to go/);
  assert.match(said({ x: { ...x, steps: [2] } }), /step 2, which does not exist/); assert.match(said({ x: { ...x, jump: true } }), /there and back, so it never jumps/); assert.match(said({ x: { ...x, step: 11 } }), /has a step that doesn't fit/);
  assert.match(said({ x: { ...x, to: 12 } }, { dials: { x: slider } }), /goes from 0 to 12, and its slider only from 0 to 10/); assert.match(said({ x }, { dials: { x: { kind: 'switch', name: 'S', with: 'axes', say: ['On.'] } } }), /can't turn a switch over/);
  assert.match(said({ x: { ...x, from: 3 } }), /x is 2, and its movement goes from 3 to 10/); assert.match(said({ x }, { items: [axes, dot([3, 2])] }), /x never goes on, because nothing that it moves is ever on screen/);
  assert.match(said({ x: { ...x, steps: [1] } }, { steps: [{ hide: ['dot'] }, { show: ['dot'] }] }), /x never goes on in step 1/);
});

test('it refuses a jump where it starts again, unless the author lets it', () => {
  const x = { from: 0, to: 10, seconds: 5 }, all = (runs: object, more = {}) => kit.problems(ring({ runs, ...more })).filter((p: any) => p.code === 'movement');
  const [p] = all({ x }); assert.match(p.message, /the picture jumps when x starts again/); assert.equal(p.path, '/runs/x'); assert.deepEqual(all({ x: { ...x, jump: true } }), []);
  assert.deepEqual(all({ x: { from: 0, to: 6.283185307, seconds: 5 } }, { items: [axes, dot(['5 + cos(x)', '2 + sin(x)'])] }), [], 'a full turn has no join');
  assert.equal(parted('<g opacity="0.2"><text x="1">24</text></g>', '<g opacity="0.2"><text x="2">24</text></g>'), false); assert.equal(parted('<text x="1">24</text>', '<text x="1">23</text>'), true); assert.equal(parted('<g opacity="0.2"/>', '<g opacity="0.9"/>'), true); assert.equal(parted('<g transform="rotate(359.5)"/>', '<g transform="rotate(0)"/>'), false);
});

test('it refuses what flashes or shakes more than three times a second', () => {
  const x = { from: 0, to: 10, seconds: 10, back: true }, said = (item: object, run = {}) => kit.checkScene(ring({ runs: { x: { ...x, ...run } }, items: [axes, item] })).join('\n');
  assert.match(said(dot([5, 2], { when: 'sin(x * 31.4)' })), /dot would flash or shake more than three times a second while x goes on/); assert.doesNotMatch(said(dot([5, 2], { when: 'sin(x * 12)' })), /flash/);
  assert.match(said(dot([5, '2 + sin(x * 31.4)'])), /flash or shake/); assert.match(said(dot([5, 2], { size: 1, paint: '.5 + .5 * sin(x * 31.4)' })), /flash or shake/); assert.match(said(dot(['x', 2]), { seconds: .1 }), /flash or shake/);
  assert.match(said(dot([5, 2], { when: 'sin(x * 157)' }), { seconds: 50 }), /flash or shake/, 'also in a long one');
  assert.equal(tremble(1, s => new Map([['a b', s]])), undefined);
});

test('it looks all the way round, and at the other sliders too', () => {
  const x = { from: 0, to: 10, seconds: 10, back: true }; assert.match(kit.checkScene(ring({ runs: { x }, items: [axes, dot(['x', '2 + max(0, x - 7) * 9'])] })).join('\n'), /step 1 with x at 10: the dot dot runs into the caption/);
  const both = ring({ values: { x: 0, y: 0 }, runs: { x }, dials: { y: { ...slider, to: 4 } }, items: [axes, dot(['x', '2 + x * y / 2'])] }), said = kit.checkScene(both).join('\n'); assert.match(said, /with x at [\d.]+ and y at 4: the dot dot runs into the caption/);
});
