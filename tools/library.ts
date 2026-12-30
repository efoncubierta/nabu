// Nabu as a library, for programs that put scenes in pages of their own: npm run library. JavaScript and its types, and the styles, the kits and the sets of figures of this repository.
import { execFileSync } from 'node:child_process';
import { cpSync, mkdirSync, mkdtempSync, readFileSync, readdirSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { root } from './lib.ts';
import { setFolders } from './sets.ts';

/** A style and a set name the engine as nabu/engine. Here all of it is in one package, and the engine is closed from outside. */
const inside = (file: string, engine: string, ending: string) => writeFileSync(file, readFileSync(file, 'utf8').replace(/(['"])nabu\/engine\/([a-z/-]+)\.ts\1/g, `'${engine}/$2.${ending}'`));

/** Writes the package into a folder, which is emptied first. */
export function library(to: string): void {
  rmSync(to, { recursive: true, force: true }); mkdirSync(to, { recursive: true });
  const from = mkdtempSync(join(tmpdir(), 'nabu-source-')), sets = setFolders([root]);
  try {
    writeFileSync(join(from, 'package.json'), '{ "type": "module" }');
    for (const part of ['engine', 'player']) cpSync(join(root, 'packages', part, 'src'), join(from, part, 'src'), { recursive: true });
    for (const s of sets) { const to = join(from, 'figures', s.id); cpSync(join(s.folder, 'src'), to, { recursive: true }); for (const f of readdirSync(to)) inside(join(to, f), '../../engine/src', 'ts'); }
    execFileSync(join(root, 'node_modules/.bin/tsc'), ['--ignoreConfig', '--target', 'es2024', '--module', 'nodenext', '--lib', 'esnext,dom,dom.iterable', '--strict', '--skipLibCheck', '--types', '', '--rewriteRelativeImportExtensions', '--declaration', '--rootDir', '.', '--outDir', join(to, 'lib'), 'engine/src/public.ts', 'player/src/material.ts', ...sets.map(s => `figures/${s.id}/index.ts`)], { cwd: from, stdio: 'pipe', encoding: 'utf8' });
  } finally { rmSync(from, { recursive: true, force: true }); }
  for (const css of ['player.css', 'slides.css']) cpSync(join(root, 'packages/engine/src', css), join(to, css));
  cpSync(join(root, 'kits'), join(to, 'kits'), { recursive: true });
  for (const pack of readdirSync(join(root, 'packs'))) {
    const folder = join(to, 'packs', pack); cpSync(join(root, 'packs', pack), folder, { recursive: true, filter: f => !f.endsWith('.ts') });
    for (const f of readdirSync(join(folder, 'src')).filter(f => f.endsWith('.js'))) inside(join(folder, 'src', f), '../../../lib/engine/src', 'js');
  }
  const { version, description } = JSON.parse(readFileSync(join(root, 'package.json'), 'utf8'));
  writeFileSync(join(to, 'package.json'), `${JSON.stringify({ name: 'nabu', version, description, private: true, type: 'module', sideEffects: false, exports: { '.': { types: './lib/engine/src/public.d.ts', default: './lib/engine/src/public.js' }, './material': { types: './lib/player/src/material.d.ts', default: './lib/player/src/material.js' }, './figures/*': { types: './lib/figures/*/index.d.ts', default: './lib/figures/*/index.js' }, './player.css': './player.css', './slides.css': './slides.css', './packs/*': './packs/*', './kits/*': './kits/*' } }, null, 2)}\n`);
}
if (import.meta.main) {
  const to = join(root, 'dist/library/nabu'); library(to);
  console.log(join(root, 'dist/library', execFileSync('npm', ['pack', to, '--pack-destination', join(root, 'dist/library'), '--silent'], { encoding: 'utf8' }).trim()));
}
