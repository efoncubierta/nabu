import { esc } from './draw.ts';
import type { AnyScene } from './index.ts';
import type { Film } from './player.ts';
import type { Problem } from './problems.ts';
import type { FrameOptions } from './scene.ts';
import type { Style } from './style.ts';

/** Pictures for a page that is not a scene: one drawing alone, and a scene that says something else than usual. */

/** What draws: a kit that is connected. */
export interface Drawer { style: Style; sceneFrame(s: AnyScene, seconds: number, o?: FrameOptions): string; sceneFilm(s: AnyScene): Film; problems?(s: AnyScene): Problem[] }
type Doc = Record<string, any>;

/** One part of the style by itself, in a small picture. alt is empty if it says nothing that the words around it don't. */
export function drawn(style: Style, id: string, alt: string): string {
  const view = Object.values(style.views)[0], [w, deep, h, front = deep] = view.foot(id, 0), s = Math.min(1.3, 130 / Math.max(2 * w, view.solid ? h + (w + deep) / 2 : deep + front)), cam = { x: 85, y: view.solid ? 75 + h * s / 2 : 75, s };
  return `<svg class="part" viewBox="0 0 170 150" ${alt ? `role="img" aria-label="${esc(alt)}"` : 'aria-hidden="true"'}>${view.part(cam, view.project(cam, [0, 0, 0]), id, { here: 1, rise: 1, face: 0 })}</svg>`;
}

/** A diagram with other names on some parts. What it said about them goes, and so do their names in the tall version. The alt text and the sentences of the steps stay, unless there is another alt. */
export function renamed(scene: Doc, names: Record<string, string>, alt: string | undefined = scene.alt): AnyScene {
  const has = (id: string) => Object.hasOwn(names, id), change = scene.tall?.change;
  const tall = change && Object.fromEntries(Object.entries<Doc>(change).map(([id, c]) => { if (!has(id)) return [id, c]; const { label, ...rest } = c; return [id, rest]; }));
  return { ...scene, alt, nodes: scene.nodes.map((n: Doc) => has(n.id) ? { ...n, label: names[n.id], about: '' } : n), ...(change ? { tall: { ...scene.tall, change: tall } } : {}) } as AnyScene;
}

export interface StillOptions {
  /** Other names for some parts, by id. */
  names?: Record<string, string>; alt?: string; tall?: boolean;
  /** Leaves the parts as buttons, for a page that listens. */
  viewer?: boolean;
  /** A class for some parts, by id, so that a page can give them a look of its own. */
  classes?: Record<string, string>;
}
/** A diagram as it ends, without its sentences. Every part and arrow has its id in data-id. */
export function stillOf(d: Drawer, scene: Doc, { names = {}, alt, tall = false, viewer = false, classes = {} }: StillOptions = {}): string {
  const shown = renamed(scene, names, alt), made = d.sceneFrame(shown, d.sceneFilm(shown).beats.at(-1)!.rest, { tall, caption: false, trim: true, viewer: {} });
  const dressed = made.replace(/<g data-id="([^"]+)" aria-hidden="true">/g, (all, id) => Object.hasOwn(classes, id) ? all.replace('<g', `<g class="${esc(classes[id])}"`) : all);
  return viewer ? dressed : dressed.replace(/ role="button" tabindex="0" aria-pressed="false" aria-label="[^"]*"/g, '');
}
