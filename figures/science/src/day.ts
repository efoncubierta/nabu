import { type Figure, type FigureBase, type Piece, type Value } from 'nabu/engine/figures/figure.ts';
import type { Num } from 'nabu/engine/maths.ts';
import { type Spot, inside, pen, put, q, quiet, range, said } from './pen.ts';

export interface DayValues {
  /** How far north or south of the equator the place is, in degrees: 90 is the North Pole, and −90 the South Pole. */ latitude: Num;
  /** Which month, from 1 to 12, always about its day 21. So 3 and 9 are the equinoxes, and 6 and 12 the solstices. Left out, 6. */ month?: Num;
  /** What time it is there by the Sun, from 0 to 24: at 12 the Sun is highest. Left out, 12. */ hour?: Num;
  /** From above the pole that is nearer to the place, which shows how the Earth turns, or from the side, which shows how it leans. Above is the usual one. For both, put two figures on the board, with the same values. */ seen?: 'above' | 'side';
  /** Writes the date, and draws a bar with the 24 hours, those with light and those without, and says how many have light. */ write?: boolean;
  /** 1 keeps the hours of light to itself, and whether it is day there. There is a question mark in their place. A step sets it to 0 to show them. */ ask?: Num;
}
export interface DayItem extends FigureBase { /** The Earth in the light of the Sun, and a place on it that turns from day to night. */ figure: 'day'; with: DayValues }

const WORDS = {
  en: { above: ['The Earth from above the North Pole, with the light of the Sun from the left.', 'The Earth from above the South Pole, with the light of the Sun from the left.'], side: 'The Earth from the side, with the light of the Sun from the left.', lean: ['Its North Pole leans towards the Sun.', 'Its North Pole leans away from the Sun.', 'Neither pole leans towards the Sun.'], place: 'A place at latitude {n}.', place0: 'A place on the equator.', sides: ['{n}° north', '{n}° south'], date: 'About {d}.', hour: 'By the Sun it is {n} there.', day: 'The place is in the light.', night: 'The place is in the dark.', edge: 'The place is on the edge between light and dark.', back: 'It is on the side that can’t be seen from here.', light: 'On that day it has {n} hours of light.', scale: 'Sizes and distances are not to scale.', note: 'Not to scale', seen: ['From above the North Pole', 'From above the South Pole', 'From the side'], hours: 'Light: ', dates: '21 {m}', months: ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'], names: { sun: 'Sun', earth: 'Earth', place: 'Place' }, about: { sun: 'Its light arrives from here.', earth: 'It turns once each day.', place: 'It turns with the Earth.' } },
  es: { above: ['La Tierra desde encima del Polo Norte, con la luz del Sol desde la izquierda.', 'La Tierra desde encima del Polo Sur, con la luz del Sol desde la izquierda.'], side: 'La Tierra de lado, con la luz del Sol desde la izquierda.', lean: ['Su Polo Norte se inclina hacia el Sol.', 'Su Polo Norte se inclina hacia el lado contrario al Sol.', 'Ningún polo se inclina hacia el Sol.'], place: 'Un lugar a {n} de latitud.', place0: 'Un lugar en el ecuador.', sides: ['{n}° norte', '{n}° sur'], date: 'Hacia el {d}.', hour: 'Allí son las {n} según el Sol.', day: 'El lugar está en la luz.', night: 'El lugar está en la oscuridad.', edge: 'El lugar está en el borde entre la luz y la oscuridad.', back: 'Está en el lado que no se ve desde aquí.', light: 'Ese día tiene {n} horas de luz.', scale: 'Los tamaños y las distancias no están a escala.', note: 'No está a escala', seen: ['Desde encima del Polo Norte', 'Desde encima del Polo Sur', 'De lado'], hours: 'Luz: ', dates: '21 de {m}', months: ['enero', 'febrero', 'marzo', 'abril', 'mayo', 'junio', 'julio', 'agosto', 'septiembre', 'octubre', 'noviembre', 'diciembre'], names: { sun: 'Sol', earth: 'Tierra', place: 'Lugar' }, about: { sun: 'Su luz llega desde aquí.', earth: 'Da una vuelta cada día.', place: 'Gira con la Tierra.' } },
  fr: { above: ['La Terre vue au-dessus du pôle Nord, avec la lumière du Soleil qui vient de la gauche.', 'La Terre vue au-dessus du pôle Sud, avec la lumière du Soleil qui vient de la gauche.'], side: 'La Terre vue de côté, avec la lumière du Soleil qui vient de la gauche.', lean: ['Son pôle Nord penche vers le Soleil.', 'Son pôle Nord penche à l’opposé du Soleil.', 'Aucun pôle ne penche vers le Soleil.'], place: 'Un lieu à {n} de latitude.', place0: 'Un lieu sur l’équateur.', sides: ['{n}° nord', '{n}° sud'], date: 'Vers le {d}.', hour: 'Là-bas, il est {n} au Soleil.', day: 'Le lieu est dans la lumière.', night: 'Le lieu est dans l’ombre.', edge: 'Le lieu est à la limite entre la lumière et l’ombre.', back: 'Il est du côté qu’on ne voit pas d’ici.', light: 'Ce jour-là, il a {n} heures de lumière.', scale: 'Les tailles et les distances ne sont pas à l’échelle.', note: 'Pas à l’échelle', seen: ['Vue au-dessus du pôle Nord', 'Vue au-dessus du pôle Sud', 'Vue de côté'], hours: 'Lumière : ', dates: '21 {m}', months: ['janvier', 'février', 'mars', 'avril', 'mai', 'juin', 'juillet', 'août', 'septembre', 'octobre', 'novembre', 'décembre'], names: { sun: 'Soleil', earth: 'Terre', place: 'Lieu' }, about: { sun: 'Sa lumière arrive d’ici.', earth: 'Elle fait un tour chaque jour.', place: 'Il tourne avec la Terre.' } },
  it: { above: ['La Terra da sopra il Polo Nord, con la luce del Sole da sinistra.', 'La Terra da sopra il Polo Sud, con la luce del Sole da sinistra.'], side: 'La Terra di lato, con la luce del Sole da sinistra.', lean: ['Il suo Polo Nord è inclinato verso il Sole.', 'Il suo Polo Nord è inclinato dalla parte opposta al Sole.', 'Nessun polo è inclinato verso il Sole.'], place: 'Un luogo a {n} di latitudine.', place0: 'Un luogo sull’equatore.', sides: ['{n}° nord', '{n}° sud'], date: 'Verso il {d}.', hour: 'Là, secondo il Sole, l’ora è {n}.', day: 'Il luogo è nella luce.', night: 'Il luogo è nel buio.', edge: 'Il luogo è al confine tra luce e buio.', back: 'È dal lato che da qui non si vede.', light: 'Quel giorno ha {n} ore di luce.', scale: 'Dimensioni e distanze non sono in scala.', note: 'Non in scala', seen: ['Da sopra il Polo Nord', 'Da sopra il Polo Sud', 'Di lato'], hours: 'Luce: ', dates: '21 {m}', months: ['gennaio', 'febbraio', 'marzo', 'aprile', 'maggio', 'giugno', 'luglio', 'agosto', 'settembre', 'ottobre', 'novembre', 'dicembre'], names: { sun: 'Sole', earth: 'Terra', place: 'Luogo' }, about: { sun: 'La sua luce arriva da qui.', earth: 'Fa un giro ogni giorno.', place: 'Gira con la Terra.' } },
  de: { above: ['Die Erde von oben über dem Nordpol, mit dem Licht der Sonne von links.', 'Die Erde von oben über dem Südpol, mit dem Licht der Sonne von links.'], side: 'Die Erde von der Seite, mit dem Licht der Sonne von links.', lean: ['Ihr Nordpol neigt sich zur Sonne hin.', 'Ihr Nordpol neigt sich von der Sonne weg.', 'Kein Pol neigt sich zur Sonne hin.'], place: 'Ein Ort auf {n}.', place0: 'Ein Ort am Äquator.', sides: ['{n}° nördlicher Breite', '{n}° südlicher Breite'], date: 'Um den {d}', hour: 'Nach der Sonne ist es dort {n} Uhr.', day: 'Der Ort ist im Licht.', night: 'Der Ort ist im Dunkeln.', edge: 'Der Ort ist an der Grenze zwischen Licht und Dunkel.', back: 'Er ist auf der Seite, die man von hier nicht sieht.', light: 'An dem Tag hat er {n} Stunden Licht.', scale: 'Größen und Abstände sind nicht maßstäblich.', note: 'Nicht maßstäblich', seen: ['Von oben über dem Nordpol', 'Von oben über dem Südpol', 'Von der Seite'], hours: 'Licht: ', dates: '21. {m}', months: ['Januar', 'Februar', 'März', 'April', 'Mai', 'Juni', 'Juli', 'August', 'September', 'Oktober', 'November', 'Dezember'], names: { sun: 'Sonne', earth: 'Erde', place: 'Ort' }, about: { sun: 'Ihr Licht kommt von hier.', earth: 'Sie dreht sich jeden Tag einmal.', place: 'Er dreht sich mit der Erde.' } },
  pt: { above: ['A Terra vista de cima do Polo Norte, com a luz do Sol a vir da esquerda.', 'A Terra vista de cima do Polo Sul, com a luz do Sol a vir da esquerda.'], side: 'A Terra vista de lado, com a luz do Sol a vir da esquerda.', lean: ['O seu Polo Norte inclina-se para o Sol.', 'O seu Polo Norte inclina-se para o lado oposto ao Sol.', 'Nenhum polo se inclina para o Sol.'], place: 'Um lugar a {n} de latitude.', place0: 'Um lugar no equador.', sides: ['{n}° norte', '{n}° sul'], date: 'Por volta de {d}.', hour: 'Ali, pelo Sol, a hora é {n}.', day: 'O lugar está na luz.', night: 'O lugar está no escuro.', edge: 'O lugar está no limite entre a luz e o escuro.', back: 'Está do lado que não se vê daqui.', light: 'Nesse dia tem {n} horas de luz.', scale: 'Os tamanhos e as distâncias não estão à escala.', note: 'Fora de escala', seen: ['De cima do Polo Norte', 'De cima do Polo Sul', 'De lado'], hours: 'Luz: ', dates: '21 de {m}', months: ['janeiro', 'fevereiro', 'março', 'abril', 'maio', 'junho', 'julho', 'agosto', 'setembro', 'outubro', 'novembro', 'dezembro'], names: { sun: 'Sol', earth: 'Terra', place: 'Lugar' }, about: { sun: 'A sua luz chega daqui.', earth: 'Dá uma volta por dia.', place: 'Gira com a Terra.' } },
};

/** How much the axis of the Earth leans, in degrees. */
export const LEAN = 23.44;
/** The pieces of the night share this much, half a dot of the page, or a pale line would be left between them. */
const SEAM = .0014;
const RAD = Math.PI / 180;
/**
 * The model: a round Earth that goes round the Sun at an even pace, light that arrives as parallel rays, and an axis that always leans the same way.
 * How high the Sun stands over the equator, as a sine. Months are even steps from the equinox of March, so it is right to a degree or so.
 */
export const height = (month: number): number => Math.sin(LEAN * RAD) * Math.sin((month - 3) * 30 * RAD);
/** Hours of light in a day: from sunrise to sunset, for the middle of the Sun and without the bending of the air. */
export function hoursOfLight(latitude: number, month: number): number {
  const s = height(month), up = Math.sin(latitude * RAD) * s, across = Math.cos(latitude * RAD) * Math.sqrt(1 - s * s);
  return Math.acos(Math.max(-1, Math.min(1, -up / Math.max(across, 1e-9)))) * 24 / Math.PI;
}
/** How high the Sun stands there, as a sine. More than 0 is day. */
export const sunAt = (latitude: number, month: number, hour: number): number => { const s = height(month); return Math.sin(latitude * RAD) * s + Math.cos(latitude * RAD) * Math.sqrt(1 - s * s) * Math.cos((hour - 12) * 15 * RAD); };

export const day: Figure<DayValues> = {
  wrong: w => w.latitude === undefined ? ['needs latitude, such as "with": { "latitude": 40, "month": 6, "hour": 12 }'] : [],
  values: (w): Value[] => [{ name: 'latitude', called: 'latitude', is: w.latitude, from: -90, to: 90 }, { name: 'month', called: 'month', is: w.month ?? 6, from: 1, to: 12, whole: 'moves' }, { name: 'hour', called: 'hour', is: w.hour ?? 12, from: 0, to: 24 }, { name: 'ask', called: 'ask', is: w.ask ?? 0, from: 0, to: 1, whole: 'moves' }],
  odd: () => undefined,
  draw(w, tools) {
    const { of, warm, cool, define } = tools, p = pen(tools), t = WORDS[tools.lang], side = w.seen === 'side', items: Piece[] = [], ask = of('ask'), known = q`1 - ${ask}`;
    // From below: a line of words from above, the bar if there is one, and the globe. Beside the poles of a globe from the side there is room for words, and for the date.
    const R = .42, base = side ? 0 : .1, low = (side ? 0 : .19) + (w.write ? .22 : 0), x = 1.02, y = low + R + (side ? .29 : .03), size: [number, number] = [x + R + .1, y + R + (side || w.write ? .25 : .03)];
    const make = (name: string, body: Num) => `${define(name, ['a'], String(body))}(0)`;
    const s = make('s', q`${Math.sin(LEAN * RAD)} * sin((${of('month')} - 3) * pi / 6)`), c = make('c', q`sqrt(1 - ${s} ^ 2)`), lat = q`${of('latitude')} * pi / 180`, up = make('up', q`sin(${lat})`), out = make('out', q`max(0, cos(${lat}))`), turn = q`(${of('hour')} - 12) * pi / 12`;
    // Half of the hours of light, as an angle.
    const half = make('half', q`acos(max(0 - 1, min(1, 0 - ${up} * ${s} / max(10 ^ (0 - 9), ${out} * ${c}))))`);

    // The Sun: only the edge of it, because it is far larger than all the rest. Its light comes in parallel.
    const deep = .13, reach = R + .06, far = (reach ** 2 + deep ** 2) / (2 * deep), sun = deep - far, round = `sqrt(max(0, ${far ** 2} - (x - ${inside(sun)}) ^ 2))`, open = Math.asin(reach / far); items.push({ id: 'sun.light', kind: 'area', role: warm, name: t.names.sun, about: t.about.sun, y: `${y} + ${round}`, base: `${y} - ${round}`, from: 0, to: deep }, { id: 'sun.edge', kind: 'path', role: warm, thin: true, mute: true, at: [q`${sun} + ${far} * cos(t)`, q`${y} + ${far} * sin(t)`], from: -open, to: open } as Piece);
    for (const [i, k] of [-.8, -.4, 0, .4, .8].entries()) items.push(p.arrow(`sun.ray${i + 1}`, [.2, y + k * R], [x - Math.sqrt(1 - k * k) * R - .04, y + k * R], warm));

    // Where the place is on the page, for an hour, and if it is on the side that can be seen.
    const middle: Spot = [x, y]; items.push(p.disc('earth.globe', middle, R, cool, { name: t.names.earth, about: t.about.earth })); let place: Spot, front: Num = 1;
    if (!side) {
      // Seen along the axis. The edge of the night is half an oval, whose width is how far the pole leans to the Sun or away from it.
      const south = tools.most('latitude') < 0 ? 1 : tools.least('latitude') >= 0 ? 0 : undefined, pole: Num = south === undefined ? make('pole', q`pick(2 + sign(${of('latitude')}), 0 - 1, 1, 1)`) : south ? -1 : 1, w_ = make('w', q`${s} * ${pole}`), wide = q`max(10 ^ (0 - 6), abs(${w_}))`;
      const outer = `${R} * sqrt(max(0, 1 - ((x - ${x}) / ${R}) ^ 2))`, inner = `${R} * sqrt(max(0, 1 - ((x - ${x}) / (${R} * ${wide})) ^ 2))`, night = (id: string, a: Num, b: Num, y1: string, y0: string, when?: Num): Piece => ({ id: `night.${id}`, kind: 'area', role: cool, dark: true, mute: true, from: a, to: b, y: y1, base: y0, ...(when === undefined ? {} : { when }) });
      items.push(night('main', q`${x - SEAM} + ${R} * max(0, ${w_})`, x + R, `${y} + ${outer}`, `${y} - ${outer}`), night('high', x, q`${x} + ${R} * ${w_}`, `${y} + ${outer}`, `${y} + ${inner}`, w_), night('low', x, q`${x} + ${R} * ${w_}`, `${y} - ${inner}`, `${y} - ${outer}`, w_), night('more', q`${x} + ${R} * ${w_}`, x + SEAM, `${y} + ${inner}`, `${y} - ${inner}`, q`0 - ${w_}`), { id: 'night.edge', kind: 'path', role: cool, thin: true, mute: true, at: [q`${x} + ${R} * ${w_} * cos(t)`, q`${y} + ${R} * sin(t)`], from: -Math.PI / 2, to: Math.PI / 2 });
      place = [q`${x} - ${R} * ${out} * cos(${turn})`, q`${y} - ${pole} * ${R} * ${out} * sin(${turn})`];
      items.push(p.ring('place.way', middle, q`${R} * ${out}`), p.line('place.hand', middle, place), p.ring('pole.mark', middle, .012));
      // Which way it turns: against the clock over the north, and with it over the south.
      const a = [-.35, .35], r = R + .055, spin = (k: Num): Spot => [q`${x} + ${r} * cos(${k})`, q`${y} + ${pole} * ${r} * sin(${k})`], tip = spin(a[1]), back = (k: number): Spot => [q`${x} + ${r + k} * cos(${a[1] - .09})`, q`${y} + ${pole} * ${r + k} * sin(${a[1] - .09})`];
      items.push({ id: 'turns.way', kind: 'path', role: tools.role, thin: true, mute: true, at: spin('t'), from: a[0], to: a[1] }, p.line('turns.end1', back(.025), tip), p.line('turns.end2', back(-.025), tip));
      if (south === undefined) items.push(...t.seen.slice(0, 2).map((text, i) => p.words(`seen${i + 1}`, [size[0] / 2, low - .045], .062, text, { when: q`0 - ${pole} * ${i ? 1 : -1}` }))); else items.push(p.words('seen', [size[0] / 2, low - .045], .062, t.seen[south]));
    } else {
      // The axis: towards the Sun, away from the viewer, and up. It always leans as much, and where to depends on the month.
      const lean = Math.sin(LEAN * RAD), ax = q`0 - ${s}`, ay = make('ay', q`0 - ${lean} * cos((${of('month')} - 3) * pi / 6)`), az = Math.cos(LEAN * RAD);
      const at = (k: Num, u: Num, o: Num): Spot => [q`${x} - ${R} * (${u} * ${s} + ${o} * ${c} * cos(${k}))`, q`${y} + ${R} * (${u} * ${az} + ${o} * (${ay} * sin(${k}) - ${s} * ${az} * cos(${k})) / ${c})`];
      const near = (k: Num, u: Num, o: Num) => q`${o} * (${s} * ${ay} * cos(${k}) + ${az} * sin(${k})) / ${c} - ${u} * ${ay}`;
      items.push({ id: 'night.main', kind: 'area', role: cool, dark: true, mute: true, from: x, to: x + R, y: `${y} + sqrt(max(0, ${R * R} - (x - ${x}) ^ 2))`, base: `${y} - sqrt(max(0, ${R * R} - (x - ${x}) ^ 2))` });
      // The half of a circle round the axis that faces the viewer. mid is its middle, and reach how far it goes to each side.
      const mid = make('mid', q`atan2(${az}, ${s} * ${ay})`), circle = (id: string, u: Num, o: Num, thin: boolean): Piece => { const reach = q`acos(max(0 - 1, min(1, ${u} * ${ay} / max(10 ^ (0 - 9), ${o} * sqrt(1 - ${ay} ^ 2)))))`; return { id, kind: 'path', role: warm, ...(thin ? { thin } : {}), mute: true, at: at('t', u, o), from: q`${mid} - ${reach}`, to: q`${mid} + ${reach}` } as Piece; };
      items.push(circle('earth.equator', 0, 1, true), circle('place.way', up, out, false));
      const hides = q`1 / sqrt(1 - ${ay} ^ 2)`, stub = (id: string, k: number) => { const seen = q`sign(0 - ${k} * ${ay} + 10 ^ (0 - 9))`, start = q`pick(2 + ${seen}, ${hides}, 1, 1)`; return p.line(id, [q`${x} + ${k * R} * ${ax} * ${start}`, q`${y} + ${k * R * az} * ${start}`], [q`${x} + ${k * R * 1.22} * ${ax}`, y + k * R * 1.22 * az]); };
      items.push(stub('axis.north', 1), stub('axis.south', -1));
      place = at(turn, up, out); front = near(turn, up, out);
      items.push(p.words('seen', [.32, y - R - .125], .062, t.seen[2]), p.line('night.edge', [x, y - R], [x, y + R]), ...([['north', 1, 'N'], ['south', -1, 'S']] as const).map(([id, k, text]) => p.words(`axis.${id}.name`, [q`${x} + ${k * R * 1.42} * ${ax}`, y + k * R * 1.42 * az], .062, text)));
    }
    items.push(p.ring('earth.edge', middle, R));
    items.push({ id: 'place.dot', kind: 'dot', role: warm, at: place, name: t.names.place, about: t.about.place, ...(side ? { when: q`${front} + 10 ^ (0 - 6)` } : {}) }); if (side) items.push(p.ring('place.behind', place, .024, { when: q`0 - ${front}` }));
    items.push(p.line('handle', place, place, { when: 0 }), p.words('note', side ? [.32, y - R - .24] : [size[0] / 2, .045], .05, t.note));

    if (w.write) {
      for (const m of range(12)) if (m >= tools.least('month') && m <= tools.most('month')) items.push(p.words(`date${m}`, [.38, y + R + .19], .066, put(t.dates, { m: t.months[m - 1] }), { when: q`1 - 2 * abs(${of('month')} - ${m})` }));
      // A day, from midnight to midnight.
      const a = .1, b = size[0] - .1, long = b - a, top = base + .205, floor = base + .115, at = (h: Num) => q`${a} + ${long} * ${h} / 24`, rise = at(q`12 - ${half} * 12 / pi`), set = at(q`12 + ${half} * 12 / pi`), strip = (id: string, from: Num, to: Num, colour: string, dark?: boolean): Piece => ({ id: `bar.${id}`, kind: 'area', role: colour, ...(dark ? { dark } : {}), mute: true, y: top, base: floor, from, to, when: known, paint: known });
      items.push(strip('light', rise, set, warm), strip('dark1', a, rise, cool, true), strip('dark2', set, b, cool, true), ...p.along('bar.edge', [[a, floor], [b, floor], [b, top], [a, top], [a, floor]]), p.words('bar.ask', [(a + b) / 2, (top + floor) / 2], .08, '?', { when: ask }));
      for (const h of [0, 6, 12, 18, 24]) items.push(p.line(`bar.mark${h}`, [at(h), floor - .018], [at(h), floor]), p.words(`bar.hour${h}`, [at(h), base + .045], .05, String(h)));
      items.push({ id: 'bar.now', kind: 'dot', role: warm, at: [at(of('hour')), (top + floor) / 2], mute: true }, p.words('bar.hours', [.38, y + R + .085], .066, [t.hours, { value: q`${half} * 24 / pi`, digits: 1, unit: ' h' }], { when: known }));
    }
    return { size, items };
  },
  says(now, w, { lang, value, hushed, there }) {
    const t = WORDS[lang], side = w.seen === 'side', { latitude, month, hour } = now, out = [side ? t.side : t.above[latitude < 0 ? 1 : 0]], secret = now.ask >= .5, s = height(month), sun = sunAt(latitude, month, hour), m = Math.round(month);
    if (!hushed.has('month')) { out.push(put(t.date, { d: put(t.dates, { m: t.months[m - 1] }) })); if (side) out.push(t.lean[s > 1e-6 ? 0 : s < -1e-6 ? 1 : 2]); }
    if (!hushed.has('latitude')) out.push(Math.abs(latitude) < 1e-6 ? t.place0 : put(t.place, { n: put(t.sides[latitude > 0 ? 0 : 1], { n: said(Math.abs(latitude), 1, lang) }) }));
    if (!hushed.has('hour')) { const h = Math.floor(hour + 1e-6), min = Math.round((hour - h) * 60); out.push(put(t.hour, { n: `${h}:${String(min).padStart(2, '0')}` })); }
    if (!secret && !quiet(hushed, 'latitude', 'month', 'hour')) out.push(sun > 1e-6 ? t.day : sun < -1e-6 ? t.night : t.edge);
    if (!secret && !quiet(hushed, 'latitude', 'month') && (value || w.write && there('bar'))) out.push(put(t.light, { n: said(hoursOfLight(latitude, month), 1, lang) }));
    return [...out, t.scale].join(' ');
  },
};
