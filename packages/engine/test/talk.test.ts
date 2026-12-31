// A deck as a video: how long each stop lasts, what is seen on the way, and what is written below.
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { test } from 'node:test';
import { kit as clean } from '../../../packs/clean/src/kit.js';
import { root } from '../../../tools/lib.ts';
import { loadProject } from '../../../tools/project.ts';
import { open } from '../../../tools/open.ts';
import { between } from '../src/change.ts';
import { decks } from '../src/deck.ts';
import { apart } from '../src/draw.ts';
import { BREATH, LEAD } from '../src/filming.ts';
import { connect } from '../src/index.ts';
import { dress } from '../src/kits.ts';
import type { Film } from '../src/player.ts';
import { type Telling, pace, pieces, share, talk } from '../src/talk.ts';

const style = clean.style as any, M = style.motion, filmOf = (s: any): Film => (connect({ ...clean, films: {} } as any, { [s.id]: s }, {}, {}, false) as any).films[s.id];
const ball = (steps: object[], more: object = {}): any => ({ id: 'ball', alt: 'A ball', values: { x: 0 }, items: [{ id: 'g', kind: 'axes', name: 'Page', about: 'Where', at: [400, 300], size: [300, 200], x: [0, 10], y: [0, 10], ticks: [0, 0] }, { id: 'b', kind: 'dot', on: 'g', role: 'main', at: ['x', 5], name: 'Ball', about: 'It flies' }], steps, tall: { g: { at: [60, 300], size: [600, 300] } }, ...more });
const made = (slides: object[], o: Partial<Telling> & { scenes?: Record<string, any>; change?: string } = {}) => { const { scenes = {}, change, ...rest } = o; return talk({ id: 'd', title: 'D', ...(change ? { change } : {}), slides } as any, { style, scene: (id, f = x => x) => scenes[id] && filmOf(f(scenes[id])), ...rest }); };
const long = (t: ReturnType<typeof talk>) => t.stops.map((s, i) => Math.round(((t.stops[i + 1] ?? t.film.end) - s) * 100) / 100), near = (a: number, b: number, why: string) => assert.ok(Math.abs(a - b) < .02, `${why}: ${a}, not ${b}`);
const words = (n: number) => `${Array.from({ length: Math.round(n / 5) }, () => 'four').join(' ')}.`;

test('a stop lasts what it takes to say its notes, or its sound, or its movement if that is longer', () => {
  const slides = [{ layout: 'statement', title: 'Short', notes: words(150) }, { layout: 'points', title: 'Two', points: ['One', 'Two'], notes: [words(90), ''] }], quiet = made(slides);
  assert.deepEqual(long(quiet).map(x => Math.round(x)), [11, 7, 3]);
  const said = made(slides, { said: [2, null, 5] }); near(long(said)[0]!, LEAD + 2 + BREATH, 'its sound, and not its notes'); near(long(said)[1]!, long(quiet)[1]!, 'without its sound, its notes'); near(long(said)[2]!, LEAD + 5 + BREATH, 'its sound');
  const s = ball([{ say: ['Go'], set: { x: 5 } }, { say: ['On'], set: { x: 10 } }]), moves = made([{ scene: 'ball' }], { scenes: { ball: s }, said: [.2, 9] }); assert.ok(long(moves)[0]! >= .3 + M.change + 1.4, 'a movement is never cut'); near(long(moves)[1]!, 9 + LEAD + BREATH, 'its sound');
  // With words it goes on while they do, and by itself it takes what it always does.
  const at = (t: ReturnType<typeof talk>, sec: number) => t.film.frame(t.stops[1]! + sec, false); assert.notEqual(at(moves, 2.5), at(moves, 5)); const alone = made([{ scene: 'ball', notes: ['', words(200)] }], { scenes: { ball: s } }); assert.equal(at(alone, 2.5), at(alone, 5));
});
test('what has no notes is there long enough to be read, and code by its lines', () => {
  const [short, much, code] = long(made([{ layout: 'section', title: 'Hi' }, { layout: 'statement', title: words(120) }, { layout: 'code', title: 'Code', code: 'a\nb\nc\nd\ne\nf' }])) as [number, number, number];
  near(short, 3, 'the least'); near(much, LEAD + BREATH + pace(words(120)), 'the time to read it'); assert.ok(code > 6 && code < 8);
  assert.ok(pace('今日は雨が降ります') > 1.5 * pace('it rains!'), 'a letter that is a word takes longer');
});
test('it looks as it does in front of a room, dot for dot, and changes in the same way', async () => {
  const p = await loadProject(`${root}/projects/why-caches-lie`), deck: any = Object.values(p.decks)[0], { kit } = open(p), live = decks(kit.style, kit.films).show(deck, true), whole = talk(deck, { style: kit.style, scene: (id, f = x => x) => kit.sceneFilm(f(kit.scenes[id]!)) });
  let k = 0, changes = 0;
  live.slides.forEach((s, i) => s.stops.forEach((n, j) => {
    const from = whole.stops[k]!, to = whole.stops[k + 1] ?? whole.film.end; k++; assert.equal(whole.film.frame(to - .02, false), s.film.frame(s.film.beats[n]!.rest, false), `slide ${i + 1}, stop ${j + 1}`);
    if (j || !s.change) return; changes++; const { how, time } = s.change, was = live.slides[i - 1]!, a = was.film.beats[was.stops.at(-1)!]!.rest, b = s.film.beats[n]!, x = how === 'carry' || how === 'zoom' ? b.rest : b.from;
    for (const u of [.25, .6]) assert.equal(whole.film.frame(from + u * time, false), between(was.film.frame(a, false), s.film.frame(x, false), how, u, false, { from: was.film.bits!(a, false), to: s.film.bits!(x, false) }), `slide ${i + 1} comes with ${how}`);
  }));
  assert.ok(changes > 5);
});
test('a drawing draws itself after a fade, and after a carry it is there', () => {
  const s = ball([{ say: ['Go'], show: ['b'] }]), first = (change: string) => { const t = made([{ layout: 'title', title: 'A' }, { scene: 'ball' }], { change, scenes: { ball: s } }), from = t.stops[1]!; return [from + M.change + .01, t.film.end - .1].map(x => (t.film.frame(x, false).match(/<circle/g) ?? []).length); };
  assert.ok(first('fade')[0]! < first('fade')[1]!); assert.equal(first('carry')[0], first('carry')[1]);
});
test('what goes on by itself goes on while a stop waits, and what stands still is told', () => {
  const s = ball([{ say: ['Round'] }], { runs: { x: { from: 0, to: 10, seconds: 4, back: true } } });
  for (const change of ['fade', 'carry']) { const t = made([{ layout: 'title', title: 'A' }, { scene: 'ball', notes: words(300) }], { change, scenes: { ball: s } }), at = (x: number) => t.film.frame(t.film.end - x, false); assert.notEqual(at(.1), at(.8), change); assert.notEqual(at(9), at(9.8), change); assert.ok(!t.still.some(([, z]) => z > t.stops[1]! + .1), change); }
  const t = made([{ layout: 'title', title: 'A' }, { layout: 'points', title: 'B', points: ['One', 'Two'], notes: [words(150), words(80)] }], { change: 'push', written: true }), share = t.still.reduce((n, [a, z]) => n + z - a, 0) / t.film.end; assert.ok(share > .6, `most of a talk stands still: ${share}`);
  for (const [a, z] of t.still) for (const u of [.02, .5, .98]) assert.equal(t.film.frame(a + (z - a) * u, false), t.film.frame(a + (z - a) * .3, false), `${a} to ${z}`);
});
test('one text for several stops is shared out in order, and nothing is lost', () => {
  assert.deepEqual(share('One is here. Two is here. Three is here.', 3), ['One is here.', 'Two is here.', 'Three is here.']); assert.deepEqual(share('Only one.', 3), ['Only one.', '', '']); assert.deepEqual(share('', 2), ['', '']);
  const text = 'A long sentence that goes on for a while, so it weighs. Short. Short too. Another one that is long enough to weigh as well, or more.'; for (const n of [1, 2, 3, 4]) { const all = share(text, n); assert.equal(all.join(' '), text); assert.ok(all.every(Boolean), String(n)); }
});
test('subtitles are the notes, in pieces that can be read, while they are said', () => {
  const notes = 'It costs 3.5 a day. This is a much longer sentence, with a comma in it, and it goes on until nobody could read it at once, which is why it has to be cut. Yes. No.', all = pieces(notes); assert.equal(all.join(' '), notes); assert.ok(all.length >= 3 && all.every(x => x.length <= 84), JSON.stringify(all)); assert.ok(all.every(x => x.length > 6), JSON.stringify(all));
  const t = made([{ layout: 'title', title: 'A' }, { layout: 'statement', title: 'B', notes }], { said: [undefined, 12] }), { subtitles: s } = t; assert.equal(s.map(x => x.text).join(' '), notes); near(s[0]!.from, t.stops[1]! + LEAD, 'with the voice'); s.slice(1).forEach((x, i) => assert.ok(x.from >= s[i]!.to - 1e-6 && x.to > x.from)); assert.ok(s.at(-1)!.to <= t.film.end);
});
test('a video for a phone is as high as one, and words below a slide never lie on it', () => {
  const slides = [{ layout: 'title', title: 'A', notes: words(80) }, { layout: 'statement', title: 'B' }, { scene: 'ball', fill: true, notes: words(80) }], scenes = { ball: ball([{ say: ['Go'] }]) };
  for (const tall of [false, true]) for (const written of [false, true]) for (const change of ['push', 'carry', 'zoom', 'fade']) { const t = made(slides, { scenes, tall, written, change }); for (let x = 0; x < t.film.end; x += .37) { const { W, H } = apart(t.film.frame(x, tall)); assert.deepEqual([W, H], tall ? [720, 1280] : [1280, 720]); } }
  const t = made(slides, { scenes, written: true }), art = t.film.frame(2, false), [, h] = /<svg x="0" y="0" width="1280" height="(\d+)"/.exec(art)!, [, y, high] = /<rect x="0" y="(\d+)" width="1280" height="(\d+)" fill="var\(--raised\)"/.exec(art)!; assert.equal(h, y); assert.equal(+y! + +high!, 720); assert.match(art, /four four/); assert.doesNotMatch(t.film.frame(t.stops[1]! + 2.5, false), /four four/);
});
test('the example has no problems, and is a talk of a minute and a half', async () => {
  const folder = `${root}/examples/how-far-is-the-moon`, read = async (f: string) => JSON.parse(await readFile(`${folder}/${f}.json`, 'utf8')), undo = dress(clean.style as any, { kit: await read('kits/space') } as any);
  try {
    const { nabu: _, ...deck } = await read('decks/talk'), scenes = Object.fromEntries(await Promise.all(deck.slides.flatMap((s: any) => s.scene ? [s.scene] : []).map(async (id: string) => { const { nabu: _, ...s } = await read(`scenes/${id}`); return [id, s]; }))), films = Object.fromEntries(Object.entries(scenes).map(([id, s]) => [id, filmOf(s)]));
    assert.deepEqual(decks(style, films).checkDeck(deck), []); for (const tall of [false, true]) { const { film, subtitles } = talk(deck, { style, tall, scene: (id, f = x => x) => filmOf(f(scenes[id])) }); assert.ok(film.end > 75 && film.end < 105, String(film.end)); assert.ok(subtitles.length > 10); }
  } finally { undo(); }
});
