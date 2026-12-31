import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import { join as path } from 'node:path';
import { root } from '../../../tools/lib.ts';
import { face, money } from '../../../tools/figures.ts';
import { open } from '../../../tools/open.ts';
import { loadProject } from '../../../tools/project.ts';
import { type OwnKit, art, dress, dye, join, kitProblems, lookalikes, misfit, tip } from '../src/kits.ts';
import { contrast, tokens } from '../src/tokens.ts';
import { connect } from '../src/index.ts';
// @ts-ignore a pack is JavaScript
import { kit as clean } from '../../../packs/clean/src/kit.js';
import { LANGS } from '../src/words.ts';

const json = (...at: string[]) => JSON.parse(readFileSync(path(root, ...at), 'utf8'));
const { kit } = open(await loadProject(path(root, 'projects/little-science'))), { style } = kit, source = readFileSync(path(root, 'packs/sketchbook/tokens.json'), 'utf8');
const others = LANGS.filter(l => l !== 'en'), find = (k: any) => kitProblems(k, style, source);
const pond = (change: (k: any) => void = () => {}): any => { const k = json('packs/sketchbook/examples/kit.json'); change(k); return k; }, first = (k: any): any => Object.values(k.parts)[0];

for (const file of readdirSync(path(root, 'kits'))) test(`the starter ${file} has nothing wrong, and speaks every language`, () => {
  const k: OwnKit = json('kits', file); assert.equal(`${k.id}.json`, file); assert.deepEqual(find(k), []); assert.equal(k.base, 'clean');
  for (const pack of readdirSync(path(root, 'packs'))) assert.deepEqual(misfit(k, readFileSync(path(root, 'packs', pack, 'tokens.json'), 'utf8')), [], `it can't go on ${pack}`);
  assert.deepEqual(Object.keys(k.words ?? {}).sort(), [...others].sort());
  for (const l of others) { const t = k.words![l]; assert.ok(t.title && t.about, l); for (const what of ['parts', 'colours', 'sections'] as const) assert.deepEqual(Object.keys(t[what] ?? {}).sort(), Object.keys(k[what] ?? {}).sort(), `${l} ${what}`); }
});

test('a clock and money have their numbers as lines, all different, and the hands fit the face', () => {
  const shapes = (k: string, id: string) => json(`kits/${k}.json`).parts[id].shapes, day = (id: string) => shapes('everyday', id);
  assert.deepEqual(day('clock-face'), face); for (const [id, p] of Object.entries(money)) assert.deepEqual(shapes('euros', id), p.shapes, id); assert.deepEqual(Object.keys(money), Object.keys(json('kits/euros.json').parts));
  assert.equal(face.flatMap((s: any) => s.thin ? s.points : []).filter(([x, y]: number[]) => Math.hypot(x!, y!) < 48).length, 60, 'a mark for each minute');
  // Without colour, and at the same size, no two are the same drawing.
  const plain = Object.values(money).map(p => JSON.stringify(p.shapes.filter(s => s.kind === 'line').map(s => s.kind === 'line' && s.points.map(q => q.map(n => Math.round(n)))))); assert.equal(new Set(plain).size, plain.length);
  const reach = (id: string) => Math.hypot(...tip({ takes: { angle: { from: 0, to: 360 } }, shapes: day(id) }, { angle: 0 })!); assert.ok(.85 * reach('minute-hand') < 45 && .85 * reach('minute-hand') > 42, 'the long hand ends just before the marks'); assert.ok(.5 * reach('hour-hand') < 31, 'the short one ends before the numbers');
});
for (const pack of readdirSync(path(root, 'packs'))) test(`the style ${pack} speaks every language`, async () => {
  const words = json(`packs/${pack}/words.json`), { kit: { style } } = await import(path(root, `packs/${pack}/src/kit.js`));
  for (const l of others) { assert.deepEqual(Object.keys(words[l].parts).sort(), Object.keys(style.parts).sort()); assert.deepEqual(Object.keys(words[l].arrows).sort(), Object.keys(style.arrows).sort()); for (const [id, p] of Object.entries<any>(words[l].parts)) assert.ok(p.name && p.use, `${l} ${id}`); }
});

test('a kit has room for a whole school, and not for anything', () => {
  const k = pond(), [id] = Object.keys(k.parts), many = (n: number) => { const parts: any = {}; for (let i = 0; i < n; i++) parts[`${id}-${i}`] = k.parts[id!]; return find({ ...k, parts }).filter((p: any) => p.path === '/parts' && /a kit can have/.test(p.message)); };
  assert.deepEqual(many(400), []); assert.match(many(1001)[0]!.message, /1001 parts, and a kit can have 1000/);
});
test('a kit is drawn from data, in its language, and leaves the style as it was', () => {
  const before = JSON.stringify([style.parts, style.arrows, style.roles]), undo = dress(style, { kit: json('kits/everyday.json'), words: json('packs/sketchbook/words.json'), lang: 'es-MX' });
  assert.equal(style.parts.dog[0], 'Perro'); assert.equal(style.parts.sun[0], 'Sol');
  undo(); assert.equal(JSON.stringify([style.parts, style.arrows, style.roles]), before); assert.ok(!style.parts.dog);
});

test('a kit can change the red of what is hot, and it still stands out', () => {
  const was = tokens(source), t = tokens(dye(source, pond(k => { k.colours = { hot: { light: '#1f7a4d', dark: '#7fd6a8', use: 'Hot.' } }; })));
  for (const theme of ['light', 'dark'] as const) { assert.notEqual(t.colour('hot-text', theme), was.colour('hot-text', theme)); assert.ok(contrast(t.colour('hot-text', theme), t.colour('bg', theme)) >= 4.5); }
});

test('words in any colour of a kit, and on it, pass WCAG AA', () => {
  for (const light of ['#ffe600', '#101010', '#7f7f7f', '#ffffff', '#c02060']) {
    const t = tokens(dye(source, pond(k => { k.colours = { mine: { light, use: 'x' } }; })));
    for (const theme of ['light', 'dark'] as const) for (const [a, b] of [['mine-text', 'bg'], ['mine-text', 'raised'], ['on-mine', 'mine']]) assert.ok(contrast(t.colour(a, theme), t.colour(b, theme)) >= 4.5, `${light} ${theme} ${a}`);
  }
});

test('what lies on a colour has lines that can be seen on it, in both themes', async () => {
  const face = pond(k => { k.colours = { pale: { light: '#fce8da', dark: '#fce8da', use: 'x' }, deep: { light: '#4a2c20', dark: '#4a2c20', use: 'x' } }; k.parts = { face: { name: 'Face', role: 'pale', use: 'x', shapes: [{ kind: 'circle', at: [0, 0], r: 48, fill: 'pale' }, { kind: 'circle', at: [16, -10], r: 5, fill: 'ink', mirror: true, on: 'pale' }, { kind: 'line', points: [[-20, 20], [20, 20]], on: 'pale' }] } }; k.words = {}; });
  assert.deepEqual(find(face), []); assert.deepEqual(art(face.parts.face).strokes.map((s: any) => s.on), [undefined, 'pale', 'pale', 'pale']);
  const t = tokens(dye(source, face)); for (const theme of ['light', 'dark'] as const) { assert.ok(contrast(t.colour('on-pale', theme), '#000000') < 3); assert.ok(contrast(t.colour('on-deep', theme), '#ffffff') < 3); }
  assert.ok(find(pond(k => { (Object.values(k.parts)[0] as any).shapes[0].on = 'nope'; })).some((p: any) => /shapes\/0\/on$/.test(p.path)));
  for (const pack of readdirSync(path(root, 'packs'))) { const { kit: { style } } = await import(path(root, `packs/${pack}/src/kit.js`)), drawn = style.board.part('face', [0, 0], 1, art(face.parts.face)); assert.equal(drawn.match(/var\(--on-pale\)/g)?.length, 3, pack); }
});

test('what is wrong with a kit is found, and where', () => {
  assert.deepEqual(find(pond()), []);
  const says = (change: (k: any) => void, code: string, path: RegExp) => { const p = find(pond(change)); assert.ok(p.some(x => x.code === code && path.test(x.path)), JSON.stringify(p)); };
  says(k => { first(k).role = 'nope'; }, 'meaning', /role$/);
  says(k => { first(k).shapes.push({ kind: 'circle', at: [90, 0], r: 20 }); }, 'outside', /shapes\/\d+$/);
  says(k => { first(k).shapes = [{ kind: 'circle', at: [0, 0], r: 5 }]; }, 'small', /^\/parts/);
  says(k => { k.words = { es: { title: 'Charca' } }; }, 'language', /words\/es$/);
  says(k => { first(k).section = 'nope'; }, 'meaning', /section$/);
  const like = (role: string) => (k: any) => { k.colours = { mine: { light: tokens(source).colour(role, 'light'), use: 'x' } }; };
  says(like('life'), 'colour', /mine/); assert.deepEqual(find(pond(like('water'))), []); // it has no water, so only a scene can mix them
});

test('two sections may have a similar red, but not in one scene', () => {
  const two = (section: string) => pond(k => { k.sections = { a: { title: 'A', about: 'x' }, b: { title: 'B', about: 'x' } }; k.colours = { one: { light: '#e4716f', use: 'x', section: 'a' }, two: { light: '#e8786a', use: 'x', section } }; });
  assert.deepEqual(find(two('b')), []); assert.ok(find(two('a')).some(p => p.code === 'colour'));
  const used = new Map([['one', '/nodes/0'], ['water', '/nodes/1'], ['two', '/nodes/2']]);
  assert.deepEqual(lookalikes(two('b'), dye(source, two('b')), used).map(p => p.path), ['/nodes/2']);
});

/* Parts that follow a value. */
const hand: any = { name: 'Hand', role: 'water', use: 'x', takes: { angle: { from: 0, to: 360 } }, shapes: [{ kind: 'line', points: [[0, 0], [0, -50]], turn: 'angle' }] };
const frame: any = { name: 'Frame', role: 'water', use: 'x', takes: { count: { from: 0, to: 10 } }, shapes: [{ kind: 'box', at: [0, 0], size: [140, 56] }, { kind: 'circle', at: [-56, -14], r: 10, fill: 'water', repeat: { times: 'count', step: [28, 28], columns: 5 } }, { kind: 'line', points: [[-70, 0], [70, 0]] }] };
const near = (a: number[], b: number[]) => assert.ok(a.every((n, i) => Math.abs(n - b[i]) < 1e-9), `${a} is not ${b}`);

test('the shapes of a part follow its values, and a part without any is what it was', () => {
  near(tip(hand, { angle: 90 })!, [50, 0]); near(tip(hand, { angle: 195 })!, [-50 * Math.sin(Math.PI / 12), 50 * Math.cos(Math.PI / 12)]); near(tip(hand, { angle: 450 })!, [50, 0]); assert.equal(tip(frame), undefined);
  near(art({ shapes: [{ kind: 'shape', points: [[10, 0], [20, 0], [20, 5]], turn: 90, about: [10, 10] }] }).strokes[0].points[0], [20, 10]);
  const balls = (count?: number) => art(frame, count === undefined ? undefined : { count }).strokes.filter(s => s.fill);
  assert.deepEqual([undefined, 0, 1, 6.4, 6.6, 10, 99, -3, NaN].map(n => balls(n).length), [10, 0, 1, 6, 7, 10, 10, 0, 10], 'whole counters, no more than it takes, and all of them if nobody says');
  const middle = (n: number) => { const p = balls(10)[n].points; return [(p[0][0] + p[20][0]) / 2, p[0][1]]; }; near(middle(4), [56, -14]); near(middle(5), [-56, 14]);
  // A pen that shakes goes by the number of a line, so what is drawn after the counters must not get another one.
  assert.deepEqual([0, 3, 10].map(count => art(frame, { count }).strokes.at(-1)!.n), [11, 11, 11]);
  for (const p of Object.values<any>(json('kits/software.json').parts)) assert.deepEqual(art(p).strokes.map(s => s.n), art(p).strokes.map((_, i) => i));
});

test('what is wrong with a part that takes values is found, and where', () => {
  const of = (part: any, change: (p: any) => void = () => {}) => find(pond(k => { const p = structuredClone(part); change(p); k.parts = { it: p }; k.words = undefined; })), says = (part: any, change: (p: any) => void, message: RegExp, path: RegExp) => { const p = of(part, change); assert.ok(p.some(x => message.test(x.message) && path.test(x.path)), JSON.stringify(p)); };
  assert.deepEqual(of(hand), []); assert.deepEqual(of(frame), []);
  says(hand, p => { p.shapes[0].turn = 'speed'; }, /speed is not a value that it takes. It takes: angle/, /shapes\/0\/turn$/);
  says(hand, p => { p.shapes[0].turn = 30; }, /no shape uses it/, /takes\/angle$/); says(hand, p => { p.takes.angle.to = 0; }, /nothing for it to change/, /takes\/angle$/);
  says(hand, p => { p.shapes[0].points[1] = [70, 0]; }, /the line goes/, /shapes\/0$/); // it fits at both ends, and not on the way round
  says(frame, p => { p.takes.count.to = 80; }, /82 shapes .* 60 fit/, /shapes$/); says(frame, p => { p.takes.count.from = -1; }, /less than 0/, /times$/); says(frame, p => { p.shapes[1].repeat.columns = 0; }, /0 columns/, /columns$/);
  assert.ok(find(paper({ tile: { size: [80, 40], shapes: [{ kind: 'circle', at: [0, 0], r: 3, turn: 'angle' }] } })).some(p => /takes none/i.test(p.message)), 'a background takes nothing');
});

test('words written on a part are not in the way of what the part hides', () => {
  const card = { name: 'Card', role: 'water', use: 'To write on.', shapes: [{ kind: 'box', at: [0, 0], size: [140, 80], fill: 'page' }] }, open = { ...card, shapes: [{ kind: 'box', at: [0, 0], size: [140, 80] }] };
  const undo = dress(style, { kit: { ...pond(), parts: { card, open, frame }, words: undefined } });
  try {
    const it = (id: string, more: object): any => ({ id, name: 'It', about: 'It', on: 'ax', ...more }), line = it('l', { kind: 'line', role: 'water', from: [0, 5], to: [10, 5] }), own = (p: string, id = 'c', at = [5, 5]) => it(id, { kind: 'part', part: p, at, size: 4, ...(p === 'frame' ? { with: { count: 10 } } : {}) }), word = it('w', { kind: 'equation', at: [5, 5], size: 30, is: 'Ana' });
    const says = (...items: any[]) => kit.checkScene({ id: 't', alt: 'x', steps: [{ name: 'One' }], items: [{ id: 'ax', kind: 'axes', name: 'Ax', about: 'x', at: [200, 200], size: [500, 400], x: [0, 10], y: [0, 10], ticks: [0, 0] }, ...items], tall: { ax: { at: [100, 300], size: [500, 400] } } } as any).join('\n');
    assert.match(says(line, word), /w sits on the line l/); assert.equal(says(line, own('card'), word), ''); assert.match(says(line, own('open'), word), /w sits on the line l/, 'it is seen through this one');
    assert.equal(says(own('frame', 'f'), own('card'), word), '', 'one that is drawn before'); assert.match(says(own('card'), own('frame', 'f'), word), /w sits on the part f/, 'and one that is drawn on the card'); assert.match(says(line, own('card', 'c', [6.9, 5]), word), /w sits on/, 'and it has to be all on the card');
  } finally { undo(); }
});

test('a board puts a part where it says, with its values, and a viewer can take hold of what turns', () => {
  const undo = dress(style, { kit: { ...pond(), parts: { hand, frame }, words: undefined } });
  try {
    const it = (more: object) => ({ id: 'it', kind: 'part', name: 'It', about: 'It', ...more }), face = { id: 'face', kind: 'axes', name: 'Face', about: 'x', at: [200, 200], size: [400, 400], x: [-5, 5], y: [-5, 5] }, turning = it({ part: 'hand', on: 'face', at: [0, 0], size: 14.8, with: { angle: 'm * 6' } });
    const make = (item: object, more: object = {}): any => ({ id: 't', alt: 'x', values: { m: 15, n: 3 }, steps: [{ name: 'One' }], items: [face, item], tall: { face: { at: [100, 300], size: [500, 500] }, it: { at: [360, 500], size: 300 } }, ...more });
    const clock = make(turning, { dials: { m: { name: 'M', with: 'it', grab: 'it', from: 0, to: 60, step: 1, drag: 'round', say: ['Turn it.'] } } }), film = kit.sceneFilm(clock), at = (m: number, tall = false) => film.dials(1, { values: { m } }, tall)[0].handle.at;
    assert.deepEqual(kit.checkScene(clock), []); near(at(0), [400, 200]); near(at(15), [600, 400]); near(at(15, true), [600, 550]);
    const count = (n: number) => { const s = make(it({ part: 'frame', at: [640, 400], size: 296, with: { count: 'n' } }), { values: { n } }); return (kit.sceneStill(s).match(/fill="var\(--water\)"/g) ?? []).length; }; assert.deepEqual([0, 3, 10].map(count), [0, 3, 10]);
    const other = make(it({ part: 'frame', at: [640, 400], size: 296, role: 'heat', with: { count: 2 } })); assert.match(kit.sceneStill(other), /fill="var\(--heat\)"/); assert.doesNotMatch(kit.sceneStill(other), /--water/); assert.equal(count(3), 3, 'the colour of one item is not the colour of the part');
    const says = (item: object, message: RegExp, more: object = {}) => assert.match(kit.checkScene(make(item, more)).join('\n'), message);
    says(it({ part: 'nobody', at: [1, 1], size: 9 }), /no part called that/); says(it({ part: 'frame', at: [640, 400], size: 296 }), /doesn't say what count is/); says(it({ part: 'hand', at: [640, 400], size: 296, with: { angle: 1, count: 2 } }), /gives count to hand, which takes angle/);
    says(it({ part: 'frame', at: ['n', 400], size: 296, with: { count: 1 } }), /Put it on axes/); says(it({ part: 'frame', at: [640, 400], size: 296, with: { count: 1 } }), /no place in the tall/, { tall: { face: {} } });
    says(it({ part: 'frame', at: [640, 400], size: 296, with: { count: 'm' } }), /the count of it is 15, and frame takes 0 to 10/); says(it({ part: 'frame', at: [60, 400], size: 296, with: { count: 1 } }), /the part it leaves the frame/);
    says(it({ part: 'frame', at: [640, 400], size: 296, with: { count: 'n' } }), /no value turns anything in frame/, { dials: { n: { name: 'N', with: 'it', grab: 'it', from: 0, to: 10, step: 1, say: ['x'] } } });
    says(it({ part: 'sun', at: [640, 400], size: 296, role: 'heat' }), /a drawing of the style/); assert.deepEqual(kit.checkScene(make(it({ part: 'sun', at: [900, 400], size: 200 }))), [], 'a drawing of the style can be there too');
  } finally { undo(); }
  assert.equal(style.data, undefined);
});

/* Two kits from people who don't know each other: both have a phone, and a colour called main. */
const box = (role: string) => ({ name: 'Phone', role, use: 'x', shapes: [{ kind: 'box', at: [0, 0], size: [60, 90], fill: role }] });
const shop: any = { id: 'shop', title: 'Shop', about: 'Selling.', base: 'sketchbook', colours: { main: { light: '#e4716f', use: 'Money.' } }, parts: { phone: box('main'), till: box('main') }, words: { es: { title: 'Tienda', about: 'Vender.', parts: { phone: { name: 'Teléfono', use: 'x' }, till: { name: 'Caja', use: 'x' } }, colours: { main: 'Dinero.' } } } };
const nets: any = { id: 'nets', title: 'Networks', about: 'Cables.', base: 'sketchbook', sections: { home: { title: 'Home', about: 'x' } }, colours: { main: { light: '#9b8cf0', use: 'Signal.' } }, parts: { phone: { ...box('main'), section: 'home' }, router: { ...box('main'), blocks: [{ kind: 'box', at: [0, 0], size: [9, 9, 9], role: 'main' }] } } };

test('kits can be combined, and the first one keeps its names', () => {
  const both = join([shop, nets])!;
  assert.deepEqual(Object.keys(both.parts!), ['phone', 'till', 'nets-phone', 'router']);
  assert.deepEqual(both.parts!.phone.role, 'main'); assert.equal(both.parts!['nets-phone'].role, 'nets-main');
  assert.equal((both.parts!.router.shapes[0] as any).fill, 'nets-main'); assert.equal(both.parts!.router.blocks![0].role, 'nets-main');
  assert.deepEqual(Object.keys(both.sections!), ['shop', 'home', 'nets']); assert.equal(both.parts!.till.section, 'shop'); assert.equal(both.parts!['nets-phone'].section, 'home');
  assert.equal(both.words!.es.parts!.till.name, 'Caja'); assert.equal(both.words!.es.sections!.shop.title, 'Tienda');
  assert.deepEqual(find(both), find(both).filter(p => p.code === 'language')); // only the kit without Spanish is behind
  assert.equal(join([shop]), shop); assert.equal(join([]), undefined);
});

test('a kit that needs the colours of another style says so', () => {
  assert.deepEqual(misfit(pond(), source), []);
  const other = JSON.parse(source); other.color.tokens = other.color.tokens.filter((t: any) => !/life/.test(t.name));
  assert.deepEqual(misfit(pond(), JSON.stringify(other)), ['life']);
});

/* A background is paper: a tint, a pattern that repeats, or both. */
const paper = (more: object = {}) => pond(k => { k.backgrounds = { ripples: { use: 'For what lives in water.', fill: 'water', tile: { size: [80, 40], shapes: [{ kind: 'line', smooth: true, points: [[-40, 0], [-20, -6], [0, 0], [20, 6], [40, 0]] }] }, ...more } }; });
const scene = (background: string): any => ({ id: 's', alt: 'x', background, nodes: [{ id: 'a', kind: 'fish', at: [0, 0], label: 'One' }], edges: [], steps: [{ say: ['x'] }], tall: { at: { a: [0, 0] } } });
const board = (background: string): any => ({ ...json('packs/sketchbook/examples/board.json'), background });

test('a scene and a board can stand on a background of a kit, and the style forgets it afterwards', () => {
  const before = JSON.stringify(style.views), undo = dress(style, { kit: paper() });
  for (const s of [scene('ripples'), board('ripples')]) {
    assert.ok(!kit.checkScene(s).some((p: string) => /background/.test(p)));
    const one = kit.sceneStill(s); assert.ok(one.includes('var(--paper_water)')); assert.notEqual(one, kit.sceneStill({ ...s, background: 'plain' })); assert.equal(one, kit.sceneStill(s));
  }
  assert.ok(kit.sceneStill(scene('squares')).length > kit.sceneStill(scene('plain')).length); // the ones of the style stay
  undo(); assert.equal(JSON.stringify(style.views), before); assert.ok(kit.checkScene(scene('ripples')).some((p: string) => /no background called ripples/.test(p)));
});

test('any words can be read on any background, whatever its colour', () => {
  for (const pack of readdirSync(path(root, 'packs'))) for (const light of ['#ffe600', '#101010', '#7f7f7f', '#ffffff', '#c02060', '#0000ff']) {
    const own = readFileSync(path(root, 'packs', pack, 'tokens.json'), 'utf8'), t = tokens(dye(own, { ...paper({ fill: 'mine' }), colours: { mine: { light, use: 'x' } } } as OwnKit));
    for (const theme of t.themes) for (const words of ['ink', 'muted', ...t.roles.map(r => `${r}-text`)]) {
      const least = Math.min(4.5, ...['bg', 'raised'].map(g => contrast(t.colour(words, theme), t.colour(g, theme))));
      assert.ok(contrast(t.colour(words, theme), t.colour('paper_mine', theme)) >= least - 1e-9, `${pack} ${light} ${theme} ${words}`);
    }
  }
  assert.ok(tokens(dye(source, { ...paper(), colours: {} })).colour('paper_water', 'light')); // also a colour of the style
});

test('what is wrong with a background is found, and where', () => {
  assert.deepEqual(find(paper()), []);
  const says = (more: any, code: string, path: RegExp) => { const p = find(paper(more)); assert.ok(p.some(x => x.code === code && path.test(x.path)), JSON.stringify([more, p])); };
  const tile = (shapes: any[], size = [80, 40]) => ({ tile: { size, shapes } }), dot = { kind: 'circle', at: [0, 0], r: 3 };
  says({ fill: 'nope' }, 'meaning', /ripples\/fill$/);
  says({ fill: undefined, tile: undefined }, 'meaning', /ripples$/); // it would be plain
  says({ use: ' ' }, 'meaning', /use$/);
  says(tile([{ ...dot, fill: 'nope' }]), 'meaning', /shapes\/0\/fill$/);
  says(tile([{ ...dot, fill: 'ink' }]), 'meaning', /shapes\/0\/fill$/); // too strong to read on
  says(tile([dot], [8, 8]), 'meaning', /tile\/size$/);
  says(tile([{ ...dot, r: 60 }]), 'outside', /shapes\/0$/);
  says(tile(Array(12).fill({ kind: 'line', smooth: true, points: Array.from({ length: 80 }, (_, i) => [i / 4 - 10, i % 3]) }), [24, 24]), 'meaning', /tile$/); // every frame of a film has it all
  for (const bad of ['plain', 'Big']) assert.ok(find(pond(k => { k.backgrounds = { [bad]: { use: 'x', fill: 'water' } }; })).some(p => p.path === `/backgrounds/${bad}`), bad);
  assert.ok(find({ ...paper(), words: { es: { ...paper().words.es, backgrounds: { nope: 'x' } } } }).some(p => p.path === '/words/es/backgrounds/nope'));
});

test('kits that are combined keep both backgrounds, each with its own colours', () => {
  const back = (role: string) => ({ backgrounds: { page: { use: 'x', fill: role, tile: { size: [40, 40], shapes: [{ kind: 'circle', at: [0, 0], r: 3, fill: role }] } } } });
  const both = join([{ ...shop, ...back('main') }, { ...nets, ...back('main'), words: { es: { backgrounds: { page: 'Papel.' } } } }])!;
  assert.deepEqual(Object.keys(both.backgrounds!), ['page', 'nets-page']); assert.equal(both.backgrounds!['nets-page'].fill, 'nets-main'); assert.equal((both.backgrounds!['nets-page'].tile!.shapes[0] as any).fill, 'nets-main');
  assert.equal(both.words!.es.backgrounds!['nets-page'], 'Papel.'); assert.deepEqual(misfit({ ...paper({ fill: 'far' }) }, source), ['far']);
});

test('a kit says which colours its figures have, and leaves what is light and water alone', () => {
  const colours = { sea: { light: '#2a7fb8', use: 'Sea.' }, sand: { light: '#e3c477', use: 'Sand.' } }, k = pond(k => { Object.assign(k.colours ??= {}, colours); k.nature = { first: 'sea', second: 'sand' }; }), got: any[] = [];
  assert.deepEqual(kitProblems(k, clean.style, source).filter(p => p.path.startsWith('/nature')), []);
  assert.match(kitProblems({ ...k, nature: { first: 'nothing' } }, clean.style, source).map(p => `${p.path} ${p.message}`).join(), /\/nature\/first there is no colour role called nothing\. There is: /);
  assert.match(kitProblems({ ...k, nature: { first: 'sea', second: 'sea' } }, clean.style, source).map(p => p.message).join(), /first and second are both sea/);
  assert.deepEqual(misfit({ ...k, nature: { warm: 'heat', first: 'other' } }, source).filter(r => r === 'other'), ['other']);
  const figure: any = { wrong: () => [], values: () => [], odd: () => undefined, draw: (_: any, o: any) => { got.push([o.role, o.second, o.warm, o.cool]); return { size: [1, 1], items: [{ id: 'a', kind: 'line', role: o.role, from: [0, 0], to: [1, 1] }] }; }, says: () => 'It.' };
  const s = (more = {}): any => ({ id: JSON.stringify(more), items: [{ id: 'f', kind: 'figure', figure: 'it', with: {}, ...more }], steps: [{ name: 'One', say: ['Look.'] }] }), was = clean.style.nature, draw = (kit: any, more = {}) => { const undo = dress(clean.style, { kit, figures: [{ id: 'its', figures: { it: figure } }] }); try { got.length = 0; (connect({ ...clean, films: {} } as any, {}) as any).sceneStill(s(more)); return got[0]; } finally { undo(); } };
  assert.deepEqual(draw(k), ['sea', 'sand', was!.warm, was!.cool]); assert.deepEqual(draw(k, { role: 'sand' }).slice(0, 2), ['sand', 'sea'], 'the one of its two that it has not'); assert.equal(clean.style.nature, was, 'it is put back');
  // Of several kits the first one that says so decides, and its colours keep their meaning under another name.
  const both = join([{ ...k, parts: {}, nature: undefined }, { ...k, id: 'two', parts: {} }])!; assert.deepEqual(both.nature, { first: 'two-sea', second: 'two-sand' });
});
