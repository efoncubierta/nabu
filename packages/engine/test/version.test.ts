// Work that somebody saved years ago still opens, whatever happened to the format since.
import assert from 'node:assert/strict';
import { globSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { test } from 'node:test';
import { root } from '../../../tools/lib.ts';
import { FORMAT, type Upgrade, current } from '../src/version.ts';

/** Two changes that never happened: a scene called its alt about, and a deck its slides pages, which were once called sheets. */
const rename = (from: string, to: string) => ({ [from]: x, ...rest }: Record<string, any>) => ({ ...rest, ...x === undefined ? {} : { [to]: x } });
const later: Upgrade[] = [{ scene: rename('about', 'alt') }, { scene: rename('alt', 'tells'), kit: rename('by', 'author') }];

test('an old document goes through every change since, and only those', () => {
  assert.deepEqual(current({ id: 'a', about: 'A tree', nodes: [] }, later), { nabu: 3, id: 'a', nodes: [], tells: 'A tree' }); // without a number it is of the first format
  assert.deepEqual(current({ nabu: 2, id: 'a', about: 'stays', alt: 'A tree', nodes: [] }, later), { nabu: 3, id: 'a', about: 'stays', nodes: [], tells: 'A tree' });
  assert.deepEqual(current({ nabu: 1, id: 'k', base: 'x', about: 'A kit', by: 'Ana' }, later), { nabu: 3, id: 'k', base: 'x', about: 'A kit', author: 'Ana' });
  const deck = { nabu: 3, id: 'd', slides: [] }; assert.equal(current(deck, later), deck);
});

test('$schema stays first, and what was given is not changed', () => {
  const old = { $schema: 'scene.json', id: 'a', about: 'A tree', nodes: [] }, before = structuredClone(old);
  assert.deepEqual(Object.keys(current(old, later)), ['$schema', 'nabu', 'id', 'nodes', 'tells']); assert.deepEqual(old, before);
});

test('a document of a newer Nabu is refused, and one of an extension is left alone', () => {
  assert.throws(() => current({ nabu: 4, id: 'a', nodes: [] }, later), /format 4, and this Nabu reads up to 3/);
  const theirs = { kind: 'glossary', id: 'g' }; assert.equal(current(theirs, later), theirs);
});

test('everything that comes with Nabu says its format', () => {
  const files = globSync(['kits/*.json', 'packs/*/examples/*.json', 'projects/*/{scenes,decks}/**/*.json'], { cwd: root }); assert.ok(files.length > 10);
  for (const f of files) assert.equal(JSON.parse(readFileSync(join(root, f), 'utf8')).nabu, FORMAT, f);
});
