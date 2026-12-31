// What the engine does, whatever it looks like. Sketchbook draws the parts, and plain shapes draw the maths, so that they can be measured.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { root } from '../../../tools/lib.ts';
import { open as openKit } from '../../../tools/open.ts';
import { loadProject } from '../../../tools/project.ts';
import { kit as sketchbook } from '../../../packs/sketchbook/src/kit.js';
import { kit as clean } from '../../../packs/clean/src/kit.js';
import { connect } from '../src/index.ts';
import { drags, keyed, nearest as nearestValue } from '../src/dials.ts';
import { beside, nearest, offer, still } from '../src/slides.ts';
import { dotsOf } from '../src/over.ts';
import { night, round } from '../src/globe.ts';
import { type P3, behind, heightAt, look, patches, survey } from '../src/space.ts';

const board = { ...sketchbook.style.board, dot: ([x, y]: number[], role: string) => `<circle cx="${x}" cy="${y}" r="10" fill="var(--${role})"/>`, bar: (x: number, y: number, w: number, h: number, role: string) => `<rect x="${x}" y="${y}" width="${w}" height="${Math.round(h * 10) / 10}" fill="var(--${role})"/>`, area: (top: number[][], bottom: number[][], role: string) => `<path d="M${[...top, ...[...bottom].reverse()].map(p => p.join(' ')).join('L')}Z" fill="var(--${role})" opacity="0.4"/>` };
const raw: any = { ...sketchbook, style: { ...sketchbook.style, board }, films: {} }, kit: any = connect({ ...raw, films: {} }, (await loadProject(`${root}/projects/little-science`)).scenes);

const small = (extra: object) => ({
  id: 'test', alt: 'A test', nodes: [{ id: 'a', kind: 'sun', at: [0, 0] }, { id: 'b', kind: 'sea', at: [1, 0] }], edges: [{ from: 'a', to: 'b', kind: 'warms' }],
  tall: { at: { a: [0, 0], b: [0, 1] } }, ...extra,
});

test('the checker catches mistakes in a scene', () => {
  assert.deepEqual(kit.checkScene(small({})), []);
  const says = (extra: object, pattern: RegExp) => assert.match(kit.checkScene(small(extra)).join('\n'), pattern);
  says({ edges: [{ from: 'a', to: 'x', kind: 'warms' }] }, /points at x, which is not a part/);
  says({ nodes: [{ id: 'a', kind: 'robot', at: [0, 0] }, { id: 'b', kind: 'sea', at: [1, 0] }] }, /unknown kind robot/);
  says({ steps: [{ show: ['nope'] }] }, /mentions nope/);
  says({ alt: '' }, /no alt text/);
  says({ steps: [{ name: 'One' }, { name: 'One' }] }, /two steps are called One/);
  says({ nodes: [{ id: 'a', kind: 'sun', at: [0, 0] }, { id: 'b', kind: 'sea', at: [0.2, 0] }] }, /a and b overlap/);
  says({ edges: [{ from: 'a', to: 'b', kind: 'warms', label: 'a label far too long to fit between two parts' }] }, /covers|sits on|leaves/);
});

test('a box goes around another box, with room for both names', () => {
  const K = Object.keys(kit.parts)[0], node = (id: string, at: number[]) => ({ id, kind: K, at, label: id }), make = (groups: object[], out = [3.4, 0]) => ({ id: 'test', alt: 'A test', legend: false, nodes: [node('a', [0, 0]), node('b', [1, 0]), node('c', [2.2, 0]), node('d', out)], groups, tall: { at: { a: [0, 0], b: [1, 0], c: [0, 1.6], d: [0, 3.2] } } });
  const inner = { id: 'in', label: 'Inside', around: ['a', 'b'] }, box = (s: string) => [...s.matchAll(/data-id="(in|out)"[^>]*><path d="([^"]+)"/g)].map(m => [m[1], m[2].match(/-?[\d.]+/g)!.map(Number)] as const);
  // Naming the group and naming its parts say the same, in any order.
  for (const groups of [[inner, { id: 'out', label: 'Outside', around: ['in', 'c'] }], [{ id: 'out', label: 'Outside', around: ['a', 'b', 'c'] }, inner]]) for (const tall of [false, true]) {
    const s = make(groups), all = box(kit.sceneFrame(s, 99, { tall, viewer: {} })); assert.deepEqual(kit.checkScene(s), []);
    assert.deepEqual(all.map(b => b[0]), ['out', 'in'], 'the outer one goes first, or it covers the other');
    const [o, i] = all.map(b => b[1]); assert.ok(o[0] < i[0] && o[1] < i[1] && o[4] > i[4] && o[5] > i[5], 'their edges are apart');
  }
  const later = { ...make([inner, { id: 'out', label: 'Outside', around: ['in', 'c'] }]), steps: [{ show: ['c'] }, { show: ['a', 'b', 'in'] }] }, film = kit.sceneFilm(later), outer = (t: number) => box(film.frame(t, false, {})).find(b => b[0] === 'out')![1];
  assert.deepEqual(outer(film.beats[0].rest), outer(film.beats[1].rest), 'the outer box waits for the inner one');
  const says = (s: object, pattern: RegExp) => assert.match(kit.checkScene(s).join('\n'), pattern);
  says(make([{ id: 'x', label: 'X', around: ['y'] }, { id: 'y', label: 'Y', around: ['x'] }]), /x is inside itself/);
  says(make([{ id: 'x', label: 'X', around: ['a', 'c'] }]), /b stands inside x, but is not part of it/);
  says(make([{ id: 'x', label: 'X', around: ['a', 'c'] }, { id: 'y', label: 'Y', around: ['b', 'd'] }]), /x and y overlap/);
});
test('a part can move, and turn into another', () => {
  const s = small({ steps: [{}, { move: { b: [2, 0] }, become: { a: 'cloud' } }] }), film = kit.sceneFilm(s);
  const [first, last] = film.beats.map((b: { rest: number }) => film.frame(b.rest, false));
  assert.notEqual(first, last);
  assert.match(first, />Sun</);
  assert.match(last, />Cloud</);
});

const MOTIONS = ['fade', 'slide', 'grow', 'draw'];
test('every style has four motions, which differ on the way and end in the same picture', () => {
  for (const [name, style] of Object.entries({ clean: clean.style, sketchbook: sketchbook.style }) as [string, any][]) for (const [id, view] of Object.entries(style.views) as [string, any][]) for (const kind of Object.keys(style.parts)) for (const face of [0, 1]) {
    const part = (here: number, motion?: string, rise = 1) => view.part({ x: 0, y: 0, s: 1 }, [100, 100], kind, { here, rise, face, motion }), who = `${name} ${id} ${kind}`;
    for (const m of MOTIONS) { assert.equal(part(1, m), part(1), `${who}: ${m} ends in another picture`); assert.equal(part(.5, m, 1), part(1, m, .5), `${who}: changing into it looks like arriving`); }
    assert.equal(new Set(MOTIONS.map(m => part(.5, m))).size, 4, `${who}: two motions look the same`);
  }
  // A part that looks the other way still comes from the left.
  const x = (style: any, face: number) => { let at = 0, flip = 1; for (const [, what, n] of style.views[Object.keys(style.views)[0]].part({ x: 0, y: 0, s: 1 }, [0, 0], Object.keys(style.parts)[0], { here: .5, rise: 1, face, motion: 'slide' }).split('<path')[0].matchAll(/(translate|scale)\((-?[\d.]+)/g)) if (what === 'translate') at += flip * +n; else flip *= Math.sign(+n); return at; };
  for (const style of [clean.style, sketchbook.style]) { assert.ok(x(style, 0) < -20); assert.equal(x(style, 1), x(style, 0)); }
});

test('a step says how what it shows, hides and changes does so, and only that step', () => {
  const steps = (motion?: string) => [{ show: ['a'] }, { show: ['b'], motion }, { become: { a: 'cloud' }, motion }, { hide: ['b'], motion }, { show: ['b'] }];
  const film = (motion?: string) => kit.sceneFilm(small({ steps: steps(motion) })), plain = film(), beats = plain.beats as { from: number; rest: number }[];
  for (const motion of MOTIONS) {
    const f = film(motion), at = f.beats as { from: number; rest: number }[];
    beats.forEach((b, i) => assert.equal(f.frame(at[i].rest, false), plain.frame(b.rest, false), `${motion}: step ${i + 1} ends in another picture`));
    beats.forEach((b, i) => { const differs = [.4, .6, .8].some(t => f.frame(at[i].from + t, false) !== plain.frame(b.from + t, false)), asked = motion !== 'draw' && i > 0 && i < 4; if (motion !== 'draw') assert.equal(differs, asked, `${motion}: step ${i + 1}`); });
  }
  // An arrow is drawn along its way, unless it is asked to fade.
  const half = (motion?: string) => { const f = kit.sceneFilm(small({ steps: [{ show: ['a->b'], motion }] })), t = f.beats[0].from + .3 + kit.motion.grow / 2; return f.frame(t, false, {}).match(/data-id="a->b"[^>]*><path d="([^"]+)"/)![1].length; };
  assert.equal(half('draw'), half()); assert.equal(half('grow'), half()); assert.ok(half('fade') > 1.5 * half()); assert.equal(half('slide'), half('fade'));
});

test('choosing a part explains it, dims the rest, and leaves the picture alone otherwise', () => {
  const film = kit.sceneFilm(small({ steps: [{ name: 'One' }, { name: 'Two', become: { a: 'cloud' } }] })), [one, two] = film.beats.map((b: { rest: number }) => b.rest);
  assert.deepEqual(film.thing('a', one), { id: 'a', what: 'part', name: 'Sun', about: kit.parts.sun[2] });
  assert.equal(film.thing('a', two).name, 'Cloud');
  assert.equal(film.thing('a->b', one).about, 'Sun → Sea');
  assert.equal(film.thing('nope', one), undefined);
  assert.equal(film.frame(one, false, { chosen: 'nope' }), film.frame(one, false, {}));
  assert.match(film.frame(one, false, { chosen: 'a' }), /opacity="0.28"/);
});

const sums = (extra: object = {}, step: object = {}) => ({
  id: 'test', alt: 'A test', values: { n: 2 }, steps: [{ name: 'One' }, { name: 'Two', set: { n: 8 }, ...step }],
  items: [{ id: 'axes', kind: 'axes', name: 'Axes', about: 'Both', at: [100, 200], size: [500, 400], x: [0, 10], y: [0, 10] }, { id: 'dot', kind: 'dot', on: 'axes', role: 'heat', name: 'Dot', about: 'Here', at: ['n', 'n'], ...extra }],
  tall: { axes: { at: [100, 200] } },
});

test('a value moves what is tied to it, there and at every moment between', () => {
  const film = kit.sceneFilm(sums()), x = (t: number) => Number(film.frame(t, false).match(/<circle cx="([\d.]+)"/)![1]), [one, two] = film.beats.map((b: { rest: number }) => b.rest);
  assert.equal(x(one), 200); assert.equal(x(two), 500);
  const between = [0, .4, .8, 1.2, 1.6, 2].map(d => x(film.beats[1].from + d));
  assert.deepEqual([...between].sort((a, b) => a - b), between); assert.ok(between[2] > 200 && between[2] < 500);
});

test('the checker catches mistakes on a board', () => {
  assert.deepEqual(kit.checkScene(sums()), []);
  const says = (scene: object, pattern: RegExp) => assert.match(kit.checkScene(scene).join('\n'), pattern);
  says(sums({ at: ['m', 1] }), /dot uses m, which has no value/);
  says(sums({ at: ['n +', 1] }), /can't read the sum/);
  says(sums({ at: ['f(n)', 1] }), /uses f\(\), which is not defined/);
  says({ ...sums(), functions: { 'f(x)': 'f(x) + 1' } }, /uses f\(\), which is not defined/);
  says({ ...sums(), functions: { 'sin(x)': 'x' } }, /name that is taken/);
  says({ ...sums(), functions: { f: 'x' } }, /not a function/);
  says(sums({ label: '↯' }), /not measured the letter ↯/);
  says(sums({ on: 'nowhere' }), /not a set of axes/);
  says(sums({ role: 'purple' }), /unknown role purple/);
  says(sums({ about: '' }), /needs a name and an about/);
  says(sums({}, { set: { m: 1 } }), /sets m, which has no value/);
  says(sums({}, { write: { dot: 'x' } }), /not an equation/);
  says(sums({ kind: 'vector', at: undefined, to: ['n * 2', 1] }), /leaves its axes/);
  says({ ...sums(), tall: {} }, /no place in the tall version/);
  says(sums({ label: 'x', nudge: [-19, 14] }), /covers the dot|sits on/);
});

test('an area can be dark, for a shadow, in every style', () => {
  for (const [name, style] of [['clean', clean], ['sketchbook', sketchbook]] as [string, any][]) { const make = (dark?: boolean) => style.style.board.area([[0, 0], [100, 0], [200, 0]], [[0, 90], [100, 90], [200, 90]], 'main', dark); assert.notEqual(make(true), make(), name); assert.equal(make(false), make(), name); assert.doesNotMatch(make(true), /stroke="var|fill="var/, `${name}: a colour of the theme may be a light one`); }
});

test('axes can have fine lines behind what is on them, and a line can be one dark, narrow line', () => {
  const plain = connect({ ...raw, style: { ...sketchbook.style, board: { ...board, rule: (l: number[][]) => `<i class="rule" y="${Math.round(l[0][1])}"/>`, curve: (_: number[][], role: string, thick?: boolean, thin?: boolean) => `<i class="${thin ? 'thin' : thick ? 'thick' : role}"/>` } }, films: {} } as any, {}) as any;
  const drawn = (rules: number[] | undefined, line: object) => { const s: any = sums({ at: [1, 1] }); s.items[0].rules = rules; s.items.push({ id: 'side', kind: 'line', on: 'axes', role: 'heat', name: 'Side', about: 'A side', from: [0, 2], to: [6, 2], ...line }); assert.deepEqual(plain.checkScene(s), []); const f = plain.sceneFilm(s); return f.frame(f.beats[0].rest, false) as string; };
  const art = drawn([0, 5], { thin: true }), at = [...art.matchAll(/class="rule" y="(\d+)"/g)].map(m => +m[1]);
  assert.deepEqual(at, [600, 400, 200], 'one at 0, 5 and 10'); assert(art.lastIndexOf('class="rule"') < art.indexOf('<circle'), 'they are behind');
  assert.match(art, /class="thin"/); assert.doesNotMatch(drawn(undefined, {}), /rule|thin/);
  const says = (more: object, pattern: RegExp) => { const s: any = sums(); Object.assign(s.items[0], more); assert.match(kit.checkScene(s).join('\n'), pattern); };
  says({ rules: [0, .1] }, /too many fine lines up its y axis/);
  for (const [name, { style }] of Object.entries({ clean, sketchbook }) as [string, any][]) assert.doesNotMatch(style.board.curve([[0, 0], [9, 9]], 'heat', false, true), /heat/, `${name}: a narrow line has no colour`);
});

const talk = (slide: object, more: object = {}) => ({ id: 'test', title: 'A test', slides: [slide], ...more });

test('the checker catches mistakes in a deck', () => {
  const says = (slide: object, pattern: RegExp) => assert.match(kit.checkDeck(talk(slide)).join('\n'), pattern);
  assert.deepEqual(kit.checkDeck(talk({ layout: 'title', title: 'Short', part: 'sun', notes: 'Hello' })), []);
  says({ scene: 'nowhere' }, /no scene called nowhere/);
  says({ scene: 'numbers/bath', from: 3, to: 9 }, /steps 1 to 4, not 3 to 9/);
  says({ scene: 'numbers/bath', from: 2, notes: ['a', 'b', 'c', 'd'] }, /3 stops and 4 notes/);
  says({ layout: 'poster', title: 'x' }, /no layout called poster/);
  says({ layout: 'title', title: 'x', part: 'unicorn' }, /no part called unicorn/);
  says({ layout: 'points', title: 'x' }, /points go with/);
  says({ layout: 'section', title: 'Far too many words for one slide '.repeat(5) }, /the title in the wide version is too long/);
  says({ layout: 'points', title: 'x', points: Array(9).fill('One more thing') }, /point 9 in the tall version is too long/);
  says({ layout: 'title', title: 'Donaudampfschifffahrtsgesellschaftskapitän' }, /is too long for the title/);
});

test('every style brings in what is not a part in the same four motions, and ends with it as it is', () => {
  const box = { x: 100, y: 200, w: 300, h: 80 }, art = '<path d="M100 200L400 280"/>';
  for (const [name, { style }] of Object.entries({ clean, sketchbook }) as [string, any][]) {
    for (const m of MOTIONS) { assert.equal(style.arrive(art, box, 1, m), art, `${name}: ${m} leaves something behind`); assert.ok(!/NaN|undefined/.test(style.arrive(art, box, .01, m))); }
    assert.equal(new Set(MOTIONS.map(m => style.arrive(art, box, .5, m))).size, 4, `${name}: two motions look the same`);
  }
});

test('what the first step hides is never seen, on a board and in a diagram', () => {
  for (const [what, s, id] of [['board', sums(), 'axes'], ['diagram', small(), 'b']] as [string, any, string][]) {
    const film = (first: object) => kit.sceneFilm({ ...s, steps: [first] }), f = film({ hide: [id] }), last = f.frame(f.beats[0].rest, false);
    for (let t = 0; t < f.end; t += .05) assert.equal(f.frame(t, false), last, `${what}: ${id} is seen at ${t}`);
    assert.notEqual(film({}).frame(0, false), last, `${what}: it is there when no step hides it`);
  }
});

test('a step of a board says how its things come and go, and the picture it ends in is the same', async () => {
  const it = (id: string, kind: string, on: string, more: object) => ({ id, kind, on, role: 'heat', name: id, about: id, ...more });
  const every = { id: 'every', alt: 'One of each', values: { n: 2 }, tall: { flat: { at: [100, 200] }, deep: { at: [100, 600], size: [400, 300] }, sum: { at: [300, 560] } }, items: [
    { id: 'flat', kind: 'axes', name: 'Axes', about: 'Both', at: [100, 250], size: [450, 350], x: [0, 10], y: [0, 10], ticks: [5, 5] }, { id: 'deep', kind: 'space', name: 'Space', about: 'Deep', at: [700, 250], size: [450, 350], x: [-2, 2], y: [-2, 2], z: [0, 2], labels: ['x', 'y', 'z'] },
    { id: 'net', kind: 'grid', on: 'flat', name: 'Grid', about: 'Lines' }, it('under', 'area', 'flat', { y: 'x', label: 'A' }), it('bars', 'bars', 'flat', { names: ['a', 'b'], y: 'i', digits: 0 }), it('curve', 'curve', 'flat', { y: 'x', label: 'f' }), it('line', 'line', 'flat', { from: [0, 1], to: [5, 1] }), it('way', 'path', 'flat', { at: ['5 + cos(t)', '5 + sin(t)'], to: 6 }), it('arc', 'arc', 'flat', { from: 0, to: 1, radius: 3 }), it('arrow', 'vector', 'flat', { to: [4, 7], label: 'v' }), it('dot', 'dot', 'flat', { at: ['n', 8] }),
    it('hill', 'surface', 'deep', { z: '2 * exp(-x^2 - y^2)' }), it('ball', 'dot', 'deep', { at: [0, 1.5, .2] }), it('wire', 'line', 'deep', { from: [-2, 1, .1], to: [2, 1, .1] }), it('pole', 'vector', 'deep', { to: [0, 0, 2] }), it('walk', 'path', 'deep', { at: ['cos(t)', 'sin(t)', .5], to: 6 }), { id: 'sum', kind: 'equation', name: 'Sum', about: 'Sum', at: [640, 220], is: 'n' }] } as any;
  const ids = every.items.map((i: any) => i.id); every.steps = [{ show: ids.slice(0, 2) }, { show: ids.slice(2) }, { hide: ids.slice(2) }];
  const boards = Object.entries({ every, ...(await loadProject(`${root}/projects/little-science`)).scenes }).filter(([, s]: any) => s.items) as [string, any][], kinds = new Set<string>();
  for (const [id, s] of boards) { s.items.forEach((i: any) => kinds.add(i.kind)); const plain = kit.sceneFilm(s); for (const motion of MOTIONS) {
    const own = { ...s, steps: s.steps.map((q: object) => ({ ...q, motion })) }, f = kit.sceneFilm(own);
    assert.deepEqual(kit.checkScene(own), kit.checkScene(s)); for (const tall of [false, true]) f.beats.forEach((b: any, i: number) => assert.equal(f.frame(b.rest, tall), plain.frame(plain.beats[i].rest, tall), `${id}, ${motion}: step ${i + 1} ends in another picture`));
    for (let t = 0; t < f.end; t += .13) assert.doesNotMatch(f.frame(t, false), /NaN|undefined/);
  } }
  assert.equal(kinds.size, 13, [...kinds].join());
  // Only the step that asks, and only what it shows or hides.
  const made = (motion?: string, kind: object = {}) => { const b: any = sums(kind); return kit.sceneFilm({ ...b, steps: [{ show: ['axes'] }, { show: ['dot'], motion }, { hide: ['dot'], motion }, { show: ['dot'] }] }); }, plain = made();
  for (const motion of MOTIONS) { const f = made(motion), differs = (n: number) => [.35, .5, .65].some(t => f.frame(f.beats[n].from + t, false) !== plain.frame(plain.beats[n].from + t, false)); assert.deepEqual([0, 1, 2, 3].map(differs), [false, motion !== 'fade', motion !== 'fade', false], motion); }
  // What has a way of its own is drawn or grows along it, unless it is asked to fade or slide: then it comes whole.
  const half = (motion?: string) => { const f = made(motion, { kind: 'curve', at: undefined, y: 'x' }), d = f.frame(f.beats[1].from + .45, false).match(/<path d="M[^"]+"/g)!; return d.join('').length; };
  assert.equal(half('draw'), half()); assert.equal(half('grow'), half()); assert.ok(half('fade') > half() * 1.2);
});

test('a slide says how what arrives does so, or its words if nothing does', () => {
  const film = (slide: object) => connect({ ...clean, films: {} } as any, {}, {}, { test: talk(slide) } as any).show('test').slides[0].film, mid = (f: any, n: number) => f.frame(f.beats[n].from + .2, false);
  const slides: Record<string, object> = { points: { layout: 'points', title: 'Two', points: ['First', 'Second'] }, compare: { layout: 'compare', title: 'Two', sides: [{ name: 'One', text: 'It' }, { name: 'Other', text: 'That' }] }, code: { layout: 'code', title: 'Code', code: 'a\nb', marks: [{ lines: 1, say: 'Here' }, { lines: 2, say: 'There' }] }, title: { layout: 'title', title: 'Hello', text: 'You' } };
  for (const [id, slide] of Object.entries(slides)) { const plain = film(slide); for (const motion of MOTIONS) {
    const f = film({ ...slide, motion }), last = f.beats.length - 1; for (const tall of [false, true]) f.beats.forEach(b => assert.equal(f.frame(b.rest, tall), plain.frame(b.rest, tall), `${id}, ${motion}`));
    assert.equal(mid(f, last) !== mid(plain, last), motion !== 'fade' || id === 'title', `${id}, ${motion}: on the way`);
    if (id === 'code') for (let t = 0; t <= f.end; t += .02) assert.ok(!(/>Here</.test(f.frame(t, false)) && />There</.test(f.frame(t, false))), `both notes at ${t}`);
  } }
  assert.match(mid(film({ ...slides.points, motion: 'slide' }), 1), />Two</); // the title of a slide with points was there all the time
  // A style that doesn't know them goes on as it was.
  const older: any = { ...clean, style: { ...clean.style, arrive: undefined }, films: {} }, old = (slide: object) => connect(older, {}, {}, { test: talk(slide) } as any).show('test').slides[0].film;
  assert.equal(mid(old({ ...slides.points, motion: 'grow' }), 1), mid(old(slides.points), 1));
});

test('a slide can play part of a scene, and points arrive one by one', () => {
  const small = connect({ ...kit, films: { ...kit.films } }, {}, {}, { test: talk({ scene: 'numbers/bath', from: 2, to: 3 }, { slides: [{ scene: 'numbers/bath', from: 2, to: 3 }, { layout: 'points', title: 'Two', points: ['First', 'Second'] }] }) });
  const { slides } = small.show('test'); assert.deepEqual(slides.map((s: any) => s.stops), [[1, 2], [0, 1]]);
  const film = slides[1].film; assert.doesNotMatch(film.frame(film.beats[0].rest, false), />Second</); assert.match(film.frame(film.beats[1].rest, false), />Second</);
  let place: any = { slide: 0, stop: 0 }; const seen = []; while (place) { seen.push(`${place.slide}.${place.stop}`); place = beside(small.show('test'), place, 1); }
  assert.deepEqual(seen, ['0.0', '0.1', '1.0', '1.1']); assert.deepEqual(beside(small.show('test'), { slide: 1, stop: 0 }, -1), { slide: 0, stop: 1 });
  assert.deepEqual(nearest(small.show('test'), { slide: 99, stop: NaN }), { slide: 1, stop: 0 });
});

test('code keeps its shape, and its lines are talked about one mark at a time', () => {
  const slide = { layout: 'code', title: 'Code', code: `
      if (a < b) {
          go();
      }
    `, marks: [{ lines: 2, say: 'Here' }, { lines: [1, 3], say: 'All' }] };
  assert.deepEqual(kit.checkDeck(talk(slide)), []);
  const { film, stops } = connect({ ...kit, films: {} }, {}, {}, { test: talk(slide) }).show('test').slides[0], at = (n: number) => film.frame(film.beats[n].rest, false);
  assert.deepEqual(stops, [0, 1, 2]); assert.match(at(0), />if \(a &lt; b\) \{</); assert.match(at(0), />    go\(\);</);
  assert.doesNotMatch(at(0), />Here</); assert.match(at(1), />Here</); assert.doesNotMatch(at(2), />Here</); assert.match(at(2), />All</);
  for (let t = 0; t <= film.end; t += .02) { const f = film.frame(t, false); assert.ok(!(/>Here</.test(f) && />All</.test(f)), `both notes at ${t}`); }
  const says = (more: object, pattern: RegExp) => assert.match(kit.checkDeck(talk({ ...slide, ...more })).join('\n'), pattern);
  says({ marks: [{ lines: 4, say: 'x' }] }, /lines 1 to 3, not 4 to 4/);
  says({ code: 'x'.repeat(60) , marks: [] }, /too long for the code in the tall/);
  says({ code: 'x\n'.repeat(20), marks: [] }, /the code in the wide version is too long/);
  says({ layout: 'compare', sides: [{ name: 'a', text: 'b' }] }, /1 options, not 2/);
  says({ layout: 'compare', sides: [{ name: 'a', text: 'b', parts: ['unicorn'] }, { name: 'a', text: 'b' }] }, /no part called unicorn/);
});

test('bars are as tall as their numbers, and an area covers what is under its curve', () => {
  const { items, tall } = sums(), axes = items[0], make = (item: object, more: object = {}) => ({ id: 'test', alt: 'A test', values: { n: 2 }, steps: [{ name: 'One' }], items: [axes, { on: 'axes', role: 'heat', name: 'It', about: 'It', id: 'it', ...item }], tall, ...more });
  const last = (scene: object) => { const film = kit.sceneFilm(scene); return film.frame(film.end, false); };
  const bars = make({ kind: 'bars', names: ['a', 'b', 'c'], y: 'pick(i, 1, n, 8)', digits: 0 });
  assert.deepEqual(kit.checkScene(bars), []);
  assert.deepEqual([...last(bars).matchAll(/height="([\d.]+)" fill="var\(--heat\)"/g)].map(m => +m[1]), [40, 80, 320]);
  assert.match(kit.checkScene(make({ kind: 'bars', names: ['a'], y: '12' })).join(), /the end of the bar a leaves its axes/);
  assert.match(kit.checkScene(make({ kind: 'bars', names: ['a'], y: 'x' })).join(), /it uses x, which has no value/);
  const area = make({ kind: 'area', y: 'x', to: 6, label: { value: 'area(x, 0, 6, x)' } });
  assert.deepEqual(kit.checkScene(area), []); assert.match(last(area), />18</);
  const d = last(area).match(/<path d="M([^"Z]+)Z" fill="var\(--heat\)" opacity/)![1].split('L').map(p => p.split(' ').map(Number)); let twice = 0; d.forEach((p, i) => { const q = d[(i + 1) % d.length]; twice += p[0] * q[1] - q[0] * p[1]; });
  assert.ok(Math.abs(Math.abs(twice) / 2 / (50 * 40) - 18) < .01, 'the drawn area is the real one');
  assert.doesNotMatch(last(make({ kind: 'area', y: 'x', from: 'n', to: 'n' })), /NaN/);
});

test('a viewer can move a value, as far as its slider goes, and the scene stays as it was', () => {
  const dial = { name: 'N', with: 'dot', from: 1, to: 9, step: .5, digits: 1, say: ['Your turn.'] }, scene = (more: object = {}, rest: object = {}) => ({ ...sums(), steps: [{ name: 'One', say: ['It is two.'] }, { name: 'Two', set: { n: 8 } }], dials: { n: { ...dial, ...more } }, ...rest });
  const film = kit.sceneFilm(scene()), [one, two] = film.beats.map((b: { rest: number }) => b.rest), x = (t: number, n?: number) => Number(film.frame(t, false, n === undefined ? undefined : { values: { n } }).match(/<circle cx="([\d.]+)"/)![1]);
  assert.deepEqual([x(one, 5), x(two, 5), x(one, 99), x(one, -99)], [350, 350, 550, 150]);
  assert.equal(x(one), 200);
  assert.match(film.frame(one, false), />It is two\.</); assert.match(film.frame(one, false, { values: { n: 5 } }), />Your turn\.</); assert.doesNotMatch(film.frame(one, false, { values: { n: 5 } }), />It is two\.</);
  assert.equal(film.frame(one, false, { values: { other: 5 } }), film.frame(one, false, {}), 'only what is offered can move');
  assert.deepEqual(film.dials(two).map((d: any) => [d.value, d.at, d.text, d.on]), [['n', 8, '8.0', true]]);
  assert.equal(film.dials(one, { values: { n: 5 } })[0].text, '5.0');
  assert.equal(kit.sceneFilm(sums()).dials, undefined);
  const says = (s: object, pattern: RegExp) => assert.match(kit.checkScene(s).join('\n'), pattern);
  assert.deepEqual(kit.checkScene(scene()), []);
  says({ ...scene({ to: 12 }), items: sums({ kind: 'vector', at: undefined, to: ['n', 1] }).items }, /wide, step 1 with n at 12: the end of dot leaves its axes/);
  says(scene({ to: 5 }), /n is 8, which its slider can't reach/);
  says(scene({ from: 9 }), /nowhere to go/); says(scene({ say: [] }), /needs a caption/); says(scene({ with: 'x' }), /not an item/);
  says(scene({}, { dials: { m: dial } }), /m has no value/);
});

/** The hour hand moves with the minutes, and the handles are apart wherever the hands are. */
function rightClock(film: any, t: number, cx: number, cy: number) {
  const at = (h: number, m: number) => film.dials(t, { values: { h, m } }).map((d: any) => d.handle.at as [number, number]), angle = ([x, y]: [number, number]) => (Math.atan2(x - cx, cy - y) * 180 / Math.PI + 360) % 360, near = (a: number, b: number) => Math.abs((a - b + 540) % 360 - 180) < .01;
  for (const [h, m, hour, minute] of [[6, 30, 195, 180], [12, 0, 0, 0], [3, 15, 97.5, 90], [9, 45, 292.5, 270]]) { const [a, b] = at(h, m).map(angle); assert.ok(near(a, hour) && near(b, minute), `${h}:${m} has its hands at ${a} and ${b}`); }
  for (let k = 0; k < 720; k++) { const [a, b] = at(Math.floor(k / 60) || 12, k % 60); assert.ok(Math.hypot(a[0] - b[0], a[1] - b[1]) > 68, `the handles meet at minute ${k}`); }
}
test('a viewer can take hold of a point or a hand and move it, with a pointer or with the keys', async () => {
  const { 'number-line': line, clock } = (await loadProject(`${root}/projects/hands-on`)).scenes as any, one = kit.sceneFilm(line), two = kit.sceneFilm(clock), last = (f: any) => f.beats.at(-1).rest, first = (f: any) => f.beats[0].rest;
  const at = (f: any, t: number, v: string) => f.dials(t).find((d: any) => d.value === v), there = (d: any, to: number) => d.handle.where(to) as [number, number];
  // A pointer anywhere near says where it is, and the value is the nearest step.
  const n = at(one, last(one), 'n'); assert.deepEqual(n.handle.at, there(n, 7));
  for (const [x, want] of [[0, 0], [4.4, 4], [4.6, 5], [10, 10], [-3, 0], [99, 10]]) assert.equal(nearestValue(n, [there(n, 0)[0] + x * 100, there(n, 0)[1] + 40]), want, `pointer at ${x}`);
  assert.equal(nearestValue({ ...n, step: .25 }, [there(n, 6.3)[0], 0]), 6.25, 'it follows the step of the slider');
  // A hand that turns: the same, round a face, and the full turn starts again at its first step.
  const [h, m] = ['h', 'm'].map(v => at(two, last(two), v)), [cx, cy] = [410, 440], round = (deg: number, r = 100): [number, number] => [cx + r * Math.sin(deg * Math.PI / 180), cy - r * Math.cos(deg * Math.PI / 180)];
  assert.deepEqual([0, 90, 180, 270].map(a => nearestValue(m, round(a, 40))), [0, 15, 30, 45]); assert.deepEqual([0, 90, 180, 270].map(a => nearestValue(h, round(a + 15, 300))), [12, 3, 6, 9], 'at half past, the hours are halfway between the numbers');
  assert.equal(nearestValue(m, round(359)), 0, 'just before twelve is twelve'); assert.equal(nearestValue(m, round(354)), 59);
  assert.ok(Array.from({ length: 360 }, (_, a) => nearestValue(m, round(a))).every(v => v >= 0 && v < 60 && Number.isInteger(v)), 'sixty is never a place of its own');
  // Keys: a step with the arrows, the ends with Home and End, and nothing for anything else, so that a clicker still turns slides.
  assert.deepEqual(['ArrowRight', 'ArrowUp', 'ArrowLeft', 'ArrowDown', 'Home', 'End'].map(k => keyed(n, k)), [8, 8, 6, 6, 0, 10]);
  assert.deepEqual(['PageDown', ' ', 'Enter', 'a'].map(k => keyed(n, k)), [undefined, undefined, undefined, undefined]);
  assert.equal(keyed({ ...n, at: 10 }, 'ArrowRight'), 10, 'a line stops at its end'); assert.equal(keyed({ ...n, at: 0 }, 'ArrowLeft'), 0);
  assert.deepEqual([keyed({ ...m, at: 59 }, 'ArrowUp'), keyed({ ...m, at: 0 }, 'ArrowDown')], [0, 59], 'a hand goes round');
  rightClock(two, last(two), cx, cy);
  const hands = await loadProject(`${root}/projects/hands-on`), parts = openKit(hands).kit.sceneFilm(hands.scenes['clock-of-parts']); rightClock(parts, last(parts), cx, cy);
  // What a screen reader gets: a slider with the name of the dial and the number it is on, and nothing else about the answer.
  const live = (f: any, t: number, tall = false) => f.frame(t, tall, { values: {} }), handle = (s: string) => s.match(/<g data-dial="n"[^>]*>/)?.[0] ?? '';
  assert.match(handle(live(one, last(one))), /role="slider" tabindex="0" aria-label="The point" aria-valuemin="0" aria-valuemax="10" aria-valuenow="7" aria-valuetext="7"/);
  assert.match(handle(one.frame(last(one), false, { values: { n: 2 } })), /aria-valuenow="2"/);
  assert.equal(handle(one.frame(last(one), false)), '', 'a plain picture has nothing to take hold of'); assert.equal(handle(one.frame(last(one), false, { values: {}, plain: true })), '');
  assert.equal(handle(two.frame(first(two), false, { values: {} })), '', 'nor has a hand that is not there yet'); assert.match(live(two, last(two)), /data-dial="h"[^>]*>.*data-dial="m"/);
  // It is where the picture is, wide and tall.
  const [w, t] = [false, true].map(tall => one.dials(last(one), undefined, tall)[0].handle.at);
  assert.notDeepEqual(w, t); assert.deepEqual(t, [40 + 640 * .7, 500]);
  const says = (s: object, pattern: RegExp) => assert.match(kit.checkScene(s).join('\n'), pattern), grab = (g: string) => ({ ...line, dials: { n: { ...line.dials.n, grab: g } } });
  assert.deepEqual(kit.checkScene(line), []); assert.deepEqual(kit.checkScene(clock), []);
  says(grab('nowhere'), /takes hold of nowhere, which is not an item/); says(grab('number'), /can only take hold of a dot, a line or a vector on axes/);
  says({ ...line, steps: [{ name: 'One', hide: ['point'], say: ['Hm.'] }] }, /no handle to take hold of, because point is never on screen with point/);
});

test('a board can say which of its items a viewer may choose, and what they hear is the name alone', () => {
  const pick = (more: object[] = []) => ({ ...sums(), items: [sums().items[0], { ...sums().items[1], id: 'a', name: 'Apple', about: 'The secret is here.' }, { ...sums().items[1], id: 'b', name: 'Pear', about: 'Not this one.', at: [4, 4] }, ...more], steps: [{ name: 'One', say: ['Which one?'] }] });
  const marked = (...ids: string[]) => { const s: any = pick(); s.items.forEach((i: any) => { if (ids.includes(i.id)) i.choosable = true; }); return s; };
  const ids = (s: any, viewer: object | null = {}) => { const f = kit.sceneFilm(s); return [...f.frame(f.beats[0].rest, false, viewer ?? undefined).matchAll(/data-id="([^"]+)"/g)].map(m => m[1]); };
  assert.deepEqual(ids(pick()), ['axes', 'a', 'b'], 'with none marked, everything can be chosen, as before');
  assert.deepEqual(ids(marked('a', 'b')), ['a', 'b']); assert.deepEqual(ids(marked('b')), ['b']);
  assert.deepEqual(ids(marked('b'), null), [], 'a plain picture has nothing to choose');
  const film = kit.sceneFilm(marked('a')), t = film.beats[0].rest, live = film.frame(t, false, {});
  assert.deepEqual(film.thing('a', t), { id: 'a', what: 'part', name: 'Apple', about: 'The secret is here.' }); assert.equal(film.thing('b', t), undefined, 'what is not marked cannot be chosen'); assert.equal(film.thing('axes', t), undefined);
  // For a keyboard and a screen reader it is a button with a name, and the page of what it is stays out of the picture until it is chosen.
  assert.match(live, /<g data-id="a" role="button" tabindex="0" aria-pressed="false" aria-label="Apple">/); assert.doesNotMatch(live, /secret|Pear|aria-label="Axes"/);
  assert.match(film.frame(t, false, { chosen: 'a' }), /data-id="a" role="button" tabindex="0" aria-pressed="true" aria-label="Apple"/);
  assert.equal(film.frame(t, false, { chosen: 'b' }).includes('aria-pressed="true"'), false, 'asking for what cannot be chosen chooses nothing');
  assert.deepEqual(kit.checkScene(marked('a')), []);
});

test('a switch has two states, and a viewer can only put it in one of them', () => {
  const sw = { kind: 'switch', name: 'Two more', with: 'dot', say: ['Switch it.'] }, scene = (more: object = {}, rest: object = {}) => ({ ...sums({ at: ['n + two', 'n'] }), values: { n: 2, two: 0 }, dials: { two: { ...sw, ...more } }, ...rest });
  const film = kit.sceneFilm(scene()), t = film.beats[0].rest, x = (v?: number) => Number(film.frame(t, false, v === undefined ? undefined : { values: { two: v } }).match(/<circle cx="([\d.]+)"/)![1]);
  assert.deepEqual([x(), x(1), x(0), x(.7), x(.2), x(5), x(-5)], [200, 250, 200, 250, 200, 250, 200], 'it is off or on, and nothing between');
  assert.deepEqual(film.dials(t).map((d: any) => [d.value, d.kind, d.from, d.to, d.step, d.at, d.text, d.on]), [['two', 'switch', 0, 1, 1, 0, '', true]]);
  assert.equal(film.dials(t, { values: { two: 1 } })[0].at, 1); assert.equal(kit.sceneFilm(scene({ kind: undefined, from: 0, to: 1, step: 1 })).dials(t)[0].kind, undefined, 'a slider is the default');
  const says = (s: object, pattern: RegExp) => assert.match(kit.checkScene(s).join('\n'), pattern);
  assert.deepEqual(kit.checkScene(scene()), []);
  says(scene({ from: 0, to: 1 }), /is a switch, so it has no range/); says(scene({ drag: true }), /is a switch/); says(scene({ say: [] }), /needs a caption/); says(scene({ kind: 'knob' }), /there are only sliders and switches/);
  // The checker looks at both states, wherever the picture goes.
  says({ ...scene(), items: sums({ kind: 'vector', at: undefined, to: ['n + 9 * two', 1] }).items }, /wide, step 1 with two at 1: the end of dot leaves its axes/);
  const shown = film.frame(t, false, { values: {} }); assert.doesNotMatch(shown, /data-dial/, 'a switch is not a handle in the picture');
});

test('a switch can be in the picture too, on what it moves, and a tap or a key turns it over', () => {
  const scene = { ...sums({ at: ['n + two', 'n'] }), values: { n: 2, two: 0 }, dials: { two: { kind: 'switch', name: 'Two more', with: 'dot', grab: 'dot', say: ['Switch it.'] } } };
  assert.deepEqual(kit.checkScene(scene), []); const film = kit.sceneFilm(scene), t = film.beats[0].rest, knob = (two: number) => film.frame(t, false, { values: { two } }).match(/<g data-dial="two"[^>]*>/)![0];
  assert.match(knob(0), /role="switch" tabindex="0" aria-label="Two more" aria-checked="false"/); assert.match(knob(1), /aria-checked="true"/); assert.doesNotMatch(knob(1), /aria-value/);
  const [d] = film.dials(t); assert.deepEqual([keyed(d, ' '), keyed(d, 'Enter'), keyed({ ...d, at: 1 }, 'Enter'), keyed(d, 'a')], [1, 1, 0, undefined]);
  // Taps, as a page gives them.
  type On = (e: any) => void; const on: Record<string, On> = {}, screen: any = { style: {}, addEventListener: (k: string, f: On) => { on[k] = f; }, setPointerCapture: () => assert.fail('a tap is not a drag') }, turned: [string, number][] = []; let at = 0;
  drags(screen, () => film.dials(t, { values: { two: at } }), (v, to) => { at = to; turned.push([v, to]); }, () => true);
  const target = { closest: (q: string) => q === '[data-dial]' ? { dataset: { dial: 'two' } } : null }, tap = (target: any) => { let kept = true; const e = { button: 0, pointerType: 'touch', clientX: 5, target, stopImmediatePropagation: () => { kept = false; }, preventDefault() {} }; on.pointerdown(e); on.pointermove({ ...e, clientX: 6 }); on.pointerup(e); on.click(e); return kept; };
  assert.equal(tap(target), false, 'the tap is used up'); tap(target); assert.deepEqual(turned, [['two', 1], ['two', 0]]); assert.equal(tap({ closest: () => null }), true); assert.equal(turned.length, 2);
});

test('a quiet slider tells nobody its number, and still says where it is', async () => {
  const { 'find-the-place': scene } = (await loadProject(`${root}/projects/hands-on`)).scenes as any, film = kit.sceneFilm(scene), t = film.beats.at(-1).rest, live = (values = {}) => film.frame(t, false, { values }), handle = (s: string) => s.match(/<g data-dial="n"[^>]*>/)![0];
  assert.deepEqual(kit.checkScene(scene), []);
  assert.match(handle(live({ n: 41 })), /aria-valuemin="0" aria-valuemax="18" aria-valuenow="9" aria-valuetext="Step 9 of 18"/); assert.doesNotMatch(live({ n: 41 }), />41<|"41"/);
  const [d] = film.dials(t, { values: { n: 37 } }); assert.deepEqual([d.at, d.text, d.quiet], [37, '', 'Step 7 of 18'], 'the page still gets the number');
  const other = connect({ ...raw, films: {} }, { a: scene }, { step: '{n} von {all}' }) as any; assert.match(handle(other.films.a.frame(t, false, { values: {} })), /aria-valuetext="\d+ von 18"/, 'in the words of the player');
  // What gives it away is found, however it is written, and what only depends on it is not.
  const says = (...more: object[]) => kit.checkScene({ ...scene, items: [...scene.items, ...more], tall: { ...scene.tall, note: { at: [360, 700] } } }).filter((x: string) => /keeps quiet/.test(x)), note = (is: unknown) => ({ id: 'note', kind: 'equation', name: 'Note', about: 'It', at: [640, 620], is });
  for (const is of [{ value: 'n' }, ['It is ', { id: 'x', is: { over: ['1', { value: 'round(n + 0)' }] } }], { matrix: [[{ value: 'n' }]] }]) assert.match(says(note(is)).join(), /note writes n, which its slider keeps quiet/, JSON.stringify(is));
  for (const is of ['37', { value: 'n * n' }, { value: 37 }]) assert.deepEqual(says(note(is)), [], JSON.stringify(is));
  assert.equal(says({ ...scene.items[1], id: 'dot2', at: ['n', 0], label: { value: 'n' } }).length, 1);
  assert.match(kit.checkScene({ ...scene, dials: { n: { kind: 'switch', quiet: true, name: 'N', with: 'point', say: ['x'] } } }).join(), /is a switch, so it has no/);
});

test('a slide offers the sliders of its scene, and the speaker sees where they are', () => {
  const scene: any = { ...sums(), id: 'test/slider', steps: [{ name: 'One', show: ['axes'] }, { name: 'Two', show: ['dot'], set: { n: 8 } }], dials: { n: { name: 'N', with: 'dot', from: 1, to: 9, step: 1, say: ['Your turn.'] } } }; scene.items[1].label = { value: 'n' };
  const make = () => connect({ ...raw, films: {} }, { 'test/slider': scene }), show = (slide: object) => connect({ ...make(), films: { ...make().films } }, {}, {}, { test: talk(slide) } as any).show('test'), all = show({ scene: 'test/slider' });
  assert.deepEqual(offer(all, 0).map(d => d.value), ['n']);
  assert.deepEqual(offer(show({ scene: 'test/slider', to: 1 }), 0), [], 'nothing to move in the only step it shows');
  assert.deepEqual(offer(show({ layout: 'points', title: 'Two', points: ['a', 'b'] }), 0), []);
  const at = (values?: Record<string, number>) => still(all, { slide: 0, stop: 1, values });
  assert.match(at(), />8</); assert.match(at({ n: 4 }), />4</); assert.match(at({ n: 4 }), /role="img"/); assert.doesNotMatch(at({ n: 4 }), /tabindex|data-id/);
});

test('the camera of a space tells the truth', () => {
  const cube: any = [[0, 10], [0, 10], [0, 10]], at = (turn: number, tilt: number, lens: number) => look(cube, [100, 100], [310, 310], { turn, tilt, lens }), gap = (c: any, a: any, b: any) => { const [p, q] = [c.see(a).at, c.see(b).at]; return Math.hypot(p[0] - q[0], p[1] - q[1]); };
  const front = at(0, 0, 0); assert.deepEqual(front.see([5, 5, 5]).at, [255, 255]);
  assert.ok(gap(front, [3, 1, 4], [3, 9, 4]) < 1e-9, 'from the front, depth can’t be seen');
  assert.ok(Math.abs(gap(front, [0, 5, 5], [10, 5, 5]) - 200) < 1e-9); assert.ok(Math.abs(gap(at(90, 0, 0), [3, 0, 4], [3, 10, 4]) - 200) < 1e-9, 'from the side, all of it can');
  // Flat pictures only ever make things look closer than they are.
  for (let t = 0; t < 360; t += 7) assert.ok(gap(at(t, 20, 0), [1, 2, 3], [8, 4, 6]) <= Math.hypot(7, 2, 3) * 20 + 1e-9);
  const near = at(0, 20, .1); assert.ok(near.see([5, 0, 5]).k > near.see([5, 10, 5]).k); assert.ok(near.see([5, 0, 5]).far < 0);
  const all = [0, 10].flatMap(x => [0, 10].flatMap(y => [0, 10].map(z => [x, y, z]))); for (let t = 0; t < 360; t += 5) for (const p of all) { const [x, y] = at(t, 20, .1).see(p as any).at; assert.ok(x > 80 && x < 430 && y > 80 && y < 430, `${t}: ${x} ${y}`); }
});

test('the checker catches mistakes in a space', () => {
  const room = { id: 'room', kind: 'space', name: 'Room', about: 'It', at: [80, 180], size: [600, 480], x: [0, 10], y: [0, 10], z: [0, 10], turn: 'n' }, make = (item: object, more: object = {}) => ({ id: 'test', alt: 'A test', values: { n: 2 }, steps: [{ name: 'One' }], items: [{ ...room, ...more }, { id: 'it', kind: 'dot', on: 'room', role: 'heat', name: 'It', about: 'It', at: [5, 5, 5], ...item }], tall: { room: {} } });
  assert.deepEqual(kit.checkScene(make({})), []);
  const says = (scene: object, pattern: RegExp) => assert.match(kit.checkScene(scene).join('\n'), pattern);
  says(make({ at: [5, 5] }), /three numbers in a space/); says(make({ at: [5, 'n * 6', 5] }), /it leaves its space/); says(make({ kind: 'curve', y: 'x' }), /can't be in a space/);
  says(make({}, { x: [3, 3] }), /side with no length/); says({ ...make({}), tall: {} }, /no place in the tall version/);
  // Dots may pass in front of each other while somebody turns the space, but not in a step.
  const two = make({ label: 'word' }); two.items.push({ ...two.items[1], id: 'other', at: [6, 5, 5.2] } as any); says(two, /step 1: the label of it covers the dot other/);
  const turning = { ...make({ label: 'word' }), values: { n: 90 }, dials: { n: { name: 'Turn', with: 'room', from: 0, to: 360, step: 1, say: ['Go.'] } } }; turning.items.push({ ...turning.items[1], id: 'other', label: undefined, at: [6, 1, 5.2] } as any); assert.deepEqual(kit.checkScene(turning), []);
});

test('a surface hides what is behind it, and nothing else', () => {
  // One round hill in the middle of flat ground.
  const cube: any = [[-2, 2], [-2, 2], [0, 4]], hill = (x: number, y: number) => 2 * Math.exp(-2 * (x * x + y * y)), g = survey([-2, 2], [-2, 2], 24, hill), at = (turn: number, tilt: number, lens = .1) => look(cube, [0, 0], [310, 310], { turn, tilt, lens }), on = (x: number, y: number): any => [x, y, hill(x, y)];
  for (const lens of [0, .1]) {
    assert.ok(behind(g, at(0, 20, lens), on(0, 1.2))); assert.ok(!behind(g, at(0, 20, lens), on(0, -1.2))); assert.ok(!behind(g, at(0, 20, lens), on(0, 0)), 'the top is in sight');
    assert.ok(!behind(g, at(180, 20, lens), on(0, 1.2)), 'from the other side'); assert.ok(!behind(g, at(0, 85, lens), on(0, 1.2)), 'from above'); assert.ok(!behind(g, at(0, 20, lens), [0, 1.2, 3.5]), 'high in the air');
  }
  assert.ok(Math.abs(heightAt(g, .4, -.3)! - hill(.4, -.3)) < .03); assert.equal(heightAt(g, 2.1, 0), undefined);
  const cells = patches(g, at(30, 20), [0, 4]), lens = at(30, 20); assert.equal(cells.length, 576); assert.ok(cells.every(c => c.light >= 0 && c.light <= 1 && c.high >= 0 && c.high <= 1));
  assert.deepEqual(cells[0].at.length, 4); assert.ok(lens.deep(-2, 2) !== lens.deep(2, -2));
  // The eye and the lens agree: a step towards the eye stays on the same spot of the page.
  for (const p of [[1, -1, .5], [-1.5, 1.2, 3]] as any[]) { const go = lens.toward(p), q = p.map((n: number, i: number) => n + go[i] * .7), [a, b] = [lens.see(p).at, lens.see(q).at]; assert.ok(Math.hypot(a[0] - b[0], a[1] - b[1]) < 1e-6); assert.ok(lens.see(q).far < lens.see(p).far); }
});

test('the checker catches mistakes with surfaces and paths', () => {
  const make = (land: object, more: object[] = [], space: object = {}) => ({ id: 'test', alt: 'A test', values: { n: 2 }, steps: [{ name: 'One' }], items: [{ id: 'room', kind: 'space', name: 'Room', about: 'It', at: [80, 180], size: [600, 480], x: [-2, 2], y: [-2, 2], z: [0, 4], turn: 0, tilt: 20, ...space }, { id: 'land', kind: 'surface', on: 'room', role: 'water', name: 'Land', about: 'It', z: '2 * exp(0 - 2 * (x ^ 2 + y ^ 2))', ...land }, ...more], tall: { room: {} } }), says = (scene: object, pattern: RegExp) => assert.match(kit.checkScene(scene).join('\n'), pattern);
  const ball = (y: number) => ({ id: 'ball', kind: 'dot', on: 'room', role: 'heat', name: 'Ball', about: 'It', at: [0, y, `2 * exp(0 - 2 * ${y * y})`] }), path = (more: object) => ({ id: 'way', kind: 'path', on: 'room', role: 'heat', name: 'Way', about: 'It', at: ['t', 't', 3], from: -1, to: 1, ...more });
  assert.deepEqual(kit.checkScene(make({}, [ball(-1.2), path({})])), []);
  says(make({}, [ball(1.2)]), /ball is hidden behind land/); says(make({ z: '5 * x' }), /land leaves its space/); says(make({ z: 'x + q' }), /land uses q/); says(make({ cells: 200 }), /from 4 to 60 cells/); says(make({ role: 'nobody' }), /unknown role/);
  says(make({}, [path({ to: 3 })]), /way leaves its space/); says(make({}, [path({ at: ['t', 't'] })]), /three numbers/); says(make({}, [path({ at: ['t', 'x', 1] })]), /way uses x/);
  const flat: any = { id: 'test', alt: 'A test', steps: [{ name: 'One' }], items: [{ id: 'plane', kind: 'axes', name: 'Axes', about: 'It', at: [100, 200], size: [400, 400], x: [-2, 2], y: [-2, 2] }, { ...path({ at: ['cos(t)', 'sin(t)'], from: 0, to: '2 * pi' }), on: 'plane' }], tall: { plane: {} } };
  assert.deepEqual(kit.checkScene(flat), [], 'a path on axes can be a circle'); flat.items.push({ id: 'land', kind: 'surface', on: 'plane', role: 'water', name: 'Land', about: 'It', z: 'x' }); says(flat, /land needs a space/);
});

test('a photo lies below everything, says whose it is, and never asks another place for anything', () => {
  const photo = (more: object = {}) => ({ id: 'moon', kind: 'photo', name: 'The Moon', about: 'It', at: [80, 180], size: [500, 500], source: 'data:image/png;base64,iVBORw0KGgo=', credit: 'Photo: NASA', ...more }), make = (more?: object, tall: object = { moon: { at: [60, 260], size: [600, 600] }, g: {} }) => ({ id: 'test', alt: 'A test', steps: [{ name: 'One' }], items: [{ id: 'g', kind: 'axes', name: 'G', about: 'It', at: [80, 180], size: [500, 500], x: [0, 1], y: [0, 1] }, { id: 'here', kind: 'line', on: 'g', role: 'water', name: 'Here', about: 'It', from: [.2, .2], to: [.6, .6] }, photo(more)], tall }), says = (scene: object, pattern: RegExp) => assert.match(kit.checkScene(scene).join('\n'), pattern);
  assert.deepEqual(kit.checkScene(make()), []); const f = kit.sceneFilm(make()), art = f.frame(f.end, false); assert.equal(art.match(/<image /g)!.length, 1); assert.ok(art.indexOf('<image') < art.indexOf('<path'), 'what points at it is over it'); assert.match(art, />Photo: NASA</);
  for (const source of ['https://example.com/a.jpg', 'data:image/svg+xml;base64,AAAA', 'data:image/png;base64,AA"onload="x', 'data:text/html;base64,AAAA']) says(make({ source }), /needs its picture written out/);
  says(make({ source: `data:image/png;base64,${'A'.repeat(600000)}` }), /too heavy/); says(make({ credit: ' ' }), /whose picture/); says(make({}, { moon: { at: [60, 260], size: [600, 300] }, g: {} }), /proportions/); says(make({}, { g: {} }), /no place in the tall/);
});
test('what stands on a photo is seen on any picture, and a photo in a place of another shape is found', () => {
  const png = (w: number, h: number) => `data:image/png;base64,${Buffer.concat([Buffer.from([0x89, 80, 78, 71, 13, 10, 26, 10, 0, 0, 0, 13, 73, 72, 68, 82]), Buffer.from(new Uint32Array([w, h]).buffer).swap32()]).toString('base64')}`;
  const jpeg = `data:image/jpeg;base64,${Buffer.from([0xff, 0xd8, 0xff, 0xe0, 0, 4, 0, 0, 0xff, 0xc0, 0, 11, 8, 0, 100, 0, 200, 3, 0, 0, 0]).toString('base64')}`; assert.deepEqual(dotsOf(jpeg), [200, 100]);
  const make = (source: string) => ({ id: 'test', alt: 'A test', values: { n: .5 }, steps: [{ name: 'One' }], items: [{ id: 'rock', kind: 'photo', name: 'A rock', about: 'It', at: [300, 200], size: [600, 300], source, credit: 'Photo: us' }, { id: 'word', kind: 'equation', on: 'rock', size: 34, name: 'Word', about: 'It', at: [.2, .4], is: ['Quartz'] }, { id: 'way', kind: 'vector', on: 'rock', role: 'heat', name: 'Way', about: 'It', from: [.32, .36], to: ['n', .1] }], tall: { rock: { at: [60, 260], size: [600, 300] }, word: { on: 'rock', at: [.3, .4] } } }) as any;
  assert.deepEqual(kit.checkScene(make(png(800, 400))), []); assert.match(kit.checkScene(make(png(800, 600))).join(), /800 by 600 dots in a place of 600 by 300/);
  const f = kit.sceneFilm(make(png(800, 400))), art = f.frame(f.end, false); assert.ok(art.indexOf('<image') < art.indexOf('<rect x="3'), 'a plate under the words, over the photo'); assert.match(art, /stroke="var\(--bg\)" stroke-width="14"/);
  // Across and up have the same units: from the left bottom corner, .2 is 120 pixels to the right and .4 is 240 up.
  assert.match(art, /<rect x="355.4" y="239" /); assert.notEqual(f.frame(f.end, true), art);
  const own = make(png(800, 400)); own.steps = [{ name: 'One', hide: ['word'] }, { name: 'Two', show: ['word'] }]; assert.deepEqual(kit.checkScene(own), [], 'steps show it as anything else');
});
test('a photo can show a part of itself, another one when tall, and what stands on it stays on its thing', () => {
  const source = `data:image/png;base64,${Buffer.concat([Buffer.from([0x89, 80, 78, 71, 13, 10, 26, 10, 0, 0, 0, 13, 73, 72, 68, 82]), Buffer.from(new Uint32Array([800, 800]).buffer).swap32()]).toString('base64')}`;
  const make = (part: number[] | undefined, size: number[], tall: object = { at: [60, 260], size: [600, 600], part: [0, 0, 1, 1] }) => ({ id: 'test', alt: 'A test', steps: [{ name: 'One' }], items: [{ id: 'rock', kind: 'photo', name: 'A rock', about: 'It', at: [100, 180], size, part, source, credit: 'Photo: us' }, { id: 'word', kind: 'equation', on: 'rock', size: 34, name: 'Word', about: 'It', at: [.5, .5], is: ['Quartz'] }], tall: { rock: tall } }) as any;
  const middle = (s: any, tall = false) => { const f = kit.sceneFilm(s), m = /<rect x="([\d.]+)" y="([\d.]+)" width="([\d.]+)" height="([\d.]+)" rx="6"/.exec(f.frame(f.end, tall))!.slice(1).map(Number); return [m[0] + m[2] / 2, m[1] + m[3] / 2]; }, near = (a: number[], b: number[]) => a.forEach((x, k) => assert.ok(Math.abs(x - b[k]) < 12, `${a} is not near ${b}`));
  const s = make([0, .25, 1, .5], [1000, 500]); assert.deepEqual(kit.checkScene(s), []); near(middle(s), [600, 430]); near(middle(s, true), [360, 560]);
  near(middle(make([.25, .5, .5, .25], [1000, 500])), [600, 680]); assert.match(kit.sceneFilm(s).frame(99, false), /<svg x="100" y="180" width="1000" height="500"><image x="0" y="-250" width="1000" height="1000"/);
  assert.match(kit.checkScene(make([0, .25, 1, .5], [1000, 700])).join(), /a part of 1 by 0.5 in a place of 1000 by 700/); assert.match(kit.checkScene(make([0, .25, 1, .5], [1000, 500], { at: [60, 260], size: [600, 300], part: [0, 0, 1, 1] })).join(), /when tall/);
  assert.match(kit.checkScene(make([0, .75, 1, .5], [1000, 500])).join(), /not in its picture/);
});
test('a face covers what is behind it, and its label with it', () => {
  const face = (id: string, y: number, more: object = {}) => ({ id, kind: 'face', on: 'room', role: 'water', name: id, about: 'It', label: [id], corners: [[-1, y, 1], [1, y, 1], [1, y, 3], [-1, y, 3]], ...more }), make = (items: object[], turn = 0) => ({ id: 'test', alt: 'A test', values: { n: 1 }, steps: [{ name: 'One' }], items: [{ id: 'room', kind: 'space', name: 'Room', about: 'It', at: [80, 180], size: [600, 480], x: [-2, 2], y: [-2, 2], z: [0, 4], turn, tilt: 0 }, ...items], tall: { room: {} } });
  const labels = (scene: object) => { const f = kit.sceneFilm(scene), art = f.frame(f.end, false); return ['near', 'far'].filter(n => art.includes(`>${n}<`)); }, says = (scene: object, pattern: RegExp) => assert.match(kit.checkScene(scene).join('\n'), pattern);
  assert.deepEqual(kit.checkScene(make([face('near', -1), face('far', 1)])), []);
  assert.deepEqual(labels(make([face('near', -1), face('far', 1)])), ['near']); assert.deepEqual(labels(make([face('near', -1), face('far', 1)], 180)), ['far'], 'from the other side it is the other one');
  assert.deepEqual(labels(make([face('near', -1, { clear: true, label: undefined }), face('far', 1)])), ['far'], 'glass covers nothing'); assert.deepEqual(labels(make([face('near', 0)], 90)), [], 'nobody can read a side from its edge');
  says(make([face('near', 0, { corners: [[0, 0, 0], [1, 0, 0]] })]), /three corners or more/); says(make([face('near', 0, { corners: [[0, 0], [1, 0], [1, 1]] })]), /three numbers/); says(make([face('near', 'n * 3' as any)]), /near leaves its space/);
});
test('a ball shows only what is in front, and its night is where the light is not', () => {
  const make = (marks: object[], ball: object = {}, more: object = {}) => ({ id: 'test', alt: 'A test', steps: [{ name: 'One' }], items: [{ id: 'room', kind: 'space', name: 'Room', about: 'It', at: [80, 180], size: [600, 480], x: [-1, 1], y: [-1, 1], z: [-1, 1], turn: 0, tilt: 0, lens: 0, open: true }, { id: 'ball', kind: 'ball', on: 'room', role: 'water', name: 'Ball', about: 'It', at: [0, 0, 0], size: .8, ...ball }, ...marks.map((m, k) => ({ id: `m${k}`, kind: 'mark', on: 'ball', role: 'heat', name: `m${k}`, about: 'It', ...m }))], tall: { room: { at: [60, 260], size: [600, 600] } }, ...more }) as any;
  const art = (scene: object, pack: any = kit) => { const f = pack.sceneFilm(scene); return f.frame(f.end, false) as string; }, says = (scene: object, pattern: RegExp) => assert.match(kit.checkScene(scene).join('\n'), pattern);
  // Longitude 0 is at the right along x, and -90 faces the viewer.
  const both = make([{ at: [-90, 10], label: ['near'] }, { at: [90, 10], label: ['far'] }]); assert.deepEqual(kit.checkScene(both), []); assert.match(art(both), />near</); assert.doesNotMatch(art(both), />far</);
  assert.match(art(make([{ at: [90, 10], label: ['far'] }], { spin: 180 })), />far</, 'half a turn brings it round');
  const seen = (s: P3) => { const flat = look([[-1, 1], [-1, 1], [-1, 1]], [0, 0], [310, 310], { turn: 0, tilt: 0, lens: 0 }), b = round({ at: [0, 0, 0], size: 1, lean: 0, spin: 0 }, flat); return night(s, b); }, area = (l: number[][]) => Math.abs(l.reduce((n, [x, y], k) => { const [a, c] = l[(k + 1) % l.length]; return n + x * c - a * y; }, 0) / 2) / (Math.PI * 100 * 100);
  near2(area(seen([1, 0, 0])), .5); near2(area(seen([0, -1, 0])), 0); near2(area(seen([0, 1, 0])), 1); near2(area(seen([1, -1, 0])), (1 - Math.SQRT1_2) / 2); near2(area(seen([1, 1, 0])), (1 + Math.SQRT1_2) / 2);
  says(make([{ at: [0, 0], round: [0, 0, 5] }]), /one of round, shape, way or at/); says(make([{ round: [0, 0, 5], on: 'room' }]), /not a ball/); says(make([{ shape: [[0, 0], [1, 1]] }]), /three corners/);
  const pencilled: any = connect({ ...sketchbook as any, films: {} }, {}); assert.deepEqual(pencilled.checkScene(make([{ way: [[-120, 0], [-60, 30]] }, { round: [-90, 40, 10] }], { sun: [5, 0, 0] })), []);
});
const near2 = (a: number, b: number) => assert.ok(Math.abs(a - b) < .01, `${a} is not ${b}`);
test('the directions of a space keep their names in sight', () => {
  const make = (space: object) => ({ id: 'test', alt: 'A test', values: { turn: 0 }, steps: [{ name: 'One' }], items: [{ id: 'room', kind: 'space', name: 'Room', about: 'It', at: [80, 180], size: [600, 480], x: [0, 4], y: [0, 4], z: [0, 4], tilt: 25, turn: 'turn', labels: ['wide', 'deep', 'tall'], ...space }], tall: { room: {} } });
  const names = (space: object) => { const f = kit.sceneFilm(make(space)); return ['wide', 'deep', 'tall'].filter(n => f.frame(f.end, false).includes(`>${n}<`)); };
  assert.deepEqual(names({ turn: 0, tilt: 0, lens: 0 }), ['wide', 'tall'], 'flat, there is no deep to name'); assert.deepEqual(names({ turn: 90, tilt: 0, lens: 0 }), ['deep', 'tall']);
  for (let turn = 10; turn < 360; turn += 10) if (turn % 90) assert.deepEqual(names({ turn }), ['wide', 'deep', 'tall'], `at ${turn}`);
  for (let turn = 0; turn < 360; turn += 5) assert.deepEqual(kit.checkScene(make({ turn })), [], `at ${turn}`);
  assert.match(kit.checkScene(make({ labels: ['a', 'b'] })).join(), /three labels/);
});

test('an arrow that goes down leaves room for letters like p in the name above it, if it is long enough', () => {
  const arrow = (ids: string[], gap: number, tall: boolean) => {
    const at = Object.fromEntries(ids.map((id, i) => [id, [0, i]])), cell = [320, gap], s = small({ cell, nodes: Object.entries(at).map(([id, at]) => ({ id, kind: 'sun', at, label: 'pump' })), tall: { cell, at } });
    const svg: string = kit.sceneFrame(s, 99, { tall, viewer: {} }), [, y, size] = svg.match(/<text[^>]* y="([\d.]+)"[^>]*font-size="([\d.]+)"[^>]*>pump</)!.map(Number), start = svg.match(/data-id="a->b"[^>]*><path d="M[\d.]+[ ,]([\d.]+)/);
    return start && (+start[1] - y) / size;
  };
  for (const tall of [false, true]) assert.ok(arrow(['a', 'b', 'c'], 300, tall)! >= .4, `${arrow(['a', 'b', 'c'], 300, tall)} of its size below the line`);
  assert.ok(arrow(['a', 'b', 'c', 'd'], 215, false), 'a short one is still there');
});

test('words can stand on axes, at a place that follows a value', () => {
  const says = (s: object, pattern: RegExp) => assert.match(kit.checkScene(s).join('\n'), pattern);
  const axes = { id: 'a', kind: 'axes', name: 'A', about: 'It.', at: [100, 200], size: [1000, 400], x: [0, 10], y: [0, 10], ticks: [0, 0] };
  const s = (at: unknown, more: object = {}, tall: object = {}): any => ({ id: 't', alt: 'T', values: { n: 2 }, items: [axes, { id: 'w', kind: 'equation', on: 'a', name: 'W', about: 'It.', size: 40, is: 'here', at, ...more }], steps: [{ say: ['Look.'] }, { set: { n: 7 } }], tall: { a: { at: [60, 300], size: [600, 300] }, ...tall } });
  const at = (b: object, step: number, tall = false) => { const f = kit.sceneFilm(b), m = f.frame(f.beats[step].rest, tall).match(/<text x="([\d.]+)" y="([\d.]+)"[^>]*>here</)!; return [+m[1], +m[2]]; };
  assert.deepEqual(kit.checkScene(s(['n', 5])), [], 'and it needs no place of its own in the tall version');
  assert.equal(Math.round(at(s(['n', 5]), 1)[0] - at(s(['n', 5]), 0)[0]), 500); assert.equal(Math.round(at(s(['n', 5]), 1, true)[0] - at(s(['n', 5]), 0, true)[0]), 300);
  assert.ok(Math.abs(at(s([2, 5]), 0)[1] - 10.8 - 400) < 1, 'its middle is on the place, up and down too');
  says(s(['q', 5]), /w uses q, which has no value/); says(s([5, 5], { on: 'w' }), /not a set of axes/);
  says(s(['n', 300], { on: undefined }, { w: { at: [360, 300] } }), /w is on the page, so its place is two numbers/);
});
