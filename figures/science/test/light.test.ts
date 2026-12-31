// Light. The shadow is measured on the page, and compared with similar triangles worked out from the places that are drawn.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { nearest } from '../../../packages/engine/src/dials.ts';
import { shadowOf } from '../src/light.ts';
import { alt, fills, heard, kit, live, maker, near, pencil, pieces, refused, sixTongues, slider, sound, told } from './bench.ts';

const board = maker('light');

test('a shadow is as much higher as the screen is further, on the page too', () => {
  for (const [lamp, object, screen, height] of [[0, 30, 90, 20], [0, 45, 90, 20], [0, 80, 90, 30], [10, 50, 110, 25], [0, 1, 2, .5]]) for (const tall of [false, true]) {
    const p = pieces(live(board({ shadow: { lamp, object, screen, height } }), {}, tall)), a = p['f.lamp.light'], b = p['f.object.card'], c = p['f.shadow.dark'], ratio = (screen - lamp) / (object - lamp);
    near(c.tall / b.tall, ratio, .06, `${object} of ${screen}`); near((c.x - a.x) / (b.x - a.x), ratio, .02);
    // A straight line from the lamp by the top of the object ends at the top of the shadow.
    near((a.y - b.high) / (b.x - a.x), (a.y - c.high) / (c.x - a.x), .02); near((b.low - a.y) / (b.x - a.x), (c.low - a.y) / (c.x - a.x), .02);
    near(shadowOf(height, object - lamp, screen - lamp), height * ratio, 1e-9);
  }
  assert.equal(shadowOf(20, 40, 100), 50); assert.match(heard(board({ shadow: { object: 40, screen: 100, height: 20 }, write: true })), /Height of the shadow: 50 cm/);
});

test('the lamp has the full colour of what gives light, in both styles', () => {
  for (const w of [{ shadow: { object: 30, screen: 90, height: 20 } }, { mirror: { angle: 40 } }]) for (const [k, colour] of [[kit, 'glow'], [pencil, 'heat']] as const) assert.match(live(board(w), {}, false, k), new RegExp(`data-id="f\\.lamp\\.light".*?<circle[^>]*fill="var\\(--${colour}\\)"`, 's'));
});

test('each of the three can be moved, from one end to the other', () => {
  const at = { lamp: 0, object: 50, screen: 100, height: 20 }, ends = { lamp: [0, 20], object: [30, 80], screen: [60, 100] } as Record<string, number[]>;
  for (const [name, [from, to]] of Object.entries(ends)) for (const write of [false, true]) {
    const s = board({ shadow: { ...at, [name]: 'v' }, write }, {}, { values: { v: from }, dials: { v: slider(from, to, 5, { grab: `f.${name}`, digits: 0 }) } }); sound(s);
    for (const tall of [false, true]) { const [d] = kit.sceneFilm(s).dials(1, undefined, tall); for (let v = from; v <= to; v += 5) assert.equal(nearest(d, d.handle.where(v)), v, `${name} ${v}`); }
  }
});

test('a ray leaves a mirror at the angle at which it came', () => {
  for (const angle of [0, 7, 30, 45, 62, 80]) for (const tall of [false, true]) {
    const p = pieces(live(board({ mirror: { angle }, write: true }), {}, tall)), of = ({ at }: any) => { const [[x0, y0], [x1, y1]] = [at[0], at.at(-1)]; return Math.atan2(Math.abs(x1 - x0), Math.abs(y1 - y0)) * 180 / Math.PI; };
    near(of(p['f.in.ray']), angle, .3); near(of(p['f.out.ray']), angle, .3); if (angle) assert.ok(p['f.in.ray'].left < p['f.out.ray'].left && p['f.in.ray'].right <= p['f.out.ray'].left + 1);
    sound(board({ mirror: { angle }, write: true }));
  }
  const s = board({ mirror: { angle: 'a' }, write: true }, {}, { values: { a: 40 }, dials: { a: slider(0, 80, 5, { grab: 'f', digits: 0 }) } }); sound(s);
  const [d] = kit.sceneFilm(s).dials(1); for (let a = 0; a <= 80; a += 5) assert.equal(nearest(d, d.handle.where(a)), a);
});

test('it says what there is to see, and what it means only if asked', () => {
  const s = { shadow: { object: 30, screen: 90, height: 20 } }; assert.equal(heard(board(s)), 'A lamp, an object and a screen in a row. From the lamp to the object: 30 cm. From the lamp to the screen: 90 cm. Height of the object: 20 cm. The light goes past the edges of the object, and there is a shadow on the screen.');
  assert.match(heard(board(s, { tells: 'value' })), /Height of the shadow: 60 cm\. The shadow is 3 times as high as the object, as the screen is 3 times as far from the lamp\.$/); assert.match(heard(board({ ...s, unit: 'm' })), /30 m\./);
  assert.doesNotMatch(heard(board({ mirror: { angle: 40 } })), /40/); assert.match(heard(board({ mirror: { angle: 40 }, write: true })), /It leaves at the same angle: 40°/);
});

test('it fills the page', () => { for (const w of [{ shadow: { object: 30, screen: 90, height: 20 } }, { shadow: { object: 60, screen: 90, height: 20 }, write: true }, { mirror: { angle: 40 } }]) for (const tall of [false, true]) assert.ok(fills(board(w), tall) > .8, JSON.stringify(w)); });

test('a number in the picture is the one in the words, with the digits it needs', () => {
  const s = (object: number, screen: number, height: number, unit = 'cm') => board({ shadow: { object, screen, height }, unit, write: true }), both = (b: object, text: string) => { const svg = live(b); assert.match(heard(b), new RegExp(`Height of the shadow: ${text.replace('.', '\\.')} c?m\\.`)); assert.ok(told(svg.replace(/aria-label="[^"]*"/g, '')).includes(text), text); assert.equal(svg.match(new RegExp(`>${text.replace('.', '\\.')}[ <]`, 'g'))?.length, 1, text); };
  both(s(40, 100, 20), '50'); both(s(65, 90, 20), '27.7'); both(s(.4, 1, .2, 'm'), '0.5'); both(s(.8, 1, .2, 'm'), '0.25');
});

test('what a page asks about is told by nothing', () => {
  for (const k of [kit, pencil]) for (const w of [{ shadow: { object: 30, screen: 90, height: 20 } }, { mirror: { angle: 35 } }]) {
    const s = board({ ...w, write: true, ask: 1 }, { tells: 'value', choosable: true }), svg = live(s, {}, false, k); sound(s); assert.match(svg, />\?</); assert.doesNotMatch(told(svg), /60|shadow|Shadow|out\.|leaves/);
  }
  // The picture does not say it by how much room it leaves either: another shadow of the same scene has the same screen.
  const screen = (object: number) => pieces(live(board({ shadow: { object: 'o', screen: 90, height: 12 }, ask: 1 }, {}, { values: { o: 30 }, dials: { o: slider(20, 80, 5, { digits: 0 }) } }), { o: object }))['f.screen.lit']; assert.equal(screen(20).tall, screen(80).tall);
  assert.doesNotMatch(heard(board({ shadow: { object: 'o', screen: 90, height: 20 } }, { tells: 'value' }, { values: { o: 30 }, dials: { o: slider(30, 80, 5, { quiet: true, digits: 0 }) } })), /30|60|3 times/);
  assert.doesNotMatch(heard(board({ shadow: { object: 30, screen: 90, height: 20 } }, { tells: 'value' }, { steps: [{ name: 'One', show: ['f'], hide: ['f.shadow'] }] })), /shadow/);
});

test('what makes no sense is refused, and it says what to change', () => {
  const s = (more: object) => board({ shadow: { object: 30, screen: 90, height: 20, ...more } });
  refused(s({ object: 0 }), /The object goes after the lamp/); refused(s({ screen: 20 }), /The screen goes after the object/); refused(s({ object: 10 }), /180 high, which doesn't fit.*at least 28\.6/); refused(s({ object: 88 }), /touch in the picture/); refused(s({ height: 0 }), /without any height/);
  refused(board({}), /shadow or mirror/); refused(board({ mirror: { angle: 85 } }), /to 80.*upright/);
});

test('it says itself in six languages', () => sixTongues([board({ shadow: { object: 30, screen: 90, height: 20 } }), board({ mirror: { angle: 40 } })]));
