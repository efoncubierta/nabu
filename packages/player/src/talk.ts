import { decks } from '../../engine/src/deck.ts';
import { slides } from '../../engine/src/slides.ts';

/** What a page needs for slides, and for nothing else. It is loaded together with the first deck. */
export const talk = { decks, slides };
