import { filled } from './fill.ts';
import type { AnyScene } from './draws.ts';
import type { Film } from './player.ts';
import type { Letters } from './style.ts';

/** Seconds from the start of a step to its sound, and from the end of that to the next step. Together they are the breath between two sentences. */
export const LEAD = .3, BREATH = .6;
/** How long a step rests after something moved in it, as in a plan. */
const REST = 1.5, /** How many times slower a movement can get. Beyond that it creeps. */ MOST = 4;

/** How long a step of a video lasts because of what is said in it. It is no part of a document, so it has a name that no document can write. */
const SAID = Symbol('said');
/** A scene whose steps last what it takes to say them. said has the seconds of the sound of each step, or nothing for one without. A step whose value goes on by itself keeps its own time too, because it was chosen for what is seen. */
export function spoken<S extends AnyScene>(s: S, said: readonly (number | null | undefined)[]): S {
  if (!said.some(x => x)) return s; const goes = (n: number) => Object.values(('runs' in s && s.runs) || {}).some(r => !r.steps || r.steps.includes(n + 1));
  return { ...s, steps: (s.steps?.length ? s.steps : [{}]).map((q, n) => { const x = said[n]; if (!x) return q; const all = LEAD + x + BREATH; return { ...q, hold: Math.max(all, goes(n) ? q.hold ?? 0 : 0), [SAID]: all }; }) } as S;
}
/** A scene whose steps last at least some seconds, for whoever knows how long a picture is looked at. Nothing in it moves more slowly. */
export const held = <S extends AnyScene>(s: S, least: readonly (number | undefined)[]): S => ({ ...s, steps: (s.steps?.length ? s.steps : [{}]).map((q, n) => least[n] ? { ...q, hold: least[n] } : q) }) as S;
/** How long a movement takes that begins `after` seconds into a step: what is usual, or as long as what is said, so that the eyes and the ears are at the same thing. many is how many go one after the other. */
export const paced = (step: object, after: number, usual: number, many = 1): number => { const all = (step as { [SAID]?: number })[SAID]; return all === undefined ? usual : Math.min(MOST * usual, Math.max(usual, (all - after - REST) / many)); };

/** The film of a video: the drawing as large as the frame allows, and its words above it. The browser puts its buttons over the foot. */
export const framed = (film: Film, say: Letters, from = 1, to = film.beats.length): Film => filled(film, { from, to, say, played: true });
