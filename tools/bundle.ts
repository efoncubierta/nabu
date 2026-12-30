import { join as path } from 'node:path';
import { pieceName } from '../packages/engine/src/index.ts';
import { root } from './lib.ts';
import { join } from './modules.ts';
import type { Piece, Project } from './project.ts';
import { elsewhere } from './sets.ts';

/** What the catalogue shows: the pieces of the pack, then every scene of the project. */
export const catalogue = (p: Project): Piece[] => [...p.pack.pieces, ...Object.entries(p.scenes).map(([id, s]) => {
  const steps = s.steps?.length ?? 1;
  return { name: pieceName(id), group: 'Scenes', width: 960, height: 1480, subtitle: `${steps} step${steps === 1 ? '' : 's'}`, about: s.alt ?? '' };
})];

/** The engine, one pack and one project's scenes, as a classic script that sets window[namespace]. */
export function bundle(p: Project): string {
  const engine = path(root, 'packages/engine/src/index.ts'), kits = path(root, 'packages/engine/src/kits.ts'), { code, names } = join([engine, p.pack.entry, kits, ...p.sets.map(s => s.entry)]);
  const extra = JSON.stringify({ kit: p.kit, lang: p.kit || p.sets.length ? p.lang : undefined, elsewhere: elsewhere(p.sets) }), dress = `${names[kits]}.dress(${names[p.pack.entry]}.kit.style, { ...${extra}, figures: [${p.sets.map(s => `${names[s.entry]}.set`).join(', ')}] });\n`;
  const header = `/* @ds-bundle: ${JSON.stringify({ format: 4, namespace: p.pack.namespace, components: catalogue(p).map(c => ({ name: c.name })) })} */\n`;
  return (`${header}(() => {\n'use strict';\n${code}${dress}window.${p.pack.namespace} = ${names[engine]}.connect(${names[p.pack.entry]}.kit, ${JSON.stringify(p.scenes)}, ${JSON.stringify(p.words)}, ${JSON.stringify(p.decks)});\n})();\n`)
    .replace(/<!--/g, '<\\!--').replace(/<\/script/gi, '<\\/script');
}
