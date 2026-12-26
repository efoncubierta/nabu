// What another program may use from the engine. It is a promise, so a change here is a decision.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import * as nabu from '../src/public.ts';
// @ts-ignore a pack is JavaScript
import { kit as raw } from '../../../packs/sketchbook/src/kit.js';

const scene = JSON.parse(readFileSync(new URL('../../../packs/sketchbook/examples/scene.json', import.meta.url), 'utf8'));
const kit: any = nabu.connect({ ...raw, films: {} }, { [scene.id]: scene }), film = kit.sceneFilm(scene);
const [first, second] = scene.nodes, names = { [first.id]: '1' };

test('What others may use has not lost anything', () => {
  assert.deepEqual(Object.keys(nabu).sort(), ['FORMAT', 'T', 'WORDS', 'bare', 'clamp', 'clip', 'connect', 'current', 'decks', 'dress', 'drawn', 'dye', 'ease', 'esc', 'f1', 'joinKits', 'langOf', 'player', 'rect', 'renamed', 'size', 'slides', 'speaker', 'stillOf', 'svg', 'tokens', 'v', 'wide', 'wordsIn'].sort());
});

test('One drawing of a style has a name for who cannot see it, or none if it says nothing new', () => {
  assert.match(nabu.drawn(kit.style, first.kind, 'A <star>'), /^<svg[^>]*role="img" aria-label="A &lt;star>"/);
  assert.match(nabu.drawn(kit.style, first.kind, ''), /^<svg[^>]*aria-hidden="true"/);
});

test('A renamed scene keeps the old names nowhere, and leaves the original alone', () => {
  const told = { ...scene, nodes: [{ ...first, label: 'Secret', about: 'Secret things.' }, ...scene.nodes.slice(1)], tall: { ...scene.tall, change: { ...scene.tall.change, [first.id]: { label: 'Secret' } } } }, before = structuredClone(told);
  const out = nabu.renamed(told, names, 'A picture.') as any;
  assert.equal(out.nodes[0].label, '1'); assert.equal(out.alt, 'A picture.'); assert.deepEqual(out.nodes[1], second);
  assert(!JSON.stringify(out).includes('Secret')); assert.deepEqual(told, before);
  for (const tall of [false, true]) for (const viewer of [false, true]) assert(!nabu.stillOf(kit, told, { names, alt: 'A picture.', tall, viewer }).includes('Secret'), `${tall} ${viewer}`);
});

test('A still can be chosen from only if it is asked to', () => {
  assert.match(nabu.stillOf(kit, scene, { viewer: true }), /role="button"/); assert.doesNotMatch(nabu.stillOf(kit, scene), /role="button"|tabindex/);
  assert.match(nabu.stillOf(kit, scene, { names, classes: { [first.id]: 'asked' } }), new RegExp(`<g class="asked" data-id="${first.id}"`));
});

test('Some steps of a film play like a film of their own', () => {
  const part = nabu.clip(film, 2, 3);
  assert.deepEqual([part.beats.length, part.beats[0].from], [2, 0]); assert.equal(part.frame(part.beats[1].rest, false), film.frame(film.beats[2].rest, false));
  assert.equal(nabu.clip(film), film);
});
