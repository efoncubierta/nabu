// What a deck does beyond its words: how one slide takes the place of another, scenes that fill a slide, pictures, and the newer layouts.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { kit as clean } from '../../../packs/clean/src/kit.js';
import { kit as sketchbook } from '../../../packs/sketchbook/src/kit.js';
import { CHANGES, between } from '../src/change.ts';
import { decks } from '../src/deck.ts';
import type { Style } from '../src/style.ts';

const STYLES = [clean, sketchbook].map(k => k.style as Style), make = (style = STYLES[0]!, films = {}) => decks(style, films), deck = (slides: object[], more: object = {}): any => ({ id: 'test', title: 'A test', slides, ...more });
const one = { layout: 'title', title: 'One' }, two = { layout: 'title', title: 'Two' };

test('a change starts with one picture and ends with the other, to the letter', () => {
  const { slides } = make().show(deck([one, two])), [a, b] = slides.map(s => s.film.frame(s.film.beats[0]!.rest, false)) as [string, string];
  for (const how of CHANGES) { assert.equal(between(a, b, how, 0), how === 'cut' ? b : a, how); assert.equal(between(a, b, how, 1), b, how); if (how !== 'cut') { const mid = between(a, b, how, .5); assert.match(mid, />One</); assert.match(mid, />Two</); assert.match(mid, /^<svg viewBox="0 0 1280 720" role="img" aria-label="Two">/); } }
  assert.match(between(a, b, 'fade', .5), /<g opacity="0.5">/); assert.match(between(a, b, 'push', .5), /translate\(-640 0\)[^]*translate\(640 0\)/); assert.match(between(a, b, 'push', .5, true), /translate\(640 0\)[^]*translate\(-640 0\)/);
});
test('the change of the deck is that of every slide but the first, unless one says its own', () => {
  const how = (d: object) => make().show(d as any).slides.map(s => s.change?.how); assert.deepEqual(how(deck([one, two, one])), [undefined, undefined, undefined]);
  assert.deepEqual(how(deck([one, two, { ...one, change: 'push' }, { ...two, change: 'cut' }], { change: 'fade' })), [undefined, 'fade', 'push', undefined]); assert.equal(make().show(deck([one, two], { change: 'fade' })).slides[1]!.change!.time, STYLES[0]!.motion.change);
  assert.match(make().checkDeck(deck([one], { change: 'spin' })).join(), /no change called spin/); assert.match(make().checkDeck(deck([{ ...one, change: 'spin' }])).join(), /slide 1: there is no change called spin/);
});
