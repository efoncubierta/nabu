import type { Board, board } from './board.ts';
import type { Film, Words } from './player.ts';
import { type FrameOptions, type Scene, engine } from './scene.ts';
import { type Problem, gather, repair } from './problems.ts';
import type { SlideWords } from './slide-words.ts';
import type { Style } from './style.ts';
import { wordsIn } from './words.ts';

/** What a project's file can hold: a diagram of parts, or a board of maths. */
export type AnyScene = Scene | Board;

/** What draws the scenes of a style. The maker of boards is given to it, because it is a third of the engine, and a page without boards can do without. */
export function draws(style: Style, words: Partial<Words & SlideWords> = {}, maker?: typeof board) {
  const diagrams = engine(style), said = { ...wordsIn(style.lang), ...words }, boards = maker?.(style, said);
  const by = (s: AnyScene): any => { if (!('items' in s)) return diagrams; if (!boards) throw new Error(`${s.id} is a board, and what draws boards was not loaded`); return boards; };
  return {
    sceneFrame: (s: AnyScene, t: number, o?: FrameOptions): string => by(s).sceneFrame(s, t, o), sceneStill: (s: AnyScene, step?: number, o?: FrameOptions): string => by(s).sceneStill(s, step, o),
    checkScene: (s: AnyScene): string[] => by(s).checkScene(s),
    /** A place for every part that has none. A board has its own way. */
    placed: (s: AnyScene): AnyScene => 'items' in s ? s : diagrams.placed(s),
    /** The same as data. */
    problems: (s: AnyScene): Problem[] => gather(s, by(s).findings(s)),
    /** The same, with small changes that clear as many as they can. */
    repair: (s: AnyScene) => repair(s, d => gather(d, by(d).findings(d))), sceneFilm: (s: AnyScene): Film => by(s).sceneFilm(s),
  };
}
