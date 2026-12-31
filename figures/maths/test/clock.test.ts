// Clocks: the hands are where they are on a real one, a finger can turn either of them, and the time is never given away.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { kit as clean } from '../../../packs/clean/src/kit.js';
import { kit as sketchbook } from '../../../packs/sketchbook/src/kit.js';
import { keyed, nearest } from '../../../packages/engine/src/dials.ts';
import { connect } from '../../../packages/engine/src/index.ts';
import { dress } from '../../../packages/engine/src/kits.ts';
import { LANGS, speak } from '../../../packages/engine/src/words.ts';
import { set } from '../src/index.ts';

for (const k of [clean, sketchbook] as any[]) dress(k.style, { figures: [set] });
const raw = clean as any, kit: any = connect({ ...raw, films: {} }, {}), pencil: any = connect({ ...sketchbook as any, films: {} }, {});
const board = (w: object, more: object = {}, rest: object = {}): any => ({ id: 'test', items: [{ id: 'c', kind: 'figure', figure: 'clock', with: w, ...more }], steps: [{ name: 'One', say: ['Look.'] }], ...rest });
const turned = (t: number, dial: object = {}, w: object = {}, more: object = {}) => board({ time: 't', ...w }, more, { values: { t }, dials: { t: { name: 'Time', with: 'c', grab: 'c', from: 0, to: 1440, step: 5, drag: 'round', say: ['Turn it.'], ...dial } } });
const says = (s: object, pattern: RegExp) => assert.match(kit.checkScene(s).join('\n'), pattern);
const live = (s: object, values: object = {}, tall = false, k = kit) => { const f = k.sceneFilm(s); return f.frame(f.beats.at(-1).rest, tall, { values }); };
const alt = (s: object, k = kit) => live(s, {}, false, k).match(/aria-label="([^"]*)"/)![1];
/** Where each hand points, in degrees from the top. */
const hands = (s: any, t: number, tall = false) => { const d = kit.sceneFilm(s).dials(1, { values: { t } }, tall)[0], [cx, cy] = (() => { const [a, b] = [0, 30].map(m => d.handle.where(m)); return [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2]; })(); return [d.handle, d.more[0]].map(h => (Math.atan2(h.at[0] - cx, cy - h.at[1]) * 180 / Math.PI + 360) % 360); };

test('every minute of the day has its hands where a clock has them, wide and tall', () => {
  const near = (a: number, b: number) => Math.abs((a - b + 540) % 360 - 180) < .01;
  for (const tall of [false, true]) for (let t = 0; t <= 1440; t += 7) { const [long, short] = hands(turned(0), t, tall); assert.ok(near(long, t % 60 * 6) && near(short, t % 720 / 2), `${t}: ${long}, ${short}`); }
});

test('nothing is wrong with any clock, at the ends and between, in every style and layout', () => {
  for (const w of [{}, { hours: 24 }, { minutes: true }, { write: true }, { hours: 24, minutes: true, write: true }, { colours: { long: 'water' } }]) for (const time of ['0:00', '7:25', '12:00', '18:30', '24:00', undefined]) {
    const s = board({ time, ...w }); for (const k of [kit, pencil]) { if ('colours' in w && k === kit) continue; assert.deepEqual(k.checkScene(s), [], JSON.stringify([w, time])); for (const tall of [false, true]) assert.doesNotMatch(live(s, {}, tall, k), /NaN|undefined|Infinity/); }
  }
  for (const more of [{}, { minutes: true }, { write: true }, { minutes: true, write: true }, { hours: 24 }, { hours: 24, write: true }]) for (let n = 2; n <= ('minutes' in more || 'hours' in more ? 3 : 6); n++) for (const k of [kit, pencil]) assert.deepEqual(k.checkScene(board({ compare: ['3:00', '7:25', '9:15', '10:10', '12:00', '1:35'].slice(0, n), ...more })), [], `${n} clocks ${JSON.stringify(more)}`);
  for (const w of [{}, { hours: 24, minutes: true }]) for (const k of [kit, pencil]) assert.deepEqual(k.checkScene(turned(180, {}, w)), []);
});

test('either hand can be turned, past 12 too, by finger and by keys, in the steps of the author', () => {
  for (const tall of [false, true]) for (const step of [1, 5, 15]) {
    let t = 700 - 700 % step; const s = turned(t, { step }), film = kit.sceneFilm(s);
    // On round with the long hand, past the top and into the next hour.
    for (let deg = t % 60 * 6; deg < 720; deg += 20) { const d = film.dials(1, { values: { t } }, tall)[0], to = nearest(d, d.handle.where(deg / 6)); assert.ok(to - t >= 0 && to - t <= 20, `${t} to ${to}`); t = to; } assert.ok(t >= 770 && t <= 780, `${t}`);
    // Back with the short one, for three hours.
    for (const to of [720, 660, 600]) { const d = film.dials(1, { values: { t } }, tall)[0]; t = nearest({ ...d, handle: d.more[0] }, d.more[0].where(to)); assert.equal(t, to); }
  }
  const d = (t: number, more: object = {}) => kit.sceneFilm(turned(180, more)).dials(1, { values: { t } })[0], long = d(0).handle.where;
  assert.equal(nearest(d(1435), long(0)), 0, 'midnight is the start again'); assert.equal(nearest(d(5), long(50)), 1430); assert.equal(nearest(d(5, { drag: undefined }), long(50)), 0, 'without that it stops'); assert.equal(nearest(d(1435, { drag: undefined }), long(10)), 1440);
  assert.deepEqual([keyed(d(715), 'ArrowRight'), keyed(d(720), 'ArrowRight'), keyed(d(0), 'ArrowLeft')], [720, 725, 1435]);
  assert.equal(kit.sceneFilm(turned(180, { grab: 'c.long' })).dials(1)[0].more, undefined, 'only one of them, if the author wants');
  const two = board({ compare: ['3:00', 't'] }, {}, { values: { t: 60 }, dials: turned(0).dials }); says(two, /say which: c\.clock1 or c\.clock2/); two.dials = { t: { ...two.dials.t, grab: 'c.clock2' } }; assert.deepEqual(kit.checkScene({ ...two, id: 'b' }), []);
  // The hands are apart enough to take hold of either.
  for (const tall of [false, true]) { const x = kit.sceneFilm(turned(0)).dials(1, undefined, tall)[0], gap = Math.hypot(x.handle.at[0] - x.more[0].at[0], x.handle.at[1] - x.more[0].at[1]); assert.ok(gap > 50, `${gap}`); }
});

test('it says where each hand points and never the time, unless it is asked to', () => {
  assert.equal(alt(board({ time: '7:25' })), 'A clock. The long hand points at the 5. The short hand is between the 7 and the 8.');
  assert.equal(alt(board({ time: '3:00' })), 'A clock. The long hand points at the 12. The short hand points at the 3.'); assert.equal(alt(board({ time: '12:23' })), 'A clock. The long hand points 3 small marks after the 4. The short hand is between the 12 and the 1.');
  assert.equal(alt(board({})), 'A clock without hands.'); assert.match(alt(board({ compare: ['3:00', '4:00'] })), /^Clock 1\. .* Clock 2\. .*4\.$/);
  assert.equal(alt(board({ time: '19:25', write: true })), 'A clock. The long hand points at the 5. The short hand is between the 7 and the 8. Written: 7:25.'); assert.match(live(board({ time: '19:25', write: true, hours: 24 })), /Written: 19:25/);
  const said: Record<string, Record<string, string>> = {
    en: { '3:00': 'It is 3 o’clock', '1:15': 'quarter past 1', '3:23': '23 minutes past 3', '12:30': 'half past 12', '12:45': 'quarter to 1', '3:40': '20 to 4', '3:59': '1 minute to 4' },
    es: { '3:00': 'Son las 3 en punto', '1:15': 'Es la 1 y cuarto', '3:23': 'Son las 3 y 23', '12:30': 'Son las 12 y media', '12:45': 'Es la 1 menos cuarto', '3:40': 'Son las 4 menos 20', '3:59': 'Son las 3 y 59' },
    fr: { '3:00': 'Il est 3 heures', '1:15': 'Il est 1 heure et quart', '3:23': 'Il est 3 heures 23', '3:30': 'Il est 3 heures et demie', '12:45': 'Il est 1 heure moins le quart', '3:40': 'Il est 4 heures moins 20' },
    it: { '3:00': 'Sono le 3 in punto', '1:15': 'È l’1 e un quarto', '3:30': 'Sono le 3 e mezza', '12:45': 'È l’1 meno un quarto', '3:40': 'Sono le 4 meno 20' },
    de: { '3:00': 'Es ist 3 Uhr', '1:15': 'Es ist Viertel nach 1', '3:23': 'Es ist 3 Uhr 23', '3:25': 'Es ist 5 vor halb 4', '12:30': 'Es ist halb 1', '3:35': 'Es ist 5 nach halb 4', '3:40': 'Es ist 20 vor 4', '3:45': 'Es ist Viertel vor 4' },
    pt: { '3:00': 'São 3 horas em ponto', '1:00': 'É 1 hora em ponto', '1:15': 'É 1 e 15', '3:30': 'São 3 e meia', '3:40': 'São 3 e 40' },
  };
  for (const lang of LANGS) { const undo = speak(raw.style, lang), k: any = connect({ ...raw, films: {} }, {}); try {
    for (const [time, words] of Object.entries(said[lang])) { const value = alt(board({ time }, { tells: 'value' }), k), look = alt(board({ time }), k); assert.ok(value.includes(`${words}.`), `${lang} ${time}: ${value}`); assert.ok(!look.includes(words) && !look.includes(time) && !/[{}]|undefined/.test(look), look); assert.ok(value.startsWith(look)); }
    assert.match(alt(board({ time: '13:25', hours: 24 }, { tells: 'value' }), k), /13:25/);
  } finally { undo(); } }
});

test('a slider that is quiet keeps the time quiet, and one that is not can write it as a time', () => {
  assert.equal(alt(turned(445, { quiet: true }, {}, { tells: 'value' })), 'A clock.'); assert.deepEqual(kit.checkScene(turned(445, { quiet: true })), []);
  assert.equal(alt(board({ compare: ['3:00', 't'] }, {}, { values: { t: 60 }, dials: { t: { name: 'Time', with: 'c', from: 0, to: 1440, step: 5, quiet: true, say: ['Turn it.'] } } })), 'Clock 1. The long hand points at the 12. The short hand points at the 3. Clock 2.');
  says(turned(445, { quiet: true }, { write: true }), /c\.value writes t/);
  assert.match(live(turned(445, { as: 'time' })), /aria-label="Time: Long hand"[^>]*aria-valuetext="7:25"/); assert.match(live(turned(445, { as: 'time' })), /aria-label="Time: Short hand"/);
});

test('what makes no sense is refused, and it says what to change', () => {
  says(board({ time: '25:00' }), /has the time 25:00, and there is none like that: a day goes from 0:00 to 24:00/); says(board({ time: '3:60' }), /3:60/); says(board({ time: '3:5' }), /"7:05"/); says(board({ time: 'a:b' }), /"7:05"/);
  says(board({ time: 1441 }), /time of c is 1441.*from 0 to 1440.*minutes from midnight/); says(board({ time: -5 }), /from 0/); says(turned(0, { step: .5 }), /whole number/); says(board({ time: 'q' }), /c uses q, which has no value/);
  says(board({ compare: ['1:00'] }), /from 2 to 6/); says(board({ compare: Array(5).fill('1:00'), minutes: true }), /5 clocks.*room for 3/); says(board({ compare: ['1:00', '2:00'], minutes: true, hours: 24 }), /room for one/); says(board({ time: '1:00', compare: ['1:00', '2:00'] }), /can't be both/); says(board({ time: '1:00', hours: 10 }), /12 hours or 24/); says(board({ time: '1:00', colours: { long: 'gold' } }), /unknown role gold/);
});

test('a step turns the hands without a jump, and shows the time later', () => {
  const s = board({ time: 't', write: true }, {}, { values: { t: 700 }, steps: [{ name: 'One', say: ['Look.'], hide: ['c.value'] }, { name: 'Two', set: { t: 750 } }, { name: 'Three', show: ['c.value'] }] }), film = kit.sceneFilm(s);
  assert.deepEqual(kit.checkScene(s), []); assert.doesNotMatch(film.frame(film.beats[1].rest, false), /Written/); assert.match(film.frame(film.beats[2].rest, false), /Written: 12:30/);
  for (let t = 0; t <= film.end; t += .1) assert.doesNotMatch(film.frame(t, false), /NaN|Infinity/);
});

test('the hands have two colours, so that both can be seen at 12', () => {
  const drawn = (s: object, k: any) => [...new Set([...live(s, {}, false, k).matchAll(/var\(--(?:line_)?(main|choice|heat|water|done)\)/g)].map(m => m[1]))].sort();
  assert.deepEqual([drawn(board({ time: '12:00' }), kit), drawn(board({ time: '12:00' }), pencil)], [['choice', 'main'], ['heat', 'water']]);
  assert.deepEqual(drawn(board({ time: '12:00', colours: { long: 'main' } }), kit), ['main']); assert.deepEqual(drawn(board({ time: '12:00' }, { role: 'choice' }), kit), ['choice', 'main'], 'the other one, if the clock has the second');
});

test('a clock never goes back by itself, and a viewer can still turn it back', () => {
  const b = (more: object): any => ({ id: 'goes', values: { t: 180 }, items: [{ id: 'c', kind: 'figure', figure: 'clock', with: { time: 't' } }], steps: [{ name: 'One', say: ['Look.'] }], ...more }), run = (more: object) => ({ runs: { t: { from: 0, to: 720, seconds: 48, ...more } } });
  assert.deepEqual(kit.checkScene(b(run({}))), []); assert.match(kit.checkScene(b(run({ back: true }))).join(), /the time of c can't go back by itself.*a clock only goes forward/);
  assert.deepEqual(kit.checkScene(b({ dials: { t: { name: 'Time', with: 'c', grab: 'c', from: 0, to: 1440, step: 5, say: ['Turn it.'] } } })), []);
});

test('the left half can count down to the next hour, and the hours can be Roman', () => {
  const s = board({ time: '7:50', minutes: 'left', numbers: 'roman' }); for (const k of [kit, pencil]) assert.deepEqual(k.checkScene(s), []);
  const f = kit.sceneFilm(s), svg = f.frame(f.beats.at(-1).rest, false), has = (t: string) => svg.includes(`>${t}<`); for (const t of ['XII', 'VIII', '25', '10', '30']) assert.ok(has(t), t); for (const t of ['60', '35', '50', '8']) assert.ok(!has(t), t);
  assert.match(kit.checkScene(board({ time: '7:50', numbers: 'roman', hours: 24 })).join(), /no room for both/);
});
