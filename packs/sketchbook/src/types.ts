import type { Board } from 'nabu/engine/board.ts';
import type { Deck } from 'nabu/engine/deck.ts';
import type { Scene } from 'nabu/engine/scene.ts';

export type Part = 'sun' | 'cloud' | 'rain' | 'mountain' | 'river' | 'sea' | 'soil' | 'tree' | 'child';
export type Arrow = 'warms' | 'rises' | 'falls' | 'flows';

/** Checks nothing at run time; it only gives a scene its type. */
export const defineScene = (scene: Scene<Part, Arrow, 'paper', 'squares'>) => scene;
/** The same, for a board of maths. */
export const defineBoard = (board: Board) => board;
/** The same, for slides. */
export const defineDeck = (deck: Deck<Part>) => deck;
