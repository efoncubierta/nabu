// What every set of figures must hold to: those that come with Nabu, and those of the folder it is run in.
import assert from 'node:assert/strict';
import { existsSync, readFileSync, readdirSync } from 'node:fs';
import { join } from 'node:path';
import { test } from 'node:test';
import { pathToFileURL } from 'node:url';
import type { FigureSet } from '../../packages/engine/src/figures/figure.ts';
import { withFigures } from '../../packages/engine/src/figures/index.ts';
import { connect } from '../../packages/engine/src/index.ts';
import { dress } from '../../packages/engine/src/kits.ts';
import { shape } from '../../packages/engine/src/shape.ts';
import { bare } from '../../packages/engine/src/version.ts';
import { LANGS } from '../../packages/engine/src/words.ts';
import { read, root } from '../lib.ts';
import { setSchema } from '../schemas.ts';
import { schemaOf, setFolders } from '../sets.ts';

const json = (file: string) => JSON.parse(readFileSync(file, 'utf8')), all = setFolders(), styles: any[] = await Promise.all(readdirSync(join(root, 'packs')).map(async p => (await import(pathToFileURL(join(root, 'packs', p, 'src/kit.js')).href)).kit));

test('no figure is in two sets', () => { const names = all.flatMap(s => Object.keys(s.figures)); assert.deepEqual(names.filter((n, i) => names.indexOf(n) !== i), []); });

for (const s of all) {
  const { set } = await import(pathToFileURL(s.entry).href) as { set: FigureSet }, names = Object.keys(s.figures), example = (name: string) => join(s.folder, 'examples', `${name}.json`);
  test(`${s.id}: set.json, the code, the format and the guide have the same figures`, () => {
    assert.equal(set.id, s.id); assert.ok(s.title && s.about); assert.deepEqual(names, Object.keys(set.figures));
    const format = schemaOf(s), known = Object.values(format.definitions!).flatMap(d => typeof d.properties?.figure?.const === 'string' ? [d.properties.figure.const] : []); assert.deepEqual(known.sort(), [...names].sort());
    assert.equal(setSchema(s), readFileSync(join(s.folder, 'schema.json'), 'utf8'), 'schema.json is old: run npm run schemas, or nabu schemas');
    const guide = readFileSync(join(s.folder, 'guide.md'), 'utf8'); for (const n of names) { assert.ok(guide.includes(`\`${n}\``), `guide.md says nothing about ${n}`); assert.ok(s.figures[n]); assert.ok(existsSync(example(n)), `there is no examples/${n}.json`); }
  });
  for (const name of names) test(`${s.id}: the example of ${name} is right in every style, wide and tall, and says itself in every language`, () => {
    const doc = json(example(name)), board: any = bare(doc).rest, format = withFigures(JSON.parse(read('packages/engine/schema/board.json')), [{ id: s.id, schema: schemaOf(s) }]);
    assert.deepEqual(shape(format, doc), []); assert.ok(board.items.some((i: any) => i.figure === name));
    for (const raw of styles) {
      const said = new Set<string>();
      for (const lang of LANGS) { const undo = dress(raw.style, { lang, figures: [set] }); try {
        const kit: any = connect({ ...raw, films: {} }, {}), film = kit.sceneFilm(board); assert.deepEqual(kit.checkScene(board), []);
        for (const tall of [false, true]) for (const b of film.beats) assert.doesNotMatch(film.frame(b.rest, tall, {}), /NaN|undefined|Infinity/);
        said.add(Object.values(film.heard(film.beats.at(-1).rest).figures).join());
      } finally { undo(); } }
      assert.equal(said.size, LANGS.length, [...said].join('\n')); for (const text of said) assert.doesNotMatch(text, /[{}]|undefined|^$/);
    }
  });
}

test('figures of several sets go on one page, move with one value, and each says itself', async () => {
  const sets: FigureSet[] = await Promise.all(all.map(async s => (await import(pathToFileURL(s.entry).href)).set)), it = (id: string, figure: string, w: object) => ({ id, kind: 'figure', figure, with: w });
  const day: any = { id: 'both', items: [it('c', 'clock', { time: 'h * 60' }), it('d', 'day', { latitude: 40, month: 6, hour: 'h' })], values: { h: 12 }, dials: { h: { name: 'Hour', with: 'd', grab: 'd', from: 0, to: 24, step: .5, digits: 1, drag: 'round', say: ['Turn the Earth.'] } }, steps: [{ name: 'Noon', show: ['c', 'd'] }, { name: 'Evening', set: { h: 21 } }] };
  const lit: any = { id: 'lit', items: [it('f', 'fraction', { parts: 4, taken: '1 + 2 * on' }), it('e', 'circuit', { bulbs: 1, switch: 'on' })], values: { on: 0 }, dials: { on: { kind: 'switch', name: 'Switch', with: 'e', grab: 'e.switch', say: ['Press it.'] } }, steps: [{ name: 'One' }] };
  for (const raw of styles) { const undo = dress(raw.style, { figures: sets }); try {
    const kit: any = connect({ ...raw, films: {} }, {}), alt = (svg: string) => svg.match(/aria-label="([^"]*)"/)![1];
    for (const s of [day, lit]) assert.deepEqual(kit.checkScene(s), [], s.id);
    for (const tall of [false, true]) {
      const film = kit.sceneFilm(day), at = (h: number) => alt(film.frame(film.beats[0].rest, tall, { values: { h } }));
      // The clock comes first on the page, so it is heard first, and the Earth after it.
      for (const h of [6, 21]) { const said = at(h); assert.match(said, new RegExp(`^A clock.*short hand.*${h % 12}`)); assert.match(said, /Earth/); } assert.notEqual(at(6), at(21));
      assert.match(film.frame(film.beats[0].rest, tall, { values: { h: 6 } }), /data-dial="h"[^>]*aria-valuenow="6"/);
      const loop = kit.sceneFilm(lit), page = (on: number): string => loop.frame(loop.beats[0].rest, tall, { values: { on } });
      assert.match(page(1), /data-dial="on" role="switch"[^>]*aria-checked="true"/); assert.match(alt(page(0)), /Coloured: 1\./); assert.match(alt(page(1)), /Coloured: 3\./);
    }
  } finally { undo(); } }
});
