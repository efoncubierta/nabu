import { dPath, dist, even, f1, normal, v } from 'nabu/engine/draw.ts';
import { art, close } from 'nabu/engine/kits.ts';

/* ---------- the pen: one even line, and flat colour ---------- */
export const line = (pts, w = 'line-main', colour = 'ink', more = '') => `<path d="${dPath(pts)}" fill="none" stroke="${v(colour)}" stroke-width="${typeof w === 'number' ? Math.round(w * 100) / 100 : v(w)}" stroke-linecap="round" stroke-linejoin="round"${more}/>`;
const pen = on => on ? `on-${on}` : 'outline';
const shape = (pts, role, more = '', on, w = 'line-main') => role === 'ink' ? `<path d="${dPath(pts, null, true)}" fill="${v(pen(on))}"${more}/>`
  : `<path d="${dPath(pts, null, true)}" fill="${role ? v(role) : 'none'}" stroke="${v(pen(on))}" stroke-width="${typeof w === 'number' ? w : v(w)}" stroke-linejoin="round"${more}/>`;

/* ---------- the parts. They are data, like the ones of a kit, so one pen draws all ---------- */
const DRAW = {
  person: [{ kind: 'shape', smooth: true, fill: 'main', points: [[-38, 48], [-36, 18], [-20, 2], [20, 2], [36, 18], [38, 48]] }, { kind: 'circle', at: [0, -26], r: 23, fill: 'page' }],
  task: [{ kind: 'box', at: [0, 0], size: [128, 84], round: 16, fill: 'main' }, { kind: 'shape', fill: 'page', points: [[-14, -20], [20, 0], [-14, 20]] }],
  choice: [{ kind: 'shape', fill: 'choice', points: [[0, -51], [68, 0], [0, 50], [-68, 0]] }, { kind: 'line', smooth: true, points: [[-13, -12], [-8, -23], [4, -24], [13, -15], [10, -3], [1, 4], [0, 12]] }, { kind: 'circle', at: [0, 25], r: 3.4, fill: 'ink' }],
  note: [{ kind: 'shape', fill: 'calm', points: [[-42, -50], [18, -50], [42, -26], [42, 50], [-42, 50]] }, { kind: 'shape', fill: 'page', points: [[18, -50], [18, -26], [42, -26]] }, { kind: 'line', thin: true, points: [[-24, -6], [24, -6]] }, { kind: 'line', thin: true, points: [[-24, 12], [24, 12]] }, { kind: 'line', thin: true, points: [[-24, 30], [4, 30]] }],
  result: [{ kind: 'circle', at: [0, 0], r: 49, fill: 'done' }, { kind: 'line', points: [[-21, 2], [-6, 18], [23, -16]] }],
  thing: [{ kind: 'circle', at: [0, 0], r: 34, fill: 'calm' }],
};
/** Name, colour role, use. */
export const PARTS = {
  person: ['Person', 'main', 'Anybody who takes part.'],
  task: ['Task', 'main', 'Something that happens, or that does the work.'],
  choice: ['Decision', 'choice', 'A question: what comes next depends on the answer.'],
  note: ['Note', 'calm', 'Something written: a paper, a rule, a list.'],
  result: ['Result', 'done', 'What comes out at the end.'],
  thing: ['Thing', 'calm', 'Anything that needs no drawing of its own.'],
};
const MINE = Object.fromEntries(Object.entries(DRAW).map(([id, shapes]) => [id, art({ shapes })]));
/** Parts that come from kits. */
let OWN = {};
export const own = parts => { const was = OWN; OWN = parts; return () => { OWN = was; }; };
const find = kind => Object.hasOwn(OWN, kind) ? OWN[kind] : MINE[kind];
export const half = kind => find(kind).half;
/** One part, centred on x, y. here goes from 0 to 1 as it arrives. Without a motion it rises a little as it fades in. side is -1 if the page around it is mirrored. */
export function draw(kind, x, y, scale = 1, here = 1, motion = 'rise', side = 1) {
  const away = 1 - here, up = motion === 'rise' ? away * 10 * scale : 0, size = motion === 'rise' ? .94 + .06 * here : motion === 'grow' ? .1 + .9 * here : 1, seen = motion === 'draw' ? 1 : motion === 'grow' ? Math.min(1, here * 3) : here;
  const drawn = motion === 'draw' && away ? ` pathLength="1" stroke-dasharray="${Math.round(here * 1000) / 1000} 2"` : '', colour = drawn && ` fill-opacity="${Math.round(Math.max(0, here * 2 - 1) * 100) / 100}"`;
  return `<g transform="translate(${f1(x - (motion === 'slide' ? side * away * 90 * scale : 0))} ${f1(y + up)}) scale(${Math.round(scale * size * 1000) / 1000})"${seen < 1 ? ` opacity="${Math.round(seen * 100) / 100}"` : ''}>${find(kind).strokes.map(({ points, closed, fill, thin, on }) => closed ? shape(points, fill, drawn + colour, on) : line(points, thin ? 'line-edge' : 'line-main', pen(on), drawn)).join('')}</g>`;
}

const width = s => w => s < .6 ? Math.max(.25, Math.round((w === 'line-edge' ? 2.6 : 4) * s * 100) / 100) : w;
/** A part on a board, s times as large. The shapes grow and the pen doesn't, so its lines are like the ones around it. In a very small one they would hide the drawing, so there they are a small share of it. */
export const placed = (kind, [x, y], s, art = find(kind)) => { const w = width(s); return art.strokes.map(q => { const { closed, fill, thin, on } = q, p = close(q, s).map(q => [x + q[0] * s, y + q[1] * s]); return closed ? shape(p, fill, '', on, w('line-main')) : line(p, w(thin ? 'line-edge' : 'line-main'), pen(on)); }).join(''); };

/* ---------- arrows: the type is in the line and in the head ---------- */
export function arrow(kind, pts) {
  const whole = even(pts, 2), last = whole.length - 1, back = kind === 'becomes' ? 20 : 12, cut = Math.min(last - 1, Math.round(back / (whole.L / last))), tip = whole[last], neck = whole[last - cut], d = dist(tip, neck) || 1;
  const u = [(tip[0] - neck[0]) / d, (tip[1] - neck[1]) / d], at = (b, s) => [tip[0] - u[0] * b - u[1] * s, tip[1] - u[1] * b + u[0] * s];
  const body = whole.slice(0, whole.length - cut), solid = (p, fill) => `<path d="${dPath(p, null, true)}" fill="${v(fill)}" stroke="${v('ink')}" stroke-width="${v('line-main')}" stroke-linejoin="round"/>`, open = line([at(13, 9), at(1, 0), at(13, -9)]);
  if (kind === 'answers') return line(whole.slice(0, -1), 'line-main', 'ink', ' stroke-dasharray="9 8"') + open;
  if (kind === 'needs') return `<circle cx="${f1(whole[0][0])}" cy="${f1(whole[0][1])}" r="5" fill="${v('ink')}"/>` + line(body, 'line-main', 'ink', ' stroke-dasharray="0.1 8"') + solid([at(1, 0), at(9, 7), at(17, 0), at(9, -7)], 'bg');
  if (kind === 'becomes') return [3.5, -3.5].map(k => line(body.map((q, i) => { const n = normal(body, i); return [q[0] + n[0] * k, q[1] + n[1] * k]; }))).join('') + solid([at(1, 0), at(20, 12), at(20, -12)], 'bg');
  return line(body) + solid([at(2, 0), at(15, 8), at(15, -8)], 'ink');
}
