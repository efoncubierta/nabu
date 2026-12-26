// Nabu as a library, for programs that put scenes in pages of their own: npm run library. JavaScript and its types, the styles of this repository and the kits.
import { execFileSync } from 'node:child_process';
import { cpSync, mkdirSync, readFileSync, readdirSync, rmSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { root } from './lib.ts';

/** Writes the package into a folder, which is emptied first. */
export function library(to: string): void {
  rmSync(to, { recursive: true, force: true }); mkdirSync(to, { recursive: true });
  execFileSync(join(root, 'node_modules/.bin/tsc'), ['--ignoreConfig', '--target', 'es2024', '--module', 'nodenext', '--lib', 'esnext,dom,dom.iterable', '--strict', '--skipLibCheck', '--types', '', '--rewriteRelativeImportExtensions', '--declaration', '--rootDir', 'packages', '--outDir', join(to, 'lib'), 'packages/engine/src/public.ts', 'packages/player/src/material.ts'], { cwd: root, stdio: 'pipe', encoding: 'utf8' });
  for (const css of ['player.css', 'slides.css']) cpSync(join(root, 'packages/engine/src', css), join(to, css));
  cpSync(join(root, 'kits'), join(to, 'kits'), { recursive: true });
  for (const pack of readdirSync(join(root, 'packs'))) {
    const folder = join(to, 'packs', pack); cpSync(join(root, 'packs', pack), folder, { recursive: true, filter: f => !f.endsWith('.ts') });
    // A style names the engine as nabu/engine. Here both are in one package, and the engine is closed from outside.
    for (const f of readdirSync(join(folder, 'src')).filter(f => f.endsWith('.js'))) { const at = join(folder, 'src', f); writeFileSync(at, readFileSync(at, 'utf8').replace(/(['"])nabu\/engine\/([a-z-]+)\.ts\1/g, "'../../../lib/engine/src/$2.js'")); }
  }
  const { version, description } = JSON.parse(readFileSync(join(root, 'package.json'), 'utf8'));
  writeFileSync(join(to, 'package.json'), `${JSON.stringify({ name: 'nabu', version, description, private: true, type: 'module', sideEffects: false, exports: { '.': { types: './lib/engine/src/public.d.ts', default: './lib/engine/src/public.js' }, './material': { types: './lib/player/src/material.d.ts', default: './lib/player/src/material.js' }, './player.css': './player.css', './slides.css': './slides.css', './packs/*': './packs/*', './kits/*': './kits/*' } }, null, 2)}\n`);
}
if (import.meta.main) {
  const to = join(root, 'dist/library/nabu'); library(to);
  console.log(join(root, 'dist/library', execFileSync('npm', ['pack', to, '--pack-destination', join(root, 'dist/library'), '--silent'], { encoding: 'utf8' }).trim()));
}
