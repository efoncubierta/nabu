import type { Num } from 'nabu/engine/maths.ts';
import type { Lang } from 'nabu/engine/words.ts';
import { type Figure, type FigureBase, type Piece } from 'nabu/engine/figures/figure.ts';
import { LEAN, height, hoursOfLight } from './day.ts';
import { LAND } from './earth.ts';
import { pen, put, q, quiet, range, said } from './pen.ts';

export interface SeasonsValues {
  /** Which month, from 1 to 12, always about its day 21: 3 and 9 are the equinoxes, and 6 and 12 the solstices. A sum or a slider moves the Earth along. Left out, 6. */ month?: Num;
  /** The whole way round the Sun, or near the Earth, which is large and lit from where the Sun is in that month. They look from the same side, so two figures with the same month go together. Left out, orbit. */ seen?: 'orbit' | 'near';
  /** Two circles of latitude, as far north as south of the equator, in degrees. Left out, 40. */ latitude?: Num;
  /** Writes the date, and near the Earth how many hours of light a day has at both latitudes. */ write?: boolean;
  /** 1 keeps the hours of light to itself, with a question mark in their place. A step sets it to 0 to show them. */ ask?: Num;
}
export interface SeasonsItem extends FigureBase { /** A round, tilted Earth with its light and its dark half, on its way round the Sun. */ figure: 'seasons'; with: SeasonsValues }

type Said = { orbit: string; near: string; same: string; date: string; dates: string; lean: string[]; light: string; hours: string[]; scale: string; note: string; months: string[]; names: { sun: string; earth: string }; about: { sun: string; earth: string }; north: string; south: string };
const WORDS: Record<Lang, Said> = {
  en: { orbit: 'The Earth on its way round the Sun, which is in the middle. Half of the Earth is light, and half is dark.', near: 'The Earth from near by. The half that faces the Sun is light, and the other half is dark.', same: 'Its axis leans the same way all the year.', date: 'About {d}.', dates: '21 {m}', lean: ['The northern half leans towards the Sun.', 'The southern half leans towards the Sun.', 'Neither half leans towards the Sun.'], light: 'Hours of light in a day: {a} at {n}° north, and {b} at {n}° south.', hours: ['{n}° N: ', '{n}° S: '], scale: 'Sizes and distances are not to scale.', note: 'Not to scale', months: ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'], names: { sun: 'Sun', earth: 'Earth' }, about: { sun: 'Its light goes out to all sides.', earth: 'It goes round the Sun once a year.' }, north: 'N', south: 'S' },
  es: { orbit: 'La Tierra en su camino alrededor del Sol, que está en el centro. La mitad de la Tierra está iluminada, y la otra mitad está oscura.', near: 'La Tierra de cerca. La mitad que mira al Sol está iluminada, y la otra mitad está oscura.', same: 'Su eje se inclina hacia el mismo lado todo el año.', date: 'Hacia el {d}.', dates: '21 de {m}', lean: ['La mitad norte se inclina hacia el Sol.', 'La mitad sur se inclina hacia el Sol.', 'Ninguna mitad se inclina hacia el Sol.'], light: 'Horas de luz en un día: {a} a {n}° norte y {b} a {n}° sur.', hours: ['{n}° N: ', '{n}° S: '], scale: 'Los tamaños y las distancias no están a escala.', note: 'No está a escala', months: ['enero', 'febrero', 'marzo', 'abril', 'mayo', 'junio', 'julio', 'agosto', 'septiembre', 'octubre', 'noviembre', 'diciembre'], names: { sun: 'Sol', earth: 'Tierra' }, about: { sun: 'Su luz sale hacia todos los lados.', earth: 'Da una vuelta al Sol cada año.' }, north: 'N', south: 'S' },
  fr: { orbit: 'La Terre sur son chemin autour du Soleil, qui est au milieu. Une moitié de la Terre est éclairée, et l’autre est dans l’ombre.', near: 'La Terre vue de près. La moitié tournée vers le Soleil est éclairée, et l’autre est dans l’ombre.', same: 'Son axe penche du même côté toute l’année.', date: 'Vers le {d}.', dates: '21 {m}', lean: ['La moitié nord penche vers le Soleil.', 'La moitié sud penche vers le Soleil.', 'Aucune moitié ne penche vers le Soleil.'], light: 'Heures de lumière dans une journée : {a} à {n}° nord, et {b} à {n}° sud.', hours: ['{n}° N : ', '{n}° S : '], scale: 'Les tailles et les distances ne sont pas à l’échelle.', note: 'Pas à l’échelle', months: ['janvier', 'février', 'mars', 'avril', 'mai', 'juin', 'juillet', 'août', 'septembre', 'octobre', 'novembre', 'décembre'], names: { sun: 'Soleil', earth: 'Terre' }, about: { sun: 'Sa lumière part de tous les côtés.', earth: 'Elle fait le tour du Soleil en un an.' }, north: 'N', south: 'S' },
  it: { orbit: 'La Terra nel suo cammino intorno al Sole, che è al centro. Metà della Terra è illuminata, e l’altra metà è buia.', near: 'La Terra da vicino. La metà rivolta verso il Sole è illuminata, e l’altra metà è buia.', same: 'Il suo asse è inclinato sempre dalla stessa parte, tutto l’anno.', date: 'Verso il {d}.', dates: '21 {m}', lean: ['La metà nord è inclinata verso il Sole.', 'La metà sud è inclinata verso il Sole.', 'Nessuna metà è inclinata verso il Sole.'], light: 'Ore di luce in un giorno: {a} a {n}° nord e {b} a {n}° sud.', hours: ['{n}° N: ', '{n}° S: '], scale: 'Dimensioni e distanze non sono in scala.', note: 'Non in scala', months: ['gennaio', 'febbraio', 'marzo', 'aprile', 'maggio', 'giugno', 'luglio', 'agosto', 'settembre', 'ottobre', 'novembre', 'dicembre'], names: { sun: 'Sole', earth: 'Terra' }, about: { sun: 'La sua luce va in tutte le direzioni.', earth: 'Fa un giro intorno al Sole ogni anno.' }, north: 'N', south: 'S' },
  de: { orbit: 'Die Erde auf ihrem Weg um die Sonne, die in der Mitte steht. Eine Hälfte der Erde ist hell, die andere dunkel.', near: 'Die Erde aus der Nähe. Die Hälfte, die zur Sonne zeigt, ist hell, die andere dunkel.', same: 'Ihre Achse neigt sich das ganze Jahr zur selben Seite.', date: 'Um den {d}', dates: '21. {m}', lean: ['Die Nordhälfte neigt sich zur Sonne.', 'Die Südhälfte neigt sich zur Sonne.', 'Keine Hälfte neigt sich zur Sonne.'], light: 'Stunden mit Licht an einem Tag: {a} bei {n}° Nord und {b} bei {n}° Süd.', hours: ['{n}° N: ', '{n}° S: '], scale: 'Größen und Abstände sind nicht maßstäblich.', note: 'Nicht maßstäblich', months: ['Januar', 'Februar', 'März', 'April', 'Mai', 'Juni', 'Juli', 'August', 'September', 'Oktober', 'November', 'Dezember'], names: { sun: 'Sonne', earth: 'Erde' }, about: { sun: 'Ihr Licht geht nach allen Seiten.', earth: 'Sie läuft jedes Jahr einmal um die Sonne.' }, north: 'N', south: 'S' },
  pt: { orbit: 'A Terra no seu caminho à volta do Sol, que está no meio. Metade da Terra está iluminada, e a outra metade está escura.', near: 'A Terra vista de perto. A metade virada para o Sol está iluminada, e a outra metade está escura.', same: 'O seu eixo inclina-se para o mesmo lado todo o ano.', date: 'Por volta de {d}.', dates: '21 de {m}', lean: ['A metade norte inclina-se para o Sol.', 'A metade sul inclina-se para o Sol.', 'Nenhuma metade se inclina para o Sol.'], light: 'Horas de luz num dia: {a} a {n}° norte e {b} a {n}° sul.', hours: ['{n}° N: ', '{n}° S: '], scale: 'Os tamanhos e as distâncias não estão à escala.', note: 'Fora de escala', months: ['janeiro', 'fevereiro', 'março', 'abril', 'maio', 'junho', 'julho', 'agosto', 'setembro', 'outubro', 'novembro', 'dezembro'], names: { sun: 'Sol', earth: 'Terra' }, about: { sun: 'A sua luz sai para todos os lados.', earth: 'Dá uma volta ao Sol por ano.' }, north: 'N', south: 'S' },
};
const RAD = Math.PI / 180, SEEN = 26;

export const seasons: Figure<SeasonsValues> = {
  full: true,
  wrong: w => w.ask !== undefined && !(w.write && w.seen === 'near') ? ['has ask, which goes with "write": true and "seen": "near"'] : [],
  values: w => [{ name: 'month', called: 'month', is: w.month ?? 6, from: 1, to: 12, whole: 'moves', onward: 'a year only goes forward' }, { name: 'latitude', called: 'latitude', is: w.latitude ?? 40, from: 5, to: 85 }, { name: 'ask', called: 'ask', is: w.ask ?? 0, from: 0, to: 1, whole: 'moves' }],
  odd: () => undefined,
  draw(w, tools) {
    const { of, sea: cool, land, warm, glow, room, define, lang } = tools, t = WORDS[lang], near = w.seen === 'near', p = pen(tools), items: Piece[] = [], note = !tools.before;
    // The Sun is in the middle of the space. In June the northern half leans towards it: the axis leans to the right, so the Earth is at its left. Seen from over the north, it goes against the clock.
    const lines = (w.write ? near ? 3 : 1 : 0) + (note ? 1 : 0), P = room.w < 600 ? 30 : 34, tall = near ? 2.55 : 1.55, wide = near ? 3.5 : 3.2, u = Math.min(room.w / wide, (room.h - lines * P * 1.3) / tall), letter = P / u, foot = lines * letter * 1.3, size: [number, number] = [Math.max(wide, room.w < 600 ? wide : 12 * letter), tall + foot], x = size[0] / 2, y = foot + tall / 2;
    const a = `${define('way', ['k'], String(q`(${of('month')} + 0 * k) * pi / 6`))}(0)`, at: [Num, Num, Num] = [q`cos(${a})`, q`sin(${a})`, 0], half = near ? 1.85 : 1.25;
    items.push({ id: 'room', kind: 'space', at: [x - 1.55 * half, y - 1.55 * half], size: [3.1 * half, 3.1 * half], x: [-half, half], y: [-half, half], z: [-half, half], turn: 0, tilt: SEEN, lens: near ? 0 : .12, open: true, when: 0, mute: true });
    const R = near ? 1 : .24, mid: [Num, Num, Num] = near ? [0, 0, 0] : at, sun: [Num, Num, Num] = near ? [q`0 - 10 * cos(${a})`, q`0 - 10 * sin(${a})`, 0] : [0, 0, 0], lean = [Math.sin(LEAN * RAD), 0, Math.cos(LEAN * RAD)], along = (k: number) => mid.map((n, i) => q`${n} + ${lean[i] * k}`) as [Num, Num, Num];
    if (!near) {
      items.push({ id: 'orbit', kind: 'path', in: 'room', role: tools.role, thin: true, mute: true, at: ['cos(t)', 'sin(t)', 0], to: '2 * pi' } as unknown as Piece, { id: 'sun', kind: 'ball', in: 'room', role: glow, at: [0, 0, 0], size: .14, name: t.names.sun, about: t.about.sun } as Piece);
    }
    items.push({ id: 'earth', kind: 'ball', in: 'room', role: cool, at: mid, size: R, lean: LEAN, sun, spin: -100, name: t.names.earth, about: t.about.earth } as Piece);
    const mark = (id: string, more: object): Piece => ({ id, kind: 'mark', in: 'earth', mute: true, ...more }) as Piece, level = (k: Num) => range(5).map(n => [(n - 1) * 90 - 180, k]);
    for (const [part, shapes] of Object.entries(LAND)) if (near || part !== 'islands') shapes.forEach((shape, k) => items.push(mark(`land.${part}${k + 1}`, { role: land, shape })));
    items.push(mark('equator', { role: cool, way: level(0), level: true, thin: true })); if (near) items.push(mark('north.way', { role: warm, way: level(of('latitude')), level: true }), mark('south.way', { role: warm, way: level(q`0 - ${of('latitude')}`), level: true }));
    // The axis, outside the ball. One end is behind it for whoever looks from above, and the ball hides that.
    for (const [id, k, name] of [['north', 1, t.north], ['south', -1, t.south]] as const) items.push({ id: `axis.${id}`, kind: 'line', in: 'room', role: tools.role, thin: true, mute: true, from: along(k * R), to: along(k * R * (near ? 1.14 : 1.3)), ...(near && k > 0 ? { label: [name] } : {}) } as Piece);
    // Light, from where the Sun is.
    if (near) for (const [k, side] of [-.55, 0, .55].entries()) { const from = (far: number): [Num, Num, Num] => [q`0 - ${far} * cos(${a}) - ${side} * sin(${a})`, q`0 - ${far} * sin(${a}) + ${side} * cos(${a})`, 0]; items.push({ id: `light${k + 1}`, kind: 'vector', in: 'room', role: warm, mute: true, from: from(1.72), to: from(1.12) } as Piece); }

    let row = lines; const down = () => letter * 1.3 * (--row + .5), words = (id: string, h: number, is: Parameters<typeof p.words>[3], more: object = {}) => items.push(p.words(id, [x, h], letter, is, more));
    if (w.write) {
      const h = down(); for (const m of range(12)) if (m >= tools.least('month') && m <= tools.most('month')) words(`date${m}`, h, put(t.dates, { m: t.months[m - 1] }), { when: q`1 - 2 * abs(${of('month')} - ${m})` });
      if (near) {
        const s = `${define('high', ['k'], String(q`${Math.sin(LEAN * RAD)} * sin((${of('month')} + 0 * k - 3) * pi / 6)`))}(0)`, steady = tools.most('latitude') === tools.least('latitude'), n = said(tools.most('latitude'), 0, lang);
        for (const [k, id] of ['north', 'south'].entries()) { const up = q`${k ? -1 : 1} * tan(${of('latitude')} * pi / 180) * ${s} / sqrt(1 - ${s} ^ 2)`, hours = q`24 / pi * acos(max(0 - 1, min(1, 0 - ${up})))`, h = down(), name = steady ? put(t.hours[k], { n }) : `${k ? t.south : t.north}: `; words(`${id}.hours`, h, [name, { value: hours, digits: 1, unit: ' h' }], { when: q`.5 - ${of('ask')}` }); words(`${id}.ask`, h, `${name}?`, { when: q`${of('ask')} - .5` }); }
      }
    }
    if (note) words('note', down(), t.note);
    return { size, items };
  },
  says(now, w, { lang, hushed, there, value }) {
    const t = WORDS[lang], near = w.seen === 'near', out = [near ? t.near : t.orbit, t.same], s = height(now.month);
    if (!hushed.has('month')) out.push(put(t.date, { d: put(t.dates, { m: t.months[Math.round(now.month) - 1] }) }), t.lean[s > 1e-6 ? 0 : s < -1e-6 ? 1 : 2]);
    if (near && now.ask < .5 && !quiet(hushed, 'month', 'latitude') && (value || w.write && there('north.hours'))) out.push(put(t.light, { n: said(now.latitude, 0, lang), a: said(hoursOfLight(now.latitude, now.month), 1, lang), b: said(hoursOfLight(-now.latitude, now.month), 1, lang) }));
    return [...out, t.scale].join(' ');
  },
};
