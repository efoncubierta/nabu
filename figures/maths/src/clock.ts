import { type Num, timeOf } from 'nabu/engine/maths.ts';
import type { Lang } from 'nabu/engine/words.ts';
import { type Figure, type FigureBase, type Piece, type Room, type Value, sum } from 'nabu/engine/figures/figure.ts';
import { columns, letters } from './layout.ts';

export interface ClockValues {
  /**
   * What time it is: "7:25", or a sum that counts minutes from midnight, such as t for a slider or a step. 445 is 7:25.
   * Left out, the clock has no hands.
   */ time?: Num;
  /** Two to six clocks, each with its time. It takes the place of time. */ compare?: Num[];
  /** 24 adds the hours from 13 to 24 inside the others. With this, or with the minutes, there is room for three clocks, and with both for one. */ hours?: 12 | 24;
  /** Writes the minutes, 5 to 60, round the outside. 'left' writes on the left half how many are left to the next hour, from 25 down to 5, for whoever says ten to eight. */ minutes?: boolean | 'left';
  /** 'roman' writes I to XII. With hours: 24 the numbers stay as they are. */ numbers?: 'roman';
  /** Writes the time below, as 7:25, or 19:25 with "hours": 24. It is the piece called value, so a step can show it later. */ write?: boolean;
  /** A colour for each hand. Left out, the short one has the colour of the clock, and the long one the second colour of the style. */ colours?: { long?: string; short?: string };
}
export interface ClockItem extends FigureBase { /** A clock face with two hands that go together. */ figure: 'clock'; with: ClockValues }

const DAY = 1440, MOST = 6, ROMAN = ['I', 'II', 'III', 'IV', 'V', 'VI', 'VII', 'VIII', 'IX', 'X', 'XI', 'XII'];
/** How many clocks there is room for, by how many rings of numbers each has besides the first. */
const ROOM = [MOST, 3, 1];
/** Letters of the numbers, of the hours from 13 and of the minutes, where the rim is 1 from the middle. */
const SIZE = { numbers: .21, after: .13, minutes: .11 }, BELOW = .38, GAP = .12;
/** Where all of it goes, from the middle. Letters can't get smaller than they can be read, so on a small clock they take more of it, and the hands stop before them. */
function faceOf(w: ClockValues, n: number, room: Room) {
  let out = w.minutes ? .26 : 0, at = { cols: 1, unit: 0 };
  // The minutes outside make the clock smaller, which makes them larger.
  for (let k = 0; k < 6; k++) { at = columns(n, [2 + 2 * out, 2 + 2 * out + (w.write ? BELOW : 0)], GAP, room); if (w.minutes) out = .06 + 1.35 * letters(SIZE.minutes, at.unit); }
  const day = w.hours === 24, size = { numbers: letters(day ? .175 : w.numbers === 'roman' ? .15 : SIZE.numbers, at.unit), after: letters(SIZE.after, at.unit), minutes: letters(SIZE.minutes, at.unit) }, numbers = (w.numbers === 'roman' ? .85 : .905) - .66 * size.numbers, after = numbers - .75 * (size.numbers + size.after), long = (day ? after - .78 * size.after : numbers - .72 * size.numbers) - .02;
  return { cols: at.cols, half: 1 + out, size, numbers, after, minutes: 1.03 + .7 * size.minutes, long, short: .6 * long };
}

type Say = {
  clock: string; bare: string; long: string; short: string; about: [string, string]; both: string;
  /** Where the hands are, and never what that means. */ at: [long: string, short: string]; after: string; one: string; among: string; day: string; wrote: string;
  /** The time as people say it, from the hour, 1 to 12, the next one and the minutes. */ is(h: number, next: number, m: number): string;
};
/** For the minutes that are said by counting to the next hour in some languages. */
const five = (m: number) => m % 5 === 0;
const WORDS: Record<Lang, Say> = {
  en: { clock: 'A clock.', bare: 'A clock without hands.', long: 'Long hand', short: 'Short hand', about: ['It goes round once an hour.', 'It goes round once in twelve hours.'], both: 'Clock {r}', at: ['The long hand points at the {n}.', 'The short hand points at the {n}.'], after: 'The long hand points {k} small marks after the {n}.', one: 'The long hand points one small mark after the {n}.', among: 'The short hand is between the {n} and the {k}.', day: 'On a 24-hour clock: {n}.', wrote: 'Written: {n}.',
    is: (h, next, m) => `It is ${!m ? `${h} o’clock` : m === 15 ? `quarter past ${h}` : m === 30 ? `half past ${h}` : m === 45 ? `quarter to ${next}` : m < 30 ? `${count(m)} past ${h}` : `${count(60 - m)} to ${next}`}.` },
  es: { clock: 'Un reloj.', bare: 'Un reloj sin agujas.', long: 'Aguja larga', short: 'Aguja corta', about: ['Da una vuelta cada hora.', 'Da una vuelta cada doce horas.'], both: 'Reloj {r}', at: ['La aguja larga señala el {n}.', 'La aguja corta señala el {n}.'], after: 'La aguja larga señala {k} marcas pequeñas después del {n}.', one: 'La aguja larga señala una marca pequeña después del {n}.', among: 'La aguja corta está entre el {n} y el {k}.', day: 'En un reloj de 24 horas: {n}.', wrote: 'Escrito: {n}.',
    is: (h, next, m) => { const back = m > 30 && five(m), at = back ? next : h; return `${at === 1 ? 'Es la' : 'Son las'} ${at}${!m ? ' en punto' : m === 15 ? ' y cuarto' : m === 30 ? ' y media' : m === 45 ? ' menos cuarto' : back ? ` menos ${60 - m}` : ` y ${m}`}.`; } },
  fr: { clock: 'Une horloge.', bare: 'Une horloge sans aiguilles.', long: 'Grande aiguille', short: 'Petite aiguille', about: ['Elle fait un tour par heure.', 'Elle fait un tour en douze heures.'], both: 'Horloge {r}', at: ['La grande aiguille est sur le {n}.', 'La petite aiguille est sur le {n}.'], after: 'La grande aiguille est {k} petits traits après le {n}.', one: 'La grande aiguille est un petit trait après le {n}.', among: 'La petite aiguille est entre le {n} et le {k}.', day: 'Sur une horloge de 24 heures : {n}.', wrote: 'Écrit : {n}.',
    is: (h, next, m) => { const back = m > 30 && five(m), at = back ? next : h; return `Il est ${at} ${at === 1 ? 'heure' : 'heures'}${!m ? '' : m === 15 ? ' et quart' : m === 30 ? ' et demie' : m === 45 ? ' moins le quart' : back ? ` moins ${60 - m}` : ` ${m}`}.`; } },
  it: { clock: 'Un orologio.', bare: 'Un orologio senza lancette.', long: 'Lancetta lunga', short: 'Lancetta corta', about: ['Fa un giro ogni ora.', 'Fa un giro ogni dodici ore.'], both: 'Orologio {r}', at: ['La lancetta lunga è sul numero {n}.', 'La lancetta corta è sul numero {n}.'], after: 'La lancetta lunga è {k} trattini dopo il numero {n}.', one: 'La lancetta lunga è un trattino dopo il numero {n}.', among: 'La lancetta corta è tra i numeri {n} e {k}.', day: 'Su un orologio di 24 ore: {n}.', wrote: 'Scritto: {n}.',
    is: (h, next, m) => { const back = m > 30 && five(m), at = back ? next : h; return `${at === 1 ? 'È l’1' : `Sono le ${at}`}${!m ? ' in punto' : m === 15 ? ' e un quarto' : m === 30 ? ' e mezza' : m === 45 ? ' meno un quarto' : back ? ` meno ${60 - m}` : ` e ${m}`}.`; } },
  de: { clock: 'Eine Uhr.', bare: 'Eine Uhr ohne Zeiger.', long: 'Langer Zeiger', short: 'Kurzer Zeiger', about: ['Er geht einmal in der Stunde herum.', 'Er geht einmal in zwölf Stunden herum.'], both: 'Uhr {r}', at: ['Der lange Zeiger zeigt auf die {n}.', 'Der kurze Zeiger zeigt auf die {n}.'], after: 'Der lange Zeiger zeigt {k} kleine Striche hinter die {n}.', one: 'Der lange Zeiger zeigt einen kleinen Strich hinter die {n}.', among: 'Der kurze Zeiger steht zwischen der {n} und der {k}.', day: 'Auf einer 24-Stunden-Uhr: {n}.', wrote: 'Geschrieben: {n}.',
    is: (h, next, m) => `Es ist ${!m ? `${h} Uhr` : m === 15 ? `Viertel nach ${h}` : m === 25 ? `5 vor halb ${next}` : m === 30 ? `halb ${next}` : m === 35 ? `5 nach halb ${next}` : m === 45 ? `Viertel vor ${next}` : !five(m) ? `${h} Uhr ${m}` : m < 30 ? `${m} nach ${h}` : `${60 - m} vor ${next}`}.` },
  pt: { clock: 'Um relógio.', bare: 'Um relógio sem ponteiros.', long: 'Ponteiro grande', short: 'Ponteiro pequeno', about: ['Dá uma volta em cada hora.', 'Dá uma volta em doze horas.'], both: 'Relógio {r}', at: ['O ponteiro grande aponta para o {n}.', 'O ponteiro pequeno aponta para o {n}.'], after: 'O ponteiro grande aponta {k} marcas pequenas depois do {n}.', one: 'O ponteiro grande aponta uma marca pequena depois do {n}.', among: 'O ponteiro pequeno está entre o {n} e o {k}.', day: 'Num relógio de 24 horas: {n}.', wrote: 'Escrito: {n}.',
    is: (h, _, m) => `${h === 1 ? 'É' : 'São'} ${h}${!m ? h === 1 ? ' hora em ponto' : ' horas em ponto' : m === 30 ? ' e meia' : ` e ${m}`}.` },
};
/** Fives are said by themselves in English, and other minutes are not. */
const count = (m: number) => five(m) ? `${m}` : m === 1 ? '1 minute' : `${m} minutes`;
const put = (text: string, n: number | string, k: number | string = '') => text.replace('{n}', String(n)).replace('{r}', String(n)).replace('{k}', String(k));

const TIME = /^\s*(\d+):(\d+)\s*$/, isTime = (t: Num | undefined): t is string => typeof t === 'string' && t.includes(':');
const clocks = (w: ClockValues): (Num | undefined)[] => w.compare ?? [w.time];
/** The number that a hand is at or has gone past, on a face where twelve is at the top. */
const twelve = (n: number) => (n + 11) % 12 + 1;

export const clock: Figure<ClockValues> = {
  wrong(w) {
    const out: string[] = [];
    if (w.compare && w.time !== undefined) out.push('has compare and also a time, and it can\'t be both. Put every time in compare');
    else if (w.compare && !(w.compare.length >= 2 && w.compare.length <= MOST)) out.push(`compares from 2 to ${MOST} clocks. For one, write its time`);
    const room = ROOM[+!!w.minutes + +(w.hours === 24)]; if (w.compare && w.compare.length > room && w.compare.length <= MOST) out.push(`has ${w.compare.length} clocks, and ${room === 1 ? 'with 24 hours and the minutes there is room for one' : `with ${w.minutes ? 'the minutes' : '24 hours'} there is room for ${room}`}. The numbers would be too small to read`);
    for (const t of clocks(w)) if (isTime(t)) {
      const [, h, m] = t.match(TIME) ?? [];
      if (!h || m.length !== 2) out.push(`has the time ${t}. Write the hour and two numbers for the minutes, such as "7:05"`);
      else if (+m > 59 || +h * 60 + +m > DAY) out.push(`has the time ${t}, and there is none like that: a day goes from 0:00 to 24:00, and an hour has 60 minutes`);
    }
    if (w.numbers === 'roman' && w.hours === 24) out.push('has Roman numbers and 24 hours, and there is no room for both');
    if (w.hours !== undefined && w.hours !== 12 && w.hours !== 24) out.push('can have 12 hours or 24');
    return out;
  },
  values: w => clocks(w).flatMap((t, r): Value[] => t === undefined ? [] : [{ name: `time${r + 1}`, called: `time${w.compare ? ` of clock ${r + 1}` : ''}`, is: isTime(t) ? t.split(':').reduce((n, x) => n * 60 + +x, 0) : t, from: 0, to: DAY, whole: 'moves', hint: 'It counts the minutes from midnight', onward: 'a clock only goes forward' }]),
  odd: () => undefined,
  draw(w, tools) {
    const all = clocks(w), face = faceOf(w, all.length, tools.room), { cols, half } = face, t = WORDS[tools.lang], box: [number, number] = [2 * half, 2 * half + (w.write ? BELOW : 0)], rows = Math.ceil(all.length / cols), items: Piece[] = [], size: [number, number] = [cols * box[0] + (cols - 1) * GAP, rows * box[1] + (rows - 1) * GAP];
    all.forEach((time, r) => {
      const name = (id: string) => w.compare ? `clock${r + 1}.${id}` : id, title = (text: string) => w.compare ? `${put(t.both, r + 1)}: ${text}` : text, row = Math.floor(r / cols), left = (all.length - row * cols < cols ? (cols - all.length + row * cols) * (box[0] + GAP) / 2 : 0) + (r % cols) * (box[0] + GAP);
      const x = left + half, y = size[1] - row * (box[1] + GAP) - half, spot = (turn: number, far: number): [number, number] => [x + far * Math.sin(2 * Math.PI * turn), y + far * Math.cos(2 * Math.PI * turn)];
      const number = (id: string, n: number, far: number, size: number): Piece => ({ id: name(id), kind: 'equation', at: spot(n / 12, far), size, is: id.startsWith('number') && w.numbers === 'roman' ? ROMAN[n - 1] : id.startsWith('minute') && w.minutes === 'left' && n > 6 ? String(60 - n * 5) : String(n * (id.startsWith('minute') ? 5 : 1) + (id.startsWith('after') ? 12 : 0)), mute: true });
      items.push({ id: name('rim'), kind: 'path', role: tools.role, thin: true, mute: true, at: [`${x} + sin(t)`, `${y} + cos(t)`], to: '2 * pi' });
      for (let k = 0; k < 60; k++) items.push({ id: name(`mark${k + 1}`), kind: 'line', role: tools.role, thin: true, mute: true, from: spot(k / 60, k % 5 ? .97 : .93), to: spot(k / 60, 1) });
      for (let n = 1; n <= 12; n++) {
        items.push(number(`number${n}`, n, face.numbers, face.size.numbers));
        if (w.hours === 24) items.push(number(`after${n}`, n, face.after, face.size.after));
        if (w.minutes && !(w.minutes === 'left' && n === 12)) items.push(number(`minute${n}`, n, face.minutes, face.size.minutes));
      }
      if (time === undefined) return;
      const now = tools.of(`time${r + 1}`), tip = (far: number, round: number): [Num, Num] => [sum(`${x} + ${far} * sin(2 * pi * ${now} / ${round})`), sum(`${y} + ${far} * cos(2 * pi * ${now} / ${round})`)], hands: [string, string, string, string, number, number, string | undefined][] = [['short', 'handle2', t.short, t.about[1], face.short, 720, w.colours?.short], ['long', 'handle', t.long, t.about[0], face.long, 60, w.colours?.long]];
      for (const [id, , called, about, far, round, role] of hands) items.push({ id: name(id), kind: 'line', role: role ?? (id === 'long' ? tools.second : tools.role), thick: id === 'short', name: title(called), about, from: [x, y], to: tip(far, round) });
      items.push({ id: name('middle'), kind: 'dot', role: tools.role, mute: true, at: [x, y] });
      for (const [, id, called, , far, round] of hands) items.push({ id: name(id), kind: 'line', role: tools.role, mute: true, when: 0, name: title(called), from: [x, y], to: tip(far, round) });
      if (w.write) {
        const whole = `floor(${now} + .000001)`, hour = `(floor(${whole} / 60) - 24 * floor(${whole} / 1440))`, past = `(${whole} - 60 * floor(${whole} / 60))`;
        items.push({ id: name('value'), kind: 'equation', at: [x, y - half - BELOW / 2], size: .3, mute: true, is: [{ value: sum(w.hours === 24 ? hour : `${hour} - 12 * floor((${hour} - 1) / 12)`) }, ':', { value: sum(`floor(${past} / 10)`) }, { value: sum(`${past} - 10 * floor(${past} / 10)`) }] });
      }
    });
    return { size, items };
  },
  says(now, w, { lang, value, hushed, there }) {
    const t = WORDS[lang], all = clocks(w); if (all.every(x => x === undefined)) return t.bare;
    return all.map((_, r) => {
      const id = `time${r + 1}`, out = [w.compare ? `${put(t.both, r + 1)}.` : t.clock], quiet = hushed.has(id);
      const at = Math.round(now[id]) % DAY, m = at % 60, h = Math.floor(at / 60), mark = twelve(Math.floor(m / 5)), hour = twelve(h), past = m % 5;
      // A quiet slider keeps all of it: where the hands point is the time, for whoever can read a clock.
      if (quiet) return out.join(' ');
      out.push(past ? put(past === 1 ? t.one : t.after, mark, past) : put(t.at[0], mark), m ? put(t.among, hour, twelve(h + 1)) : put(t.at[1], hour));
      if (value) out.push(t.is(hour, twelve(h + 1), m), ...(w.hours === 24 ? [put(t.day, timeOf(at))] : []));
      if (there(w.compare ? `clock${r + 1}.value` : 'value')) out.push(put(t.wrote, w.hours === 24 ? timeOf(at) : `${hour}:${String(m).padStart(2, '0')}`));
      return out.join(' ');
    }).join(' ');
  },
};
