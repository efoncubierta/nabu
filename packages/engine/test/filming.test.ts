// A scene as a video: how long its steps last when somebody speaks, and how the drawing and the words share the frame.
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { test } from 'node:test';
import { kit as clean } from '../../../packs/clean/src/kit.js';
import { root } from '../../../tools/lib.ts';
import { open } from '../../../tools/open.ts';
import { loadProject } from '../../../tools/project.ts';
import { connect } from '../src/index.ts';
import { BREATH, LEAD, framed, spoken } from '../src/filming.ts';
import type { Film } from '../src/player.ts';

const M = clean.style.motion as any, filmOf = (s: any): Film => (connect({ ...clean, films: {} } as any, { [s.id]: s }, {}, {}, false) as any).films[s.id];
const board = (steps: object[], more: object = {}): any => ({ id: 'ball', alt: 'A ball', values: { x: 0 }, functions: { 'up(x)': 'sin(x / 10 * pi) * 19' }, items: [{ id: 'g', kind: 'axes', name: 'Page', about: 'Where', at: [400, 300], size: [300, 200], x: [0, 10], y: [0, 10], ticks: [0, 0] }, { id: 'b', kind: 'dot', on: 'g', role: 'main', at: ['x', 'up(x)'], name: 'Ball', about: 'It flies' }], steps, tall: { g: { at: [60, 300], size: [600, 300] } }, ...more });
const long = (f: Film) => f.beats.map((b, i) => Math.round(((f.beats[i + 1]?.from ?? f.end) - b.from) * 1000) / 1000);
const drawn = (svg: string) => { const [, x, y, k] = [...svg.matchAll(/<g transform="translate\((\S+) (\S+)\) scale\((\S+)\)">/g)].at(-1)!; return { x: +x!, y: +y!, k: +k! }; };

test('a step lasts what it takes to say it, and what moves takes as long as the words', () => {
  const s = board([{ say: ['One'] }, { say: ['It flies'], set: { x: 10 } }, { say: ['And'], hold: 9 }, { say: ['Quiet'] }]), was = filmOf(s), now = filmOf(spoken(s, [2, 6, .5]));
  assert.deepEqual(long(now), [2, 6, .8, M.beat - LEAD - BREATH].map(x => Math.round((LEAD + x + BREATH) * 1000) / 1000), 'a hold was for reading, and the voice takes its place');
  const x = (f: Film, t: number) => f.frame(f.beats[1]!.from + t, false); assert.equal(x(was, 2.2), x(was, 4), 'by itself it takes what it always does'); assert.notEqual(x(now, 2.2), x(now, 4), 'with words it goes on while they do'); assert.equal(x(now, 5.6), x(now, 6.5), 'and it rests at the end');
  assert.equal(spoken(s, []), s); assert.equal(spoken(s, [null, 0]), s); assert.deepEqual(long(filmOf(s)), long(was));
});
test('a movement that is longer than its words is not cut, and one never creeps', () => {
  const s = board([{ set: { x: 5 } }, { set: { x: 10 } }]), [a, b] = long(filmOf(spoken(s, [.3, 60]))) as [number, number];
  assert.ok(a >= .3 + M.change + 1.4); assert.ok(b > 60); const f = filmOf(spoken(s, [.3, 60])), at = (t: number) => f.frame(f.beats[1]!.from + t, false); assert.equal(at(4 * M.change + .5), at(50));
});
test('a value that goes on by itself keeps the time that was chosen for it', () => {
  const s = board([{ say: ['Round it goes'], hold: 20 }, { say: ['Stop'], hold: 20 }], { runs: { x: { from: 0, to: 10, seconds: 12, steps: [1] } } }); assert.deepEqual(long(filmOf(spoken(s, [2, 2]))), [20, 2.9]);
});
test('what an arrow carries and what changes its place go with the words too', () => {
  const s: any = { id: 'two', alt: 'Two', nodes: [{ id: 'a', kind: 'person', at: [0, 0] }, { id: 'b', kind: 'note', at: [2, 0] }], edges: [{ from: 'a', to: 'b', kind: 'flows' }], tall: { at: { a: [0, 0], b: [0, 2] } }, steps: [{ flow: ['a->b'] }, { move: { b: [3, 0] } }] }, f = filmOf(spoken(s, [5, 5]));
  for (const n of [0, 1]) { const at = (t: number) => f.frame(f.beats[n]!.from + t, false); assert.notEqual(at(3.2), at(3.6), `step ${n + 1} still moves`); assert.equal(at(5), at(5.5), `step ${n + 1} rests`); }
});
test('in a video the drawing is as large as it can be under its words, and nothing leaves the frame on its way', async () => {
  const p = await loadProject(`${root}/projects/little-science`), films: Record<string, Film> = { ...open(p).kit.films, ball: filmOf(board([{ say: ['It is here'] }, { say: ['It flies'], set: { x: 10 } }])) }; let n = 0;
  for (const [id, film] of Object.entries(films)) for (const tall of [false, true]) {
    const f = framed(film, clean.style.letters.say as any), [W, H] = tall ? [720, 1280] : [1280, 720], side = tall ? 12 : 36, first = f.frame(film.beats[0]!.rest, tall); assert.match(first, new RegExp(`viewBox="0 0 ${W} ${H}"`)); if (!/scale\(/.test(first)) continue; n++;
    const { x, y, k } = drawn(first), it = { ...film.bare!, ...film.bare!.played }.extent(tall, 1, film.beats.length), band = +(/<rect x="0" y="0" width="\d+" height="([\d.]+)" fill="var\(--raised\)"\/>/.exec(first)?.[1] ?? 0);
    assert.ok(band > 0 && band < H * .4, `${id}: words ${band}`); assert.ok(it.y * k + y >= band + 27, `${id} is under its words`); assert.ok(it.x * k + x >= side - 1 && (it.x + it.w) * k + x <= W! - side + 1 && (it.y + it.h) * k + y <= H! - 27, `${id} ${tall} leaves the frame: ${JSON.stringify({ it, x, y, k, band })}`);
    assert.ok(k === 3 || it.w * k > .98 * (W! - 2 * side) || it.h * k > .98 * (H! - band - 56), `${id} ${tall} could be larger: ${k}`);
    for (const b of film.beats) assert.deepEqual(drawn(f.frame(b.rest, tall)), { x, y, k }, `${id} jumps`);
  }
  assert.ok(n > 4);
  const ball = films.ball!.bare!, rest = ball.extent(false, 1, 2), way = ball.played!.extent!(false, 1, 2); assert.ok(way.h > rest.h + 100, 'where it flies counts, and not only where it stops');
});
test('a rich drawing with many steps can be filmed: what is measured does not grow without end', () => {
  const s = board(Array.from({ length: 12 }, (_, n) => ({ say: ['On'], set: { x: n % 10 } })), { functions: { 'up(x)': 'x', 'hill(x)': '3 * sin(x)' } }); for (let n = 0; n < 40; n++) s.items.push({ id: `h${n}`, kind: 'area', on: 'g', role: 'main', y: 'hill(x)', base: 0, name: 'Hill', about: 'High' });
  assert.ok(framed(filmOf(s), clean.style.letters.say as any).frame(1, false));
});
test('the server and the engine wait the same before a sound', async () => assert.match(await readFile(`${root}/internal/exports/voice.go`, 'utf8'), new RegExp(`const lead = ${String(LEAD).replace(/^0/, '')}\\n`)));
