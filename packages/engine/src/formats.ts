import type { Board } from './board.ts';
import type { Deck } from './deck.ts';
import type { OwnKit } from './kits.ts';
import type { Scene } from './scene.ts';

/** The files a project holds, in any style, and the kit it can be drawn with. tools/schemas.ts turns these into packages/engine/schema. */
export type SceneFile = Scene<string, string, string, string>;
export type BoardFile = Board;
export type DeckFile = Deck<string>;
export type KitFile = OwnKit;
