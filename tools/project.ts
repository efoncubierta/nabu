import { existsSync, readFileSync, readdirSync } from 'node:fs';
import { basename, join, resolve } from 'node:path';
import { pathToFileURL } from 'node:url';
import { type Deck } from '../packages/engine/src/deck.ts';
import { type SlideWords } from '../packages/engine/src/slide-words.ts';
import { type Words } from '../packages/engine/src/player.ts';
import { type OwnKit, dye, join as together } from '../packages/engine/src/kits.ts';
import { type AnyScene } from '../packages/engine/src/index.ts';
import { strangers, withFigures } from '../packages/engine/src/figures/index.ts';
import { type Schema, shape } from '../packages/engine/src/shape.ts';
import { tokens } from '../packages/engine/src/tokens.ts';
import { bare, current } from '../packages/engine/src/version.ts';
import { read, root, workspace } from './lib.ts';
import { type SetFolder, elsewhere, schemaOf, setFolders } from './sets.ts';

export type Piece = { name: string; group: string; width: number; height: number; subtitle: string; about: string };
export type Pack = {
  folder: string; title: string; /** The global that holds the kit in a page. */ namespace: string;
  fonts: { sheet: string; /** Fonts an export must not go ahead without. */ check: string[]; /** Families Google serves in one weight only. */ oneWeight: string[] };
  /** A line to show each font family with. */ samples: Record<string, string>;
  tokens: ReturnType<typeof tokens>; pieces: Piece[]; css: string; /** The module that exports kit. */ entry: string;
};
export type Project = { name: string; folder: string; title: string; lang: string; words: Partial<Words & SlideWords>; pack: Pack; /** The parts that are put on the style, if there are any. */ kit?: OwnKit; /** The sets of figures it asked for. */ sets: SetFolder[]; scenes: Record<string, AnyScene>; decks: Record<string, Deck> };

const text = (...path: string[]) => readFileSync(join(...path), 'utf8');

export function loadPack(folder: string): Pack {
  const css = [join(root, 'packages/engine/src/player.css'), join(root, 'packages/engine/src/slides.css'), join(folder, 'src/kit.css')].map(f => text(f)).join('\n');
  return { ...JSON.parse(text(folder, 'pack.json')), folder, css, tokens: tokens(text(folder, 'tokens.json')), pieces: JSON.parse(text(folder, 'src/pieces.json')), entry: join(folder, 'src/kit.js') };
}

function packFolder(project: string, pack: string): string {
  const places = pack.startsWith('.') ? [resolve(project, pack)] : [join(workspace, 'packs', pack), join(root, 'packs', pack)], found = places.find(f => existsSync(join(f, 'pack.json')));
  if (!found) throw new Error(`${project} asks for the pack ${pack}, which is not in ${places.join(' or ')}`);
  return found;
}

/** A scene, board or deck kept as JSON, the same file that the API takes. Nothing in it runs, so what is wrong is said here. */
function fromJson<A>(file: string, kind: string, sets: SetFolder[]): A {
  let doc; try { doc = JSON.parse(text(file)); } catch (e) { throw new Error(`${file}: ${(e as Error).message}`); }
  try { doc = current(doc); } catch (e) { throw new Error(`${file}: ${(e as Error).message}`); }
  const it = bare(doc).rest as any, format = kind === 'decks' ? 'deck' : 'items' in it ? 'board' : 'scene';
  const names = Object.fromEntries(sets.flatMap(s => Object.keys(s.figures).map(f => [f, {} as any]))), lost = format === 'board' ? strangers(it, { figures: names, elsewhere: elsewhere(sets) }) : [];
  if (lost.length) throw new Error(`${file}: ${lost.map(p => p.message).join('; ')}`);
  const plain = JSON.parse(read(`packages/engine/schema/${format}.json`)) as Schema, wrong = shape(format === 'board' ? withFigures(plain, sets.map(s => ({ id: s.id, schema: schemaOf(s) }))) : plain, it);
  if (wrong.length) throw new Error(`${file} is not a ${format}:\n${wrong.map(p => `  ${p.message}`).join('\n')}`);
  return it as A;
}

/** A project is a folder with project.json, scenes/ and, if there are talks, decks/. It can be anywhere: its pack is a name in packs/, here or in Nabu, or a path from the project. */
export async function loadProject(folder: string): Promise<Project> {
  const file = join(folder, 'project.json');
  if (!existsSync(file)) throw new Error(`${folder} is not a project: it has no project.json`);
  const about = JSON.parse(text(file)), [pack, ...more] = String(about.pack).split(','), found = setFolders(), sets = more.flatMap(id => found.filter(s => s.id === id)), kits = more.filter(id => !sets.some(s => s.id === id));
  /** Every file of a folder, by its path without the ending, which must also be its id. */
  const all = async <A extends { id: string }>(kind: string): Promise<Record<string, A>> => {
    const out: Record<string, A> = {};
    if (!existsSync(join(folder, kind))) return out;
    for (const f of readdirSync(join(folder, kind), { recursive: true, encoding: 'utf8' }).filter(f => /\.([jt]s|json)$/.test(f)).sort()) {
      const path = join(folder, kind, f), id = f.replace(/\.([jt]s|json)$/, ''), it = f.endsWith('.json') ? fromJson<A>(path, kind, sets) : (await import(pathToFileURL(path).href)).default as A;
      if (it?.id !== id) throw new Error(`${kind}/${f} must have the id ${id}, not ${it?.id}`);
      if (out[id]) throw new Error(`${kind}/${id} is there twice, in two kinds of file`);
      out[id] = it;
    }
    return out;
  };
  const [scenes, decks] = await Promise.all([all<AnyScene>('scenes'), all<Deck>('decks')]);
  return { lang: 'en', words: {}, ...about, name: basename(folder), folder, sets, scenes, decks, ...dressed(loadPack(packFolder(folder, pack)), kits) };
}

/** A style with the kits after its name, such as clean,everyday: the ones in kits/, here or in Nabu. A name can also be of a set of figures, in figures/, which is not for here. Their colours go into the ones of the style. */
function dressed(pack: Pack, kits: string[]): Pick<Project, 'pack' | 'kit'> {
  const kit = together(kits.map(id => { const at = [workspace, root].map(f => join(f, 'kits', `${id}.json`)), file = at.find(existsSync); if (!file) throw new Error(`there is no kit ${id} in ${at.join(' or ')}, and no set of figures called that`); return current(JSON.parse(text(file))) as OwnKit; }));
  return kit ? { kit, pack: { ...pack, tokens: tokens(dye(text(pack.folder, 'tokens.json'), kit)) } } : { pack };
}

/** The project folders given on the command line, or this folder if it is a project, or every one in its projects/. */
export function loadProjects(folders = process.argv.slice(2)): Promise<Project[]> {
  const here = join(workspace, 'projects'), all = folders.length ? folders.map(f => resolve(f)) : existsSync(join(workspace, 'project.json')) ? [workspace] : existsSync(here) ? readdirSync(here, { withFileTypes: true }).filter(d => d.isDirectory()).map(d => join(here, d.name)) : [];
  if (!all.length) throw new Error(`${workspace} has no project.json and no projects/ folder`);
  return Promise.all(all.map(loadProject));
}
