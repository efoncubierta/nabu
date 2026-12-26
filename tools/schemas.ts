// Writes packages/engine/schema from the types in packages/engine/src/formats.ts. Run it after changing a format: npm run schemas.
import { execFileSync } from 'node:child_process';
import { mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { FORMAT } from '../packages/engine/src/version.ts';
import { root } from './lib.ts';

export const FORMATS = { scene: 'SceneFile', board: 'BoardFile', deck: 'DeckFile', kit: 'KitFile' };
export function schema(type: string): string {
  const made = JSON.parse(execFileSync(join(root, 'node_modules/.bin/ts-json-schema-generator'), ['--path', 'packages/engine/src/formats.ts', '--type', type, '--tsconfig', 'tsconfig.json', '--no-type-check'], { cwd: root, encoding: 'utf8' }));
  // The file says which editor schema and which format it follows, which is no part of the picture.
  const top = made.definitions[type]; const real = top.$ref ? made.definitions[decodeURIComponent(top.$ref.split('/').at(-1))] : top; real.properties = { $schema: { type: 'string' }, nabu: { type: 'number', const: FORMAT, description: 'The format this is written in. Without it, it is 1, the first one' }, ...real.properties };
  return `${JSON.stringify(made, null, 1)}\n`;
}
if (import.meta.main) { mkdirSync(join(root, 'packages/engine/schema'), { recursive: true }); for (const [name, type] of Object.entries(FORMATS)) writeFileSync(join(root, `packages/engine/schema/${name}.json`), schema(type)); writeFileSync(join(root, 'packages/engine/schema/format.json'), `${FORMAT}\n`); }
