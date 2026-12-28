import { type AnyScene, type Kit, connect } from '../../engine/src/index.ts';
import { type Deck, decks } from '../../engine/src/deck.ts';
import type { Drawer } from '../../engine/src/pictures.ts';
import { type Control, type Film, type Words, player } from '../../engine/src/player.ts';
import { type Run, type SlideWords, slides } from '../../engine/src/slides.ts';
import { wordsIn } from '../../engine/src/words.ts';

/** Reads a material: a folder of plain files, on any host. */

/** The version of the files this reads. */
export const FORMAT = 1;

export interface Picture { light: string; dark: string }
/** material.json. Paths are relative to it. */
export interface About {
  format: number; name: string; title: string; lang: string; words?: Partial<Words & SlideWords>;
  style: { name: string; title: string; script: string; sheet: string; fonts?: string };
  scenes: Record<string, { file: string; alt: string; steps: number; picture: Picture }>;
  decks: Record<string, { file: string; title: string; slides: number }>;
}
export interface Material {
  about: About; url: string;
  /** What everything here needs to look right, on something with data-theme. */
  css: string;
  /** The style, ready to draw, for a program that makes pictures or slides of its own. */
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
const pick = <A>(all: Record<string, A>, id: string, what: string): A => { if (!Object.hasOwn(all, id)) throw new Error(`there is no ${what} called ${id || 'nothing'}. There is: ${Object.keys(all).join(', ') || 'none'}`); return all[id]; };

/** Reads a material. src is its folder. more is CSS to put after the one of the style, such as that of the controls. */
export async function material(src: string, more: string[] = []): Promise<Material> {
  const url = new URL(src.replace(/\/?(material\.json)?$/, '/'), document.baseURI).href, about: About = await (await get(`${url}material.json`)).json(), at = (path: string) => new URL(path, url).href;
  if (about.format !== FORMAT) throw new Error(`${url} is a material of format ${about.format}, and this player reads format ${FORMAT}`);
  const [css, { kit: raw }] = await Promise.all([get(at(about.style.sheet)).then(r => r.text()), import(at(about.style.script)) as Promise<{ kit: Kit }>]);
  // A page can only have fonts for the whole document, also when they are used in an element.
  const fonts = about.style.fonts && at(about.style.fonts);
  if (fonts && ![...document.querySelectorAll<HTMLLinkElement>('link[rel=stylesheet]')].some(l => l.href === fonts)) { const link = document.createElement('link'); link.rel = 'stylesheet'; link.href = fonts; document.head.append(link); }
  const words = { ...wordsIn(about.lang), ...about.words }, kit = connect({ style: raw.style, films: {}, piece() {} }, {}, words) as Kit & Drawer;
  // A failure may be the network, so it can be tried again.
  const once = <A>(make: (id: string) => Promise<A>) => { const all = new Map<string, Promise<A>>(); return (id: string) => { let it = all.get(id); if (!it) { it = make(id); all.set(id, it); it.catch(() => all.delete(id)); } return it; }; };
  const data = once<AnyScene>(async id => (await get(at(pick(about.scenes, id, 'scene').file))).json()), film = once<Film>(async id => kit.sceneFilm(await data(id)));
  return {
    about, url, css: [css, ...more].join('\n'), kit, data, film,
    scene: async (el, id) => player(el, await film(id), words),
    async slides(el, id) {
      const deck: Deck = await (await get(at(pick(about.decks, id, 'deck').file))).json(), used = [...new Set(deck.slides.flatMap(s => 'scene' in s ? [s.scene] : []))];
      return slides(el, decks(raw.style, Object.fromEntries(await Promise.all(used.map(async s => [s, await film(s)])))).show(deck, true), words);
    },
  };
}
