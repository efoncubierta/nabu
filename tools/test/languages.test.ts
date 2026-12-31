// The pages for native speakers have every sentence, so that nothing stays unread.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { SLIDE_WORDS } from '../../packages/engine/src/slide-words.ts';
import { WORDS } from '../../packages/engine/src/player.ts';
import { LANGS } from '../../packages/engine/src/words.ts';
import { page, parts } from '../languages.ts';

test('a page for each language has every sentence of the screens, the drawings and the figures', () => {
  let same = 0;
  for (const l of LANGS) {
    if (l === 'en') continue; const all = parts(l), first = all[0]!.rows; assert.deepEqual(first.map(r => r.id).sort(), Object.keys({ ...WORDS, ...SLIDE_WORDS }).sort()); assert.ok(first.every(r => r.is && r.where));
    const count = all.slice(1).reduce((n, p) => n + p.rows.length, 0); same ||= count; assert.equal(count, same, l); assert.ok(count > 300, `${count}`); for (const figure of ['clock', 'fraction', 'circuit', 'day']) assert.ok(all.some(p => p.title.endsWith(figure) && p.rows.length > 5), figure);
    assert.equal(page(l).match(/<textarea/g)!.length, first.length + count);
  }
});
