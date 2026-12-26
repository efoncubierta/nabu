import type { Board } from 'nabu/engine/board.ts';
import type { Deck } from 'nabu/engine/deck.ts';
import type { Scene } from 'nabu/engine/scene.ts';

export type Part = 'person' | 'task' | 'choice' | 'note' | 'result' | 'thing';
export type Arrow = 'flows' | 'answers' | 'needs' | 'becomes';

/** Checks nothing at run time; it only gives a scene its type. */
export const defineScene = (scene: Scene<Part, Arrow, 'flat', 'squares' | 'dots'>) => scene;
/** The same, for a board of maths. */
export const defineBoard = (board: Board) => board;
/** The same, for slides. */
export const defineDeck = (deck: Deck<Part>) => deck;
