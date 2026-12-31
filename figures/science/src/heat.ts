import { type Figure, type FigureBase, type Piece, type Room, type Tools, type Value } from 'nabu/engine/figures/figure.ts';
import type { Num } from 'nabu/engine/maths.ts';
import { both, pen, put, q, quiet, range, said } from './pen.ts';

/** Something with a temperature. */
export interface Body { /** How much of it there is, such as cups of water: from 1 to 5. Both are of the same stuff, so twice as much needs twice the heat for each degree. */ amount: Num; /** Its temperature before they touch, in the unit of the figure. */ temperature: Num }
export interface HeatValues {
  /** One thermometer, with this temperature. */ temperature?: Num;
  /** Two bodies that touch, each with its thermometer, in place of temperature. The first one is on the left. */ bodies?: Body[];
  /** How much of the heat that goes over has gone: from 0, when they begin to touch, to 1, when both have the same temperature. It is not a time. */ passed?: Num;
  /** Degrees Celsius are the usual ones. F has every temperature in Fahrenheit. both is for one thermometer: its temperature is in Celsius, and Fahrenheit is on its other side. */ unit?: 'C' | 'F' | 'both';
  /** The lowest and the highest number of the scale. Left out, −10 to 50 °C for one thermometer, and 0 to 100 °C for two bodies. */ from?: number; to?: number;
  /** Degrees from one small mark to the next, such as 1 or 0.1, for one thermometer. Left out, as many as are easy to count. Where they would be too close, such as on a phone, there are fewer, and it says what can be seen. */ marks?: number;
  /** Writes what a thermometer shows beside it. Over two bodies it is always written. */ write?: boolean;
  /** 1 keeps to itself which way the heat goes: there is a question mark in place of the arrow. For one thermometer, it goes over what write writes. A step sets it to 0 to show it. */ ask?: Num;
}
export interface HeatItem extends FigureBase { /** A thermometer, or two bodies that touch until both have the same temperature. */ figure: 'heat'; with: HeatValues }

const WORDS = {
  en: { one: 'A thermometer with numbers from {a} to {b}.', on: 'The liquid ends at {n}.', above: 'The liquid ends {k} small marks above {n}.', mark: 'The liquid ends 1 small mark above {n}.', between: 'The liquid ends between {n} and {m}.', is: 'It is at {n}.', two: 'Two bodies touch.', left: 'On the left, amount {k}, at {n}.', right: 'On the right, amount {k}, at {n}.', goes: ['Heat goes from left to right.', 'Heat goes from right to left.'], still: 'Both have the same temperature, and no heat goes from one to the other.', end: 'In the end both are at {n}: one gives as much heat as the other takes.', heat: 'heat', bodies: ['Body on the left', 'Body on the right'], body: 'It touches the other one.', liquid: 'Liquid', tells: 'It rises when it gets warmer.', way: 'Heat on its way', goer: 'It goes from the warmer one to the cooler one.' },
  es: { one: 'Un termómetro con números de {a} a {b}.', on: 'El líquido llega a {n}.', above: 'El líquido llega {k} marcas pequeñas por encima de {n}.', mark: 'El líquido llega 1 marca pequeña por encima de {n}.', between: 'El líquido llega entre {n} y {m}.', is: 'Está a {n}.', two: 'Dos cuerpos se tocan.', left: 'A la izquierda, cantidad {k}, a {n}.', right: 'A la derecha, cantidad {k}, a {n}.', goes: ['El calor va de izquierda a derecha.', 'El calor va de derecha a izquierda.'], still: 'Los dos tienen la misma temperatura, y no pasa calor de uno a otro.', end: 'Al final los dos están a {n}: uno da tanto calor como toma el otro.', heat: 'calor', bodies: ['Cuerpo de la izquierda', 'Cuerpo de la derecha'], body: 'Toca al otro.', liquid: 'Líquido', tells: 'Sube cuando se calienta.', way: 'Calor en camino', goer: 'Va del más caliente al más frío.' },
  fr: { one: 'Un thermomètre avec des nombres de {a} à {b}.', on: 'Le liquide arrive à {n}.', above: 'Le liquide arrive {k} petites marques au-dessus de {n}.', mark: 'Le liquide arrive 1 petite marque au-dessus de {n}.', between: 'Le liquide arrive entre {n} et {m}.', is: 'Il est à {n}.', two: 'Deux corps se touchent.', left: 'À gauche, quantité {k}, à {n}.', right: 'À droite, quantité {k}, à {n}.', goes: ['La chaleur va de gauche à droite.', 'La chaleur va de droite à gauche.'], still: 'Les deux ont la même température, et aucune chaleur ne passe de l’un à l’autre.', end: 'À la fin, les deux sont à {n} : l’un donne autant de chaleur que l’autre en prend.', heat: 'chaleur', bodies: ['Corps de gauche', 'Corps de droite'], body: 'Il touche l’autre.', liquid: 'Liquide', tells: 'Il monte quand il se réchauffe.', way: 'Chaleur en chemin', goer: 'Elle va du plus chaud au plus froid.' },
  it: { one: 'Un termometro con i numeri da {a} a {b}.', on: 'Il liquido arriva a {n}.', above: 'Il liquido arriva {k} tacche piccole sopra {n}.', mark: 'Il liquido arriva 1 tacca piccola sopra {n}.', between: 'Il liquido arriva tra {n} e {m}.', is: 'È a {n}.', two: 'Due corpi si toccano.', left: 'A sinistra, quantità {k}, a {n}.', right: 'A destra, quantità {k}, a {n}.', goes: ['Il calore va da sinistra a destra.', 'Il calore va da destra a sinistra.'], still: 'Hanno la stessa temperatura, e nessun calore passa dall’uno all’altro.', end: 'Alla fine sono tutti e due a {n}: uno dà tanto calore quanto ne prende l’altro.', heat: 'calore', bodies: ['Corpo a sinistra', 'Corpo a destra'], body: 'Tocca l’altro.', liquid: 'Liquido', tells: 'Sale quando si scalda.', way: 'Calore in cammino', goer: 'Va dal più caldo al più freddo.' },
  de: { one: 'Ein Thermometer mit Zahlen von {a} bis {b}.', on: 'Die Flüssigkeit steht bei {n}.', above: 'Die Flüssigkeit steht {k} kleine Striche über {n}.', mark: 'Die Flüssigkeit steht 1 kleinen Strich über {n}.', between: 'Die Flüssigkeit steht zwischen {n} und {m}.', is: 'Es zeigt {n}.', two: 'Zwei Körper berühren sich.', left: 'Links, Menge {k}, mit {n}.', right: 'Rechts, Menge {k}, mit {n}.', goes: ['Die Wärme geht von links nach rechts.', 'Die Wärme geht von rechts nach links.'], still: 'Beide haben die gleiche Temperatur, und keine Wärme geht vom einen zum anderen.', end: 'Am Ende haben beide {n}: Der eine gibt so viel Wärme ab, wie der andere aufnimmt.', heat: 'Wärme', bodies: ['Körper links', 'Körper rechts'], body: 'Er berührt den anderen.', liquid: 'Flüssigkeit', tells: 'Sie steigt, wenn sie wärmer wird.', way: 'Wärme unterwegs', goer: 'Sie geht vom wärmeren zum kälteren.' },
  pt: { one: 'Um termómetro com números de {a} a {b}.', on: 'O líquido chega a {n}.', above: 'O líquido chega {k} marcas pequenas acima de {n}.', mark: 'O líquido chega 1 marca pequena acima de {n}.', between: 'O líquido chega entre {n} e {m}.', is: 'Está a {n}.', two: 'Dois corpos tocam-se.', left: 'À esquerda, quantidade {k}, a {n}.', right: 'À direita, quantidade {k}, a {n}.', goes: ['O calor vai da esquerda para a direita.', 'O calor vai da direita para a esquerda.'], still: 'Os dois têm a mesma temperatura, e nenhum calor passa de um para o outro.', end: 'No fim, os dois estão a {n}: um dá tanto calor como o outro recebe.', heat: 'calor', bodies: ['Corpo da esquerda', 'Corpo da direita'], body: 'Toca no outro.', liquid: 'Líquido', tells: 'Sobe quando aquece.', way: 'Calor a caminho', goer: 'Vai do mais quente para o mais frio.' },
};

/** The temperature that both end at: neither gains or loses heat to anything else, so what one gives the other takes. */
export const together = ([a, b]: { amount: number; temperature: number }[]): number => (a.amount * a.temperature + b.amount * b.temperature) / (a.amount + b.amount);
export const fahrenheit = (celsius: number): number => celsius * 9 / 5 + 32;

const ends = (w: HeatValues): [number, number] => { const f = w.unit === 'F', usual = w.bodies ? f ? [30, 210] : [0, 100] : f ? [10, 120] : [-10, 50]; return [w.from ?? usual[0], w.to ?? usual[1]]; };
const STEPS = [1, 2, 5, 10, 20, 25, 50, 100];
/** Where the numbers go, and the small marks between them: few enough to read, and a whole number of them from one number to the next. */
export function marks(from: number, to: number, px = Infinity, fine?: number): { each: number; small: number } { const some = (ok: (s: number) => boolean) => STEPS.find(s => (to - from) / s <= Math.min(11, px / 46) && ok(s)); if (fine && (to - from) / fine <= px / 4.5) { const each = some(s => fits(s / fine)); if (each) return { each, small: fine }; } const each = some(() => true) ?? 200; return { each, small: STEPS.find(s => each % s === 0 && (to - from) / s <= Math.min(40, px / 7)) ?? each }; }
const fits = (n: number) => n > .999 && Math.abs(n - Math.round(n)) < 1e-6;
const multiples = (from: number, to: number, step: number) => { const a = Math.ceil(from / step - 1e-9), b = Math.floor(to / step + 1e-9); return Array.from({ length: Math.max(0, b - a + 1) }, (_, i) => (a + i) * step); };

/** The letters of a scale, where its height is .8. They are as large as leaves some room between one number and the next. */
const scaled = (from: number, to: number, each: number) => Math.min(.1, .72 * .8 * each / (to - from));
const TUBE = .045, BULB = .08;
/** A thermometer that stands on a point. level is where the liquid ends, up from there. */
function tube(id: string, p: ReturnType<typeof pen>, [x, y]: [Num, number], high: number, level: Num, colour: string, title?: { name: string; about: string }): Piece[] {
  const neck = BULB * .82, line = (n: string, side: number) => p.line(`${id}.${n}`, [q`${x} + ${side * TUBE}`, y + neck], [q`${x} + ${side * TUBE}`, y + high]);
  // The liquid is one shape, bulb and tube, so that no line goes through it. It is there twice, because an area lets some of what is behind it through.
  const across = `abs(x - ${typeof x === 'number' ? x : `(${x})`})`;
  return [...[true, false].map((mute): Piece => ({ id: `${id}.${mute ? 'full' : 'liquid'}`, kind: 'area', role: colour, strong: true, mute: mute || !title, ...title, y: q`${y} + ${`pick(1 + sign(max(0, ${across} - ${TUBE})), ${level}, sqrt(max(0, ${BULB ** 2} - ${across} ^ 2)))`}`, base: q`${y} - ${`sqrt(max(0, ${BULB ** 2} - ${across} ^ 2))`}`, from: q`${x} - ${BULB}`, to: q`${x} + ${BULB}` })),
    line('left', -1), line('right', 1), p.line(`${id}.level`, [q`${x} - ${TUBE}`, q`${y} + ${level}`], [q`${x} + ${TUBE}`, q`${y} + ${level}`]), { id: `${id}.top`, kind: 'path', role: colour, thin: true, mute: true, at: [q`${x} + ${TUBE} * cos(t)`, q`${y + high} + ${TUBE} * sin(t)`], to: 'pi' }, { id: `${id}.bulb`, kind: 'path', role: colour, thin: true, mute: true, at: [q`${x} + ${BULB} * sin(t)`, q`${y} - ${BULB} * cos(t)`], from: Math.asin(TUBE / BULB) - Math.PI, to: Math.PI - Math.asin(TUBE / BULB) } as Piece];
}

/** How wide and high a thermometer is, how many pixels its scale is long, how far out its numbers go, and how far up its unit. So it has fewer numbers where another figure shares the page, and says itself by those. */
function sizeOf(w: HeatValues, room: Room): { wide: number; high: number; px: number; size: number; out: number; up: number } {
  const two = w.unit === 'both', wide = (two ? .61 : .42) + (w.write ? .42 : two ? 0 : .1), high = 1.17, unit = room.given ? room.w / wide : Math.min(room.w / wide, room.h / high);
  // Letters don't get smaller than 26 pixels, so on a small one the numbers go further out, to keep off the marks.
  const px = .8 * unit, size = Math.min(...[ends(w), ...(two ? [ends(w).map(fahrenheit)] : [])].map(([a, b]) => scaled(a, b, marks(a, b, px).each))), longest = Math.max(...ends(w).flatMap(n => [n, ...(two ? [fahrenheit(n)] : [])]).map(n => String(Math.round(n)).length)), out = Math.max(0, .125 + longest * .3 * Math.max(size, 26 / unit) - .175), up = Math.max(.09, 32 / unit, 1.25 * size);
  return { wide: wide + (two ? 4 : 2) * out, high: high + up - .09, px, size, out, up };
}

function drawOne(w: HeatValues, tools: Tools) {
  const { of, hot } = tools, p = pen(tools), t = WORDS[tools.lang], [from, to] = ends(w), { wide, high: tall, px, size: letters, out, up } = sizeOf(w, tools.room), { each, small } = marks(from, to, px, w.marks), two = w.unit === 'both', beside = !!w.write, items: Piece[] = [];
  const x = (two ? .35 : .32) + 2 * out, y = .09, low = y + .14, high = .8, at = (n: number) => low + (n - from) / (to - from) * high, level = q`${low - y} + (${of('temperature')} - ${from}) / ${to - from} * ${high}`;
  items.push(...tube('tube', p, [x, y], low - y + high + .03, level, hot, { name: t.liquid, about: t.tells }));
  const scale = (id: string, side: number, all: number[], few: number[], where: (n: number) => number) => {
    for (const [i, n] of all.entries()) items.push(p.line(`${id}.mark${i + 1}`, [x + side * (TUBE + .012), where(n)], [x + side * (TUBE + (few.includes(n) ? .055 : w.marks && small === w.marks && each / small >= 10 - 1e-6 && Math.round(n / small) % 5 === 0 ? .044 : w.marks ? .026 : .03)), where(n)]));
    for (const [i, n] of few.entries()) items.push(p.words(`${id}.number${i + 1}`, [x + side * (.175 + out), where(n)], letters, { value: n }));
  };
  scale('scale', -1, multiples(from, to, small), multiples(from, to, each), at);
  items.push(p.words('scale.unit', [x - .175 - out, low + high + up], letters, w.unit === 'F' ? '°F' : '°C'));
  if (two) { const [a, b] = [fahrenheit(from), fahrenheit(to)], m = marks(a, b, px), back = (n: number) => at((n - 32) * 5 / 9); scale('other', 1, multiples(a, b, m.small), multiples(a, b, m.each), back); items.push(p.words('other.unit', [x + .175 + out, low + high + up], letters, '°F')); }
  const right = x + (two ? .26 + 2 * out : .1), top: Num = q`${y} + ${level}`;
  if (beside) items.push(...p.number('value', [right + .2, top], .11, of('temperature'), 1, w.unit === 'F' ? ' °F' : ' °C', { when: q`1 - ${of('ask')}` }), p.words('ask', [right + .2, top], .13, '?', { when: of('ask') }));
  items.push(p.line('handle', [x, top], [x, top], { when: 0 }));
  return { size: [wide, tall] as [number, number], items };
}

function drawTwo(w: HeatValues, tools: Tools) {
  const { of, most, least, warm, cool, hot, room } = tools, p = pen(tools), t = WORDS[tools.lang], [from, to] = ends(w), items: Piece[] = [], unit = w.unit === 'F' ? ' °F' : ' °C';
  // As wide as there is of it, so that the same height of colour is the same heat for each degree. They always touch in the same place.
  const floor = .15, high = .52, tall = .4, above = .235, H = floor + high + tall + above, long = Math.max(1.15, Math.min(2.2, room.w / room.h) * H) - .06, each = long / (most('amount1') + most('amount2')), touch = .03 + most('amount1') * each, wide = [1, 2].map(i => q`${of(`amount${i}`)} * ${each}`);
  const middle = [q`${touch} - ${wide[0]} / 2`, q`${touch} + ${wide[1]} / 2`], end = tools.define('end', ['a'], String(q`(${of('amount1')} * ${of('temperature1')} + ${of('amount2')} * ${of('temperature2')}) / (${of('amount1')} + ${of('amount2')})`));
  const now = [1, 2].map(i => `${tools.define(`now${i}`, ['a'], String(q`${of(`temperature${i}`)} + (${`${end}(0)`} - ${of(`temperature${i}`)}) * ${of('passed')}`))}(0)`), share = (n: Num) => q`(${n} - ${from}) / ${to - from}`;
  for (const [i, x] of middle.entries()) {
    // Its colour goes from the cool one to the warm one, and most of the way in the middle of the scale, where bodies usually are.
    const warmth = q`max(0, min(1, .5 + 1.6 * (${share(now[i])} - .5)))`;
    items.push(...p.box(`body${i + 1}`, [x, floor + high / 2], wide[i], high, warm, { paint: warmth, name: t.bodies[i], about: t.body }), { id: `body${i + 1}.cool`, kind: 'area', role: cool, mute: true, y: floor + high, base: floor, from: q`${x} - ${wide[i]} / 2`, to: q`${x} + ${wide[i]} / 2`, paint: q`1 - ${warmth}` });
    // Waves, higher where it is warmer, so that nobody needs the colour. As many for each piece of it, whatever its temperature is.
    const parts = Math.ceil(most(`amount${i + 1}`) * each / .5), left = q`${x} - ${wide[i]} / 2 + .04`, run = q`${wide[i]} - .08`;
    for (const row of [1, 2]) for (const k of range(parts)) items.push({ id: `body${i + 1}.wave${row}${k}`, kind: 'path', role: warm, thin: true, mute: true, at: [q`${left} + ${run} * t`, q`${floor + .1 + .1 * row} + .042 * ${share(now[i])} * sin(2 * pi * ${run} * t / .11)`], from: (k - 1) / parts, to: k / parts });
    items.push(...tube(`body${i + 1}.tube`, p, [x, floor + high - .1], tall + .13, q`.1 + ${share(now[i])} * ${tall}`, hot), p.words(`body${i + 1}.value`, [x, floor + high + tall + .17], Math.min(.1, (least('amount1') + least('amount2')) * each * .135), { value: now[i], digits: 0, unit }));
    for (const k of range(4)) items.push(p.line(`body${i + 1}.mark${k}`, [q`${x} - ${TUBE + .035}`, floor + high + tall * k / 4], [q`${x} - ${TUBE + .012}`, floor + high + tall * k / 4]));
  }
  // The heat, from the warmer one to the cooler one. The more there is between them, the longer the arrow. Nothing else ever goes across.
  const gap = q`${now[0]} - ${now[1]}`, dir = q`sign(${gap})`, known = q`1 - ${of('ask')}`, reach = q`min(${`min(${wide[0]}, ${wide[1]})`} * .8, .1 + .16 * abs(${gap}) / ${to - from})`, y = floor + .085, moves = q`abs(${gap}) - .05`;
  items.push(p.arrow('heat.way', [q`${touch} - ${dir} * ${reach}`, y], [q`${touch} + ${dir} * ${reach}`, y], warm, { when: both(known, moves), name: t.way, about: t.goer }), p.words('heat.name', [touch, floor - .08], .09, t.heat, { when: both(known, moves) }), p.words('heat.ask', [touch, floor - .08], .11, '?', { when: of('ask') }));
  return { size: [long + .06, H] as [number, number], items };
}

export const heat: Figure<HeatValues> = {
  full: true,
  wrong(w) {
    const out: string[] = [], [from, to] = ends(w);
    if (w.temperature === undefined === !w.bodies) out.push('needs temperature or bodies, and one of them only, such as "with": { "temperature": 21 }');
    if (w.bodies && w.bodies.length !== 2) out.push(`has ${w.bodies.length} bodies, and it takes two`);
    if (w.marks !== undefined && w.bodies) out.push('has marks, which are for one thermometer');
    else if (w.marks !== undefined && !(w.marks > 0 && (to - from) / w.marks <= 100.5 && marks(from, to, Infinity, w.marks).small === w.marks)) out.push(`has a small mark each ${w.marks} degrees. It takes 100 marks at the most, and some number of them has to get from one number of the scale to the next, such as 1, 2, 5 or 0.5`);
    if (w.bodies && w.unit === 'both') out.push('has two bodies, so its unit is C or F');
    if (!(to > from) || to - from > 2000) out.push(`has a scale from ${from} to ${to}, and it takes one that goes up, by 2000 degrees at the most`);
    return out;
  },
  values(w) {
    const [from, to] = ends(w), hint = 'Give the scale other ends with from and to', ask: Value = { name: 'ask', called: 'ask', is: w.ask ?? 0, from: 0, to: 1, whole: 'moves' };
    if (!w.bodies) return [{ name: 'temperature', called: 'temperature', is: w.temperature!, from, to, hint }, ask];
    return [...w.bodies.flatMap((b, i): Value[] => [{ name: `amount${i + 1}`, called: `amount of body ${i + 1}`, is: b.amount, from: 1, to: 5, hint: 'More of it would leave no room for the other one' }, { name: `temperature${i + 1}`, called: `temperature of body ${i + 1}`, is: b.temperature, from, to, hint }]), { name: 'passed', called: 'passed', is: w.passed ?? 0, from: 0, to: 1, onward: 'heat only goes from the warmer to the cooler' }, ask];
  },
  odd: () => undefined,
  draw: (w, tools) => w.bodies ? drawTwo(w, tools) : drawOne(w, tools),
  says(now, w, { lang, room, value, hushed, there }) {
    const t = WORDS[lang], [from, to] = ends(w), unit = w.unit === 'F' ? ' °F' : ' °C', deg = (n: number, digits = 0) => said(n, digits, lang) + unit, secret = now.ask >= .5;
    if (!w.bodies) {
      const { each, small } = marks(from, to, sizeOf(w, room).px, w.marks), fine = small % 1 ? 1 : 0, n = now.temperature, below = Math.floor(n / each + 1e-9) * each, k = (n - below) / small, whole = Math.abs(k - Math.round(k)) < 1e-6, out = [put(t.one, { a: said(multiples(from, to, each)[0], 0, lang), b: deg(multiples(from, to, each).at(-1)!) })];
      if (!hushed.has('temperature')) out.push(whole && Math.round(k) === 0 ? put(t.on, { n: said(below, 0, lang) }) : whole ? put(Math.round(k) === 1 ? t.mark : t.above, { k: Math.round(k), n: said(below, 0, lang) }) : put(t.between, { n: said(below + Math.floor(k) * small, fine, lang), m: said(below + Math.ceil(k) * small, fine, lang) }), ...((value || there('value')) && !secret ? [put(t.is, { n: deg(n, 1) + (w.unit === 'both' ? ` (${said(fahrenheit(n), 1, lang)} °F)` : '') })] : []));
      return out.join(' ');
    }
    const bodies = [1, 2].map(i => ({ amount: now[`amount${i}`], temperature: now[`temperature${i}`] })), end = together(bodies), at = bodies.map(b => b.temperature + (end - b.temperature) * now.passed), gap = at[0] - at[1];
    const known = [1, 2].map(i => !quiet(hushed, `amount${i}`, `temperature${i}`, 'passed'));
    return [t.two, ...known.map((k, i) => k ? put(i ? t.right : t.left, { k: said(bodies[i].amount, 1, lang), n: deg(at[i]) }) : '').filter(Boolean), ...(secret || !known.every(Boolean) ? [] : Math.abs(gap) <= .05 ? [t.still] : there('heat.way') ? [t.goes[gap > 0 ? 0 : 1]] : []), ...(value && !secret && known.every(Boolean) ? [put(t.end, { n: deg(end, 1) })] : [])].join(' ');
  },
};
