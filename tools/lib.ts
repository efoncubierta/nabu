import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { registerHooks } from 'node:module';
import { dirname, join } from 'node:path';
import { pathToFileURL } from 'node:url';

/** Where Nabu is. */
export const root = join(import.meta.dirname, '..');
/** Where the work is: the folder the command was run from. */
export const workspace = process.cwd();
/** One of Nabu's own files. */
export const read = (path: string): string => readFileSync(join(root, path), 'utf8');

/** The file behind an import such as nabu/engine/draw.ts, or undefined. The same as "exports" in package.json. */
export const own = (from: string): string | undefined => { const m = from.match(/^nabu\/(engine|packs|figures|tools)\/(.+)$/); return m ? join(root, m[1] === 'engine' ? 'packages/engine/src' : m[1], m[2]) : undefined; };
// A project can be in any folder, without installing anything in it.
registerHooks({ resolve: (from, context, next) => { const file = own(from); return next(file ? pathToFileURL(file).href : from, context); } });

/** Writes files to a folder of the workspace. */
export function writeAll(folder: string, files: Record<string, string>): void {
  for (const [path, text] of Object.entries(files)) {
    const target = join(workspace, folder, path);
    mkdirSync(dirname(target), { recursive: true });
    writeFileSync(target, text);
  }
}
