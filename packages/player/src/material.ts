import { type AnyScene, draws } from '../../engine/src/draws.ts';
import type { Kit } from '../../engine/src/index.ts';
import type { Deck } from '../../engine/src/deck.ts';
import type { Drawer } from '../../engine/src/pictures.ts';
import { type Control, type Film, type Words, player } from '../../engine/src/player.ts';
import type { Run } from '../../engine/src/slides.ts';
import type { SlideWords } from '../../engine/src/slide-words.ts';
import { wordsIn } from '../../engine/src/words.ts';

/** Reads a material: a folder of plain files, on any host. */

/** The version of the files this reads. */
export const FORMAT = 1;

export interface Picture { light: string; dark: string }
/** material.json. Paths are relative to it. */
export interface About {
  format: number; name: string; title: string; lang: string; words?: Partial<Words & SlideWords>;
  style: { name: string; title: string; script: string; sheet: string; fonts?: string };
  scenes: Record<string, { file: string; /** Left out in older ones. */ kind?: 'scene' | 'board'; alt: string; steps: number; picture: Picture }>;
  decks: Record<string, { file: string; title: string; slides: number }>;
}
export interface Material {
  about: About; url: string;
  /** What everything here needs to look right, on something with data-theme. */
  css: string;
  /** The style, ready to draw any scene or board, for a program that makes pictures or slides of its own. */
  kit: Kit & Drawer;
  /** A scene as data. */
  data(id: string): Promise<AnyScene>;
  /** A scene, ready to play. */
  film(id: string): Promise<Film>;
  /** Plays a scene in an element of yours. It needs `css`, and data-theme on something around it. */
  scene(el: HTMLElement, id: string): Promise<Control>;
  /** The same for a deck. */
  slides(el: HTMLElement, id: string): Promise<Run>;
}

const get = async (url: string) => { const r = await fetch(url); if (!r.ok) throw new Error(`${url} answered ${r.status}`); return r; };
/** What a page has inside of the material in its own folder, by path. With it the page also works from a disk, where a browser lets no page read other files. */
const inside = (url: string): Record<string, string> => { const it = url === new URL('.', document.baseURI).href && document.querySelector('script[type="application/json"][data-nabu-files]'); return it ? JSON.parse(it.textContent!) : {}; };
/** The style is a program. One that came inside the page runs from there, unless the rules of the site only take files. */
const run = async (url: string, text?: string) => { if (text === undefined) return import(url); const blob = URL.createObjectURL(new Blob([text], { type: 'text/javascript' })); try { return await import(blob); } catch { return import(url); } finally { URL.revokeObjectURL(blob); } };
const pick = <A>(all: Record<string, A>, id: string, what: string): A => { if (!Object.hasOwn(all, id)) throw new Error(`there is no ${what} called ${id || 'nothing'}. There is: ${Object.keys(all).join(', ') || 'none'}`); return all[id]; };

/**
 * Reads a material. src is its folder. more is CSS to put after the one of the style, such as that of the controls.
 * What draws boards comes in a file of its own, at the same time as the rest. With boards: 'own' it only comes if the material has a board, for a page that draws nothing else.
 * What shows slides comes together with the first deck.
 */
export async function material(src: string, more: string[] = [], { boards = 'any' }: { boards?: 'any' | 'own' } = {}): Promise<Material> {
  const maker = () => import('../../engine/src/board.ts'), soon = boards === 'any' ? maker() : undefined; soon?.catch(() => {}); // it is waited for below
  const url = new URL(src.replace(/\/?(material\.json)?$/, '/'), document.baseURI).href, at = (path: string) => new URL(path, url).href, files = inside(url), read = async (path: string) => files[path] ?? (await get(at(path))).text(), json = async (path: string) => path in files ? JSON.parse(files[path]) : (await get(at(path))).json(), about: About = await json('material.json');
  if (about.format !== FORMAT) throw new Error(`${url} is a material of format ${about.format}, and this player reads format ${FORMAT}`);
  const [css, { kit: raw }, boarding] = await Promise.all([read(about.style.sheet), run(at(about.style.script), files[about.style.script]) as Promise<{ kit: Kit }>, soon ?? (Object.values(about.scenes).some(s => s.kind !== 'scene') ? maker() : undefined)]);
  // A page can only have fonts for the whole document, also when they are used in an element.
  const fonts = about.style.fonts && at(about.style.fonts);
  if (fonts && ![...document.querySelectorAll<HTMLLinkElement>('link[rel=stylesheet]')].some(l => l.href === fonts)) { const link = document.createElement('link'); link.rel = 'stylesheet'; link.href = fonts; document.head.append(link); }
  const words = { ...wordsIn(about.lang), ...about.words }, kit = { style: raw.style, films: {}, scenes: {}, words, piece() {}, ...draws(raw.style, words, boarding?.board) } as Kit & Drawer;
  // A failure may be the network, so it can be tried again.
  const once = <A>(make: (id: string) => Promise<A>) => { const all = new Map<string, Promise<A>>(); return (id: string) => { let it = all.get(id); if (!it) { it = make(id); all.set(id, it); it.catch(() => all.delete(id)); } return it; }; };
  const data = once<AnyScene>(async id => json(pick(about.scenes, id, 'scene').file)), film = once<Film>(async id => kit.sceneFilm(await data(id)));
  return {
    about, url, css: [css, ...more].join('\n'), kit, data, film,
    scene: async (el, id) => player(el, await film(id), words),
    async slides(el, id) {
      const file = pick(about.decks, id, 'deck').file, [deck, { talk: { decks, slides } }]: [Deck, typeof import('./talk.ts')] = await Promise.all([json(file), import('./talk.ts')]), used = [...new Set(deck.slides.flatMap(s => 'scene' in s ? [s.scene] : []))];
      return slides(el, decks(raw.style, Object.fromEntries(await Promise.all(used.map(async s => [s, await film(s)])))).show(deck, true), words);
    },
  };
}
