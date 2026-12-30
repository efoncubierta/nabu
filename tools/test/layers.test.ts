// The engine knows no pack, and a pack knows no project. Run on every workspace, so each new style tests the engine again.
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import { join } from 'node:path';
import { test } from 'node:test';
import { root } from '../lib.ts';
import { open } from '../open.ts';
import { loadProjects } from '../project.ts';
import { setFolders } from '../sets.ts';

const projects = await loadProjects([]);
const files = (folder: string) => readdirSync(folder, { recursive: true, encoding: 'utf8' }).filter(f => /\.(ts|js|css|html)$/.test(f)).map(f => join(folder, f));
const text = (f: string) => readFileSync(f, 'utf8');

// The engine has its own meaning for these: the code font, and a box in the checker.
const shared = ['code', 'solid'];
// And this one is a list in a scene, so the path of a problem has it. As the name of a figure it is still not allowed.
const words = ['groups'];

test('the engine and the site name no pack, part, arrow, view, role or font', () => {
  for (const f of [...files(join(root, 'packages/engine/src')), ...files(join(root, 'apps/site/src'))]) {
    assert.doesNotMatch(text(f), /packs\/|projects\/|isometric/i, f);
    for (const { pack } of projects) {
      // The style alone: a kit is data, and has everyday words for its parts, such as clock.
      const { style } = open({ ...projects.find(p => p.pack === pack)!, kit: undefined, scenes: {}, decks: {} }).kit;
      for (const name of [pack.title, pack.namespace, ...Object.values(pack.tokens.families).map(v => v.split(',')[0].replaceAll('"', ''))]) assert.ok(!new RegExp(`(^|\\W)${name}(\\W|$)`).test(text(f)), `${f} mentions ${name}`);
      for (const word of [...Object.keys(style.parts), ...Object.keys(style.arrows), ...Object.keys(style.views)].filter(w => !shared.includes(w))) assert.doesNotMatch(text(f), new RegExp(`['"]${word}['"]`), `${f} mentions '${word}'`);
      for (const role of pack.tokens.roles) assert.doesNotMatch(text(f), new RegExp(`--${role}\\b`), `${f} uses the colour ${role}`);
    }
  }
});

test('a set of figures knows the engine and nothing else, and the engine knows no set', () => {
  const sets = setFolders();
  for (const s of sets) for (const f of files(join(s.folder, 'src'))) for (const [, from] of text(f).matchAll(/from '([^']+)'/g)) assert.match(from, /^(\.\/|nabu\/engine\/)/, `${f} imports ${from}`);
  // A class of the player, such as the clock beside its bar, is not a figure.
  for (const f of files(join(root, 'packages/engine/src'))) for (const s of sets) {
    assert.doesNotMatch(text(f), new RegExp(`from '[^']*/${s.id}/`), f);
    // A line that names both themes is about themes, and says nothing of a figure called light.
    const said = text(f).replace(/class="[^"]*"/g, '').replace(/get\('\.[^']*'\)/g, '').split('\n').filter(l => !/'light'.*'dark'/.test(l)).join('\n');
    for (const name of Object.keys(s.figures)) assert.doesNotMatch(said, new RegExp(`${words.includes(name) ? 'figure[^\\n]{0,20}' : ''}['"]${name}['"]`), `${f} mentions '${name}'`);
  }
});

test('packs know the engine, but no project and no other pack', () => {
  for (const { pack } of projects) for (const f of files(pack.folder)) {
    for (const [, from] of text(f).matchAll(/from '([^']+)'/g)) assert.match(from, /^(\.\/|\.\.\/src\/|node:|nabu\/(engine|tools)\/)/, `${f} imports ${from}`);
  }
});
