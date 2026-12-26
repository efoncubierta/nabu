// A project can live anywhere, and nothing has to be installed beside it.
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { existsSync, mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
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
    assert.match(run('dance').stderr, /no command called dance/); assert.match(run('build', 'nowhere').stderr, /is not a project/);
  } finally { rmSync(folder, { recursive: true }); }
});
