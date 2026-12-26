import { test } from 'node:test';
import assert from 'node:assert/strict';
import { caption } from '../src/boxes.ts';
import { join } from 'node:path';
import { root } from '../../../tools/lib.ts';
import { open } from '../../../tools/open.ts';
import { loadProject } from '../../../tools/project.ts';
import { gather } from '../src/problems.ts';

const made = open(await loadProject(join(root, 'projects/little-science'))).kit, draft = (): any => ({
  id: 'x', alt: 'Rain waters a tree, and some runs to the sea.',
  nodes: [{ id: 'cloud', kind: 'rain' }, { id: 'soil', kind: 'soil' }, { id: 'tree', kind: 'tree' }, { id: 'river', kind: 'river' }, { id: 'sea', kind: 'sea' }],
  edges: [{ from: 'cloud', to: 'soil', kind: 'falls' }, { from: 'soil', to: 'tree', kind: 'flows' }, { from: 'soil', to: 'river', kind: 'flows' }, { from: 'river', to: 'sea', kind: 'flows' }],
  steps: [{ say: ['It rains.'], show: ['cloud', 'soil'] }, { say: ['Some goes on.'], show: ['tree', 'river', 'sea'] }],
});

test('a scene without places gets good ones, always the same, and rain falls down', () => {
  const a = made.placed(draft()), b = made.placed(draft());
  assert.deepEqual(a, b); assert.deepEqual(made.repair(a).left, 0);
  const at = (id: string) => a.nodes.find((n: any) => n.id === id).at;
  assert.ok(at('soil')[1] > at('cloud')[1]); assert.ok(a.tall.at.soil[1] > a.tall.at.cloud[1]);
});

test('a floor is not the mirror image of one that reads better', async () => {
  const kit = open(await loadProject(join(root, 'projects/how-it-works'))).kit, parts = Object.keys(kit.style.parts);
  const s = kit.placed({ id: 'x', alt: 'x', nodes: ([[0, 0], [1, 0], [1, 1], [0, 1], [2, 0]] as const).map((at, i) => ({ id: 'abcde'[i], kind: parts[i], at, label: ['Hero', 'Wish', 'Trouble', 'Idea', 'Ending'][i], ...i < 2 && { name: 'above' } })), edges: [['a', 'b', 'wants'], ['c', 'b', 'guards'], ['d', 'a', 'helps'], ['b', 'e', 'comes home']].map(([from, to, label]) => ({ from, to, kind: 'flows', label })) });
  const goes = s.edges.map((e: any) => Math.sign(s.tall.at[e.to][0] - s.tall.at[e.from][0])); assert.ok(goes.reduce((a: number, b: number) => a + b, 0) >= 0, JSON.stringify(s.tall.at));
});

test('what has a place keeps it', () => {
  const d = draft(); d.nodes[0].at = [3, 0]; d.nodes[1].at = [3, 2]; d.tall = { at: { cloud: [1, 0] } };
  const a = made.placed(d); assert.deepEqual([a.nodes[0].at, a.nodes[1].at, a.tall.at.cloud], [[3, 0], [3, 2], [1, 0]]);
  assert.equal(new Set(a.nodes.map((n: any) => String(n.at))).size, 5);
  const moving = draft(); moving.steps[1].move = { cloud: [1, 1] }; assert.throws(() => made.placed(moving), /needs its own "at"/);
  // Next to where the cloud ends up, and not to where it started.
  const later: any = { id: 'y', alt: 'x', nodes: [{ id: 'cloud', kind: 'rain', at: [0, 0] }, { id: 'sea', kind: 'sea', at: [0, 1] }, { id: 'tree', kind: 'tree' }], edges: [{ from: 'cloud', to: 'tree', kind: 'falls' }], steps: [{ show: ['cloud', 'sea'] }, { move: { cloud: [4, 0] } }, { show: ['tree'] }], tall: { at: { cloud: [0, 0], sea: [0, 1] } } };
  assert.ok(made.placed(later).nodes[2].at[0] >= 3);
});

test('an arrow without room to be seen is a problem', () => {
  const a = structuredClone(made.placed(draft())), [sea, river] = ['sea', 'river'].map(id => a.nodes.find((n: any) => n.id === id)); sea.at = [river.at[0] + .55, river.at[1]];
  assert.ok(made.checkScene(a).some((m: string) => /river->sea is too short to see/.test(m)));
});

test('a caption stays as it was written if it fits, and is wrapped if that helps', () => {
  const face = { font: 'x', weight: 400, width: .5 }; // 20 letters in 100 pixels at 10px
  assert.deepEqual(caption(['One.', 'Two.'], 10, face, 100, 2), ['One.', 'Two.']);
  assert.deepEqual(caption(['A line that goes on for a while'], 10, face, 100, 2), ['A line that goes on', 'for a while']);
  assert.deepEqual(caption(['A line that goes on for a while and never stops'], 10, face, 100, 2), ['A line that goes on for a while and never stops']);
});

test('the same problem of a step, seen twice, is one', () => { assert.equal(gather({}, [{ code: 'slider', text: 'a', step: 1 }, { code: 'slider', text: 'a', step: 2 }]).length, 1); });

test('a long word in the way on a tall screen comes with the way out', () => {
  const d = draft(); for (const e of d.edges) e.label = 'a very long word'; d.nodes.forEach((n: any, i: number) => { n.at = [i % 2, Math.floor(i / 2)]; }); d.tall = { at: Object.fromEntries(d.nodes.map((n: any) => [n.id, n.at])) };
  const found = made.problems ? made.problems(d) : gather(d, made.findings(d)); assert.ok(found.some((p: any) => p.where?.layout === 'tall' && /a shorter word there/.test(p.message)));
});
