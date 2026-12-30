#!/usr/bin/env node
// The nabu command. It works on the folder it is run from: its packs/, its projects/, and what it writes to dist/.
import { spawn, spawnSync } from 'node:child_process';
import { existsSync, globSync, mkdirSync } from 'node:fs';
import { basename, dirname, join } from 'node:path';

const root = join(import.meta.dirname, '..'), [command, ...rest] = process.argv.slice(2), quiet = '--disable-warning=ExperimentalWarning';
const HELP = `nabu: describe a scene once, and get pictures, a step-by-step player, slides and video.

  nabu dev [folder…]      every project's catalogue, at http://localhost:4321
  nabu build [folder…]    the same as files, in dist/<project>/site
  nabu json [folder…]     scenes and decks as JSON, to save in a server
  nabu schemas            the format of the figures in your figures/, after a change in one
  nabu test               the checks every style and scene must pass
  nabu image -scene …     PNG or SVG, in dist/<project>/images   (-h lists the options)
  nabu video -scene …     MP4, in dist/<project>/video           (-h lists the options)

Run it in a folder with projects/, or in a project. Add packs/ for styles of your own.`;

/** Runs a program to its end, and stops with it if it fails. */
const run = (program, args) => { const { status, error } = spawnSync(program, args, { stdio: 'inherit' }); if (error) fail(`${program}: ${error.message}`); if (status) process.exit(status); };
const fail = why => { console.error(`nabu: ${why}`); process.exit(1); };
const tool = (name, ...args) => run(process.execPath, [quiet, join(root, 'tools', name), ...args]);

/** The exporter, compiled again if Go is here, which takes no time when nothing changed. */
function exporter() {
  const out = join(root, 'dist/nabu-export'), { status, error } = spawnSync('go', ['build', '-C', root, '-o', out, './cmd/nabu-export'], { stdio: 'inherit' });
  if (error && !existsSync(out)) fail('pictures and video need Go, to compile the exporter once');
  if (status) process.exit(status);
  mkdirSync(dirname(out), { recursive: true }); return out;
}

/** Builds, then exports. If there is only one project, nobody has to name it. */
function draw(what) {
  if (rest.some(a => /^--?h(elp)?$/.test(a))) return run(exporter(), [what, '-h']);
  tool('build.ts');
  const named = rest.some(a => /^--?(project|page)(=|$)/.test(a)), all = existsSync('project.json') ? [basename(process.cwd())] : globSync('projects/*/project.json').map(f => basename(dirname(f)));
  run(exporter(), [what, ...(!named && all.length === 1 ? ['-project', all[0]] : []), ...rest]);
}

const commands = {
  dev() {
    const watched = [...['packages', 'packs', 'figures', 'apps', 'tools'].map(f => join(root, f)), ...(rest.length ? rest : ['packs', 'figures', 'projects', 'scenes', 'decks'])].filter(f => existsSync(f));
    const child = spawn(process.execPath, [quiet, ...watched.map(f => `--watch-path=${f}`), join(root, 'tools/dev.ts'), ...rest], { stdio: 'inherit' });
    for (const s of ['SIGINT', 'SIGTERM']) process.on(s, () => child.kill(s));
    child.on('exit', code => process.exit(code ?? 0));
  },
  build() { tool('build.ts', ...rest); },
  json() { tool('json.ts', ...rest); },
  schemas() { tool('schemas.ts'); },
  test() { run(process.execPath, [quiet, '--test', ...rest, ...['checks', 'layers'].map(f => join(root, `tools/test/${f}.test.ts`)), ...globSync('{packs,figures}/*/test/*.test.ts')]); },
  image: () => draw('image'),
  video: () => draw('video'),
};
if (!command || ['help', '-h', '--help'].includes(command)) console.log(HELP);
else if (Object.hasOwn(commands, command)) commands[command]();
else { console.error(HELP); fail(`there is no command called ${command}`); }
