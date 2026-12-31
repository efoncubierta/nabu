/**
 * What another program may use from the engine, to make its own pages, sheets or slides around scenes.
 * Nothing leaves this list or changes its meaning without a decision. The rest of the engine can change any day.
 */

/** Drawing. connect joins a style and scenes, and the result is a Drawer. dress and dye put a kit on a style, and joinKits makes one of several. dress takes sets of figures too. */
export { type AnyScene, type Kit, connect } from './index.ts';
export { type Drawer, type StillOptions, drawn, renamed, stillOf } from './pictures.ts';
export { type OwnKit, dress, dye, join as joinKits } from './kits.ts';
export type { FigureSet } from './figures/figure.ts';
export { tokens } from './tokens.ts';
export type { Letters, Style } from './style.ts';
export type { FrameOptions } from './scene.ts';

/** Playing. */
export { type Control, type Film, type Viewer, type Words, WORDS, clip, player } from './player.ts';
export { type Run, slides, speaker } from './slides.ts';
export type { SlideWords } from './slide-words.ts';
export { type Deck, type Show, type Slide, decks } from './deck.ts';

/** Drawing a slide of one's own. size gives the measures of a frame, and wide how long some words are. */
export { T, clamp, ease, esc, f1, rect, svg, v } from './draw.ts';
export { size, wide } from './boxes.ts';

/** Documents that were kept. current brings one up to date, and bare takes off what is about its file, before it is drawn. */
export { FORMAT, bare, current } from './version.ts';

/** Telling what is wrong, and in which language. */
export type { Problem } from './problems.ts';
export { langOf, wordsIn } from './words.ts';
