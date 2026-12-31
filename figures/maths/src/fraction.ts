import type { Maths, Num } from 'nabu/engine/maths.ts';
import type { Lang } from 'nabu/engine/words.ts';
import { type Figure, type FigureBase, type Piece, type Tools, type Value, sum } from 'nabu/engine/figures/figure.ts';
import { unitOf } from './layout.ts';
import { decimals, steady, text } from './numbers.ts';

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
  /** Colours for the wholes, for the rows that are compared, or for the copies of times, in order. 'two' takes turns between the two colours of the style. Left out, all are alike, and the copies take turns. */ colours?: 'two' | string[];
  /** The same fraction so many times, such as 4 times 2/3: each on a bar of its own, and all of them put together in wholes. A sum lets a step or a slider bring one more. For a bar. Its pieces are copy1, copy2 and joined. */ times?: Num;
  /** What the whole is worth, or one part, or all those with colour, for a fraction of an amount. A number, a sum, or '?' for what somebody has to find. For one bar. */ amounts?: Amounts;
  /** The square is cut in rows too, over its columns, and some of the rows have another colour where there is colour: 2/3 of 4/5. parts and taken are its columns. For one square. */ rows?: { parts: Num; taken: Num };
  /** Writes each fraction beside it, or the sum of times or of rows below. It is the piece called value, so a step can show it later. 'mixed' writes below too what a fraction of more than one whole is: 7/5 = 1 + 2/5, the piece sum, and 7/5 = 1 2/5, the piece mixed. */ write?: boolean | 'mixed';
}
export interface Amounts { /** Over all of the bar. */ whole?: Num; /** In each part. */ each?: Num; /** Under the parts with colour. */ taken?: Num; /** What goes after each number, such as " cm" or " %". */ unit?: string }
export interface FractionItem extends FigureBase { /** Equal parts, and some of them with colour. */ figure: 'fraction'; with: FractionValues }

/** A circle or a bar with more parts can't be counted. A square can: its parts are in rows. */
const MOST = { bar: 24, circle: 24, square: 100 }, WHOLES = 6, TIMES = 6;
/** The space between wholes and between rows, how high a whole is, and the room and size of what is written beside. */
const LOOKS = { bar: { gap: .06, high: .24, row: .2, below: .1, room: .2, letters: .11 }, circle: { gap: .1, high: 1, row: 1, below: .12, room: .36, letters: .17 }, square: { gap: .1, high: 1, row: 1, below: .12, room: .36, letters: .17 } };

const WORDS = {
  en: { whole: 'Over all of it: {n}.', inEach: 'In each part: {n}.', under: 'Under the coloured parts: {n}.', ask: 'a question mark', wrote: 'Written: {n}.', times: 'The same, this many times: {n}.', joined: 'Put together: {n}.', columns: 'Equal columns: {n}.', columnsTaken: 'Coloured columns: {n}.', lines: 'Equal rows: {n}.', linesTaken: 'Rows with another colour, where it is coloured: {n}.', bar: ['A bar', '{n} bars'], circle: ['A circle', '{n} circles'], square: ['A square', '{n} squares'], none: 'Not cut.', some: 'In equal parts.', parts: 'Equal parts: {n}.', each: 'Equal parts in each: {n}.', taken: 'Coloured: {n}.', places: 'Coloured: {n}, in places {r}.', second: 'In another colour: {n}.', is: 'That is {n}.', row: 'Row {r}', part: 'Part {n}', both: 'Row {r}, part {n}', about: 'One of the equal parts.' },
  es: { whole: 'Encima de todo: {n}.', inEach: 'En cada parte: {n}.', under: 'Debajo de las partes con color: {n}.', ask: 'una interrogación', wrote: 'Escrito: {n}.', times: 'Lo mismo, tantas veces: {n}.', joined: 'Todo junto: {n}.', columns: 'Columnas iguales: {n}.', columnsTaken: 'Columnas con color: {n}.', lines: 'Filas iguales: {n}.', linesTaken: 'Filas con otro color, donde hay color: {n}.', bar: ['Una barra', '{n} barras'], circle: ['Un círculo', '{n} círculos'], square: ['Un cuadrado', '{n} cuadrados'], none: 'Sin cortar.', some: 'En partes iguales.', parts: 'Partes iguales: {n}.', each: 'Partes iguales en cada figura: {n}.', taken: 'Con color: {n}.', places: 'Con color: {n}, en los lugares {r}.', second: 'Con otro color: {n}.', is: 'Es {n}.', row: 'Fila {r}', part: 'Parte {n}', both: 'Fila {r}, parte {n}', about: 'Una de las partes iguales.' },
  fr: { whole: 'Au-dessus du tout : {n}.', inEach: 'Dans chaque part : {n}.', under: 'Sous les parts en couleur : {n}.', ask: 'un point d’interrogation', wrote: 'Écrit : {n}.', times: 'La même chose, tant de fois : {n}.', joined: 'Tout ensemble : {n}.', columns: 'Colonnes égales : {n}.', columnsTaken: 'Colonnes en couleur : {n}.', lines: 'Lignes égales : {n}.', linesTaken: 'Lignes d’une autre couleur, là où il y a de la couleur : {n}.', bar: ['Une barre', '{n} barres'], circle: ['Un cercle', '{n} cercles'], square: ['Un carré', '{n} carrés'], none: 'Sans coupure.', some: 'En parts égales.', parts: 'Parts égales : {n}.', each: 'Parts égales dans chaque figure : {n}.', taken: 'En couleur : {n}.', places: 'En couleur : {n}, aux places {r}.', second: 'D’une autre couleur : {n}.', is: 'C’est {n}.', row: 'Ligne {r}', part: 'Part {n}', both: 'Ligne {r}, part {n}', about: 'Une des parts égales.' },
  it: { whole: 'Sopra tutto l’intero: {n}.', inEach: 'In ogni parte: {n}.', under: 'Sotto le parti colorate: {n}.', ask: 'un punto interrogativo', wrote: 'Scritto: {n}.', times: 'Lo stesso, tante volte: {n}.', joined: 'Tutto insieme: {n}.', columns: 'Colonne uguali: {n}.', columnsTaken: 'Colonne colorate: {n}.', lines: 'Righe uguali: {n}.', linesTaken: 'Righe di un altro colore, dove c’è colore: {n}.', bar: ['Una barra', '{n} barre'], circle: ['Un cerchio', '{n} cerchi'], square: ['Un quadrato', '{n} quadrati'], none: 'Senza tagli.', some: 'In parti uguali.', parts: 'Parti uguali: {n}.', each: 'Parti uguali in ogni figura: {n}.', taken: 'Colorate: {n}.', places: 'Colorate: {n}, nei posti {r}.', second: 'Di un altro colore: {n}.', is: 'È {n}.', row: 'Riga {r}', part: 'Parte {n}', both: 'Riga {r}, parte {n}', about: 'Una delle parti uguali.' },
  de: { whole: 'Über dem Ganzen: {n}.', inEach: 'In jedem Teil: {n}.', under: 'Unter den farbigen Teilen: {n}.', ask: 'ein Fragezeichen', wrote: 'Geschrieben: {n}.', times: 'Dasselbe, so oft: {n}.', joined: 'Zusammen: {n}.', columns: 'Gleiche Spalten: {n}.', columnsTaken: 'Farbige Spalten: {n}.', lines: 'Gleiche Zeilen: {n}.', linesTaken: 'Zeilen in einer anderen Farbe, wo Farbe ist: {n}.', bar: ['Ein Balken', '{n} Balken'], circle: ['Ein Kreis', '{n} Kreise'], square: ['Ein Quadrat', '{n} Quadrate'], none: 'Nicht geteilt.', some: 'In gleichen Teilen.', parts: 'Gleiche Teile: {n}.', each: 'Gleiche Teile in jeder Figur: {n}.', taken: 'Farbig: {n}.', places: 'Farbig: {n}, an den Stellen {r}.', second: 'In einer anderen Farbe: {n}.', is: 'Das ist {n}.', row: 'Reihe {r}', part: 'Teil {n}', both: 'Reihe {r}, Teil {n}', about: 'Einer der gleichen Teile.' },
  pt: { whole: 'Por cima do todo: {n}.', inEach: 'Em cada parte: {n}.', under: 'Por baixo das partes com cor: {n}.', ask: 'um ponto de interrogação', wrote: 'Escrito: {n}.', times: 'O mesmo, tantas vezes: {n}.', joined: 'Tudo junto: {n}.', columns: 'Colunas iguais: {n}.', columnsTaken: 'Colunas com cor: {n}.', lines: 'Linhas iguais: {n}.', linesTaken: 'Linhas de outra cor, onde há cor: {n}.', bar: ['Uma barra', '{n} barras'], circle: ['Um círculo', '{n} círculos'], square: ['Um quadrado', '{n} quadrados'], none: 'Sem cortes.', some: 'Em partes iguais.', parts: 'Partes iguais: {n}.', each: 'Partes iguais em cada figura: {n}.', taken: 'Com cor: {n}.', places: 'Com cor: {n}, nos lugares {r}.', second: 'De outra cor: {n}.', is: 'É {n}.', row: 'Fila {r}', part: 'Parte {n}', both: 'Fila {r}, parte {n}', about: 'Uma das partes iguais.' },
};
const put = (text: string, n: number | string, r: number | string = 0) => text.replace('{n}', String(n)).replace('{r}', String(r));

const rows = (w: FractionValues): Share[] => w.compare ?? [w as Share], kindOf = (w: FractionValues) => w.as ?? 'bar', wholesOf = (w: FractionValues) => w.wholes ?? 1;
/** What a colour of the list is: one after the other, and from the first one again. */
const colourOf = (w: FractionValues, k: number, tools: Pick<Tools, 'role' | 'second'>): string => { const list = w.colours === 'two' || !w.colours?.length && w.times !== undefined ? [tools.role, tools.second] : w.colours?.length ? w.colours as string[] : [tools.role]; return list[k % list.length]; };
/** What the value of each amount is called: taken is already the number of parts. */
const AMOUNTS = ['whole', 'each', 'taken'] as const, CALLED = { whole: 'whole', each: 'each', taken: 'worth' }, amountsOf = (w: FractionValues) => AMOUNTS.flatMap(k => w.amounts?.[k] === undefined ? [] : [[k, w.amounts[k]!] as const]);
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
    const alone = !w.compare && wholes === 1 && !w.which && !w.second, moves = [w.parts, w.taken].some(n => n !== undefined && steady(n) === undefined);
    if (w.times !== undefined && !(alone && kindOf(w) === 'bar' && !w.amounts && !w.rows)) out.push('has times, which is for one bar with parts and taken, and nothing else');
    if (w.times !== undefined && moves) out.push('has times, and then its parts and taken stay as they are. What moves is how many times');
    if (w.amounts && !(alone && kindOf(w) === 'bar')) out.push('has amounts, which are for one bar with parts and taken');
    if (w.rows && !(alone && w.as === 'square')) out.push('has rows, which are for one square with parts and taken');
    if (w.write === 'mixed' && (w.compare || w.which || w.rows)) out.push('writes a mixed number, which is for one fraction with parts and taken');
    if (w.colours !== undefined && !w.compare && w.times === undefined && w.parts !== undefined && steady(w.parts) === undefined) out.push('has a colour for each whole, and then its parts stay as they are');
    if (!(Number.isInteger(wholes) && wholes >= 1 && wholes <= WHOLES)) out.push(`has ${wholes} wholes, and it takes a whole number from 1 to ${WHOLES}`);
    return out;
  },
  values: w => [...rows(w).flatMap(({ parts, taken, which, second }, r): Value[] => {
    const k = kindOf(w), row = w.compare ? ` in row ${r + 1}` : '';
    return [{ name: `parts${r + 1}`, called: `parts${row}`, is: parts, from: 1, to: MOST[k], whole: 'builds', hint: k === 'square' ? '' : 'More can\'t be counted there. As a square it can have up to 100' }, { name: `taken${r + 1}`, called: `taken${row}`, is: which?.length ?? taken!, from: 0, to: Infinity, whole: 'moves' }, ...(second ? [{ name: `second${r + 1}`, called: `second colour${row}`, is: second.taken, from: 0, to: Infinity, whole: 'moves' as const }] : [])];
  }), ...(w.times === undefined ? [] : [{ name: 'times', called: 'number of times', is: w.times, from: 1, to: TIMES, whole: 'builds' } satisfies Value]), ...(w.rows ? [{ name: 'lines', called: 'parts of rows', is: w.rows.parts, from: 1, to: 10, whole: 'builds' } satisfies Value, { name: 'linesTaken', called: 'taken of rows', is: w.rows.taken, from: 0, to: 10, whole: 'moves' } satisfies Value] : []), ...amountsOf(w).flatMap(([k, is]): Value[] => is === '?' ? [] : [{ name: CALLED[k], called: `amount of ${k}`, is, from: 0, to: 1e6 }])],
  odd(now, w) {
    const [p, t] = [now.parts1, now.taken1];
    if (w.rows && now.linesTaken > now.lines) return `has ${now.linesTaken} of ${now.lines} rows. If a slider goes too far, "min(taken, parts)" stops it`;
    if (w.rows && p > 10) return `has ${p} columns, and with rows 10 are the most`;
    if (w.times !== undefined && t > p) return `has ${t} of ${p} parts, and what is taken several times is one whole or less`;
    if (w.times !== undefined && Math.ceil(now.times * t / p) > WHOLES) return `makes ${now.times * t} parts of ${p}, and it takes ${WHOLES} wholes at the most`;
    const worth = amountsOf(w).filter(([, is]) => is !== '?').map(([k, is]) => ({ k, is, n: now[CALLED[k]], parts: { whole: p, each: 1, taken: t }[k] }));
    for (const { k, is, n } of worth) if (steady(is) === undefined && Math.abs(n - Math.round(n)) > 1e-6) return `writes ${text(n, 'en')} for ${k}. An amount that moves is a whole number`;
    for (const a of worth) for (const b of worth) if (Math.abs(a.n * b.parts - b.n * a.parts) > 1e-6) return `says that ${a.k} is ${text(a.n, 'en')} and ${b.k} is ${text(b.n, 'en')}, with ${t} of ${p} parts, and that doesn't fit`;
    const wholes = wholesOf(w), all = (r: number) => Math.max(now[`taken${r}`] + (now[`second${r}`] ?? 0), ...rows(w)[r - 1].which ?? []), r = rows(w).findIndex((_, r) => all(r + 1) > now[`parts${r + 1}`] * wholes) + 1; if (!r) return;
    const parts = now[`parts${r}`], taken = all(r), needs = Math.ceil(taken / parts);
    return `has ${taken} of ${parts} parts in ${wholes === 1 ? `one ${kindOf(w)}` : `${wholes} wholes`}${w.compare ? `, in row ${r}` : ''}. Take ${parts * wholes} or fewer${needs <= WHOLES && !w.rows && !w.amounts && w.times === undefined ? `, or write "wholes": ${needs} for more than one whole` : ''}. If a slider goes too far, "min(taken, parts)" stops it`;
  },
  draw(w, tools) {
    if (w.times !== undefined) return copies(w, tools); if (w.rows) return crossed(w, tools);
    const kind = kindOf(w), look = LOOKS[kind], all = rows(w), wholes = wholesOf(w), stack = kind === 'bar' && !w.compare && wholes > 1, fall = stack ? look.row + look.below / 2 : 0, one = stack ? look.row : w.compare ? look.row : look.high, high = stack ? wholes * fall - look.below / 2 : one, wide = stack ? 1 : wholes + (wholes - 1) * look.gap, step = stack ? 0 : 1 + look.gap, items: Piece[] = [];
    all.forEach((s, r) => {
      const name = (id: string) => w.compare ? `row${r + 1}.${id}` : id, y = (all.length - 1 - r) * (high + look.below);
      const { part, both, about } = WORDS[tools.lang];
      items.push(...shape[kind]({ name, title: n => put(w.compare ? both : part, n, r + 1), about, role: colourOf(w, w.compare ? r : 0, tools), ...(w.colours && !w.compare && wholes > 1 ? { colour: (i: number) => colourOf(w, Math.floor(i / steady(s.parts)!), tools) } : {}), define: tools.define, y: y + high - one, high: one, step, fall, wholes, parts: tools.of(`parts${r + 1}`), taken: tools.of(`taken${r + 1}`), which: s.which, second: s.second && { role: s.second.role, taken: tools.of(`second${r + 1}`) }, most: tools.most(`parts${r + 1}`) }));
      if (w.write) items.push({ id: name('value'), kind: 'equation', at: [wide + look.room / 2, y + high / 2], size: look.letters, is: { over: [{ value: tools.of(`taken${r + 1}`) }, { value: tools.of(`parts${r + 1}`) }] }, mute: true });
    });
    const across = wide + (w.write ? look.room : 0), tall = all.length * high + (all.length - 1) * look.below, extra = w.write === 'mixed' || w.amounts ? lines(w, tools, across, tall, tools.of('taken1'), tools.of('parts1')) : undefined;
    if (!extra) return { size: [across, tall], items };
    // What is written under it takes room there, so the rest goes up.
    return { size: [across, tall + extra.over + extra.under], items: [...raise(items, extra.under), ...extra.items] };
  },
  says(now, w, { lang, value, hushed, there }) {
    const t = WORDS[lang], p1 = Math.round(now.parts1), t1 = Math.round(now.taken1), told = !hushed.has('parts1') && !hushed.has('taken1'), end = (n: number): string[] => { const c = Math.floor(n / p1), k = n - c * p1; return !told || w.write !== 'mixed' || !c ? [] : [...(k && there('sum') ? [put(t.wrote, `${n}/${p1} = ${c} + ${k}/${p1}`)] : []), ...(there('mixed') ? [put(t.wrote, `${n}/${p1} = ${c}${k ? ` ${k}/${p1}` : ''}`)] : [])]; };
    if (w.times !== undefined) { const n = Math.round(now.times), known = told && !hushed.has('times'); return [`${t.bar[0]}.`, ...(hushed.has('parts1') ? [t.some] : [put(t.parts, p1)]), ...(hushed.has('taken1') ? [] : [put(t.taken, t1)]), ...(hushed.has('times') || !there('copy1') ? [] : [put(t.times, n)]), ...(known && there('joined') ? [put(t.joined, n * t1)] : []), ...(known && (value || there('value')) ? [put(t.wrote, `${n} × ${t1}/${p1} = ${n * t1}/${p1}`)] : []), ...(known ? end(n * t1) : [])].join(' '); }
    if (w.rows) { const q = Math.round(now.lines), s = Math.round(now.linesTaken), known = told && !hushed.has('lines') && !hushed.has('linesTaken'); return [`${t.square[0]}.`, ...(hushed.has('parts1') ? [] : [put(t.columns, p1)]), ...(hushed.has('taken1') ? [] : [put(t.columnsTaken, t1)]), ...(q > 1 && !hushed.has('lines') ? [put(t.lines, q)] : []), ...(s && !hushed.has('linesTaken') ? [put(t.linesTaken, s)] : []), ...(known && s && (value || there('value')) ? [put(t.wrote, `${s}/${q} × ${t1}/${p1} = ${s * t1}/${q * p1}`)] : [])].join(' '); }
    const wholes = wholesOf(w), shapes = put(t[kindOf(w)][wholes === 1 ? 0 : 1], wholes);
    return rows(w).map((s, r) => {
      const [p, q] = [`parts${r + 1}`, `taken${r + 1}`], parts = Math.round(now[p]), taken = Math.round(now[q]);
      return [...(w.compare ? [`${put(t.row, '', r + 1)}.`] : []), `${shapes}.`, hushed.has(p) ? t.some : parts === 1 ? t.none : put(wholes === 1 ? t.parts : t.each, parts), ...(hushed.has(q) ? [] : [s.which ? put(t.places, taken, [...s.which].sort((a, b) => a - b).join(', ')) : put(t.taken, taken)]), ...(s.second && !hushed.has(`second${r + 1}`) ? [put(t.second, Math.round(now[`second${r + 1}`]))] : []), ...((value || there(w.compare ? `row${r + 1}.value` : 'value')) && !hushed.has(p) && !hushed.has(q) ? [put(t.is, `${taken}/${parts}`)] : [])].join(' ');
    }).concat(amountsOf(w).flatMap(([k, is]) => there(`amount.${k}`) && !hushed.has(CALLED[k]) ? [put(t[k === 'whole' ? 'whole' : k === 'each' ? 'inEach' : 'under'], is === '?' ? t.ask : text(now[CALLED[k]], lang) + (w.amounts!.unit ?? ''))] : []), w.write === 'mixed' ? end(t1) : []).join(' ');
  },
};

/** One row, from y up. parts and taken are sums, and most is how many parts there have to be pieces for. */
type Drawn = { name(id: string): string; title(n: number): string; about: string; role: string; /** The colour of a part, where they are not all alike. */ colour?(i: number): string; define: Tools['define']; y: number; high: number; /** From one whole to the next, across and down. */ step: number; fall: number; wholes: number; parts: Num; taken: Num; which?: number[]; second?: { taken: Num; role: string }; most: number };
/** A sum that can go inside another one as it is. */
const term = (text: Num): Num => { const n = sum(text); return typeof n === 'string' ? `(${n})` : n; };
/** Piece n is number k of whole c, both from 0. There is one for each part that there can ever be. */
const pieces = (o: Drawn, where: (c: Num, k: Num, n: number) => object): Piece[] => Array.from({ length: o.most * o.wholes }, (_, i) => i).flatMap((i): Piece[] => {
  const c = sum(`floor(${i} / ${o.parts})`), k = term(`${i} - ${c} * ${o.parts}`);
  const at = where(c, k, i), when = sum(`${o.parts} * ${o.wholes} - ${i}`), full = (n: Num) => `min(1, max(0, ${n} - ${i}))`;
  // The other colour is a piece of its own over the part, which nobody can choose.
  return [{ id: o.name(`part${i + 1}`), kind: 'area', role: o.colour?.(i) ?? o.role, name: o.title(i + 1), about: o.about, when, paint: o.which ? +o.which.includes(i + 1) : sum(`${o.taken} - ${i}`), ...at } as Piece, ...(o.second ? [{ id: o.name(`second${i + 1}`), kind: 'area', role: o.second.role, mute: true, when: sum(`min(${when}, ${o.taken} + ${o.second.taken} - ${i})`), paint: sum(`${full(`(${o.taken} + ${o.second.taken})`)} - ${full(o.taken)}`), ...at } as Piece] : [])];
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

/* ---------- several times, cut both ways, and what is written over and under ---------- */

/** The same items so much higher up. */
const raise = (items: Piece[], by: number): Piece[] => !by ? items : items.map((i): Piece => { const up = ([x, y]: [Num, Num]): [Num, Num] => [x, sum(`${y} + ${by}`)]; const o = i as any; return { ...o, ...(o.y !== undefined ? { y: sum(`${o.y} + ${by}`), base: sum(`${o.base ?? 0} + ${by}`) } : {}), ...(o.at ? { at: up(o.at) } : {}), ...(o.to && Array.isArray(o.to) ? { from: up(o.from), to: up(o.to) } : {}) }; });
/** How large letters are, in units, for some rows of words under or over something: 50 pixels, or fewer where the words would take more than half of the height there is. */
const lettersOf = ([w, h]: [number, number], rows: number, tools: Tools, most: number): number => { let size = .05, px = Math.min(50, .5 * tools.room.h / (rows || 1)); for (let i = 0; i < 8; i++) size = Math.min(most, px / unitOf([w, h + rows * size], tools.room)); return size; };
const over = (a: Num, b: Num): Maths => ({ over: [{ value: a }, { value: b }] });

/** What goes over the bar, in its parts and under them, for the figure and for its mixed number. y goes from the bottom of all of it. */
function lines(w: FractionValues, tools: Tools, wide: number, tall: number, taken: Num, parts: Num): { over: number; under: number; items: Piece[] } {
  const mixed = w.write === 'mixed', items: Piece[] = [], size = lettersOf([wide, tall], 2.3 * +(w.amounts?.whole !== undefined) + 2.3 * +(w.amounts?.taken !== undefined) + 3 * +mixed, tools, Math.min(.3, mixed ? wide / 11 : 1)), high = size, A = Object.fromEntries(amountsOf(w)) as Partial<Record<typeof AMOUNTS[number], Num>>, unit = w.amounts?.unit;
  const gap = .4 * high, bracket = 1.9 * high + gap, above = A.whole === undefined ? 0 : bracket, below = A.taken === undefined ? 0 : bracket, row = 2.6 * high, under = below + (mixed ? row + gap : 0), foot = under, top = under + tall;
  const bar = 1, amount = (k: typeof AMOUNTS[number]): Maths => { const is = A[k]!, n = tools.of; if (is === '?') return { role: tools.role, is: '?' }; const x = n(CALLED[k]); return typeof x === 'number' ? text(x, tools.lang) + (unit ?? '') : { value: x, digits: 0, ...(unit ? { unit } : {}) }; };
  const rule = (id: string, x: Num, y: number, tick: number, when?: Num) => { const some = when === undefined ? {} : { when }, l = (n: number, from: [Num, Num], to: [Num, Num]) => items.push({ id: `${id}.line${n}`, kind: 'line', role: tools.role, thin: true, mute: true, from, to, ...some }); l(1, [0, y], [x, y]); l(2, [0, sum(y - tick)], [0, y]); l(3, [x, sum(y - tick)], [x, y]); };
  const put = (id: string, at: [Num, Num], is: Maths, size_ = size, when?: Num) => items.push({ id, kind: 'equation', mute: true, at, size: size_, is, ...(when === undefined ? {} : { when }) });
  if (A.whole !== undefined) { rule('amount.whole', bar, top + gap * 1.6, gap); put('amount.whole.is', [bar / 2, top + gap * 1.6 + .85 * high], amount('whole')); }
  if (A.taken !== undefined) { const end = sum(`${taken} / ${parts}`), some = sum(`${taken}`); rule('amount.taken', end, foot - gap * 1.6, -gap, some); put('amount.taken.is', [sum(`${end} / 2`), foot - gap * 1.6 - .85 * high], amount('taken'), size, some); }
  const letters = A.each === undefined || A.each === '?' ? 1 : (text(Math.round(tools.most('each')), tools.lang) + (typeof steady(A.each) === 'number' ? text(steady(A.each)!, tools.lang).replace(/^\d+/, '') : '') + (unit ?? '')).length;
  if (A.each !== undefined) for (let i = 0; i < tools.most('parts1'); i++) put(`amount.each.is${i + 1}`, [sum(`(${i} + .5) / ${parts}`), sum(foot + tall / 2)], amount('each'), Math.min(size, .8 / tools.most('parts1') / (.6 * letters)), sum(`${parts} - ${i}`));
  if (mixed) items.push(...mixedLines([wide / 2, foot - below - row / 2 - gap / 2], size, taken, parts));
  return { over: above, under, items };
}
/** 7/5 = 1 + 2/5, and beside it 7/5 = 1 2/5. Neither is there for less than one whole. */
function mixedLines([x, y]: [number, number], size: number, taken: Num, parts: Num): Piece[] {
  const c = sum(`floor(${taken} / ${parts} + .000001)`), k = term(`${taken} - (${c}) * ${parts}`), some = sum(`min(${c}, ${k})`), put = (id: string, side: number, when: Num, is: Maths): Piece => ({ id, kind: 'equation', mute: true, at: [x + side * 2.9 * size, y], size, when, is });
  return [put('sum', -1, some, [over(taken, parts), ' = ', { value: c }, ' + ', over(k, parts)]), put('mixed.part', 1, some, [over(taken, parts), ' = ', { value: c }, ' ', over(k, parts)]), put('mixed.whole', 0, sum(`min(${c}, 1 - 1000 * ${k})`), [over(taken, parts), ' = ', { value: c }])];
}

/** The same fraction several times, each on its bar, and beside them or under them all the parts together, in wholes. */
function copies(w: FractionValues, tools: Tools) {
  const parts = tools.of('parts1') as number, taken = tools.of('taken1') as number, N = tools.of('times'), most = tools.most('times'), wholes = Math.max(1, Math.ceil(most * taken / parts)), { part, about } = WORDS[tools.lang], h = LOOKS.bar.row, fall = h + .05, apart = .3, tall = tools.tall, column = (n: number) => n * fall - .05;
  // The sums go below: on a wide page under what is put together, where there is room beside the copies.
  const mixed = w.write === 'mixed', rows = +!!w.write + +mixed, own = tall ? column(most) + .16 + column(wholes) : column(wholes);
  let size = .05, high = 0, wide = 0; for (let i = 0; i < 8; i++) { high = Math.max(tall ? 0 : column(most), own + rows * 2.7 * size); wide = tall ? Math.max(1, mixed ? 11.4 * size : 0) : 2 + apart; size = Math.min(mixed ? 1 / (tall ? 8 : 11) : .3, Math.min(50, .4 * tools.room.h / (2.7 * rows || 1)) / unitOf([wide, high], tools.room)); }
  const row = 2.7 * size, left = tall ? (wide - 1) / 2 : 0, middle = tall ? wide / 2 : 1.5 + apart, items: Piece[] = [];
  const bar = (id: string, x: number, y: number, first: number, when: Num, colour: (i: number) => string, paint: (i: number) => Num) => {
    for (let k = 0; k < parts; k++) items.push({ id: `${id}.part${first + k + 1}`, kind: 'area', role: colour(first + k), name: part.replace('{n}', String(first + k + 1)), about, when, paint: paint(first + k), y: y + h, base: y, from: x + k / parts, to: x + (k + 1) / parts });
    const l = (n: string, from: [number, number], to: [number, number]) => items.push({ id: `${id}.${n}`, kind: 'line', role: tools.role, thin: true, mute: true, from, to, when });
    for (let k = 0; k <= parts; k++) l(`cut${first + k + 1}`, [x + k / parts, y], [x + k / parts, y + h]); l(`low${first + 1}`, [x, y], [x + 1, y]); l(`top${first + 1}`, [x, y + h], [x + 1, y + h]);
  };
  const top = high, joined = tall ? column(most) + .16 : 0;
  for (let i = 0; i < most; i++) bar(`copy${i + 1}`, left, top - i * fall - h, 0, sum(`${N} - ${i}`), () => colourOf(w, i, tools), k => +(k < taken));
  for (let c = 0; c < wholes; c++) bar(`joined.whole${c + 1}`, tall ? left : 1 + apart, top - joined - c * fall - h, c * parts, c ? sum(`${N} * ${taken} - ${c * parts}`) : 1, j => colourOf(w, Math.floor(j / Math.max(1, taken)), tools), j => sum(`${N} * ${taken} - ${j}`));
  if (w.write) items.push({ id: 'value', kind: 'equation', mute: true, at: [middle, high - own - row * .55], size, is: [{ value: N }, ' × ', over(taken, parts), ' = ', over(sum(`${N} * ${taken}`), parts)] });
  if (mixed) items.push(...mixedLines([middle, high - own - row * 1.55], size, sum(`(${N} * ${taken})`), parts));
  return { size: [wide, high] as [number, number], items };
}

/** A square in columns, some of them with colour, and cut again in rows. Where the rows that are taken cross the colour, it is another one. */
function crossed(w: FractionValues, tools: Tools) {
  const { of, most } = tools, [p, t, q, s] = [of('parts1'), of('taken1'), of('lines'), of('linesTaken')], size = lettersOf([1, 1], 3, tools, .3), letter = size, under = w.write ? 3 * letter : 0, items: Piece[] = [], first = colourOf(w, 0, tools), second = w.colours && w.colours !== 'two' && w.colours.length > 1 ? w.colours[1] : tools.second;
  const area = (id: string, role: string, base: Num, when: Num): Piece => ({ id, kind: 'area', role, mute: true, when, from: 0, to: sum(`${t} / ${p}`), y: under + 1, base }), line = (id: string, from: [Num, Num], to: [Num, Num], when: Num = 1): Piece => ({ id, kind: 'line', role: tools.role, thin: true, mute: true, from, to, when });
  // The second colour takes the place of the first, so that both don't mix.
  const edge = sum(`${under + 1} - ${s} / ${q}`); items.push({ ...area('columns', first, under, sum(`min(${t}, ${q} - ${s})`)), y: edge } as Piece, area('both', second, edge, sum(`min(${t}, ${s})`)));
  for (let i = 0; i <= most('parts1'); i++) items.push(line(`cut${i + 1}`, [i ? sum(`min(1, ${i} / ${p})`) : 0, under], [i ? sum(`min(1, ${i} / ${p})`) : 0, under + 1], i ? sum(`${p} - ${i} + 1`) : 1));
  for (let i = 0; i <= most('lines'); i++) { const y: Num = i ? sum(`${under + 1} - min(1, ${i} / ${q})`) : under + 1; items.push(line(`across${i + 1}`, [0, y], [1, y], i ? sum(`${q} - ${i} + 1`) : 1)); }
  if (w.write) items.push({ id: 'value', kind: 'equation', mute: true, at: [.5, under / 2 - .1 * letter], size, when: s, is: [over(s, q), ' × ', over(t, p), ' = ', over(sum(`${s} * ${t}`), sum(`${q} * ${p}`))] });
  return { size: [1, 1 + under] as [number, number], items };
}
