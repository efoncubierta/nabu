import { type Maths, type Num, written } from 'nabu/engine/maths.ts';
import type { Lang } from 'nabu/engine/words.ts';
import { type Figure, type FigureBase, type Piece, type Room, type Value, sum } from 'nabu/engine/figures/figure.ts';
import { GROUP, decimals, over, overText, steady, text } from './numbers.ts';

export interface LinePoint {
  /** Where it is, in the numbers of the line. A sum lets a step or a slider move it. */ at: Num;
  /** A short name, written with it, such as A. */ name?: string;
  /** Writes its number with it. It is the piece point1.value, so a step can show it later. */ write?: boolean;
  /** How many decimals that number has. Left out, as many as the numbers of the line. */ digits?: number;
  /** Another colour. */ role?: string;
}
export interface LineJumps {
  /** Where the first one starts. */ from: Num;
  /** How far each one goes. Below zero it goes back. */ by: Num;
  /** How many there are, one after the other. Left out, 1. */ times?: Num;
  /** Writes the size of each one over it, such as +4. Letters stay inside the shortest that a jump gets. 'large' keeps them as large as the numbers of the line, and leaves them out while the jump is too short for that. */ write?: boolean | 'large';
  /** Another colour. */ role?: string;
}
export interface LineSpan {
  /** Where the colour begins and ends. Sums let a step or a slider move them. */ from: Num; to: Num;
  /** Another colour. */ role?: string;
}
export interface LineLabel { /** Where it is, in the numbers of the line. It stays there. */ at: Num; /** What it says, such as 40 %, or 2/4, which is written as a fraction. Up to 12 letters. */ is: string; /** Another colour. */ role?: string }
export interface LineValues {
  /** The numbers at its ends: 0 and 10 if they are left out. */ from?: Num; to?: Num;
  /** From one mark to the next, such as 1, 0.1 or "1/4". Left out, a distance that suits. */ marks?: Num;
  /** In how many equal parts each space between two marks is cut, with small marks. A sum lets a step or a slider cut it, and with 1 it is not cut. */ cut?: Num;
  /** From one longer mark to the next, as on a ruler, such as 5 for the middle between two tens. */ long?: Num;
  /** Which numbers are written: from one to the next, such as 5, or a list of them, or 'ends' or 'none'. Left out, as many as can be read. */ numbers?: 'ends' | 'none' | Num | Num[];
  /** 'fraction' writes them as fractions, for marks such as "1/4". */ as?: 'decimal' | 'fraction';
  /** 'few' writes each number with only the decimals it needs: 0.6 and 0.65. Left out, all have as many: 0.60 and 0.65. */ digits?: 'few';
  /** 'long' puts something between the thousands only from five digits on: 1000 and 10,000. Left out, as each language does. */ thousands?: 'long';
  /** Numbers that have a question mark in their place. */ hidden?: Num[];
  /** Up to 24 labels in a row of their own under the numbers, such as other names for the same places. */ labels?: LineLabel[];
  /** Up to four stretches of the line with colour. */ spans?: LineSpan[];
  /** Up to six points. */ points?: LinePoint[];
  /** Up to four rows of jumps over the line. */ jumps?: LineJumps[];
}
export interface NumberLineItem extends FigureBase { /** A line with numbers, and points and jumps on it. */ figure: 'number-line'; with: LineValues }

const MARKS = 100, POINTS = 6, ROWS = 4, TIMES = 20, LABELS = 24;
/** How long the line is, the room at its ends, and the letters, in units. */
const LONG = 10, SIDE = .55, SIZE = .36;
/** The letters where there is room: about 50 pixels on a page of its own, as the names in other drawings. A short line has larger ones for its length, up to so many units. */
const LARGE = { units: .5, px: 46, most: .75 };
/** The smallest letters, in pixels. A tall page is seen on a phone, at about half its size, and in a fraction they are smaller. */
const SMALLEST = { wide: [27, 27], tall: [34, 40] } as const;
/** The least distance between two marks, in pixels, for them to be apart on a screen. */
const APART = { wide: 8, tall: 12 };

type Said = { span: string; label: string; line: string; ends: string; marks: string; fewer: string; every: string; wrote: string; steps: string; none: string; hidden: string; point: string; at: string; after: [string, string]; before: [string, string]; past: string; short: string; among: string; mark: string; marked: string; jumps: string; size: string; wide: string; dot: string; one: string; about: [string, string, string] };
const WORDS: Record<Lang, Said> = {
  en: { span: 'A stretch has colour. Start: {a}. End: {b}.', label: 'Written under the line: {n}, {a}.', line: 'A number line.', ends: 'A number line from {a} to {b}.', marks: 'Marks: {n}.', fewer: 'The smaller marks between them are not drawn.', every: 'From one mark to the next: {n}.', wrote: 'Numbers written: {n}.', steps: '{a}, {b} and so on, up to {n}', none: 'No number is written.', hidden: 'a hidden number', point: 'Point {n}', at: 'at {n}', after: ['one mark after {n}', '{k} marks after {n}'], before: ['one mark before {n}', '{k} marks before {n}'], past: 'after {n}', short: 'before {n}', among: 'between {a} and {b}', mark: 'on mark {n}', marked: 'between marks {a} and {b}', jumps: 'Jumps: {k}. Start: {a}. End: {b}.', size: 'Written on each: {n}.', wide: 'Size of each: {n}.', dot: 'Mark {n}', one: 'Jump {n}', about: ['One of the marks of the line.', 'A point on the line.', 'From one place on the line to another.'] },
  es: { span: 'Un tramo tiene color. Empieza: {a}. Acaba: {b}.', label: 'Escrito debajo de la recta: {n}, {a}.', line: 'Una recta numérica.', ends: 'Una recta numérica del {a} al {b}.', marks: 'Marcas: {n}.', fewer: 'Las marcas más pequeñas entre ellas no están dibujadas.', every: 'De una marca a la siguiente: {n}.', wrote: 'Números escritos: {n}.', steps: '{a}, {b} y así hasta {n}', none: 'No hay ningún número escrito.', hidden: 'un número oculto', point: 'Punto {n}', at: 'en {n}', after: ['una marca después de {n}', '{k} marcas después de {n}'], before: ['una marca antes de {n}', '{k} marcas antes de {n}'], past: 'después de {n}', short: 'antes de {n}', among: 'entre {a} y {b}', mark: 'en la marca {n}', marked: 'entre las marcas {a} y {b}', jumps: 'Saltos: {k}. Empiezan: {a}. Acaban: {b}.', size: 'Escrito en cada uno: {n}.', wide: 'Tamaño de cada uno: {n}.', dot: 'Marca {n}', one: 'Salto {n}', about: ['Una de las marcas de la recta.', 'Un punto de la recta.', 'De un lugar de la recta a otro.'] },
  fr: { span: 'Un segment est en couleur. Départ : {a}. Arrivée : {b}.', label: 'Écrit sous la droite : {n}, {a}.', line: 'Une droite graduée.', ends: 'Une droite graduée de {a} à {b}.', marks: 'Graduations : {n}.', fewer: 'Les graduations plus petites entre elles ne sont pas dessinées.', every: 'D’une graduation à la suivante : {n}.', wrote: 'Nombres écrits : {n}.', steps: '{a}, {b} et ainsi de suite jusqu’à {n}', none: 'Aucun nombre n’est écrit.', hidden: 'un nombre caché', point: 'Point {n}', at: 'à {n}', after: ['une graduation après {n}', '{k} graduations après {n}'], before: ['une graduation avant {n}', '{k} graduations avant {n}'], past: 'après {n}', short: 'avant {n}', among: 'entre {a} et {b}', mark: 'sur la graduation {n}', marked: 'entre les graduations {a} et {b}', jumps: 'Sauts : {k}. Départ : {a}. Arrivée : {b}.', size: 'Écrit sur chacun : {n}.', wide: 'Taille de chacun : {n}.', dot: 'Graduation {n}', one: 'Saut {n}', about: ['Une des graduations de la droite.', 'Un point de la droite.', 'D’un endroit de la droite à un autre.'] },
  it: { span: 'Un tratto è colorato. Inizio: {a}. Fine: {b}.', label: 'Scritto sotto la retta: {n}, {a}.', line: 'Una retta dei numeri.', ends: 'Una retta dei numeri da {a} a {b}.', marks: 'Tacche: {n}.', fewer: 'Le tacche più piccole tra queste non sono disegnate.', every: 'Da una tacca alla successiva: {n}.', wrote: 'Numeri scritti: {n}.', steps: '{a}, {b} e così via fino a {n}', none: 'Nessun numero è scritto.', hidden: 'un numero nascosto', point: 'Punto {n}', at: 'su {n}', after: ['una tacca dopo {n}', '{k} tacche dopo {n}'], before: ['una tacca prima di {n}', '{k} tacche prima di {n}'], past: 'dopo {n}', short: 'prima di {n}', among: 'tra {a} e {b}', mark: 'sulla tacca {n}', marked: 'tra le tacche {a} e {b}', jumps: 'Salti: {k}. Partenza: {a}. Arrivo: {b}.', size: 'Scritto su ognuno: {n}.', wide: 'Lunghezza di ognuno: {n}.', dot: 'Tacca {n}', one: 'Salto {n}', about: ['Una delle tacche della retta.', 'Un punto della retta.', 'Da un posto della retta a un altro.'] },
  de: { span: 'Ein Abschnitt ist farbig. Start: {a}. Ende: {b}.', label: 'Steht unter dem Zahlenstrahl: {n}, {a}.', line: 'Ein Zahlenstrahl.', ends: 'Ein Zahlenstrahl von {a} bis {b}.', marks: 'Striche: {n}.', fewer: 'Die kleineren Striche dazwischen sind nicht gezeichnet.', every: 'Von einem Strich zum nächsten: {n}.', wrote: 'Geschriebene Zahlen: {n}.', steps: '{a}, {b} und so weiter bis {n}', none: 'Es steht keine Zahl da.', hidden: 'eine verdeckte Zahl', point: 'Punkt {n}', at: 'bei {n}', after: ['einen Strich nach {n}', '{k} Striche nach {n}'], before: ['einen Strich vor {n}', '{k} Striche vor {n}'], past: 'nach {n}', short: 'vor {n}', among: 'zwischen {a} und {b}', mark: 'auf Strich {n}', marked: 'zwischen den Strichen {a} und {b}', jumps: 'Sprünge: {k}. Start: {a}. Ende: {b}.', size: 'Steht auf jedem: {n}.', wide: 'Größe von jedem: {n}.', dot: 'Strich {n}', one: 'Sprung {n}', about: ['Einer der Striche.', 'Ein Punkt auf dem Zahlenstrahl.', 'Von einer Stelle zu einer anderen.'] },
  pt: { span: 'Um troço tem cor. Início: {a}. Fim: {b}.', label: 'Escrito debaixo da reta: {n}, {a}.', line: 'Uma reta numérica.', ends: 'Uma reta numérica de {a} a {b}.', marks: 'Marcas: {n}.', fewer: 'As marcas mais pequenas entre elas não estão desenhadas.', every: 'De uma marca à seguinte: {n}.', wrote: 'Números escritos: {n}.', steps: '{a}, {b} e assim por diante até {n}', none: 'Nenhum número está escrito.', hidden: 'um número escondido', point: 'Ponto {n}', at: 'em {n}', after: ['uma marca depois de {n}', '{k} marcas depois de {n}'], before: ['uma marca antes de {n}', '{k} marcas antes de {n}'], past: 'depois de {n}', short: 'antes de {n}', among: 'entre {a} e {b}', mark: 'na marca {n}', marked: 'entre as marcas {a} e {b}', jumps: 'Saltos: {k}. Início: {a}. Fim: {b}.', size: 'Escrito em cada um: {n}.', wide: 'Tamanho de cada um: {n}.', dot: 'Marca {n}', one: 'Salto {n}', about: ['Uma das marcas da reta.', 'Um ponto da reta.', 'De um lugar da reta a outro.'] },
};
const put = (s: string, with_: Record<string, string | number>) => s.replace(/\{(\w)\}/g, (_, k: string) => String(with_[k]));
/** A number as this line writes it. */
const shows = (p: Pick<Plan, 'few' | 'plain' | 'digits'>, n: number, lang: Lang, digits = whole(n) ? 0 : p.few ? undefined : p.digits): string => p.plain && Math.abs(n) < 10000 ? written(n, digits ?? decimals(n) ?? 3, '', lang !== 'en') : text(n, lang, digits);
const near = (a: number, b: number) => Math.abs(a - b) < 1e-6, whole = (n: number) => near(n, Math.round(n));
const upper = (s: string) => s[0].toUpperCase() + s.slice(1);

type Plan = { from: number; to: number; gap: number; count: number; /** How many parts a whole has, for fractions. */ parts?: number; /** From one longer mark to the next. */ long?: number; /** What is written, or has a question mark, in order. */ written: { at: number; hidden: boolean; }[]; /** All that would be written if there were room, on any page. The place of a number here is in its id. */ base: number[]; digits: number;
  /** Each number with only the decimals it needs, and nothing between the thousands of four digits. */ few: boolean; plain: boolean;
  /** The marks that are drawn: on a tall page the small ones of a hundred would be a grey band. */ drawn: number[]; every: number;
  /** The line, the room at each end, the pixels of a unit and the letters. */ side: number; unit: number; L: number; /** The least that letters may be, in units. */ least: number };
/** The number of a mark. A third never ends, so it is worked out from whole parts. */
const markOf = (p: Pick<Plan, 'from' | 'gap' | 'parts'>, k: number): number => p.parts ? (Math.round(p.from * p.parts) + k) / p.parts : Math.round((p.from + k * p.gap) * 1e9) / 1e9;
/** About how wide some digits are, for letters of size 1. */
const across = (s: string) => [...s].reduce((w, c) => w + (/\d/.test(c) ? .57 : c === '−' ? .66 : .32), 0);
const NICE = [1, 2, 5, 10, 20, 25, 50, 100];
/** A distance between marks that suits: 1 for a line that anybody would count on, and else the first of 1, 2, 5, 10… that makes twelve or fewer. */
const suits = (length: number): number => { if (whole(length) && length >= 5 && length <= 20) return 1; for (let p = Math.floor(Math.log10(length)) - 3; ; p++) for (const k of [1, 2, 5]) { const d = Number((k * 10 ** p).toPrecision(1)); if (length / d <= 12 + 1e-9) return d; } };

/** What is on the line, once all of it is a number. Or what is wrong with it. */
function plan(w: LineValues, tall = false, width = 1080): Plan | string {
  const from = steady(w.from ?? 0), to = steady(w.to ?? 10); if (from === undefined || to === undefined) return 'has an end that is not a number. The ends of a line stay where they are: move its points and jumps';
  if (!(from < to)) return `goes from ${from} to ${to}. The first has to be the smaller one`;
  const gap = w.marks === undefined ? suits(to - from) : steady(w.marks); if (gap === undefined || !(gap > 0)) return `has marks each ${w.marks}, which is not a number above 0`;
  const count = Math.round((to - from) / gap); if (!near(from + count * gap, to)) return `goes from ${from} to ${to}, and marks each ${w.marks} don't end there`;
  if (count > MARKS) return `has ${count + 1} marks, and more than ${MARKS + 1} can't be counted. Put more distance between them`;
  const parts = w.as === 'fraction' ? Math.round(1 / gap) : undefined;
  if (parts !== undefined && !(parts >= 1 && near(1 / parts, gap) && whole(from * parts))) return `writes fractions, so its marks have to be one part of a whole, such as "1/4", and its ends too`;
  const places = [decimals(from), decimals(gap)]; if (!parts && places.includes(undefined)) return `can't write its marks with decimals, because they never end. Add "as": "fraction"`;
  const long = w.long === undefined ? undefined : steady(w.long); if (w.long !== undefined && !(long !== undefined && long > 0 && whole(long / gap))) return `has a longer mark each ${w.long}, and there is no mark at each of those`;
  for (const { at, is } of w.labels ?? []) { const x = steady(at); if (x === undefined || x < from - 1e-9 || x > to + 1e-9) return `has the label ${is} at ${at}, which is not a number on the line. Labels stay where they are`; }
  const digits = Math.max(...places.map(d => d ?? 0)), at = (k: number) => markOf({ from, gap, parts }, k), all = Array.from({ length: count + 1 }, (_, k) => at(k)), on = (n: number) => all.findIndex(m => near(m, n));
  /** Every so many marks, and one of them at zero if there is a zero. */
  const each = (k: number, strict: boolean) => { const zero = from <= 0 && to >= 0 && whole(from / gap) ? Math.round(-from / gap) : 0; return strict && (count % k || zero % k) ? undefined : all.filter((_, i) => (i - zero) % k === 0); };
  let list: number[];
  if (w.numbers === 'none') list = []; else if (w.numbers === 'ends') list = [from, to];
  else if (Array.isArray(w.numbers)) { list = []; for (const n of w.numbers) { const x = steady(n); if (x === undefined || on(x) < 0) return `has to write ${n}, and there is no mark there`; list.push(all[on(x)]); } }
  else if (w.numbers !== undefined) { const d = steady(w.numbers); if (d === undefined || !(d > 0) || !whole(d / gap)) return `writes a number each ${w.numbers}, and there is no mark at each of those`; list = each(Math.round(d / gap), false)!; }
  else {
    // As many as can be read on a page that is tall, so that the line says the same on any.
    const wide = Math.max(...[from, to].map(n => parts ? String(Math.round(Math.abs(n) * parts) || 1).length * .5 + (n < 0 ? .6 : 0) : across(text(n, 'en', whole(n) ? 0 : digits))), across(text(from + gap, 'en', digits))) * 27 + 8, fits = (k: number) => k * 560 / count >= wide;
    list = [true, false].map(strict => NICE.filter(fits).map(k => each(k, strict)).find(l => l && l.length > 1)).find(l => l) ?? [from, to];
  }
  const hidden: number[] = []; for (const n of w.hidden ?? []) { const x = steady(n); if (x === undefined || on(x) < 0) return `hides ${n}, and there is no mark there`; hidden.push(all[on(x)]); }
  // Some numbers can be too many, as on an axis. Letters are larger on a tall page, and the line goes closer to the edges.
  const px = SMALLEST[tall ? 'tall' : 'wide'][+!!parts], label = (n: number) => parts && !whole(n) ? .84 * .62 * Math.max(...[Math.abs(n) * parts, parts].map(x => String(Math.round(x)).length)) + .36 + (n < 0 ? .66 : 0) : across(text(n, 'en', whole(n) ? 0 : digits)) * 1.08;
  const ends = list.filter(n => near(n, from) || near(n, to)).map(label), side = tall ? Math.max(.3, ...ends.map(e => e * px / 2 / (width / (LONG + .68)) - .45)) : SIDE, unit = width / (LONG + 2 * side), tight = Math.max(SIZE, px / unit), space = LONG * unit / count;
  const base = list.filter(n => !hidden.includes(n));
  if (!Array.isArray(w.numbers) && list.length > 2) {
    const zero = Math.max(0, list.findIndex(n => near(n, 0))), all = list, wide = (Math.max(...all.map(label)) + .3) * tight * unit, step = on(all[1]) - on(all[0]), fits = (k: number) => k * step * space >= wide, thin = (k: number) => all.filter((_, i) => (i - zero) % k === 0);
    let k = 1; while (k < all.length && !fits(k)) k++;
    // One that writes both ends is better, if it is not far.
    const both = Array.from({ length: k + 1 }, (_, i) => k + i).find(j => (all.length - 1 - zero) % j === 0 && zero % j === 0); list = thin(both ?? k); if (list.length < 2) list = [from, to].filter(n => all.includes(n));
  }
  const named = [...new Set([...list, ...hidden])].sort((a, b) => a - b).map(n => ({ at: n, hidden: hidden.includes(n) }));
  // Which ones are written is settled with small letters. Then they get as large as those leave room for, up to the ends of the page.
  const sizes = named.map(m => label(m.at) * (m.hidden ? 1.15 : 1)), room = named.slice(1).map((m, i) => (on(m.at) - on(named[i].at)) * LONG / count / ((sizes[i] + sizes[i + 1]) / 2 + .3)), brim = named.filter(m => near(m.at, from) || near(m.at, to)).map(m => 2 * (side + (tall ? .45 : .3)) / label(m.at)), L = Math.max(tight, Math.min(Math.max(LARGE.units, Math.min(LARGE.most, LARGE.px / unit)), ...room, ...brim));
  // Fewer marks, if those that have a number stay in step with them.
  const zero = from <= 0 && to >= 0 && whole(from / gap) ? Math.round(-from / gap) : 0, held = [0, count, ...named.map(m => on(m.at))], least = APART[tall ? 'tall' : 'wide'], every = space >= least ? 1 : [2, 5, 10].find(k => k * space >= least && held.every(i => (i - zero) % k === 0)) ?? 1;
  return { from, to, gap, count, parts, long, few: w.digits === 'few', plain: w.thousands === 'long', written: named, base, digits, drawn: all.filter((_, i) => (i - zero) % every === 0), every, side, unit, L, least: tight };
}
const ready = (w: LineValues, tall = false, room?: Room) => plan(w, tall, room?.w) as Plan, points = (w: LineValues) => w.points ?? [], jumps = (w: LineValues) => w.jumps ?? [], spans = (w: LineValues) => w.spans ?? [], labels = (w: LineValues) => w.labels ?? [];
/** 2/4 as a fraction, and anything else as it is. */
const wording = (is: string): { is: Maths; wide: number; high: number } => { const [, a, b] = is.match(/^(\d+)\/(\d+)$/) ?? []; return a ? { is: { over: [a, b] }, wide: .84 * .62 * Math.max(a.length, b.length) + .2, high: 2 } : { is, wide: [...is].length * .56 + .2, high: 1 }; };

export const numberLine: Figure<LineValues> = {
  wrong(w) {
    const p = plan(w), out = typeof p === 'string' ? [p] : [];
    if (points(w).length > POINTS) out.push(`has ${points(w).length} points, and ${POINTS} are the most`);
    if (jumps(w).length > ROWS) out.push(`has ${jumps(w).length} rows of jumps, and ${ROWS} are the most. "times" makes several that are alike`);
    if (spans(w).length > ROWS) out.push(`has ${spans(w).length} stretches with colour, and ${ROWS} are the most`);
    if (labels(w).length > LABELS) out.push(`has ${labels(w).length} labels, and ${LABELS} are the most`);
    for (const { is } of labels(w)) if (!(is.trim() && is.length <= 12)) out.push(`has a label that is empty, or longer than 12 letters: ${is}`);
    points(w).forEach(({ digits, name }, n) => { if (digits !== undefined && !(Number.isInteger(digits) && digits >= 0 && digits <= 6)) out.push(`has ${digits} decimals at point ${n + 1}, and it takes from 0 to 6`); if (name !== undefined && !(name.trim() && name.length <= 12)) out.push(`has a name at point ${n + 1} that is empty, or longer than 12 letters`); });
    return out;
  },
  values(w) {
    const { from, to } = ready(w), far = to - from;
    return [...(w.cut === undefined ? [] : [{ name: 'cut', called: 'number of parts of each space', is: w.cut, from: 1, to: MARKS, whole: 'builds' } satisfies Value]), ...spans(w).flatMap((s, n): Value[] => { const of = spans(w).length > 1 ? ` of stretch ${n + 1}` : ' of the stretch'; return [{ name: `begin${n + 1}`, called: `start${of}`, is: s.from, from, to }, { name: `end${n + 1}`, called: `end${of}`, is: s.to, from, to, hint: 'The line ends there' }]; }), ...points(w).map(({ at }, n): Value => ({ name: `point${n + 1}`, called: `place of point ${n + 1}`, is: at, from, to, hint: 'The line ends there' })),
      ...jumps(w).flatMap((j, n): Value[] => { const of = jumps(w).length > 1 ? ` in row ${n + 1}` : ''; return [{ name: `start${n + 1}`, called: `start of the jumps${of}`, is: j.from, from, to }, { name: `by${n + 1}`, called: `size of the jumps${of}`, is: j.by, from: -far, to: far }, { name: `times${n + 1}`, called: `number of jumps${of}`, is: j.times ?? 1, from: 0, to: TIMES, whole: 'builds' }]; })];
  },
  odd(now, w) {
    const p = ready(w), parts = p.parts && p.parts * (now.cut ?? 1);
    if (now.cut * p.count > MARKS) return `cuts ${p.count} spaces in ${now.cut} parts each, and more than ${MARKS} can't be counted`;
    for (const [n] of spans(w).entries()) if (now[`begin${n + 1}`] > now[`end${n + 1}`] + 1e-6) return `has a stretch from ${text(now[`begin${n + 1}`], 'en')} to ${text(now[`end${n + 1}`], 'en')}. The first has to be the smaller one`;
    for (const [n] of jumps(w).entries()) { const end = now[`start${n + 1}`] + now[`by${n + 1}`] * now[`times${n + 1}`]; if (end < p.from - 1e-6 || end > p.to + 1e-6) return `has jumps that end at ${text(end, 'en')}, and the line goes from ${p.from} to ${p.to}`; }
    for (const [n, q] of points(w).entries()) if (q.write) {
      const x = now[`point${n + 1}`], digits = q.digits ?? p.digits;
      if (parts ? !whole(x * parts) : !near(x, Number(x.toFixed(digits)))) return parts ? `writes the number of point ${n + 1}, ${text(x, 'en')}, which is no fraction of ${parts} parts` : `writes ${text(x, 'en')} at point ${n + 1} with ${digits} decimals, which is another number. Give the point more "digits"`;
      if (p.written.some(m => m.hidden && near(m.at, x))) return `writes the number of point ${n + 1}, which is the hidden ${text(x, 'en')}`;
    }
    for (const [n, j] of jumps(w).entries()) if (j.write) { const by = now[`by${n + 1}`]; if (parts ? !whole(by * parts) : (decimals(by) ?? 9) > Math.max(p.digits, digitsOf(j.by) ?? 0)) return `writes jumps of ${text(by, 'en')}, and its marks are each ${text(p.gap, 'en')}. Leave out "write", or put the marks closer`; }
    return undefined;
  },
  draw(w, tools) {
    const p = ready(w, tools.tall, tools.room), { side, unit, L } = p, t = WORDS[tools.lang], long = LONG + 2 * side, dot = 13 / unit, items: Piece[] = [], k = LONG / (p.to - p.from), per = `${LONG} / ${p.to - p.from}`;
    const x = (n: Num) => sum(`${side} + (${n} - (${p.from})) * ${per}`), high = p.parts ? 2 * L : L, label = (n: number): Maths => p.parts ? over(n, p.parts) : shows(p, n, tools.lang);
    const parts: Num | undefined = p.parts && (w.cut === undefined ? p.parts : sum(`${p.parts} * ${tools.of('cut')}`));
    // Under the line go its numbers. Over it, the jumps, or else what is written with the points, which goes to the bottom if there are jumps.
    const lines = points(w).map(q => +!!q.name + +!!q.write), wide = points(w).map(q => Math.max(q.name?.length ?? 0, q.write ? 1 + Math.max(...[p.from, p.to].map(n => text(n, 'en', q.digits ?? p.digits).length)) : 0) * .32 * L + .1), levels: number[] = [];
    // Points that can meet keep what is written with them at different heights.
    points(w).forEach((_, i) => { const a = `point${i + 1}`; levels.push(Math.max(0, ...levels.map((l, j) => { const b = `point${j + 1}`; return (tools.least(a) - tools.most(b)) * k < wide[i] + wide[j] && (tools.least(b) - tools.most(a)) * k < wide[i] + wide[j] ? l + lines[j] : 0; }))); });
    const stories = Math.max(0, ...levels.map((l, i) => l + lines[i])), tallest = p.parts && points(w).some(q => q.write) ? 2.1 * L : 1.25 * L, room = stories * tallest, arcs = jumps(w).length > 0, under = Math.max(.24, dot) + .2 * L + (p.written.length ? high : 0);
    // The labels are as large as the numbers, or as their neighbours leave room for.
    const said = labels(w).map(l => ({ ...l, ...wording(l.is), x: x(steady(l.at)!) as number })).sort((a, b) => a.x - b.x), M = Math.max(p.least, Math.min(L, ...said.slice(1).map((l, i) => (l.x - said[i].x) / ((l.wide + said[i].wide) / 2)), ...said.map(l => 2 * Math.min(l.x, long - l.x) / l.wide))), more = said.length ? .2 * M + Math.max(...said.map(l => l.high)) * M : 0, below = under + more + .1;
    const reach = jumps(w).map((_, n) => Math.max(Math.abs(tools.least(`by${n + 1}`)), Math.abs(tools.most(`by${n + 1}`))) * k), rise = (d: Num) => `min(1.7, .35 + .27 * ${d})`;
    // Of two rows that are over each other, the smaller one has its size inside, where the other doesn't pass.
    const span = jumps(w).map((_, n) => { const [a, b, c] = [`start${n + 1}`, `by${n + 1}`, `times${n + 1}`], ends = [tools.least(b), tools.most(b)].map(d => d * tools.most(c)); return [tools.least(a) + Math.min(0, ...ends), tools.most(a) + Math.max(0, ...ends)]; });
    // Large letters go over the jump, where two that meet at a point that moves can't be over each other.
    const still = (n: number) => ['start', 'by', 'times'].every(v => tools.least(`${v}${n + 1}`) === tools.most(`${v}${n + 1}`));
    const inside = reach.map((d, n) => d > 1.5 && (jumps(w)[n].write !== 'large' || still(n)) && reach.some((e, m) => m !== n && span[m][0] < span[n][1] - 1e-6 && span[n][0] < span[m][1] - 1e-6 && (e > d || e === d && m < n)));
    // What is written on a jump stays inside it, or it would touch the next one. Under a jump, it keeps off the marks too.
    const chars = (j: LineJumps, n: number) => { const ab = [tools.least(`by${n + 1}`), tools.most(`by${n + 1}`)].map(Math.abs); return Math.max(...ab.map(d => p.parts ? .5 * Math.max(String(Math.round(d * p.parts!)).length, String(p.parts).length) : across(text(d, 'en', Math.max(p.digits, digitsOf(j.by) ?? 0))))) + .8; };
    const sized = jumps(w).map((j, n) => { if (j.write === 'large') return L; const [a, b] = [tools.least(`by${n + 1}`), tools.most(`by${n + 1}`)].map(Math.abs), shortest = Math.min(a, b) || Math.min(p.gap, Math.max(a, b)); const under = inside[n] ? (Math.min(1.7, .35 + .27 * shortest * k) - .3) / (p.parts ? 2.25 : 1.45) : L; return Math.max(p.least, Math.min(L, shortest * k / chars(j, n), under)); });
    const top = arcs ? Math.max(...reach.map((d, n) => Math.min(1.7, .35 + .27 * d) + (jumps(w)[n].write ? (p.parts ? 2.3 : 1.35) * sized[n] : .1))) : Math.max(.3, dot + .15 + room);
    const y = below + (arcs ? room : 0);
    const quiet = !tools.choosable, line = (id: string, from: [Num, Num], to: [Num, Num], more: object = {}): Piece => ({ id, kind: 'line', role: tools.role, thin: true, mute: true, from, to, ...more });
    spans(w).forEach((s, n) => { const [a, b] = [tools.of(`begin${n + 1}`), tools.of(`end${n + 1}`)]; items.push({ id: `span${n + 1}`, kind: 'area', role: s.role ?? tools.role, mute: true, when: sum(`${b} - (${a})`), from: x(a), to: x(b), base: sum(y - .11), y: sum(y + .11) }); if (typeof b === 'string') items.push(line(`span${n + 1}.handle`, [x(b), y], [x(b), y], { when: 0 })); });
    items.push(line('line', [side - .25, y], [long - side + .25, y]));
    const at = (n: number) => sum(x(n)) as number, big = p.written.map(m => m.at), light = p.drawn.length > 40 || p.every > 1;
    for (let i = 0; i <= p.count; i++) {
      const n = markOf(p, i), main = big.some(m => near(m, n)), longer = p.long !== undefined && whole(n / p.long), h = main || longer ? .24 : light ? .11 : .15, k = p.drawn.indexOf(n), only = k < 0 ? { when: 0 } : light && !main && !longer ? { paint: 0 } : {};
      items.push(line(`mark${i + 1}`, [at(n), sum(y - h)], [at(n), sum(y + h)], quiet || k < 0 ? only : { ...only, mute: false, name: put(t.dot, { n: k + 1 }), about: t.about[0] }));
    }
    if (w.cut !== undefined) { const c = tools.of('cut'), most = tools.most('cut'); for (let i = 0; i < p.count; i++) for (let j = 1; j < most; j++) { const at = sum(`${x(markOf(p, i))} + ${LONG / p.count} * ${j} / ${c}`); items.push(line(`cut${i * (most - 1) + j}`, [at, sum(y - .15)], [at, sum(y + .15)], { when: sum(`${c} - ${j}`) })); } }
    said.forEach((l, i) => items.push({ id: `label${i + 1}`, kind: 'equation', at: [l.x, sum(y - under - .2 * M - Math.max(...said.map(l => l.high)) * M / 2)], size: M, mute: true, is: { role: l.role ?? tools.role, is: l.is } }));
    const row = sum(y - Math.max(.24, dot) - .2 * L - high / 2) as number;
    // Numbers count by themselves, and so do the hidden ones: the place of one in the list would say which it is.
    p.base.forEach((n, i) => { items.push({ id: `number${i + 1}`, kind: 'equation', at: [at(n), row], size: L, mute: true, is: label(n), ...(p.written.some(x => x.at === n) ? {} : { when: 0 }) }); });
    p.written.filter(m => m.hidden).forEach((m, i) => { items.push({ id: `hidden${i + 1}`, kind: 'equation', at: [at(m.at), row], size: L * 1.15, name: upper(t.hidden), about: t.about[0], mute: quiet, is: { role: tools.role, is: '?' } }); });
    const live = (n: Num, digits: number): Maths => parts !== undefined ? { over: [{ value: sum(`${n} * ${parts}`) }, typeof parts === 'number' ? String(parts) : { value: parts }] } : { value: n, digits, ...(p.plain && Math.max(Math.abs(p.from), Math.abs(p.to)) < 10000 ? {} : { group: GROUP[tools.lang] }) };
    jumps(w).forEach((j, n) => {
      const S = sized[n], id = `jump${n + 1}`, [start, by, times] = [`start${n + 1}`, `by${n + 1}`, `times${n + 1}`].map(v => tools.of(v)), role = j.role ?? tools.role, h = sum(rise(`abs(${by}) * ${per}`)), most = Math.max(1, tools.most(`times${n + 1}`));
      for (let i = 0; i < most; i++) {
        const a = sum(`${x(start)} + ${i} * (${by}) * ${per}`), d = sum(`(${by}) * ${per}`), b = sum(`${a} + ${d}`), there = sum(`min(${times} - ${i}, abs(${d}))`), one = i ? `.arc${i + 1}` : '.arc1';
        items.push({ id: id + one, kind: 'path', role, name: put(t.one, { n: i + 1 }), about: t.about[2], mute: quiet, when: there, at: [`${a} + (${d}) * (1 - cos(t)) / 2`, `${y} + ${h} * sin(t)`], to: 'pi' });
        // Its end has a head, which comes down onto the line. A short jump has a small one.
        const s = sum(`min(.16, abs(${d}) * .3)`); for (const side of [-1, 1]) items.push({ id: `${id}.head${2 * i + (side + 3) / 2}`, kind: 'line', role, thin: true, mute: true, when: there, from: [sum(`${b} + ${side} * ${s}`), sum(`${y} + 1.5 * ${s} + .03`)], to: [b, sum(y + .03)] });
        // Plus has a sign of its own, and a number below zero brings its minus.
        if (j.write) for (const back of [false, true]) if (back ? tools.least(`by${n + 1}`) < 0 : tools.most(`by${n + 1}`) > 0) items.push({ id: `${id}.${back ? 'back' : 'size'}${i + 1}`, kind: 'equation', at: [sum(`${a} + ${d} / 2`), sum(`${y} + ${h} + ${(inside[n] ? -1 : 1) * (p.parts ? 1.25 : inside[n] ? .95 : .75) * S}`)], size: S, mute: true, when: sum(`min(${times} - ${i}, ${back ? '0 - ' : ''}${by}${j.write === 'large' ? `, abs(${by}) * ${per} - ${Math.max(chars(j, n) * S, inside[n] ? (1.45 * S - .05) / .27 : 0)}` : ''})`), is: [back ? '−' : '+', live(sum(`abs(${by})`), Math.max(p.digits, digitsOf(j.by) ?? 0))] });
      }
      if ([start, by, times].some(v => typeof v === 'string')) items.push(line(`${id}.handle`, [0, y], [sum(`${x(start)} + ${times} * (${by}) * ${per}`), y], { when: 0 }));
    });
    points(w).forEach((q, n) => {
      const id = `point${n + 1}`, now = tools.of(id), role = q.role ?? tools.role, name = put(t.point, { n: q.name ?? n + 1 }), here = x(now), up = (l: number) => arcs ? room - (l + .5) * tallest : y + dot + .15 + (l + .5) * tallest, digits = q.digits ?? p.digits;
      items.push({ id: `${id}.dot`, kind: 'dot', role, name, about: t.about[1], at: [here, y] });
      if (q.name) items.push({ id: `${id}.name`, kind: 'equation', at: [here, sum(up(levels[n]))], size: L, mute: true, is: { role, is: q.name } });
      if (q.write) items.push({ id: `${id}.value`, kind: 'equation', at: [here, sum(up(levels[n] + +!!q.name))], size: L, mute: true, is: { role, is: typeof now === 'number' && typeof parts !== 'string' ? p.parts ? over(now, parts as number) : shows(p, now, tools.lang, digits) : live(now, digits) } });
      if (typeof now === 'string') items.push(line(`${id}.handle`, [here, y], [here, y], { when: 0 }));
    });
    return { size: [long, sum(y + top) as number], items };
  },
  says(now, w, { tall, room, lang, value, hushed, there }) {
    const p = ready(w, tall, room), t = WORDS[lang], cut = there('cut') ? Math.round(now.cut ?? 1) : 1, parts = p.parts && p.parts * cut, say = (n: number) => parts && whole(n * parts) ? overText(n, parts) : shows(p, n, lang, decimals(n) ?? 3), seen = p.written.filter(m => !m.hidden && there(`number${p.base.indexOf(m.at) + 1}`)).map(m => m.at), shut = p.written.filter(m => m.hidden).map(m => m.at);
    /** The marks on screen, with those that a cut puts between them. */
    const drawn = !there('mark') ? [] : cut > 1 && p.every === 1 ? Array.from({ length: p.count * cut + 1 }, (_, i) => p.from + i * p.gap / cut) : p.drawn;
    /** Where something is, as anybody can see it: by the numbers that are written, and the marks from there. */
    const place = (n: number, told = false): string => {
      if (told && !shut.some(m => near(m, n)) || seen.some(m => near(m, n))) return put(t.at, { n: say(n) });
      const a = seen.filter(m => m < n).at(-1), b = seen.find(m => m > n), mark = (m: number) => drawn.findIndex(d => near(d, m)), k = mark(n), next = drawn.findIndex(d => d > n), steps = (m: number) => Math.abs(k - mark(m));
      if (k >= 0) { const from = a ?? b; if (from === undefined) return put(t.mark, { n: k + 1 }); const c = steps(from); return put((a === undefined ? t.before : t.after)[+(c > 1)], { k: c, n: say(from) }); }
      return a !== undefined && b !== undefined ? put(t.among, { a: say(a), b: say(b) }) : a !== undefined ? put(t.past, { n: say(a) }) : b !== undefined ? put(t.short, { n: say(b) }) : drawn.length ? put(t.marked, { a: next, b: next + 1 }) : '…';
    };
    const ends = [p.from, p.to].every(n => seen.some(m => near(m, n))), step = seen.length > 1 ? seen[1] - seen[0] : 0, even = !shut.length && seen.length > 8 && seen.every((n, i) => !i || near(n - seen[i - 1], step));
    const list = even ? put(t.steps, { a: say(seen[0]), b: say(seen[1]), n: say(seen.at(-1)!) }) : p.written.filter(m => m.hidden || seen.includes(m.at)).map(m => m.hidden ? t.hidden : say(m.at)).join(p.parts || lang === 'en' ? ', ' : '; ');
    const out = [ends ? put(t.ends, { a: say(p.from), b: say(p.to) }) : t.line, ...(drawn.length ? [put(t.marks, { n: drawn.length })] : []), ...(p.every > 1 && drawn.length ? [t.fewer] : []), ...(value && drawn.length ? [put(t.every, { n: say(p.gap * p.every / cut) })] : []), seen.length + shut.length ? put(t.wrote, { n: list }) : t.none];
    shut.forEach(n => out.push(`${upper(t.hidden)}: ${place(n)}.`));
    spans(w).forEach((_, n) => { const [a, b] = [`begin${n + 1}`, `end${n + 1}`]; if (now[b] > now[a] && there(`span${n + 1}`) && !hushed.has(a) && !hushed.has(b)) out.push(put(t.span, { a: place(now[a], value), b: place(now[b], value) })); });
    [...labels(w)].sort((a, b) => steady(a.at)! - steady(b.at)!).forEach((l, n) => { if (there(`label${n + 1}`)) out.push(put(t.label, { n: l.is, a: place(steady(l.at)!, value) })); });
    points(w).forEach((q, n) => { const id = `point${n + 1}`, name = put(t.point, { n: q.name ?? n + 1 }); out.push(hushed.has(id) ? `${name}.` : `${name}: ${place(now[id], value || there(`${id}.value`))}.`); });
    jumps(w).forEach((j, n) => {
      const [start, by, times] = [`start${n + 1}`, `by${n + 1}`, `times${n + 1}`], count = Math.round(now[times]), size = `${now[by] < 0 ? '' : '+'}${say(now[by])}`; if ([start, by, times].some(v => hushed.has(v))) return;
      if (!count) return void out.push(put(t.jumps, { k: 0, a: place(now[start], value), b: place(now[start], value) }));
      out.push(put(t.jumps, { k: count, a: place(now[start], value), b: place(now[start] + count * now[by], value) }), ...(j.write ? [put(t.size, { n: size })] : value ? [put(t.wide, { n: size })] : []));
    });
    return out.join(' ');
  },
};
/** The decimals of a size that can't move. */
const digitsOf = (n: Num): number | undefined => { const x = steady(n); return x === undefined ? undefined : decimals(x); };
