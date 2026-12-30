// Writes packages/engine/schema from the types in packages/engine/src/formats.ts, and the schema.json of every set of figures from its Item. Run it after changing a format or a figure: npm run schemas, or nabu schemas for the sets in the folder of your own.
import { execFileSync } from 'node:child_process';
import { mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { FORMAT } from '../packages/engine/src/version.ts';
import { root, workspace } from './lib.ts';
import { type SetFolder, setFolders } from './sets.ts';

export const FORMATS = { scene: 'SceneFile', board: 'BoardFile', deck: 'DeckFile', kit: 'KitFile' };
const from = (path: string, type: string) => JSON.parse(execFileSync(join(root, 'node_modules/.bin/ts-json-schema-generator'), ['--path', path, '--type', type, '--tsconfig', 'tsconfig.json', '--no-type-check'], { cwd: root, encoding: 'utf8' }));
const text = (made: object) => `${JSON.stringify(made, null, 1)}\n`;
/** The format of the figures of a set, for the place of an item of a board. */
export const setSchema = (s: SetFolder): string => text(from(s.entry, 'Item'));
export function schema(type: string): string {
  const made = from('packages/engine/src/formats.ts', type);
  // The file says which editor schema and which format it follows, which is no part of the picture.
  const top = made.definitions[type]; const real = top.$ref ? made.definitions[decodeURIComponent(top.$ref.split('/').at(-1))] : top; real.properties = { $schema: { type: 'string' }, nabu: { type: 'number', const: FORMAT, description: 'The format this is written in. Without it, it is 1, the first one' }, ...real.properties };
  return text(made);
}
for (const s of import.meta.main ? setFolders([workspace]) : []) writeFileSync(join(s.folder, 'schema.json'), setSchema(s));
if (import.meta.main && workspace === root) { mkdirSync(join(root, 'packages/engine/schema'), { recursive: true }); for (const [name, type] of Object.entries(FORMATS)) writeFileSync(join(root, `packages/engine/schema/${name}.json`), schema(type)); writeFileSync(join(root, 'packages/engine/schema/format.json'), `${FORMAT}\n`); }
