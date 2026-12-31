// Slides with words that fill their slide: large, off the edge, and never one thing over another.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { kit as clean } from '../../../packs/clean/src/kit.js';
import { placed as cleanPart } from '../../../packs/clean/src/art.js';
import { kit as sketchbook } from '../../../packs/sketchbook/src/kit.js';
import { placed as sketched } from '../../../packs/sketchbook/src/art.js';
import { size, wide } from '../src/boxes.ts';
import { between } from '../src/change.ts';
import { decks } from '../src/deck.ts';
import { connect } from '../src/index.ts';
import type { Style } from '../src/style.ts';

const STYLES = [[clean.style as Style, 'result'], [sketchbook.style as Style, 'sun']] as const;
const deck = (slides: object[], more: object = {}): any => ({ id: 'test', title: 'A test', slides, ...more });
const last = (film: any, tall: boolean) => film.bits(film.end, tall) as any[];
const WORDS = [{ title: 'Why?' }, { title: 'How far is the Moon?', text: 'Farther than you draw it.' }, { title: 'What nobody told you about long titles', text: 'And a sentence of some length that says what it is about.' }];

test('a part that fills its slide is large, goes off the edge, and leaves the words alone', () => {
  for (const [style, part] of STYLES) for (const fill of [true, 'foot', 'corner']) for (const layout of ['title', 'section', 'statement', 'close']) for (const words of WORDS) {
    const d = deck([{ layout, part, fill, ...words }]), { checkDeck, show } = decks(style, {}); assert.deepEqual(checkDeck(d), []);
    for (const tall of [false, true]) for (const high of [undefined, () => 1280, () => 640].slice(0, tall ? 2 : 3)) {
      if (!tall && high?.() === 1280) continue;
      const { W } = size(tall), H = high?.() ?? size(tall).H, film = show(d, false, high && (t => t === tall ? H : size(t).H)).slides[0]!.film, bits = last(film, tall), it = bits.find(b => b.id === `part:${part}`).place, title = bits.find(b => b.id === 'title').place, what = `${style === STYLES[0][0]} ${fill} ${layout} ${tall} ${H} ${words.title}`;
      assert.match(film.frame(film.end, tall), new RegExp(`viewBox="0 0 ${W} ${H}"`));
      assert.ok(it.x < 0 || it.y < 0 || it.x + it.w > W || it.y + it.h > H, `${what}: goes off`); const seen = (Math.min(W, it.x + it.w) - Math.max(0, it.x)) * (Math.min(H, it.y + it.h) - Math.max(0, it.y)); assert.ok(seen > W * H * (fill === 'corner' ? .06 : .2), `${what}: ${seen / W / H}`);
      assert.ok(title.x >= 0 && title.x + title.w <= W && title.y >= 0 && title.y + title.h <= H, `${what}: the title is on the slide`);
      assert.ok(title.x + title.w <= it.x + 1 || title.y + title.h <= it.y + 1 || title.y >= it.y + it.h - 1, `${what}: the title is beside it, not on it`);
    }
  }
});
test('fill is for a few words, and says so', () => {
  const { checkDeck } = decks(STYLES[0][0], {}), say = (s: object) => checkDeck(deck([s])).join();
  assert.match(say({ layout: 'points', title: 'A', points: ['b'], fill: true }), /slide 1: .*fill/); assert.match(say({ layout: 'title', title: 'A', fill: 'left' }), /fill/); assert.equal(say({ layout: 'statement', title: 'Only words', fill: true }), '');
});
test('the part of a title travels into the next scene, a board or a flat one', () => {
  const [style] = STYLES[0], k = connect(clean as any, {}), alt = 'It', steps = [{ say: ['It.'] }];
  const board = k.sceneFilm({ id: 'b', alt, items: [{ id: 'result', kind: 'part', part: 'result', at: [900, 300], size: 120, name: 'It', about: 'It.' }], steps, tall: { result: { at: [360, 400], size: 120 } } } as any), scene = k.sceneFilm({ id: 's', alt, nodes: [{ id: 'result', kind: 'result', label: 'It', at: [0, 0] }], edges: [], steps, tall: { at: { result: [0, 0] } } } as any);
  for (const id of ['b', 's']) {
    const { slides } = decks(style, { b: board, s: scene }).show(deck([{ layout: 'title', title: 'One', part: 'result', fill: true }, { scene: id, fill: true }], { change: 'carry' })), [a, z] = slides.map(s => ({ art: s.film.frame(s.film.beats[0]!.rest, false), bits: s.film.bits!(s.film.beats[0]!.rest, false) }));
    const mid = between(a!.art, z!.art, 'carry', .5, false, { from: a!.bits, to: z!.bits }), fade = between(a!.art, z!.art, 'fade', .5); assert.notEqual(mid, fade); assert.match(mid, /<g transform="translate\([^)]*\) scale\([^)]*\) translate/, id);
  }
});
test('a background goes behind every slide with words, and stays when slides change', () => {
  const [style] = STYLES[0], { show, checkDeck } = decks(style, {}), d = deck([{ layout: 'title', title: 'One', part: 'result', fill: true }, { layout: 'number', number: '3', title: 'things' }, { layout: 'cards', title: 'T', cards: [{ name: 'a' }, { name: 'b' }] }], { background: 'dots' });
  assert.deepEqual(checkDeck(d), []); assert.match(checkDeck({ ...d, background: 'fog' }).join(), /no background called fog/);
  for (const high of [undefined, (t: boolean) => t ? 1280 : 720]) for (const tall of [false, true]) { const all = show(d, false, high).slides.map(s => last(s.film, tall).find(b => b.id === 'background')); assert.ok(all.every(b => b?.art)); assert.equal(new Set(all.map(b => b.like + JSON.stringify(b.place) + b.art)).size, 1); }
});
test('tall, cards take the room there is, and never at the cost of their words', () => {
  for (const [style, part] of STYLES) for (const n of [2, 3, 4]) for (const text of ['Short.', 'A longer sentence that needs two or three lines on a card']) {
    const d = deck([{ layout: 'cards', title: 'T', cards: Array.from({ length: n }, () => ({ name: 'A name', text, part })) }]), { checkDeck, show } = decks(style, {}); assert.deepEqual(checkDeck(d), [], `${n} ${text}`);
    for (const H of [960, 1280]) { const film = show(d, false, t => t ? H : 720).slides[0]!.film, svg = film.frame(film.end, true); assert.match(svg, new RegExp(`viewBox="0 0 720 ${H}"`)); const ys = [...svg.matchAll(/<text[^>]* y="([\d.]+)"/g)].map(m => +m[1]!); assert.ok(Math.max(...ys) < H - 40 && (n === 2 || Math.max(...ys) > H * .62), `${n} cards, ${H}: ${Math.max(...ys)}`); }
  }
});
test('the lines of a very small part are thin for it, and those of the others as they were', () => {
  for (const [draw, kind] of [[cleanPart, 'result'], [sketched, 'sun']] as const) {
    const widths = (s: number) => [...(draw as any)(kind, [100, 100], s).matchAll(/stroke-width="([^"]*)"/g)].map(m => m[1]!);
    for (const s of [.7, 1, 5]) assert.ok(widths(s).every(w => w.startsWith('var(')), `${kind} ${s}`);
    for (const s of [.05, .2, .4]) assert.ok(widths(s).every(w => +w > 0 && +w <= Math.max(.3, 4.5 * s)), `${kind} ${s}: ${widths(s)}`);
  }
});

test('what leaves goes little by little over a background that stays, and the screen is never empty on the way', () => {
  const [style] = STYLES[0], { show } = decks(style, {}), of = (background?: string) => show(deck([{ layout: 'section', title: 'Before' }, { layout: 'section', title: 'After' }, { layout: 'title', title: 'Before', part: 'result', fill: true }, { layout: 'title', title: 'Last', part: 'result', fill: 'corner' }], background ? { background } : {})).slides.map(s => ({ svg: s.film.frame(s.film.end, false), bits: s.film.bits!(s.film.end, false) }));
  const loud = (svg: string, word: string) => { const at = svg.indexOf(`>${word}<`); if (at < 0) return 0; const open = [...svg.slice(0, at).matchAll(/<g opacity="([\d.]+)">|<g[ >]|<\/g>/g)].reduce<string[]>((all, m) => { if (m[0] === '</g>') all.pop(); else all.push(m[1] ?? '1'); return all; }, []); return open.reduce((n, o) => n * Number(o), 1); };
  for (const name of [undefined, Object.keys(style.backgrounds ?? {})[0]]) {
    const all = of(name), go = (n: number, m: number, k: number) => between(all[n].svg, all[m].svg, 'carry', k, false, { from: all[n].bits, to: all[m].bits });
    for (const [n, m, a, b] of [[0, 1, 'Before', 'After'], [2, 3, 'Before', 'Last']] as const) {
      if (!name && m === 1) continue; // without anything in common it is a plain fade
      const early = go(n, m, .15), over = early.slice(early.indexOf(`>${a}<`)); assert.ok(loud(early, a) > .3 && loud(early, a) < 1, `${name}: ${a} went at once: ${loud(early, a)}`); if (name) assert.ok(!over.includes(all[m].bits.find(x => x.id === 'background')!.art), 'the background is over what leaves');
      if (m === 1) for (const k of [.4, .5, .6]) assert.ok(loud(go(n, m, k), a) + loud(go(n, m, k), b) > .8, `${name}: nothing is seen at ${k}`);
    }
    // The ground is behind too.
    const early = go(2, 3, .15); assert.ok(early.lastIndexOf(all[3].bits.find(x => x.id === 'ground')!.art) < early.indexOf('>Before<'), 'the ground is over what leaves');
  }
});
