import assert from 'node:assert/strict';
import { test } from 'node:test';
import { readFileSync } from 'node:fs';
import { dye } from '../src/kits.ts';
import { contrast, tokens } from '../src/tokens.ts';

test('contrast matches the WCAG reference values', () => {
  assert.equal(contrast('#000000', '#ffffff').toFixed(2), '21.00');
  assert.equal(contrast('#777777', '#ffffff').toFixed(2), '4.48');
});

test('a line in any colour shows on the page, and one that shows already keeps its colour', () => {
  for (const pack of ['clean', 'sketchbook']) for (const light of ['#fff3b0', '#101010', '#8a4fff', '#ffffff']) {
    const source = readFileSync(new URL(`../../../packs/${pack}/tokens.json`, import.meta.url), 'utf8'), t = tokens(dye(source, { id: 'k', title: 'K', about: 'K.', base: pack, colours: { mine: { light, use: 'x' } } }));
    for (const theme of t.themes) for (const role of t.roles) {
      const line = t.line(role, theme); for (const ground of ['bg', 'raised']) assert.ok(contrast(line, t.colour(ground, theme)) >= 3, `${pack} ${theme} ${role} ${line}`);
      if (['bg', 'raised'].every(g => contrast(t.colour(role, theme), t.colour(g, theme)) >= 3)) assert.equal(line, t.colour(role, theme)); assert.ok(t.css().includes(`--line_${role}: ${line};`));
    }
  }
});
