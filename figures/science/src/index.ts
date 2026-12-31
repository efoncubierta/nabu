import type { FigureSet } from 'nabu/engine/figures/figure.ts';
import { type CircuitItem, circuit } from './circuit.ts';
import { type DayItem, day } from './day.ts';
import { type GlobeItem, globe } from './globe.ts';
import { type HeatItem, heat } from './heat.ts';
import { type LightItem, light } from './light.ts';
import { type SeasonsItem, seasons } from './seasons.ts';

/** The figures of this set: small models of how things work. A new one is a file beside this one, its line here and in Item, and what it is in set.json. */
export const set: FigureSet = { id: 'science', figures: { circuit, light, day, heat, globe, seasons } };
/** How each one is written in a board. npm run schemas makes schema.json from this. */
export type Item = CircuitItem | LightItem | DayItem | HeatItem | GlobeItem | SeasonsItem;
