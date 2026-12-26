// What an agent hears back: is it true, and can it act on it?
import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { test } from 'node:test';
import { read, root } from '../../../tools/lib.ts';
import { open } from '../../../tools/open.ts';
import { loadProject } from '../../../tools/project.ts';
import { FORMAT } from '../src/version.ts';
import { FORMATS, schema } from '../../../tools/schemas.ts';
import { apply } from '../src/problems.ts';
import { shape } from '../src/shape.ts';

const project = await loadProject(join(root, 'projects/little-science')), { kit } = open(project), formats: any = Object.fromEntries(Object.keys(FORMATS).map(k => [k, JSON.parse(read(`packages/engine/schema/${k}.json`))]));

test('the schemas follow the types', { skip: !existsSync(join(root, 'node_modules/.bin/ts-json-schema-generator')) && 'needs npm install' }, () => {
  for (const [name, type] of Object.entries(FORMATS)) assert.equal(read(`packages/engine/schema/${name}.json`), schema(type), `run npm run schemas: ${name} changed`);
  assert.equal(JSON.parse(read('packages/engine/schema/format.json')), FORMAT, 'run npm run schemas');
});

test('every scene and deck there is follows its format, and so do the examples', () => {
  for (const s of Object.values(project.scenes)) assert.deepEqual(shape(formats['items' in s ? 'board' : 'scene'], s), [], s.id);
  for (const d of Object.values(project.decks)) assert.deepEqual(shape(formats.deck, JSON.parse(JSON.stringify(d))), [], d.id);
  for (const kind of ['scene', 'board']) { const e = JSON.parse(readFileSync(join(project.pack.folder, `examples/${kind}.json`), 'utf8')); assert.deepEqual(shape(formats[kind], e), []); assert.deepEqual(kit.checkScene(e), []); }
});

const draft = () => ({ id: 'x', alt: 'x', nodes: [{ id: 'sun', kind: 'sun', at: [0, 0] }, { id: 'sea', kind: 'sea', at: [1, 0] }] as any[], edges: [{ from: 'sun', to: 'sea', kind: 'warms', label: 'a long warm afternoon' }] as any[], tall: { at: { sun: [0, 0], sea: [1, 0] } } as any });
test('a mistake in the format says where, and what was expected', () => {
  const says = (kind: string, change: (d: any) => void, path: string, words: RegExp, doc: any = draft()) => { change(doc); const all = shape(formats[kind], doc); assert.equal(all.length, 1, JSON.stringify(all)); assert.equal(all[0].path, path); assert.match(all[0].message, words); };
  says('scene', d => { d.nodes[0].at = [0]; }, '/nodes/0/at', /2 to 3 entries, not 1/);
  says('scene', d => { d.nodes[1].lable = 'x'; }, '/nodes/1/lable', /did you mean label\?/);
  says('scene', d => { delete d.nodes[1].kind; }, '/nodes/1', /needs kind/);
  says('scene', d => { d.edges[0].bend = 'z'; }, '/edges/0/bend', /should be x or y, not "z"/);
  const board = { id: 'x', alt: 'x', items: [{ id: 'e', kind: 'equation', name: 'E', about: 'E', at: [1, 1], is: 'x' }], steps: [{}], tall: {} } as any;
  says('board', d => { d.items[0].kind = 'equasion'; }, '/items/0/kind', /no kind called equasion; did you mean equation\?/, structuredClone(board));
  says('board', d => { delete d.items[0].is; }, '/items/0', /needs is/, structuredClone(board));
});

test('a fix does what it says, and brings nothing new', () => {
  const doc = draft(), { problems, fix, left, doc: after } = kit.repair(doc);
  assert.ok(problems.length > 0 && fix.length > 0); assert.deepEqual(doc, draft(), 'the scene that was sent stays as it was');
  assert.deepEqual(apply(doc, fix), after); const now = kit.problems(after); assert.equal(now.length, left);
  const names = problems.filter((p: any) => !p.fixed).map((p: any) => p.message); assert.deepEqual(now.map((p: any) => p.message), names);
  assert.deepEqual(problems.map((p: any) => p.where.steps), problems.map(() => [1])); assert.ok(problems.every((p: any) => /^\/(nodes|edges)\/\d$/.test(p.path)));
});
