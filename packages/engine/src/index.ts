import { board } from './board.ts';
import { type Deck, decks } from './deck.ts';
import { type Film, type Words, player } from './player.ts';
import { type AnyScene, draws } from './draws.ts';
import type { SlideWords } from './slide-words.ts';
import { type Action, sheets, slides, sliding, speaker } from './slides.ts';
import type { Style } from './style.ts';
import { wordsIn } from './words.ts';

export type { AnyScene } from './draws.ts';

/** What a pack exports as `kit`. It may add drawings of its own, as films or pieces. */
export interface Kit {
  style: Style;
  films: Record<string, Film>;
  /** Adds kit[name](el, { mode }), which draws a piece of the catalogue. */
  piece(name: string, draw: (el: HTMLElement) => void): void;
  [name: string]: any;
}

/** The name a scene has in the catalogue: a/one-gateway is OneGateway. */
export const pieceName = (id: string): string => id.split('/').at(-1)!.replace(/(^|-)(.)/g, (_, __, c) => c.toUpperCase());

/** Joins a pack and a project's scenes. The result is everything a page or the exporter needs. Without pieces, the scenes are not in the catalogue. */
export function connect(kit: Kit, scenes: Record<string, AnyScene>, words: Partial<Words & SlideWords> = {}, talks: Record<string, Deck> = {}, pieces = true): Kit {
  const said = { ...wordsIn(kit.style.lang), ...words }, made = draws(kit.style, said, board);
  Object.assign(kit, made, { scenes, words: said });
  for (const [id, scene] of Object.entries(scenes)) {
    kit.films[id] = made.sceneFilm(scene); if (!pieces) continue;
    const name = pieceName(id);
    if (kit[name]) throw new Error(`${id} can't be shown as ${name}: that name is taken`);
    kit.piece(name, el => player(el, kit.films[id], said));
  }
  const { show, checkDeck } = decks(kit.style, kit.films), of = (id: string) => { if (!talks[id]) throw new Error(`No deck called ${id}. There is: ${Object.keys(talks).join(', ')}`); return show(talks[id]); };
  return Object.assign(kit, {
    decks: talks, checkDeck, show: of,
    slides: (el: HTMLElement, id: string, actions?: Action[]) => slides(el, of(id), said, actions),
    speaker: (el: HTMLElement, id: string, ask: (what: 'next' | 'back' | 'turn', value?: string, to?: number) => void) => speaker(el, of(id), ask, said),
    /** Whether a key press belongs to a slider, and not to the talk. */
    sliding,
    sheets: (id: string) => sheets(of(id)),
  });
}
