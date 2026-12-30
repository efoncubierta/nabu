import type { Num } from 'nabu/engine/maths.ts';
import { type Figure, type FigureBase, type Piece, type Tools, type Value, sum } from 'nabu/engine/figures/figure.ts';

/** A fraction: equal parts, and how many of them have colour. */
export interface Share {
  /** In how many equal parts one whole is cut. A whole number, or a sum that gives one. */ parts: Num;
  /** How many of the parts have colour, from the first one on. A whole number, or a sum that gives one. */ taken?: Num;
  /** Which parts have colour, such as [1, 4, 6], where they are not the first ones. It takes the place of taken. */ which?: number[];
  /** How many of the parts after those have another colour, and which colour. */ second?: { taken: Num; role: string };
}
export interface FractionValues extends Partial<Share> {
  /** Two to six fractions, one below the other, to compare. It takes the place of parts and taken. */ compare?: Share[];
  /** The shape of a whole. A bar is the usual one. */ as?: 'bar' | 'circle' | 'square';
  /** How many wholes there are, for a fraction that is more than one. Left out, 1. They are side by side, and bars one below the other unless they are compared. */ wholes?: number;
  /** Writes each fraction beside it. It is the piece called value, so a step can show it later. */ write?: boolean;
}
export interface FractionItem extends FigureBase { /** Equal parts, and some of them with colour. */ figure: 'fraction'; with: FractionValues }

/** A circle or a bar with more parts can't be counted. A square can: its parts are in rows. */
const MOST = { bar: 24, circle: 24, square: 100 }, WHOLES = 6;
/** The space between wholes and between rows, how high a whole is, and the room and size of what is written beside. */
const LOOKS = { bar: { gap: .06, high: .24, row: .2, below: .1, room: .2, letters: .11 }, circle: { gap: .1, high: 1, row: 1, below: .12, room: .36, letters: .17 }, square: { gap: .1, high: 1, row: 1, below: .12, room: .36, letters: .17 } };

const WORDS = {
  en: { bar: ['A bar', '{n} bars'], circle: ['A circle', '{n} circles'], square: ['A square', '{n} squares'], none: 'Not cut.', some: 'In equal parts.', parts: 'Equal parts: {n}.', each: 'Equal parts in each: {n}.', taken: 'Coloured: {n}.', places: 'Coloured: {n}, in places {r}.', second: 'In another colour: {n}.', is: 'That is {n}.', row: 'Row {r}', part: 'Part {n}', both: 'Row {r}, part {n}', about: 'One of the equal parts.' },
  es: { bar: ['Una barra', '{n} barras'], circle: ['Un círculo', '{n} círculos'], square: ['Un cuadrado', '{n} cuadrados'], none: 'Sin cortar.', some: 'En partes iguales.', parts: 'Partes iguales: {n}.', each: 'Partes iguales en cada figura: {n}.', taken: 'Con color: {n}.', places: 'Con color: {n}, en los lugares {r}.', second: 'Con otro color: {n}.', is: 'Es {n}.', row: 'Fila {r}', part: 'Parte {n}', both: 'Fila {r}, parte {n}', about: 'Una de las partes iguales.' },
  fr: { bar: ['Une barre', '{n} barres'], circle: ['Un cercle', '{n} cercles'], square: ['Un carré', '{n} carrés'], none: 'Sans coupure.', some: 'En parts égales.', parts: 'Parts égales : {n}.', each: 'Parts égales dans chaque figure : {n}.', taken: 'En couleur : {n}.', places: 'En couleur : {n}, aux places {r}.', second: 'D’une autre couleur : {n}.', is: 'C’est {n}.', row: 'Ligne {r}', part: 'Part {n}', both: 'Ligne {r}, part {n}', about: 'Une des parts égales.' },
  it: { bar: ['Una barra', '{n} barre'], circle: ['Un cerchio', '{n} cerchi'], square: ['Un quadrato', '{n} quadrati'], none: 'Senza tagli.', some: 'In parti uguali.', parts: 'Parti uguali: {n}.', each: 'Parti uguali in ogni figura: {n}.', taken: 'Colorate: {n}.', places: 'Colorate: {n}, nei posti {r}.', second: 'Di un altro colore: {n}.', is: 'È {n}.', row: 'Riga {r}', part: 'Parte {n}', both: 'Riga {r}, parte {n}', about: 'Una delle parti uguali.' },
  de: { bar: ['Ein Balken', '{n} Balken'], circle: ['Ein Kreis', '{n} Kreise'], square: ['Ein Quadrat', '{n} Quadrate'], none: 'Nicht geteilt.', some: 'In gleichen Teilen.', parts: 'Gleiche Teile: {n}.', each: 'Gleiche Teile in jeder Figur: {n}.', taken: 'Farbig: {n}.', places: 'Farbig: {n}, an den Stellen {r}.', second: 'In einer anderen Farbe: {n}.', is: 'Das ist {n}.', row: 'Reihe {r}', part: 'Teil {n}', both: 'Reihe {r}, Teil {n}', about: 'Einer der gleichen Teile.' },
  pt: { bar: ['Uma barra', '{n} barras'], circle: ['Um círculo', '{n} círculos'], square: ['Um quadrado', '{n} quadrados'], none: 'Sem cortes.', some: 'Em partes iguais.', parts: 'Partes iguais: {n}.', each: 'Partes iguais em cada figura: {n}.', taken: 'Com cor: {n}.', places: 'Com cor: {n}, nos lugares {r}.', second: 'De outra cor: {n}.', is: 'É {n}.', row: 'Fila {r}', part: 'Parte {n}', both: 'Fila {r}, parte {n}', about: 'Uma das partes iguais.' },
};
const put = (text: string, n: number | string, r: number | string = 0) => text.replace('{n}', String(n)).replace('{r}', String(r));

const rows = (w: FractionValues): Share[] => w.compare ?? [w as Share], kindOf = (w: FractionValues) => w.as ?? 'bar', wholesOf = (w: FractionValues) => w.wholes ?? 1;
/** Rows of parts in a square: as near to a square as they can be. */
const down = (parts: number) => { let n = Math.floor(Math.sqrt(parts)); while (parts % n) n--; return n; };

export const fraction: Figure<FractionValues> = {
  wrong(w) {
    const out: string[] = [], lacks = (s: Partial<Share>) => s.parts === undefined || s.taken === undefined && !s.which, wholes = wholesOf(w);
    if (w.compare && [w.parts, w.taken, w.which, w.second].some(x => x !== undefined)) out.push('has compare and also parts or taken, and it can\'t be both. Put every fraction in compare');
    else if (w.compare && !(w.compare.length >= 2 && w.compare.length <= 6)) out.push('compares from 2 to 6 fractions. For one, write parts and taken');
    else if (rows(w).some(lacks)) out.push('needs parts and taken, such as "with": { "parts": 8, "taken": 3 }');
    else if (rows(w).some(s => s.which && (s.taken !== undefined || s.second))) out.push('has which and also taken or second, and which says it all');
    else if (rows(w).some(s => s.which && (new Set(s.which).size < s.which.length || s.which.some(n => !(Number.isInteger(n) && n >= 1))))) out.push('has a list of which parts that is not whole numbers from 1 up, each of them once');
    if (!(Number.isInteger(wholes) && wholes >= 1 && wholes <= WHOLES)) out.push(`has ${wholes} wholes, and it takes a whole number from 1 to ${WHOLES}`);
    return out;
  },
  values: w => rows(w).flatMap(({ parts, taken, which, second }, r): Value[] => {
    const k = kindOf(w), row = w.compare ? ` in row ${r + 1}` : '';
    return [{ name: `parts${r + 1}`, called: `parts${row}`, is: parts, from: 1, to: MOST[k], whole: 'builds', hint: k === 'square' ? '' : 'More can\'t be counted there. As a square it can have up to 100' }, { name: `taken${r + 1}`, called: `taken${row}`, is: which?.length ?? taken!, from: 0, to: Infinity, whole: 'moves' }, ...(second ? [{ name: `second${r + 1}`, called: `second colour${row}`, is: second.taken, from: 0, to: Infinity, whole: 'moves' as const }] : [])];
  }),
  odd(now, w) {
    const wholes = wholesOf(w), all = (r: number) => Math.max(now[`taken${r}`] + (now[`second${r}`] ?? 0), ...rows(w)[r - 1].which ?? []), r = rows(w).findIndex((_, r) => all(r + 1) > now[`parts${r + 1}`] * wholes) + 1; if (!r) return;
    const parts = now[`parts${r}`], taken = all(r), needs = Math.ceil(taken / parts);
    return `has ${taken} of ${parts} parts in ${wholes === 1 ? `one ${kindOf(w)}` : `${wholes} wholes`}${w.compare ? `, in row ${r}` : ''}. Take ${parts * wholes} or fewer${needs <= WHOLES ? `, or write "wholes": ${needs} for more than one whole` : ''}. If a slider goes too far, "min(taken, parts)" stops it`;
  },
  draw(w, tools) {
    const kind = kindOf(w), look = LOOKS[kind], all = rows(w), wholes = wholesOf(w), stack = kind === 'bar' && !w.compare && wholes > 1, fall = stack ? look.row + look.below / 2 : 0, one = stack ? look.row : w.compare ? look.row : look.high, high = stack ? wholes * fall - look.below / 2 : one, wide = stack ? 1 : wholes + (wholes - 1) * look.gap, step = stack ? 0 : 1 + look.gap, items: Piece[] = [];
    all.forEach((s, r) => {
      const name = (id: string) => w.compare ? `row${r + 1}.${id}` : id, y = (all.length - 1 - r) * (high + look.below);
      const { part, both, about } = WORDS[tools.lang];
      items.push(...shape[kind]({ name, title: n => put(w.compare ? both : part, n, r + 1), about, role: tools.role, define: tools.define, y: y + high - one, high: one, step, fall, wholes, parts: tools.of(`parts${r + 1}`), taken: tools.of(`taken${r + 1}`), which: s.which, second: s.second && { role: s.second.role, taken: tools.of(`second${r + 1}`) }, most: tools.most(`parts${r + 1}`) }));
      if (w.write) items.push({ id: name('value'), kind: 'equation', at: [wide + look.room / 2, y + high / 2], size: look.letters, is: { over: [{ value: tools.of(`taken${r + 1}`) }, { value: tools.of(`parts${r + 1}`) }] }, mute: true });
    });
    return { size: [wide + (w.write ? look.room : 0), all.length * high + (all.length - 1) * look.below], items };
  },
  says(now, w, { lang, value, hushed, there }) {
    const t = WORDS[lang], wholes = wholesOf(w), shapes = put(t[kindOf(w)][wholes === 1 ? 0 : 1], wholes);
    return rows(w).map((s, r) => {
      const [p, q] = [`parts${r + 1}`, `taken${r + 1}`], parts = Math.round(now[p]), taken = Math.round(now[q]);
      return [...(w.compare ? [`${put(t.row, '', r + 1)}.`] : []), `${shapes}.`, hushed.has(p) ? t.some : parts === 1 ? t.none : put(wholes === 1 ? t.parts : t.each, parts), ...(hushed.has(q) ? [] : [s.which ? put(t.places, taken, [...s.which].sort((a, b) => a - b).join(', ')) : put(t.taken, taken)]), ...(s.second && !hushed.has(`second${r + 1}`) ? [put(t.second, Math.round(now[`second${r + 1}`]))] : []), ...((value || there(w.compare ? `row${r + 1}.value` : 'value')) && !hushed.has(p) && !hushed.has(q) ? [put(t.is, `${taken}/${parts}`)] : [])].join(' ');
    }).join(' ');
  },
};

/** One row, from y up. parts and taken are sums, and most is how many parts there have to be pieces for. */
type Drawn = { name(id: string): string; title(n: number): string; about: string; role: string; define: Tools['define']; y: number; high: number; /** From one whole to the next, across and down. */ step: number; fall: number; wholes: number; parts: Num; taken: Num; which?: number[]; second?: { taken: Num; role: string }; most: number };
/** A sum that can go inside another one as it is. */
const term = (text: Num): Num => { const n = sum(text); return typeof n === 'string' ? `(${n})` : n; };
/** Piece n is number k of whole c, both from 0. There is one for each part that there can ever be. */
const pieces = (o: Drawn, where: (c: Num, k: Num, n: number) => object): Piece[] => Array.from({ length: o.most * o.wholes }, (_, i) => i).flatMap((i): Piece[] => {
  const c = sum(`floor(${i} / ${o.parts})`), k = term(`${i} - ${c} * ${o.parts}`);
  const at = where(c, k, i), when = sum(`${o.parts} * ${o.wholes} - ${i}`), full = (n: Num) => `min(1, max(0, ${n} - ${i}))`;
  // The other colour is a piece of its own over the part, which nobody can choose.
  return [{ id: o.name(`part${i + 1}`), kind: 'area', role: o.role, name: o.title(i + 1), about: o.about, when, paint: o.which ? +o.which.includes(i + 1) : sum(`${o.taken} - ${i}`), ...at } as Piece, ...(o.second ? [{ id: o.name(`second${i + 1}`), kind: 'area', role: o.second.role, mute: true, when: sum(`min(${when}, ${o.taken} + ${o.second.taken} - ${i})`), paint: sum(`${full(`(${o.taken} + ${o.second.taken})`)} - ${full(o.taken)}`), ...at } as Piece] : [])];
});
const line = (o: Drawn, id: string, from: [Num, Num], to: [Num, Num], when?: Num): Piece => ({ id: o.name(id), kind: 'line', role: o.role, thin: true, mute: true, from, to, ...(when === undefined ? {} : { when }) });
const each = <A>(n: number, fn: (i: number) => A[]) => Array.from({ length: n }, (_, i) => fn(i)).flat();
/** The rim of a whole that has corners. */
const rim = (o: Drawn, c: number): Piece[] => { const [a, b, y, top] = [c * o.step, c * o.step + 1, o.y - c * o.fall, o.y - c * o.fall + o.high]; return ([[[a, y], [b, y]], [[b, y], [b, top]], [[b, top], [a, top]], [[a, top], [a, y]]] as [[number, number], [number, number]][]).map(([p, q], i) => line(o, `rim${c * 4 + i + 1}`, p, q)); };
/** Where the colour ends: in which whole, from 0, and after how many of its parts. A whole that is full ends there, and not at the start of the next. */
const end = (o: Drawn): [c: Num, k: Num] => { const c = sum(`max(0, ceil(${o.taken} / ${o.parts}) - 1)`); return [c, term(`${o.taken} - ${c} * ${o.parts}`)]; };
const handle = (o: Drawn, at: [Num, Num]): Piece[] => o.which ? [] : [{ ...line(o, 'handle', at, at, 0) }];

const shape: Record<'bar' | 'circle' | 'square', (o: Drawn) => Piece[]> = {
  bar(o) {
    const [c, k] = end(o);
    return [
      ...pieces(o, (c, k) => { const from = sum(`${c} * ${o.step} + ${k} / ${o.parts}`); const base = sum(`${o.y} - ${c} * ${o.fall}`); return { y: sum(`${base} + ${o.high}`), base, from, to: sum(`${from} + 1 / ${o.parts}`) }; }),
      ...each(o.wholes, c => [...rim(o, c), ...each(o.most - 1, i => { const x = sum(`${c * o.step} + ${i + 1} / ${o.parts}`); return [line(o, `cut${c * (o.most - 1) + i + 1}`, [x, o.y - c * o.fall], [x, o.y - c * o.fall + o.high], sum(`${o.parts} - ${i + 1}`))]; })]),
      ...handle(o, [sum(`${c} * ${o.step} + ${k} / ${o.parts}`), sum(`${o.y + o.high / 2} - ${c} * ${o.fall}`)]),
    ];
  },
  square(o) {
    // How many rows, for each number of parts: a list, because a sum can't look for it.
    const lines = typeof o.parts === 'number' ? down(o.parts) : `${o.define(`${o.name('down').replace('.', '_')}`, ['n'], `pick(n, ${Array.from({ length: o.most }, (_, i) => down(i + 1)).join(', ')})`)}(${o.parts})`, across = term(`${o.parts} / ${lines}`), [c, k] = end(o), last = sum(`max(0, ${k} - 1)`), rows = Math.floor(Math.sqrt(o.most));
    const cell = (k: Num) => { const row = sum(`floor(${k} / ${across})`); return { row, col: term(`${k} - ${row} * ${across}`) }; };
    const at = cell(sum(`ceil(${last})`));
    return [
      ...pieces(o, (c, k) => { const { row, col } = cell(k), y = sum(`${o.y + 1} - ${row} / ${lines}`), from = sum(`${c} * ${o.step} + ${col} / ${across}`); return { y, base: sum(`${y} - 1 / ${lines}`), from, to: sum(`${from} + 1 / ${across}`) }; }),
      ...each(o.wholes, c => [...rim(o, c),
        ...each(o.most - 1, i => { const x = sum(`${c * o.step} + ${i + 1} / ${across}`); return [line(o, `cut${c * (o.most - 1) + i + 1}`, [x, o.y], [x, o.y + 1], sum(`${across} - ${i + 1}`))]; }),
        ...each(rows - 1, i => { const y = sum(`${o.y} + ${i + 1} / ${lines}`); return [line(o, `across${c * (rows - 1) + i + 1}`, [c * o.step, y], [c * o.step + 1, y], sum(`${lines} - ${i + 1}`))]; })]),
      // The middle of the last one, and the corner while there is none.
      ...handle(o, [sum(`${c} * ${o.step} + pick(1 + sign(${k}), 0, (${at.col} + .5) / ${across})`), sum(`${o.y + 1} - pick(1 + sign(${k}), 0, (${at.row} + .5) / ${lines})`)]),
    ];
  },
  circle(o) {
    const id = o.name('').replace('.', '_'), r = .5, middle = (c: Num) => sum(`${c} * ${o.step} + ${r}`), y0 = o.y + r;
    // A slice between two directions, a and b, clockwise from the top. At u across, it goes from low to high: inside the circle, and on the right side of both cuts. A cut that goes straight up or down says nothing about that, only about how far across the slice goes.
    const slant = (at: string, no: string, when: number) => { const s = `sign(round(sin(${at}) * 10 ^ 9))`, cut = `u * cos(${at}) / sin(${at})`; return `pick(2 + ${s}, ${when < 0 ? cut : no}, ${no}, ${when > 0 ? cut : no})`; };
    const high = o.define(`${id}high`, ['u', 'a', 'b'], `min(sqrt(max(0, 1 - u ^ 2)), ${slant('a', '9', 1)}, ${slant('b', '9', -1)})`), low = o.define(`${id}low`, ['u', 'a', 'b'], `max(0 - sqrt(max(0, 1 - u ^ 2)), ${slant('a', '0 - 9', -1)}, ${slant('b', '0 - 9', 1)})`);
    const past = (side: number) => `sign((${side} * pi - a + 10 ^ -9) * (b - ${side} * pi + 10 ^ -9))`, left = o.define(`${id}left`, ['a', 'b'], `pick(2 + ${past(1.5)}, min(0, sin(a), sin(b)), 0 - 1, 0 - 1)`), right = o.define(`${id}right`, ['a', 'b'], `pick(2 + ${past(.5)}, max(0, sin(a), sin(b)), 1, 1)`);
    const turn = (k: Num) => sum(`2 * pi * ${k} / ${o.parts}`), [c, k] = end(o), far = `(.75 + .2 * ${k} / ${o.parts}) * ${r}`;
    return [
      ...pieces(o, (c, k) => { const a = turn(k), b = turn(term(`${k} + 1`)), x = middle(c), at = (f: string, base = '') => `${f}(${base}${a}, ${b})`, u = `(x - (${x})) / ${r}, `; return { y: `${y0} + ${r} * ${at(high, u)}`, base: `${y0} + ${r} * ${at(low, u)}`, from: `${x} + ${r} * ${at(left)}`, to: `${x} + ${r} * ${at(right)}` }; }),
      ...each(o.wholes, (c): Piece[] => [{ id: o.name(`rim${c + 1}`), kind: 'path', role: o.role, thin: true, mute: true, at: [`${middle(c)} + ${r} * sin(t)`, `${y0} + ${r} * cos(t)`], to: '2 * pi' },
        ...each(o.most, i => [line(o, `cut${c * o.most + i + 1}`, [middle(c), y0], [sum(`${middle(c)} + ${r} * sin(${turn(i)})`), sum(`${y0} + ${r} * cos(${turn(i)})`)], sum(`min(${o.parts} - ${i}, ${o.parts} - 1)`))])]),
      // A full circle ends where it began, so the handle goes a little further out on its way round.
      ...handle(o, [sum(`${middle(c)} + ${far} * sin(${turn(k)})`), sum(`${y0} + ${far} * cos(${turn(k)})`)]),
    ];
  },
};
