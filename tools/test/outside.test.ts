// A project can live anywhere, and nothing has to be installed beside it.
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { test } from 'node:test';
import { root } from '../lib.ts';
import { open } from '../open.ts';
import { loadProject } from '../project.ts';
import { site } from '../site.ts';

test('a project outside this repository builds with a pack from here', async () => {
  const folder = mkdtempSync(join(tmpdir(), 'nabu-'));
  try {
    mkdirSync(join(folder, 'scenes'));
    writeFileSync(join(folder, 'project.json'), JSON.stringify({ title: 'Elsewhere', pack: 'sketchbook', lang: 'es', words: { play: 'Ver' } }));
    writeFileSync(join(folder, 'scenes/tiny.js'), `import { defineScene } from 'nabu/packs/sketchbook/src/types.ts';\nexport default defineScene({ id: 'tiny', alt: 'Llueve', nodes: [{ id: 'a', kind: 'rain', at: [0, 0] }], tall: { at: { a: [0, 0] } } });`);
    const project = await loadProject(folder);
    assert.deepEqual(open(project).kit.checkScene(project.scenes.tiny), []);
    assert.match(site(project)['index.html'], /<html lang="es"/);
    assert.match(site(project)['kit.js'], /"play":"Ver"/);
    // The same scene as JSON, which is data and says what is wrong with it.
    const tiny = { id: 'json', alt: 'Llueve', nodes: [{ id: 'a', kind: 'rain', at: [0, 0] }], tall: { at: { a: [0, 0] } } }, file = join(folder, 'scenes/json.json');
    writeFileSync(file, JSON.stringify({ $schema: 'scene.json', nabu: 1, ...tiny })); assert.deepEqual((await loadProject(folder)).scenes.json, tiny);
    writeFileSync(file, JSON.stringify({ ...tiny, nodez: [] })); await assert.rejects(loadProject(folder), /json\.json is not a scene:\n.*can't have nodez; did you mean nodes\?/);
    writeFileSync(file, JSON.stringify({ nabu: 99, ...tiny })); await assert.rejects(loadProject(folder), /json\.json: .*format 99/);
    writeFileSync(file, '{ "id": '); await assert.rejects(loadProject(folder), /json\.json: /); rmSync(file);
    writeFileSync(join(folder, 'scenes/tiny.json'), JSON.stringify({ ...tiny, id: 'tiny' })); await assert.rejects(loadProject(folder), /scenes\/tiny is there twice/); rmSync(join(folder, 'scenes/tiny.json'));
    // The command works on the folder it is run from, and writes there.
    const run = (...args: string[]) => spawnSync(process.execPath, [join(root, 'bin/nabu.js'), ...args], { cwd: folder, encoding: 'utf8' });
    assert.equal(run('build').status, 0); assert.ok(existsSync(join(folder, 'dist', project.name, 'site/index.html')));
    // A set of figures of its own goes in figures/, and the project asks for it after its style, beside one from here.
    const src = join(folder, 'figures/sticks/src'); mkdirSync(src, { recursive: true });
    writeFileSync(join(folder, 'figures/sticks/set.json'), JSON.stringify({ title: 'Sticks', about: 'Lines.', figures: { stick: 'A line.' } }));
    writeFileSync(join(src, 'index.ts'), `import type { FigureBase, FigureSet } from 'nabu/engine/figures/figure.ts';\nexport interface Item extends FigureBase { figure: 'stick'; with: { long: number } }\nexport const set: FigureSet = { id: 'sticks', figures: { stick: { wrong: () => [], values: w => [{ name: 'long', called: 'length', is: w.long, from: 1, to: 9 }], odd: () => undefined, draw: (_, o) => ({ size: [10, 2], items: [{ id: 'line', kind: 'line', from: [0, 1], to: [o.of('long'), 1] }] }), says: now => 'A stick of ' + now.long } } };\n`);
    const board = { id: 'both', items: [{ id: 'a', kind: 'figure', figure: 'stick', with: { long: 5 } }, { id: 'b', kind: 'figure', figure: 'fraction', with: { parts: 4, taken: 1 } }], steps: [{ name: 'One', say: ['Look.'] }] };
    writeFileSync(join(folder, 'scenes/both.json'), JSON.stringify(board)); assert.match(run('build').stderr, /a is a figure called stick, which is in the set sticks.*<style>,sticks.*<style>,maths/);
    writeFileSync(join(folder, 'project.json'), JSON.stringify({ title: 'Elsewhere', pack: 'sketchbook,sticks,maths', lang: 'es' })); assert.equal(run('schemas').status, 0); assert.ok(readFileSync(join(folder, 'figures/sticks/schema.json'), 'utf8').includes('"long"'));
    const built = run('build'); assert.equal(built.status, 0, built.stderr); assert.match(readFileSync(join(folder, 'dist', project.name, 'site/kit.js'), 'utf8'), /A stick of/);
    assert.match(run('dance').stderr, /no command called dance/); assert.match(run('build', 'nowhere').stderr, /is not a project/);
  } finally { rmSync(folder, { recursive: true }); }
});
