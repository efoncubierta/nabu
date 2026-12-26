import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import { join as path } from 'node:path';
import { root } from '../../../tools/lib.ts';
import { open } from '../../../tools/open.ts';
import { loadProject } from '../../../tools/project.ts';
import { type OwnKit, dress, dye, join, kitProblems, lookalikes, misfit } from '../src/kits.ts';
import { contrast, tokens } from '../src/tokens.ts';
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

for (const pack of readdirSync(path(root, 'packs'))) test(`the style ${pack} speaks every language`, async () => {
  const words = json(`packs/${pack}/words.json`), { kit: { style } } = await import(path(root, `packs/${pack}/src/kit.js`));
  for (const l of others) { assert.deepEqual(Object.keys(words[l].parts).sort(), Object.keys(style.parts).sort()); assert.deepEqual(Object.keys(words[l].arrows).sort(), Object.keys(style.arrows).sort()); for (const [id, p] of Object.entries<any>(words[l].parts)) assert.ok(p.name && p.use, `${l} ${id}`); }
});

test('a kit is drawn from data, in its language, and leaves the style as it was', () => {
  const before = JSON.stringify([style.parts, style.arrows, style.roles]), undo = dress(style, { kit: json('kits/everyday.json'), words: json('packs/sketchbook/words.json'), lang: 'es-MX' });
  assert.equal(style.parts.dog[0], 'Perro'); assert.equal(style.parts.sun[0], 'Sol');
  undo(); assert.equal(JSON.stringify([style.parts, style.arrows, style.roles]), before); assert.ok(!style.parts.dog);
});

test('words in any colour of a kit, and on it, pass WCAG AA', () => {
  for (const light of ['#ffe600', '#101010', '#7f7f7f', '#ffffff', '#c02060']) {
    const t = tokens(dye(source, pond(k => { k.colours = { mine: { light, use: 'x' } }; })));
    for (const theme of ['light', 'dark'] as const) for (const [a, b] of [['mine-text', 'bg'], ['mine-text', 'raised'], ['on-mine', 'mine']]) assert.ok(contrast(t.colour(a, theme), t.colour(b, theme)) >= 4.5, `${light} ${theme} ${a}`);
  }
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
