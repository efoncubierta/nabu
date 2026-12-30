// Numbers inside a part, drawn as lines: the face of a clock, and euro coins and notes. A part has no letters, because each language and each style has its own,
// but a number on a coin is the coin. As lines they are data like everything else in a kit, and every pen draws them.
// node tools/figures.ts writes the parts into kits/. Their names and words are in the kits, and are not touched.
import { readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import type { Shape } from '../packages/engine/src/kits.ts';
import { root } from './lib.ts';

type P = [number, number];
const f = (n: number) => Math.round(n * 10) / 10 || 0;
/** Part of an oval, in degrees: 0 is to the right, and 90 down. */
const arc = (x: number, y: number, rx: number, ry: number, from: number, to: number): P[] => { const n = Math.ceil(Math.abs(to - from) / 24); return Array.from({ length: n + 1 }, (_, i) => { const a = (from + (to - from) * i / n) * Math.PI / 180; return [x + rx * Math.cos(a), y + ry * Math.sin(a)]; }); };
const six: P[] = [...arc(.52, .7, .5, .7, 280, 180), ...arc(.3, .7, .28, .3, 180, -180)];
/** Each one is 0.6 wide and 1 high, from its left top corner. A 1 is half as wide. */
const SIGNS: Record<string, P[][]> = {
  0: [arc(.3, .5, .28, .5, -90, 270)], 1: [[[0, .22], [.28, 0], [.28, 1]]], 2: [[...arc(.3, .28, .27, .28, 190, 385), [.02, 1], [.6, 1]]],
  3: [[...arc(.28, .25, .25, .25, 205, 450), ...arc(.28, .74, .29, .26, -90, 155)]], 4: [[[.44, 1], [.44, 0], [0, .68], [.6, .68]]], 5: [[[.53, 0], [.1, 0], [.06, .45], ...arc(.28, .68, .29, .32, -130, 145)]],
  6: [six], 7: [[[.02, 0], [.58, 0], [.22, 1]]], 8: [[...arc(.3, .25, .23, .25, 90, 450), ...arc(.3, .75, .28, .25, -90, 270)]], 9: [six.map(([x, y]): P => [.6 - x, 1 - y])],
  '€': [arc(.42, .5, .36, .5, -48, -312), [[-.08, .4], [.46, .4]], [[-.08, .6], [.42, .6]]], c: [arc(.32, .68, .27, .32, -45, -315)],
};
/** Some signs beside each other, with their middle at a point and as high as size. on is the colour that they lie on. A € keeps a little away from its number. */
export function figures(text: string, [x, y]: P, size: number, on?: string): Shape[] {
  const wide = (c: string) => c === '1' ? .3 : .6, starts: number[] = []; let end = 0; [...text].forEach((c, i) => { starts.push(end += i ? c === '€' ? .33 : .22 : 0); end += wide(c); });
  return [...text].flatMap((c, i) => SIGNS[c]!.map((line): Shape => ({ kind: 'line', points: line.map(([a, b]) => [f(x + (starts[i]! + a - end / 2) * size), f(y + (b - .5) * size)]), ...on && { on } })));
}

const about = (n: number, r: number): P => [f(r * Math.sin(n * Math.PI / 180)), f(-r * Math.cos(n * Math.PI / 180))];
const RIM = 50;
/** Marks round a clock, as a comb that goes along its rim. A part has 60 shapes at most, and there are 60 marks. between are the points of the rim from one mark to the next, so that a far one doesn't cut the corner. */
const marks = (from: number, to: number, each: number, deep: number, between: number[], thin: boolean): Shape => ({ kind: 'line', points: Array.from({ length: (to - from) / each }, (_, i) => from + i * each).flatMap(a => [about(a, RIM), about(a, RIM - deep), about(a, RIM), ...between.map(b => about(a + b, RIM))]), ...thin && { thin } });
export const face: Shape[] = [{ kind: 'circle', at: [0, 0], r: RIM, fill: 'page' }, ...[0, 90, 180, 270].map(a => marks(a, a + 90, 6, 2.6, [], true)), marks(0, 360, 30, 5, [10, 20], false), ...Array.from({ length: 12 }, (_, i) => figures(String(i + 1), about(30 * (i + 1), 37.5), 10.5)).flat(), { kind: 'circle', at: [0, 0], r: 1.6, fill: 'ink' }];

/** In cents. How large each one is beside the others is as in a purse. Nothing else of the real ones is drawn. */
const COINS: [cents: number, r: number, role: string, inner?: string][] = [[1, 32, 'copper'], [2, 37, 'copper'], [5, 41, 'copper'], [10, 39, 'gold'], [20, 43, 'gold'], [50, 47, 'gold'], [100, 45, 'gold', 'silver'], [200, 50, 'silver', 'gold']];
const NOTES: [euros: number, width: number, height: number][] = [[5, 118, 60], [10, 124, 64], [20, 130, 69], [50, 136, 74], [100, 142, 78], [200, 148, 78]];
const coin = (cents: number, r: number, role: string, inner?: string): Shape[] => { const whole = cents >= 100, y = 50 - r, text = String(whole ? cents / 100 : cents), on = inner ?? role; return [{ kind: 'circle', at: [0, y], r, fill: role }, ...inner ? [{ kind: 'circle' as const, at: [0, y] as P, r: f(r * .78), fill: inner }] : [], ...figures(text, [0, f(y - r * .16)], f(r * .74), on), ...figures(whole ? '€' : 'c', [0, f(y + r * .47)], f(r * .34), on)]; };
const note = (euros: number, w: number, h: number): Shape[] => { const y = 50 - h / 2; return [{ kind: 'box', at: [0, y], size: [w, h], round: 3, fill: 'note' }, { kind: 'box', at: [0, y], size: [w - 12, h - 12], round: 2, fill: 'page' }, ...figures(`${euros}€`, [0, y], 32)]; };
export const money: Record<string, { role: string; shapes: Shape[] }> = { ...Object.fromEntries(COINS.map(([c, r, role, inner]) => [c < 100 ? `cent-${c}` : `euro-${c / 100}`, { role, shapes: coin(c, r, role, inner) }])), ...Object.fromEntries(NOTES.map(([n, w, h]) => [`note-${n}`, { role: 'note', shapes: note(n, w, h) }])) };

/** A kit as it is kept: a line for each part, and for each shape of a part. */
if (import.meta.main) for (const [id, parts] of [['everyday', { 'clock-face': { shapes: face } }], ['euros', money]] as const) {
  const at = join(root, 'kits', `${id}.json`); let text = readFileSync(at, 'utf8');
  for (const [name, { shapes }] of Object.entries(parts)) {
    const begins = text.indexOf(`"${name}": {`), open = text.indexOf('"shapes": [', begins); if (begins < 0 || open < 0) throw new Error(`${id} has no ${name} with shapes`);
    let deep = 0, end = open + 10; do { deep += text[end] === '[' ? 1 : text[end] === ']' ? -1 : 0; end++; } while (deep); text = `${text.slice(0, open)}"shapes": ${JSON.stringify(shapes)}${text.slice(end)}`;
  }
  JSON.parse(text); writeFileSync(at, text);
}
