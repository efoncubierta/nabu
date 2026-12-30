// What the tests of this set share: a board with one figure, in both styles, and a way to measure what is drawn.
import assert from 'node:assert/strict';
import { kit as clean } from '../../../packs/clean/src/kit.js';
import { kit as sketchbook } from '../../../packs/sketchbook/src/kit.js';
import { connect } from '../../../packages/engine/src/index.ts';
import { dress } from '../../../packages/engine/src/kits.ts';
import { LANGS, speak } from '../../../packages/engine/src/words.ts';
import { set } from '../src/index.ts';

for (const k of [clean, sketchbook] as any[]) dress(k.style, { figures: [set] });
const raw = clean as any;
export const kit: any = connect({ ...raw, films: {} }, {}), pencil: any = connect({ ...sketchbook as any, films: {} }, {});
export const maker = (figure: string) => (w: object, more: object = {}, rest: object = {}): any => ({ id: 'test', items: [{ id: 'f', kind: 'figure', figure, with: w, ...more }], steps: [{ name: 'One', say: ['Look.'] }], ...rest });
export const slider = (from: number, to: number, step: number, more: object = {}) => ({ name: 'It', with: 'f', from, to, step, digits: 3, say: ['Move it.'], ...more });
export const live = (s: object, values: object = {}, tall = false, k = kit): string => { const f = k.sceneFilm(s); return f.frame(f.beats.at(-1).rest, tall, { values }); };
export const alt = (svg: string) => svg.match(/aria-label="([^"]*)"/)![1];
export const heard = (s: object, values: object = {}) => alt(live(s, values));
/** All that a page tells apart from its lines: names, ids and what is written, in one text. */
export const told = (svg: string) => [...svg.matchAll(/(?:aria-label|data-id)="([^"]*)"|<text[^>]*>([^<]*)/g)].map(m => m[1] ?? m[2]).join(' ');
export const refused = (s: object, pattern: RegExp) => assert.match(kit.checkScene(s).join('\n'), pattern);
/** The checker finds nothing, in both styles, wide and tall, wherever a slider goes, and nothing is drawn that is no number. */
export const sound = (s: object) => { for (const k of [kit, pencil]) { assert.deepEqual(k.checkScene(s), [], JSON.stringify(s)); for (const tall of [false, true]) assert.doesNotMatch(live(s, {}, tall, k), /NaN|undefined|Infinity/); } };
/** The pieces that can be chosen and so have a name: where each one is, and how strong its colour is. */
export const pieces = (svg: string) => Object.fromEntries([...svg.matchAll(/<g data-id="([^"]+)"[^>]*>(.*?)(?=<g data-id|<\/svg>)/gs)].map(([, id, all]) => {
  const at = [...all.match(/<path d="([^"]+)"/)![1].matchAll(/(-?[\d.]+) (-?[\d.]+)/g)].map(m => [+m[1], +m[2]]), xs = at.map(p => p[0]), ys = at.map(p => p[1]), left = Math.min(...xs), right = Math.max(...xs), high = Math.min(...ys), low = Math.max(...ys);
  return [id, { left, right, high, low, wide: right - left, tall: low - high, x: (left + right) / 2, y: (high + low) / 2, at, paint: (m => m ? +(m[1] ?? 1) : 0)(all.match(/pointer-events="all"\/>(?:<g opacity="([\d.]+)">)?<path[^>]*fill="var/)) }];
}));
export const near = (a: number, b: number, by: number, why = '') => assert.ok(Math.abs(a - b) <= by, `${why} ${a} is not ${b}`);
/** How much of the room that a board leaves free is used, across and up, with its words. */
export const fills = (s: object, tall = false, k = kit) => {
  const svg = live(s, {}, tall, k), at = [...svg.matchAll(/ d="([^"]+)"/g)].flatMap(m => [...m[1].matchAll(/(-?[\d.]+) (-?[\d.]+)/g)].map(p => [+p[1], +p[2]])), top = tall ? 210 : 180;
  for (const [, x, y, size, text] of svg.matchAll(/<text x="([\d.]+)" y="([\d.]+)"[^>]*font-size="([\d.]+)"[^>]*>([^<]+)/g)) if (+y > top) at.push([+x, +y], [+x + text.length * +size / 2, +y]);
  const [w, h] = tall ? [630, 700] : [1140, 500], long = (i: number) => Math.max(...at.map(p => p[i])) - Math.min(...at.map(p => p[i])); return Math.max(long(0) / w, long(1) / h);
};
/** Says itself in six languages, each with words of its own, and what it says when asked for the meaning starts with what there is to see. */
export function sixTongues(boards: any[]) {
  for (const s of boards) { const seen = new Set<string>(); for (const lang of LANGS) { const undo = speak(raw.style, lang); try {
    const k: any = connect({ ...raw, films: {} }, {}), say = (tells: string) => alt(live({ ...s, items: s.items.map((it: object) => ({ ...it, tells })) }, {}, false, k)), look = say('look'), value = say('value');
    for (const text of [look, value]) assert.doesNotMatch(text, /[{}]|undefined|NaN/); assert.ok(!seen.has(look), look); seen.add(look); assert.ok(value.length >= look.length, value);
  } finally { undo(); } } }
}
