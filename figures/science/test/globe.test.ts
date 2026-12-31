// The globe and the seasons: land has its true size, ways their true length, and the light falls where the Sun is.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { LAND, areaOf } from '../src/earth.ts';
import { hoursOfLight } from '../src/day.ts';
import { lengthOf } from '../src/globe.ts';
import { heard, live, maker, near, refused, sixTongues, slider, sound, told } from './bench.ts';

const globe = maker('globe'), seasons = maker('seasons'), turning = { values: { t: 0 }, dials: { t: slider(-180, 180, 10, { drag: 'round', digits: 0 }) } }, months = { values: { m: 6 }, dials: { m: slider(1, 12, 1, { digits: 0 }) } };

test('each continent has its true area, to a few hundredths', () => {
  // Without the islands near them, which are apart. In millions of square kilometres.
  for (const [part, is] of [['africa', 29.8], ['antarctica', 14], ['asia', 41.5], ['australia', 7.6], ['europe', 10], ['greenland', 2.17], ['northamerica', 20.5], ['southamerica', 17.8]] as const) { const drawn = LAND[part].reduce((n, s) => n + areaOf(s), 0); near(drawn / is, 1, .05, part); }
});
test('ways are as long as on the Earth, and the shortest is never the level one', () => {
  near(lengthOf({ from: [-3.7, 40.4], to: [-74, 40.7] }), 5770, 40, 'Madrid to New York'); near(lengthOf({ from: [0, 0], to: [90, 0] }), 10008, 10); near(lengthOf({ from: [0, 60], to: [180, 60], level: true }), 10008, 10); near(lengthOf({ from: [170, 0], to: [-170, 0], level: true }), 2224, 5, 'over the edge of the map');
  for (const lat of [10, 40, 70]) assert.ok(lengthOf({ from: [-50, lat], to: [50, lat] }) < lengthOf({ from: [-50, lat], to: [50, lat], level: true }));
  const s = globe({ tilt: 50, places: [{ at: [-60, 55], name: 'P' }, { at: [60, 55], name: 'Q' }], ways: [{ from: [-60, 55], to: [60, 55], level: true }, { from: [-60, 55], to: [60, 55] }], write: true }); sound(s); assert.match(heard(s), /from P to Q that stays at the same latitude, 7,700 km\. The shortest way from P to Q, 6,600 km/);
  const hides = { ...s, steps: [{ name: 'One', say: ['Look.'], hide: ['f.way2', 'f.length2'] }] }; assert.doesNotMatch(told(live(hides)), /6,600|shortest/, 'nothing is heard before it is seen');
});
test('two ways are told apart without their colours, and so are their lengths below', () => {
  const s = globe({ tilt: 50, places: [{ at: [-60, 55], name: 'P' }, { at: [60, 55], name: 'Q' }], ways: [{ from: [-60, 55], to: [60, 55], level: true }, { from: [-60, 55], to: [60, 55] }], write: true }, { choosable: true }), svg = live(s), one = (id: string) => svg.split(`data-id="f.${id}"`)[1]!.split('data-id=')[0]!, cores = (x: string) => [...x.matchAll(/stroke="color-mix\(in srgb,[^"]*?(#[0-9a-f]{6})\)"/g)].map(m => m[1]);
  assert.deepEqual([...new Set(cores(one('way1')))], ['#ffffff']); assert.deepEqual([...new Set(cores(one('way2')))], ['#1a1030']); assert.equal(cores(one('way1')).length, 1); assert.ok(cores(one('way2')).length > 3, 'in pieces');
  assert.deepEqual([...new Set(cores(svg))].sort(), ['#1a1030', '#ffffff']); assert.match(one('place1'), /r="15"/);
});
test('a globe is fine wherever it is turned, and what is behind is not there', () => {
  for (const w of [{ turn: 't' }, { turn: 't', lines: true, tilt: -40 }, { turn: 't', land: false, patches: [{ at: [0, 0], wide: 10 }, { at: [0, 70], wide: 10 }] }, { turn: 't', land: ['africa', 'greenland'] }]) sound(globe(w, {}, turning));
  const s = globe({ turn: 't', tilt: 0, places: [{ at: [0, 0], name: 'Here' }] }, {}, turning), there = (t: number) => />Here</.test(live(s, { t })); assert.ok(there(0) && there(60) && there(-60)); assert.ok(!there(120) && !there(180));
  assert.match(heard(s, { t: 0 }), /In front now, more or less: Africa/); assert.match(heard(s, { t: -130 }), /Australia/); assert.match(heard(s, { t: 90 }), /America/);
});
test('patches of the same width are equally large in front, wherever they are on the ball', () => {
  const across = (lat: number) => { const svg = live(globe({ land: false, tilt: lat, patches: [{ at: [0, lat], wide: 10 }] }, { choosable: true })), at = [...svg.match(/data-id="f\.patch1"[\s\S]*?<path d="([^"]+Z)" fill="var/)![1].matchAll(/(-?[\d.]+) (-?[\d.]+)/g)].map(m => [+m[1], +m[2]]); return Math.max(...at.map(p => p[0])) - Math.min(...at.map(p => p[0])); };
  for (const lat of [30, 60, 80]) near(across(lat), across(0), 1);
});
test('light falls where the Sun is: June from the right, December from the left, and each half has its half of the dark', () => {
  const s = seasons({ month: 'm', seen: 'near', write: true }, {}, months); sound(s); sound(seasons({ month: 'm', write: true }, {}, months)); sound({ ...s, items: [{ id: 'g', kind: 'figure', figure: 'seasons', with: { month: 'm' } }, ...s.items] });
  const night = (m: number) => { const at = [...live(s, { m }).match(/<path d="([^"]+)" fill="#141824"/)![1].matchAll(/(-?[\d.]+) (-?[\d.]+)/g)].map(x => +x[1]); return [Math.min(...at), Math.max(...at)]; }, [a, b] = night(6), [c, d] = night(12);
  near(b, c, .6, 'the dark halves meet in the middle'); assert.ok(a < c && b < d); assert.ok(night(3)[1] - night(3)[0] > (b - a) * 1.9, 'in March the edge goes all across');
  assert.match(heard(s, { m: 1 }), /The southern half leans towards the Sun\. Hours of light in a day: 9\.6 at 40° north, and 14\.4 at 40° south/); assert.match(told(live(s, { m: 1 })), /9\.6/); near(hoursOfLight(40, 1), 9.6, .1);
  for (const m of [3, 9]) assert.match(heard(s, { m }), /Neither half leans/); for (let m = 1; m <= 12; m++) assert.doesNotMatch(told(live(s, { m })), /nearer|further|closer/);
});
test('what is asked is kept until it is told', () => {
  const s = seasons({ month: 6, seen: 'near', write: true, ask: 1 }); sound(s); assert.doesNotMatch(told(live(s)), /14\.8|9\.2|Hours of light/); assert.match(told(live(s)), /\?/);
});
test('both say themselves in six languages, and refuse what is not on the Earth', () => {
  sixTongues([globe({ places: [{ at: [0, 0], name: 'A' }, { at: [20, 0], name: 'B' }], ways: [{ from: [0, 0], to: [20, 0] }] }), seasons({ month: 1, seen: 'near', write: true }), seasons({ month: 6 })]);
  refused(globe({ places: [{ at: [40, 100], name: 'X' }] }), /not on the Earth/); refused(globe({ land: ['atlantis'] as any }), /land called atlantis/); refused(globe({ ways: [{ from: [0, 0], to: [180, 0] }] }), /opposite/); refused(globe({ write: true }), /no ways/);
});
