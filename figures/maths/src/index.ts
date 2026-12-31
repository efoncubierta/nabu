import type { FigureSet } from 'nabu/engine/figures/figure.ts';
import { type ClockItem, clock } from './clock.ts';
import { type FractionItem, fraction } from './fraction.ts';
import { type GroupsItem, groups } from './groups.ts';
import { type NumberLineItem, numberLine } from './number-line.ts';
import { type SolidItem, solid } from './solid-shape.ts';

/** The figures of this set. A new one is a file beside this one, its line here and in Item, and what it is in set.json. */
export const set: FigureSet = { id: 'maths', figures: { fraction, clock, 'number-line': numberLine, groups, 'solid-shape': solid } };
/** How each one is written in a board. npm run schemas makes schema.json from this. */
export type Item = FractionItem | ClockItem | NumberLineItem | GroupsItem | SolidItem;
