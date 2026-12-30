// Nabu as a library: what somebody gets who installs it, with no TypeScript and nothing but the list of public.ts.
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { mkdirSync, mkdtempSync, readFileSync, readdirSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { after, test } from 'node:test';
import { connect } from '../../packages/engine/src/public.ts';
import { library } from '../library.ts';
import { root } from '../lib.ts';

const user = mkdtempSync(join(tmpdir(), 'nabu-library-')); after(() => rmSync(user, { recursive: true }));
mkdirSync(join(user, 'node_modules')); library(join(user, 'node_modules/nabu'));
const run = (code: string) => { writeFileSync(join(user, 'a.mjs'), code); return execFileSync(process.execPath, ['a.mjs'], { cwd: user, encoding: 'utf8', stdio: 'pipe' }); };

test('the library draws what the source draws', async () => {
  const file = join(root, 'packs/sketchbook/examples/scene.json'), scene = JSON.parse(readFileSync(file, 'utf8')), { kit } = await import(join(root, 'packs/sketchbook/src/kit.js'));
  const out = run(`import { readFileSync } from 'node:fs'; import { connect } from 'nabu'; import { kit } from 'nabu/packs/sketchbook/src/kit.js';
    const scene = JSON.parse(readFileSync(${JSON.stringify(file)}, 'utf8')); process.stdout.write(connect({ ...kit, films: {} }, {}).sceneStill(scene));`);
  assert.equal(out, connect({ ...kit, films: {} }, {}).sceneStill(scene));
});

test('a board with a figure needs its set, which comes with the library', () => {
  const board = readFileSync(join(root, 'figures/maths/examples/fraction.json'), 'utf8');
  const out = run(`import { bare, connect, dress } from 'nabu'; import { set } from 'nabu/figures/maths'; import { kit } from 'nabu/packs/sketchbook/src/kit.js';
    const { rest } = bare(${board}); dress(kit.style, { lang: 'es', figures: [set] }); console.log(connect({ ...kit, films: {} }, {}).sceneStill(rest));`);
  assert.match(out, /aria-label="Una barra\. Partes iguales: 8\. Con color: 6\./);
});

test('nobody can import what is not on the list', () => {
  assert.throws(() => run(`import 'nabu/engine/scene.js';`), /ERR_PACKAGE_PATH_NOT_EXPORTED/);
  assert.match(run(`import data from 'nabu/kits/software.json' with { type: 'json' }; console.log(data.base)`), /clean/);
});

test('a material can be read by another program, which loads nothing until it asks', () => {
  assert.equal(run(`import { FORMAT, material } from 'nabu/material'; console.log(FORMAT, typeof material)`).trim(), '1 function');
});

test('its types work without its source', () => {
  assert.deepEqual(readdirSync(join(user, 'node_modules/nabu'), { recursive: true, encoding: 'utf8' }).filter(f => f.endsWith('.ts') && !f.endsWith('.d.ts')), []);
  writeFileSync(join(user, 'b.ts'), `import { type Film, type FigureSet, clip, size } from 'nabu'; import { set, type Item } from 'nabu/figures/maths'; export const s: FigureSet = set; export const i: Item['figure'] = 'fraction'; export const f = (x: Film): Film => clip(x, 1, 2); const { W }: { W: number } = size(true); export { W };\n// @ts-expect-error a film is not a number\nclip(3);`);
  execFileSync(join(root, 'node_modules/.bin/tsc'), ['--noEmit', '--strict', '--ignoreConfig', '--module', 'nodenext', '--target', 'esnext', '--types', '', 'b.ts'], { cwd: user, stdio: 'pipe', encoding: 'utf8' });
});
