import { existsSync, readFileSync, readdirSync } from 'node:fs';
import { join } from 'node:path';
import type { Schema } from '../packages/engine/src/shape.ts';
import { root, workspace } from './lib.ts';

/** A set of figures, as its folder says: figures/<id>, with set.json, schema.json, guide.md and src/index.ts. */
export interface SetFolder { id: string; folder: string; title: string; about: string; /** Every figure in it, and what it is for. */ figures: Record<string, string>; /** The module that exports set. */ entry: string }

/** The sets that there are: those of the folder it works on, and then the ones that come with Nabu. */
export function setFolders(places = [workspace, root]): SetFolder[] {
  const out = new Map<string, SetFolder>();
  for (const place of places) for (const d of existsSync(join(place, 'figures')) ? readdirSync(join(place, 'figures')).sort() : []) {
    const folder = join(place, 'figures', d), about = join(folder, 'set.json');
    if (!out.has(d) && existsSync(about)) out.set(d, { ...JSON.parse(readFileSync(about, 'utf8')), id: d, folder, entry: join(folder, 'src/index.ts') });
  }
  return [...out.values()];
}
export const schemaOf = (s: SetFolder): Schema => JSON.parse(readFileSync(join(s.folder, 'schema.json'), 'utf8'));
/** The figures that are in none of some sets, each with the set it is in. */
export const elsewhere = (here: SetFolder[], all = setFolders()): Record<string, string> => Object.fromEntries(all.filter(s => !here.some(h => h.id === s.id)).flatMap(s => Object.keys(s.figures).map(f => [f, s.id])));
