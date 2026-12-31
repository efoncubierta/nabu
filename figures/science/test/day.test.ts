// Day and night. The hours of light are found once more by turning the Earth minute by minute, with vectors, and compared with an almanac.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { nearest } from '../../../packages/engine/src/dials.ts';
// @ts-ignore a pack is JavaScript
import { kit as clean } from '../../../packs/clean/src/kit.js';
import { connect } from '../../../packages/engine/src/index.ts';
import { LANGS, speak } from '../../../packages/engine/src/words.ts';
import { LEAN, hoursOfLight, sunAt } from '../src/day.ts';
import { fills, heard, kit, live, maker, near, pencil, pieces, refused, sixTongues, slider, sound, told } from './bench.ts';

const board = maker('day'), RAD = Math.PI / 180;
/** The Earth on its way round the Sun, in space: the axis stands still, and the Sun is seen from another side each month. */
function counted(latitude: number, month: number): number {
  const way = (month - 3) * 30 * RAD, sun = [Math.cos(way), Math.sin(way), 0], axis = [0, Math.sin(LEAN * RAD), Math.cos(LEAN * RAD)], u = [1, 0, 0], v = [0, Math.cos(LEAN * RAD), -Math.sin(LEAN * RAD)], N = 14400; let lit = 0;
  for (let i = 0; i < N; i++) { const t = (i + .5) / N * 2 * Math.PI, up = [0, 1, 2].map(k => Math.sin(latitude * RAD) * axis[k] + Math.cos(latitude * RAD) * (Math.cos(t) * u[k] + Math.sin(t) * v[k])); if (up[0] * sun[0] + up[1] * sun[1] + up[2] * sun[2] > 0) lit++; }
  return lit / N * 24;
}

test('the hours of light are those that the Earth has when it is turned bit by bit', () => {
  for (const latitude of [-80, -66, -40, -10, 0, 23.44, 40, 52, 65, 70, 89]) for (let month = 1; month <= 12; month++) near(hoursOfLight(latitude, month), counted(latitude, month), .02, `${latitude} in ${month}`);
});

test('they are those of an almanac: poles, equator and 40 degrees', () => {
  for (let m = 1; m <= 12; m++) near(hoursOfLight(0, m), 12, 1e-9); for (const l of [-60, 0, 40, 66]) for (const m of [3, 9]) near(hoursOfLight(l, m), 12, 1e-6);
  assert.equal(hoursOfLight(90, 6), 24); assert.equal(hoursOfLight(90, 12), 0); assert.equal(hoursOfLight(-90, 6), 0); assert.equal(hoursOfLight(-90, 12), 24); near(hoursOfLight(40, 6), 14.84, .02); near(hoursOfLight(40, 12), 9.16, .02); near(hoursOfLight(-40, 12), 14.84, .02);
  // An almanac has sunrise a little sooner, for the air and the size of the Sun: 15.0 and 9.3 hours at 40° north.
  assert.ok(15.02 - hoursOfLight(40, 6) < .25 && 9.33 - hoursOfLight(40, 12) < .25);
  // The circle where the Sun just doesn't set, and noon and midnight there.
  assert.ok(hoursOfLight(66.5, 6) > 23 && hoursOfLight(67, 6) === 24); near(Math.asin(sunAt(40, 6, 12)) / RAD, 90 - 40 + LEAN, 1e-6); near(Math.asin(sunAt(40, 12, 12)) / RAD, 90 - 40 - LEAN, 1e-6);
  for (const l of [40, -25, 60]) for (const m of [1, 4, 6, 11]) { const half = hoursOfLight(l, m) / 2; near(sunAt(l, m, 12 - half), 0, 1e-9); near(sunAt(l, m, 12 + half), 0, 1e-9); }
});

test('on the page the place is in the light exactly when the Sun is up there', () => {
  // From above, the light ends at half an oval. Where the place is comes from its dot, and the edge from its own path.
  for (const [latitude, month] of [[40, 6], [40, 12], [40, 3], [-40, 12], [-40, 6], [70, 6], [75, 12]]) for (let hour = .5; hour < 24; hour += 1.25) {
    const up = sunAt(latitude, month, hour); if (Math.abs(up) < .06) continue;
    const svg = live(board({ latitude, month, hour }, { choosable: true })), p = pieces(svg), globe = p['f.earth.globe'], dot = svg.match(/data-id="f\.place\.dot".*?<circle[^>]*cx="([\d.]+)" cy="([\d.]+)"/s)!, R = globe.wide / 2, x = (+dot[1] - globe.x) / R, y = (+dot[2] - globe.y) / R;
    const south = latitude < 0 ? -1 : 1, edge = south * Math.sin(LEAN * RAD) * Math.sin((month - 3) * 30 * RAD) * Math.sqrt(Math.max(0, 1 - y * y)); assert.equal(x < edge, up > 0, `${latitude} in ${month} at ${hour}`);
    near(Math.hypot(x, y), Math.cos(latitude * RAD), .01);
  }
});

test('it turns the way the Earth does: against the clock over the north, and with it over the south', () => {
  const at = (latitude: number, hour: number) => { const m = live(board({ latitude, month: 3, hour }, { choosable: true })).match(/data-id="f\.place\.dot".*?<circle[^>]*cx="([\d.]+)" cy="([\d.]+)"/s)!; return [+m[1], +m[2]]; };
  assert.ok(at(40, 12)[0] < at(40, 0)[0], 'noon is by the Sun, on the left'); assert.ok(at(40, 18)[1] > at(40, 6)[1]); assert.ok(at(-40, 18)[1] < at(-40, 6)[1]);
});

test('it can be turned by hand, and every month and place is sound', () => {
  const s = board({ latitude: 40, month: 6, hour: 'h', write: true }, {}, { values: { h: 12 }, dials: { h: slider(0, 24, 1, { grab: 'f', drag: 'round', digits: 0 }) } }); sound(s);
  for (const tall of [false, true]) { const [d] = kit.sceneFilm(s).dials(1, undefined, tall); for (let h = 1; h < 24; h++) assert.equal(nearest(d, d.handle.where(h)), h); }
  for (const seen of ['above', 'side']) for (const write of [false, true]) { sound(board({ latitude: 40, month: 'm', seen, write }, {}, { values: { m: 1 }, dials: { m: slider(1, 12, 1, { digits: 0 }) } })); sound(board({ latitude: 'l', month: 12, hour: 9, seen, write }, {}, { values: { l: 0 }, dials: { l: slider(-90, 90, 10, { digits: 0 }) } })); }
  const film = kit.sceneFilm(board({ latitude: 60, month: 'm', hour: 'h', seen: 'side', write: true }, {}, { values: { m: 1, h: 0 }, steps: [{ name: 'One' }, { name: 'Two', set: { m: 12, h: 24 } }] })); for (let t = 0; t <= film.end; t += .1) assert.doesNotMatch(film.frame(t, false), /NaN|Infinity/);
});

test('it says that it is not to scale, and nothing about being near the Sun', () => {
  for (const seen of ['above', 'side']) for (const month of [1, 6, 12]) for (const k of [kit, pencil]) { const svg = live(board({ latitude: 40, month, seen }, { tells: 'value' }), {}, false, k); assert.match(told(svg), /Not to scale/); assert.match(svg, /Sizes and distances are not to scale\./); assert.doesNotMatch(told(svg), /nearer|further|closer|summer|winter/i); }
  // The Sun and the Earth stay where they are whatever the month is.
  const at = (month: number) => { const svg = live(board({ latitude: 40, month, seen: 'side' })), p = pieces(svg); return [svg.match(/data-id="f\.sun\.light".*?<circle[^>]*cx="([\d.]+)"/s)![1], p['f.earth.globe'].left, p['f.earth.globe'].wide]; }; assert.deepEqual(at(1), at(7));
});

test('the Sun is all there, in full colour, and the globe is still large', () => {
  const two = (w: object) => { const one = board(w); return { ...one, items: [one.items[0], { ...one.items[0], id: 'g', with: { ...w, seen: 'side' } }] }; }, w = { latitude: 40, month: 12, hour: 15 };
  const sunIn = (svg: string, id = 'f') => { const m = svg.match(new RegExp(`data-id="${id}\\.sun\\.light".*?<circle[^>]*cx="([\\d.]+)" cy="([\\d.]+)" r="([\\d.]+)" fill="var\\(--([\\w-]+)\\)"`, 's'))!; return { x: +m[1], y: +m[2], r: +m[3], colour: m[4] }; };
  // How high the globe was when only an edge of the Sun was there: it has 85% of that at the least.
  const was = { wide: { above: 469, side: 397, first: 339, second: 339 }, tall: { above: 392, side: 392, first: 237, second: 244 } };
  for (const [k, colour] of [[kit, 'glow'], [pencil, 'heat']] as const) for (const tall of [false, true]) {
    const old = was[tall ? 'tall' : 'wide'], drawn: [string, string, number][] = [[live(board({ ...w, seen: 'above' }), {}, tall, k), 'f', old.above], [live(board({ ...w, seen: 'side' }), {}, tall, k), 'f', old.side], [live(two(w), {}, tall, k), 'f', old.first], [live(two(w), {}, tall, k), 'g', old.second]];
    for (const [svg, id, high] of drawn) {
      const s = sunIn(svg, id), g = pieces(svg)[`${id}.earth.globe`]; assert.equal(s.colour, colour); assert.ok(s.x - s.r > 0 && s.x + s.r < g.left, 'whole, and beside the Earth'); near(s.y, g.y, 2); assert.ok(s.r > 20 && s.r < g.wide / 2, `${s.r}`);
      assert.ok(g.tall >= .85 * high, `the globe is ${g.tall} high, and was ${high}`);
    }
  }
  const s = kit.sceneFilm(board(w)); assert.doesNotMatch(told(s.frame(s.end, false)), /Sun Sun/);
});

test('the Sun has its name where things are written, once, and in any language it fits', () => {
  const w = { latitude: 40, month: 12, hour: 15 }, pair = (more: object) => { const one = board({ ...w, ...more }); return { ...one, items: [one.items[0], { ...one.items[0], id: 'g', with: { ...w, ...more, seen: 'side' } }] }; }, names = (svg: string) => svg.match(/>(Sun|Sol|Soleil|Sole|Sonne)</g)?.length ?? 0;
  for (const tall of [false, true]) { assert.equal(names(live(board(w), {}, tall)), 0); assert.equal(names(live(board({ ...w, write: true }), {}, tall)), 1); assert.equal(names(live(pair({ write: true }), {}, tall)), 1); }
  for (const lang of LANGS) { const undo = speak((clean as any).style, lang); try { const k: any = connect({ ...clean as any, films: {} }, {}); assert.deepEqual(k.checkScene(pair({})), [], lang); for (const s of [board({ ...w, write: true }), board({ ...w, seen: 'side', write: true }), pair({ write: true })]) { assert.deepEqual(k.checkScene(s), [], lang); assert.equal(names(live(s, {}, true, k)), 1, lang); } } finally { undo(); } }
});

test('the globe is the largest thing, and the words are beside it on a wide page', () => {
  const words = (svg: string) => [...svg.matchAll(/<text x="([\d.]+)" y="([\d.]+)"[^>]*font-size="([\d.]+)"[^>]*>([^<]+)/g)].map(m => ({ x: +m[1], y: +m[2], size: +m[3], text: m[4] }));
  for (const seen of ['above', 'side']) for (const write of [false, true]) {
    const s = board({ latitude: 40, month: 9, hour: 9, seen, write }), svg = live(s), g = pieces(svg)['f.earth.globe']; assert.ok(g.tall > 340, `${seen} ${g.tall}`); assert.ok(words(svg).filter(t => t.text.length > 1 && t.y > 180 && t.text !== 'Sun').every(t => t.x > g.right)); assert.ok(fills(s) > .8 && fills(s, true) > .8);
    // What there is with write and without it is in the same place.
    const at = (w: boolean) => words(live(board({ latitude: 40, month: 9, hour: 9, seen, write: w }))).find(t => t.text === 'scale')!.y; assert.equal(at(true), at(false));
  }
  for (const seen of ['above', 'side']) sound(board({ latitude: 'l', month: 'm', seen, write: true }, {}, { values: { l: 40, m: 9 }, dials: { l: slider(-90, 90, 30, { digits: 0 }), m: slider(1, 12, 1, { digits: 0 }) } }));
});

test('two of them say once what they share, in letters that can be read on a phone', () => {
  const pair = (more: object, steps: object[] = [{ name: 'One', say: ['Look.'] }]) => { const w = { latitude: 60, month: 5, hour: 20, ...more }, one = board(w); return { ...one, items: [one.items[0], { ...one.items[0], id: 'g', with: { ...w, seen: 'side' } }], steps }; };
  for (const write of [false, true]) for (const tall of [false, true]) { const s = pair({ write }), svg = live(s, {}, tall); sound(s); assert.equal(svg.match(/>scale</g)!.length, 1); if (write) assert.equal(svg.match(/>May</g)!.length, 1); else for (const m of svg.matchAll(/font-size="([\d.]+)"[^>]*>(?:above|side|scale|Pole)</g)) assert.ok(+m[1] > 27, m[0]); }
  // If a step takes the first one away, the other has the note too.
  assert.equal(live(pair({}, [{ name: 'One' }, { name: 'Two', hide: ['f'] }])).match(/>scale</g)!.length, 1);
});

test('it is right in words, and gives the hours of light only if asked or written', () => {
  assert.equal(heard(board({ latitude: 40, month: 6, hour: 18.5 })), 'The Earth from above the North Pole, with the light of the Sun from the left. About 21 June. A place at latitude 40° north. By the Sun it is 18:30 there. The place is in the light. Sizes and distances are not to scale.');
  assert.match(heard(board({ latitude: 40, month: 12, hour: 18 }, { tells: 'value' })), /in the dark\. On that day it has 9\.2 hours of light\./); assert.match(heard(board({ latitude: 40, month: 12, seen: 'side', write: true })), /North Pole leans away from the Sun.*9\.2 hours/); assert.match(heard(board({ latitude: 0, month: 3, hour: 6, seen: 'side' })), /Neither pole.*on the equator.*on the edge/);
});

test('what a page asks about is told by nothing', () => {
  for (const seen of ['above', 'side']) { const s = board({ latitude: 40, month: 12, hour: 18, seen, write: true, ask: 1 }, { tells: 'value', choosable: true }), svg = live(s); sound(s); assert.match(svg, />\?</); assert.doesNotMatch(told(svg), /9\.2|hours of light|in the dark|in the light|Light:/); }
  const quiet = heard(board({ latitude: 'l', month: 6 }, { tells: 'value' }, { values: { l: 40 }, dials: { l: slider(0, 90, 10, { quiet: true, digits: 0 }) } })); assert.doesNotMatch(quiet, /40|14\.8|place is/);
});

test('what makes no sense is refused', () => { refused(board({}), /needs latitude/); refused(board({ latitude: 95 }), /from -?−?90 to 90/); refused(board({ latitude: 0, month: 13 }), /to 12/); refused(board({ latitude: 0, month: 2.5 }), /whole number/); refused(board({ latitude: 0, hour: 25 }), /to 24/); });

test('it says itself in six languages', () => sixTongues([board({ latitude: 40, month: 6, hour: 18 }), board({ latitude: -30, month: 11, hour: 3, seen: 'side' })]));

test('it can turn by itself, and nobody sees where a day begins, unless its hour is on the bar', () => {
  const b = (w: object, more: object = {}): any => ({ id: 'turns', values: { h: 9 }, runs: { h: { from: 0, to: 24, seconds: 16, ...more } }, items: [{ id: 'f', kind: 'figure', figure: 'day', with: { latitude: 40, month: 12, hour: 'h', ...w } }], steps: [{ name: 'One', say: ['Look.'] }] });
  for (const w of [{}, { seen: 'side' }, { latitude: -70, month: 6 }]) assert.deepEqual(kit.checkScene(b(w)), []);
  assert.match(kit.checkScene(b({ write: true })).join(), /the picture jumps when h starts again/); assert.deepEqual(kit.checkScene(b({ write: true }, { jump: true })), []);
});

test('neither the Earth nor the year goes back by itself', () => {
  const b = (w: object, run: object): any => ({ id: 'turns', values: { h: 9 }, runs: { h: { from: 0, to: 24, seconds: 16, ...run } }, items: [{ id: 'f', kind: 'figure', figure: 'day', with: { latitude: 40, month: 12, ...w } }], steps: [{ name: 'One', say: ['Look.'] }] });
  assert.match(kit.checkScene(b({ hour: 'h' }, { back: true })).join(), /the hour of f can't go back by itself.*turns only one way/); assert.match(kit.checkScene(b({ hour: '24 - h' }, {})).join(), /can't go back by itself/); assert.deepEqual(kit.checkScene(b({ hour: '(24 + h) - 24 * floor((24 + h) / 24)' }, {})), [], 'midnight is no way back');
  assert.match(kit.checkScene(b({ month: 'h' }, { from: 1, to: 12, step: 1, back: true })).join(), /the month of f can't go back by itself/); assert.doesNotMatch(kit.checkScene(b({ latitude: 'h' }, { back: true })).join(), /go back/);
});
