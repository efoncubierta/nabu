// Groups: there are as many things as the numbers say, none on top of another, and sharing out is fair at every moment.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { kit as clean } from '../../../packs/clean/src/kit.js';
import { kit as sketchbook } from '../../../packs/sketchbook/src/kit.js';
import { read } from '../../../tools/lib.ts';
import { nearest } from '../../../packages/engine/src/dials.ts';
import { connect } from '../../../packages/engine/src/index.ts';
import { dress } from '../../../packages/engine/src/kits.ts';
import { LANGS, speak } from '../../../packages/engine/src/words.ts';
import { set } from '../src/index.ts';

const everyday = JSON.parse(read('kits/everyday.json'));
for (const k of [clean, sketchbook] as any[]) dress(k.style, { kit: everyday, figures: [set] });
const raw = clean as any, kit: any = connect({ ...raw, films: {} }, {}), pencil: any = connect({ ...sketchbook as any, films: {} }, {});
const board = (w: object, more: object = {}, rest: object = {}): any => ({ id: 'test', items: [{ id: 'g', kind: 'figure', figure: 'groups', with: w, ...more }], steps: [{ name: 'One', say: ['Look.'] }], ...rest });
const dial = (more: object = {}) => ({ name: 'It', with: 'g', from: 0, to: 10, step: 1, say: ['Move it.'], ...more });
const says = (s: object, pattern: RegExp) => assert.match(kit.checkScene(s).join('\n'), pattern);
const live = (s: object, values: object = {}, tall = false, k = kit) => { const f = k.sceneFilm(s); return f.frame(f.beats.at(-1).rest, tall, { values }); };
const alt = (s: object, k = kit, values: object = {}) => live(s, values, false, k).match(/aria-label="([^"]*)"/)![1];
/** Every counter: its place, its radius and how much colour it has. The style draws nothing else that is a circle with an outline. */
const counters = (svg: string) => [...svg.matchAll(/data-id="g\.([^"]*)"[^>]*><path[^>]*>(?:<g[^>]*>)?<circle cx="([\d.-]+)" cy="([\d.-]+)" r="([\d.]+)" fill="[^"]*"(?: fill-opacity="([\d.]+)")?/g)].map(m => ({ id: m[1], x: +m[2], y: +m[3], r: +m[4], full: m[5] === undefined ? 1 : +m[5] }));
const apart = (all: ReturnType<typeof counters>, what: string) => all.forEach((a, i) => all.slice(i + 1).forEach(b => assert.ok(Math.hypot(a.x - b.x, a.y - b.y) > a.r + b.r, `${what}: ${a.id} is on ${b.id}`)));

test('there are as many as the numbers say, apart from each other, in every form, style and layout', () => {
  for (const as of ['plates', 'rows', 'loose']) for (const [groups, each, over] of [[1, 0, 0], [1, 1, 0], [1, 20, 3], [3, 4, 1], [2, 5, 0], [12, 8, 4], [10, 10, 0], [5, 20, 0], [12, 1, 11], [4, 0, 2]]) {
    const s = board({ groups, each, over, as });
    for (const k of [kit, pencil]) { assert.deepEqual(k.checkScene(s), [], `${as} ${groups} ${each} ${over}`); for (const tall of [false, true]) assert.doesNotMatch(live(s, {}, tall, k), /NaN|undefined|Infinity/); }
    for (const tall of [false, true]) { const all = counters(live(s, {}, tall)); assert.equal(all.length, groups * each + over); apart(all, `${as} ${groups} ${each}`); }
  }
});

test('both numbers can be moved, to both ends and between, and what is there keeps its place', () => {
  for (const as of ['plates', 'rows', 'loose']) for (const tall of [false, true]) {
    const s = board({ groups: 'n', each: 'm', over: 'o', as, write: true }, {}, { values: { n: 2, m: 3, o: 0 }, dials: { n: dial({ from: 1, to: 6, grab: 'g.groups' }), m: dial({ to: 9, ...(as === 'rows' ? { grab: 'g.each' } : {}) }), o: dial({ to: 3 }) } }); assert.deepEqual(kit.checkScene(s), [], as);
    for (const [n, m, o] of [[1, 0, 0], [1, 9, 3], [6, 1, 0], [6, 9, 3], [4, 5, 1]]) { const svg = live(s, { n, m, o }, tall), all = counters(svg); assert.equal(all.length, n * m + o); apart(all, `${as} ${n} ${m}`); assert.match(svg, new RegExp(`Written: ${n} × ${m}${o ? ` \\+ ${o}` : ''} = ${n * m + o}\\.`)); }
    const d = kit.sceneFilm(s).dials(1, undefined, tall); for (let n = 1; n <= 6; n++) assert.equal(nearest(d[0], d[0].handle.where(n)), n); if (as === 'rows') for (let m = 0; m <= 9; m++) assert.equal(nearest(d[1], d[1].handle.where(m)), m);
    const first = (m: number) => counters(live(s, { n: 6, m }, tall)).find(c => c.id === 'group5.thing1')!; if (as === 'rows') assert.deepEqual(first(2), first(9));
  }
});

test('sharing out goes one by one, is fair all the time, and leaves over what is not', () => {
  for (const as of ['plates', 'rows', 'loose']) for (const [groups, things] of [[4, 13], [3, 12], [5, 3], [1, 7], [6, 0]]) {
    const s = board({ groups, things, shared: 's', as }, {}, { values: { s: 0 }, dials: { s: dial({ to: Math.max(1, things) }) } }), each = Math.floor(things / groups); if (things) assert.deepEqual(kit.checkScene(s), [], `${as} ${things} in ${groups}`); else { says(s, /shared out 1 things of 0/); continue; }
    const start = counters(live(s, { s: 0 })); assert.equal(start.length, things);
    for (let n = 0; n <= things; n++) for (const tall of [false, true]) { const all = counters(live(s, { s: n }, tall)); assert.equal(all.length, things); apart(all, `${as} ${n} of ${things} in ${groups}`); if (!tall) assert.equal(all.filter((c, i) => c.x !== start[i].x || c.y !== start[i].y).length, Math.min(n, each * groups), 'each moves once, when its turn comes'); }
    assert.equal(alt(s, kit, { s: things }), [`${{ plates: 'Plates', rows: 'Rows', loose: 'Groups' }[as]}: ${groups}.`, `${as === 'plates' ? 'On' : 'In'} each: ${each}.`, ...(things % groups ? [`Left over: ${things % groups}.`] : [])].join(' '));
  }
  const s = board({ groups: 4, things: 13, shared: 's' }, {}, { values: { s: 6 } }); assert.equal(alt(s), 'Plates: 4. Shared out: 6. Still together: 7. On the plates: 2, 2, 1, 1.');
  // The number of things and of plates can move too, and without shared all of it is done.
  const both = board({ groups: 'p', things: 't', write: true }, {}, { values: { p: 3, t: 10 }, dials: { p: dial({ from: 1, to: 6 }), t: dial({ to: 20 }) } }); for (const k of [kit, pencil]) assert.deepEqual(k.checkScene(both), []);
  for (const [p, t] of [[1, 20], [6, 20], [6, 5], [3, 0], [4, 13]]) for (const tall of [false, true]) { const svg = live(both, { p, t }, tall), all = counters(svg); assert.equal(all.length, t); apart(all, `${t} in ${p}`); assert.match(svg, new RegExp(`Written: ${t} = ${p} × ${Math.floor(t / p)}${t % p ? ` \\+ ${t % p}` : ''}\\.`)); assert.doesNotMatch(svg, /NaN/); }
  // On its way in a step there is always the same number of them.
  const steps = board({ groups: 4, things: 13, shared: 's' }, {}, { values: { s: 0 }, steps: [{ name: 'One' }, { name: 'Two', set: { s: 12 } }] }), film = kit.sceneFilm(steps); for (let t = 0; t <= film.end; t += .1) { const svg = film.frame(t, false, {}); if (t > film.beats[0].rest) assert.equal(counters(svg).length, 13); assert.doesNotMatch(svg, /NaN|Infinity/); }
});

test('some of them have colour, such as 3 of 8, and a picture without it is faint', () => {
  for (const as of ['plates', 'rows', 'loose']) { const s = board({ each: 8, taken: 't', as }, {}, { values: { t: 3 }, dials: { t: dial({ to: 8, grab: 'g.taken' }) } }); assert.deepEqual(kit.checkScene(s), []); for (let t = 0; t <= 8; t++) assert.deepEqual(counters(live(s, { t })).map(c => c.full), Array.from({ length: 8 }, (_, i) => +(i < t))); const d = kit.sceneFilm(s).dials(1)[0]; for (let t = 0; t <= 8; t++) assert.equal(nearest(d, d.handle.where(t)), t, as); }
  assert.equal(alt(board({ each: 8, taken: 3, as: 'rows' })), 'Things: 8. Coloured: 3.'); assert.equal(alt(board({ each: 8, taken: 3, as: 'rows' }, { tells: 'value' })), 'Things: 8. Coloured: 3. 3/8.');
  for (const k of [kit, pencil]) for (const part of ['apple', 'dog', 'person']) { const s = board({ each: 8, taken: 3, as: 'rows', of: part }); assert.deepEqual(k.checkScene(s), [], part); assert.equal((live(s, {}, false, k).match(/<g opacity="0?\.5"/g) ?? []).length, 5); }
  assert.equal(alt(board({ groups: 2, each: 3, of: 'apple' })), 'Plates: 2. Each one: Apple. On each: 3.');
});

test('it says itself in six languages, in each form, and how many in all only if it is asked to', () => {
  const seen = new Set<string>();
  for (const lang of LANGS) { const undo = speak(raw.style, lang), k: any = connect({ ...raw, films: {} }, {}); try {
    for (const as of ['plates', 'rows', 'loose']) for (const w of [{ groups: 3, each: 4, over: 1 }, { groups: 4, things: 13, shared: 6 }, { groups: 4, each: 5, taken: 3 }]) { const look = alt(board({ ...w, as }), k), value = alt(board({ ...w, as }, { tells: 'value' }), k); assert.doesNotMatch(look, /[{}]|undefined|NaN/); assert.ok(!seen.has(look), look); seen.add(look); assert.ok(value.startsWith(look) && value.length > look.length, value); if (!('things' in w)) assert.doesNotMatch(look, /\b(13|20)\b/); }
  } finally { undo(); } }
  const quiet = board({ groups: 3, each: 'm' }, { tells: 'value' }, { values: { m: 4 }, dials: { m: dial({ quiet: true }) } }); assert.equal(alt(quiet), 'Plates: 3.'); assert.deepEqual(kit.checkScene(quiet), []); says(board({ groups: 3, each: 'm', write: true }, {}, { values: { m: 4 }, dials: { m: dial({ quiet: true }) } }), /keeps quiet/);
});

test('what makes no sense is refused, and it says what to change', () => {
  for (const [w, pattern] of [[{ groups: 3 }, /needs each/], [{ groups: 3, each: 4, things: 12 }, /worked out/], [{ things: 12 }, /in how many groups/], [{ groups: 0, each: 1 }, /number of groups of g is 0.*from 1 to 12/], [{ groups: 2, each: 21 }, /from 0 to 20/], [{ groups: 12, each: 12 }, /144 things.*100/], [{ groups: 2, each: 1.5 }, /whole number/], [{ groups: 2, things: 5, shared: 6 }, /6 things of 5/], [{ groups: 2, things: 60 }, /30 things in each/], [{ groups: 2, each: 3, taken: 7 }, /colour to 7 things of 6/], [{ groups: 2, each: 3, shared: 1 }, /goes with things/], [{ groups: 2, each: 3, of: 'aple' }, /^g is made of aple, and there is no part called that in this style or its kits$/]] as [object, RegExp][]) says(board(w), pattern);
});

test('what is written goes under the middle of what is there now, and few groups are in the middle', () => {
  const at = (svg: string) => { const all = [...svg.matchAll(/<text x="([\d.]+)" y="([\d.]+)"[^>]*>([^<]*)</g)].filter(m => /^[\d×+=]+$/.test(m[3])).map(m => ({ x: +m[1], y: +m[2], n: m[3].length })); return { x: (all[0].x + all.at(-1)!.x + all.at(-1)!.n * 14) / 2, y: Math.min(...all.map(a => a.y)) }; };
  for (const as of ['plates', 'rows', 'loose']) for (const tall of [false, true]) {
    const s = board({ groups: 'n', each: 'm', as, write: true }, {}, { values: { n: 2, m: 3 }, dials: { n: dial({ from: 1, to: 6 }), m: dial({ to: 9 }) } });
    for (const n of [3, 6]) for (const m of [5, 9]) { const svg = live(s, { n, m }, tall), all = counters(svg), xs = all.map(c => c.x), low = Math.max(...all.map(c => c.y + c.r)), sum = at(svg); assert.ok(Math.abs(sum.x - (Math.min(...xs) + Math.max(...xs)) / 2) < (as === 'loose' ? 40 : 14), `${as} ${tall} ${n} ${m}: ${sum.x}`); assert.ok(sum.y - 34 > low - 14 && sum.y < low + (as === 'rows' ? 90 : 190), `${as} ${tall} ${n} ${m}: ${sum.y} under ${low}`); }
  }
  // Five on two rows: the last two are in the middle.
  const five = counters(live(board({ groups: 5, each: 1 }))), low = Math.max(...five.map(c => c.y)), middle = (l: typeof five) => l.reduce((a, c) => a + c.x, 0) / l.length; assert.ok(Math.abs(middle(five.filter(c => c.y === low)) - middle(five.filter(c => c.y !== low))) < 1);
});

test('they can be given out by themselves, and stop on whole ones', () => {
  const run = (more: object = {}) => ({ s: { from: 0, to: 13, seconds: 14, wait: 1, jump: true, ...more } }), b = (rest: object) => board({ groups: 4, things: 13, shared: 's' }, {}, { values: { s: 0 }, ...rest });
  assert.deepEqual(kit.checkScene(b({ runs: run({ step: 1 }) })), []); assert.deepEqual(kit.checkScene(b({ runs: run(), dials: { s: dial({ to: 13 }) } })), []); assert.deepEqual(pencil.checkScene(b({ runs: run({ step: 1 }) })), []);
  says(b({ runs: run() }), /shared.*with s at .*It takes a whole number/); says(b({ runs: run({ step: 1, to: 14 }) }), /with s at 14/);
  // The slider can take away what the movement would give out.
  says(board({ groups: 4, things: 'n', shared: 's' }, {}, { values: { s: 0, n: 13 }, runs: run({ step: 1 }), dials: { n: dial({ from: 10, to: 13 }) } }), /with n at 10 and s at 1[123]/);
  const { alt: _, ...f } = kit.sceneFilm(b({ runs: run({ step: 1 }) })); assert.deepEqual(f.runs(2, { ran: 5 }).map((r: any) => r.stop), [5]);
});

test('the sum is written once all are shared out, unless the author wants it from the start', () => {
  const b = (write: unknown, things = 13): any => board({ groups: 4, things, shared: 's', write }, {}, { values: { s: 0 }, runs: { s: { from: 0, to: things, seconds: 14, jump: true, step: 1 } }, dials: { s: dial({ to: things }) } });
  for (const k of [kit, pencil]) for (const things of [12, 13]) {
    const s = b(true, things); assert.deepEqual(k.checkScene(s), []); const has = (svg: string) => svg.replace(/ (?:aria-label|data-[a-z-]*)="[^"]*"|<(?:title|desc)>[^<]*/g, '').includes('×');
    for (const at of [0, 5, 11]) { assert.equal(has(live(s, { s: at }, false, k)), false, `${at}`); assert.doesNotMatch(alt(s, k, { s: at }), /Written/); } for (const at of [12, things]) { assert.equal(has(live(s, { s: at }, false, k)), true, `${at}`); assert.match(alt(s, k, { s: at }), /Written: 1[23] = 4 × 3/); }
    assert.equal(has(live(b('always', things), { s: 0 }, false, k)), true); assert.match(alt(b('always', things), k, { s: 0 }), /Written/);
  }
  assert.match(live(board({ groups: 4, things: 12, write: true })), /data-id="g\.value\.|Written/);
});

const heard = (s: any, step: number) => { const f = kit.sceneFilm(s); return f.frame(f.beats[step].rest, false).match(/aria-label="([^"]*)"/)![1]; };

test('the same things are counted by rows and by columns, and each has its colour behind it', () => {
  const s = board({ groups: 3, each: 5, as: 'rows', bands: 'both' }, {}, { steps: [{ name: 'One', hide: ['g.row', 'g.column'] }, { name: 'Two', show: ['g.row'] }, { name: 'Three', hide: ['g.row'], show: ['g.column'] }] }), areas = (step: number) => { const f = kit.sceneFilm(s); return (f.frame(f.beats[step].rest, false).match(/<path d="M[^"]+Z" fill="var/g) ?? []).length; };
  assert.deepEqual([0, 1, 2].map(areas), [0, 3, 5]); for (const k of [kit, pencil]) assert.deepEqual(k.checkScene(s), []);
  // A row or a column more brings its band.
  const live = board({ groups: 'n', each: 'm', as: 'rows', bands: 'rows' }, {}, { values: { n: 2, m: 3 }, dials: { n: dial({ from: 1, to: 6 }), m: dial({ from: 1, to: 9 }) } }); assert.deepEqual(kit.checkScene(live), []);
  says(board({ groups: 3, each: 5, bands: 'rows' }), /bands, which are for/);
});

test('without their plates they are groups, and a step brings the plates', () => {
  const s = board({ groups: 3, each: 4, over: 2 }, {}, { steps: [{ name: 'One', hide: ['g.plate'] }, { name: 'Two', show: ['g.plate'] }] });
  assert.match(heard(s, 0), /^Groups: 3\. In each: 4\. Left over: 2\.$/); assert.match(heard(s, 1), /^Plates: 3\. On each: 4\./); assert.equal(counters(kit.sceneFilm(s).frame(kit.sceneFilm(s).beats[0].rest, false, {})).length, 14); assert.deepEqual(kit.checkScene(s), []);
});

test('what is added is written too, with as many terms as there are groups', () => {
  const s = board({ groups: 'n', each: 4, over: 2, write: 'added' }, {}, { values: { n: 3 }, dials: { n: dial({ from: 1, to: 12 }) }, steps: [{ name: 'One', hide: ['g.value'] }, { name: 'Two', show: ['g.value'] }] });
  assert.match(heard(s, 0), /Written: 4 \+ 4 \+ 4 \+ 2 = 14\.$/); assert.match(heard(s, 1), /4 \+ 4 \+ 4 \+ 2 = 14\. Written: 3 × 4 \+ 2 = 14\.$/); assert.match(alt(s, kit, { n: 2 }), /Written: 4 \+ 4 \+ 2 = 10/); assert.doesNotMatch(alt(s, kit, { n: 1 }), /Written: 4 \+ 2/);
  for (const k of [kit, pencil]) assert.deepEqual(k.checkScene(s), []); says(board({ groups: 3, things: 12, write: 'added' }), /things to share out/);
});

test('a value that is hushed is not told, and nothing else changes', () => {
  const plain = board({ groups: 4, each: 5, as: 'rows' }), quiet = board({ groups: 4, each: 5, as: 'rows' }, { hush: ['groups'] }), bare = (svg: string) => svg.replace(/aria-label="[^"]*"/, '');
  assert.equal(alt(quiet), 'In each: 5.'); assert.equal(bare(live(plain)), bare(live(quiet))); says(board({ groups: 4, each: 5 }, { hush: ['rows'] }), /hush.*rows.*There is groups, each, over/);
  assert.doesNotMatch(alt(board({ groups: 4, each: 5, write: true }, { hush: ['each'], tells: 'value' })), /5|20/);
});
