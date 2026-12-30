import { type Figure, type FigureBase, type Piece, type Value, sum } from 'nabu/engine/figures/figure.ts';
import type { Num } from 'nabu/engine/maths.ts';
import { type Spot, both, pen, put, q, range, said, same } from './pen.ts';

/** What lets a current through, in this model, and what doesn't. */
const LETS = { nothing: false, copper: true, iron: true, aluminium: true, wood: false, plastic: false, glass: false, rubber: false, paper: false };
export type Stuff = keyof typeof LETS;
/** One of the two ways that the wire takes. */
export interface Branch { /** How many bulbs there are in it, one after the other: from 1 to 3. */ bulbs: Num; /** A switch of its own: 1 is closed and 0 open. Left out, there is none. */ switch?: Num }
export interface CircuitValues {
  /** How many cells push, one after the other: from 1 to 3. Left out, 1. */ cells?: Num;
  /** One loop, with this many bulbs one after the other: from 1 to 4. */ bulbs?: Num;
  /** Two branches side by side, in place of bulbs. */ branches?: Branch[];
  /** A switch beside the cells, for all of it: 1 is closed and 0 open. Left out, there is none. */ switch?: Num;
  /** What is in a gap of the wire. nothing leaves it open. A list, with which, is for trying one after the other. */ piece?: Stuff | Stuff[];
  /** Which one of the list is in the gap, counting from 1. */ which?: Num;
  /** Pictures of the things, or the symbols that schools use. Pictures are the usual ones. */ as?: 'pictures' | 'symbols';
  /** Writes its number under each bulb. */ write?: boolean;
  /** 1 keeps to itself which bulbs are lit, in the picture and in words: there is a question mark over each. A step sets it to 0 to show them. */ ask?: Num;
}
export interface CircuitItem extends FigureBase { /** Cells, bulbs and switches. Which bulbs are lit, and how brightly, is worked out. */ figure: 'circuit'; with: CircuitValues }

const WORDS = {
  en: { one: 'A circuit with one loop.', two: 'A circuit with two branches.', cells: 'Cells: {n}.', bulbs: 'Bulbs, one after the other: {n}.', branch: 'Branch {n}.', open: 'The switch is open.', closed: 'The switch is closed.', gap: 'There is a gap in the wire.', piece: 'In the gap there is a piece of {m}.', lit: ['Bulb {n} is off.', 'Bulb {n} is lit weakly.', 'Bulb {n} is lit.', 'Bulb {n} is lit strongly.'], value: 'If the current with one cell and one bulb is 1, here the cells give {n}.', bulb: 'Bulb {n}', cell: 'Cell {n}', switch: 'Switch', switches: 'Switch of branch {n}', it: 'The piece in the gap', about: { bulb: 'A bulb.', cell: 'A cell. It pushes the current.', switch: 'It opens and closes the way.', piece: 'It joins both ends of the wire.' }, stuff: { copper: 'copper', iron: 'iron', aluminium: 'aluminium', wood: 'wood', plastic: 'plastic', glass: 'glass', rubber: 'rubber', paper: 'paper' } },
  es: { one: 'Un circuito con un solo camino.', two: 'Un circuito con dos ramas.', cells: 'Pilas: {n}.', bulbs: 'Bombillas, una detrás de otra: {n}.', branch: 'Rama {n}.', open: 'El interruptor está abierto.', closed: 'El interruptor está cerrado.', gap: 'El cable está cortado.', piece: 'En el corte hay un trozo de {m}.', lit: ['La bombilla {n} está apagada.', 'La bombilla {n} luce poco.', 'La bombilla {n} luce.', 'La bombilla {n} luce mucho.'], value: 'Si la corriente con una pila y una bombilla es 1, aquí las pilas dan {n}.', bulb: 'Bombilla {n}', cell: 'Pila {n}', switch: 'Interruptor', switches: 'Interruptor de la rama {n}', it: 'El trozo del corte', about: { bulb: 'Una bombilla.', cell: 'Una pila. Empuja la corriente.', switch: 'Abre y cierra el camino.', piece: 'Une los dos extremos del cable.' }, stuff: { copper: 'cobre', iron: 'hierro', aluminium: 'aluminio', wood: 'madera', plastic: 'plástico', glass: 'vidrio', rubber: 'goma', paper: 'papel' } },
  fr: { one: 'Un circuit avec une seule boucle.', two: 'Un circuit avec deux branches.', cells: 'Piles : {n}.', bulbs: 'Ampoules, l’une après l’autre : {n}.', branch: 'Branche {n}.', open: 'L’interrupteur est ouvert.', closed: 'L’interrupteur est fermé.', gap: 'Le fil est coupé.', piece: 'Dans la coupure, il y a un morceau de {m}.', lit: ['L’ampoule {n} est éteinte.', 'L’ampoule {n} brille peu.', 'L’ampoule {n} brille.', 'L’ampoule {n} brille beaucoup.'], value: 'Si le courant avec une pile et une ampoule est 1, ici les piles donnent {n}.', bulb: 'Ampoule {n}', cell: 'Pile {n}', switch: 'Interrupteur', switches: 'Interrupteur de la branche {n}', it: 'Le morceau dans la coupure', about: { bulb: 'Une ampoule.', cell: 'Une pile. Elle pousse le courant.', switch: 'Il ouvre et ferme le chemin.', piece: 'Il relie les deux bouts du fil.' }, stuff: { copper: 'cuivre', iron: 'fer', aluminium: 'aluminium', wood: 'bois', plastic: 'plastique', glass: 'verre', rubber: 'caoutchouc', paper: 'papier' } },
  it: { one: 'Un circuito con un solo percorso.', two: 'Un circuito con due rami.', cells: 'Pile: {n}.', bulbs: 'Lampadine, una dopo l’altra: {n}.', branch: 'Ramo {n}.', open: 'L’interruttore è aperto.', closed: 'L’interruttore è chiuso.', gap: 'Il filo è interrotto.', piece: 'Nell’interruzione c’è un pezzo di {m}.', lit: ['La lampadina {n} è spenta.', 'La lampadina {n} fa poca luce.', 'La lampadina {n} è accesa.', 'La lampadina {n} fa molta luce.'], value: 'Se la corrente con una pila e una lampadina è 1, qui le pile danno {n}.', bulb: 'Lampadina {n}', cell: 'Pila {n}', switch: 'Interruttore', switches: 'Interruttore del ramo {n}', it: 'Il pezzo nell’interruzione', about: { bulb: 'Una lampadina.', cell: 'Una pila. Spinge la corrente.', switch: 'Apre e chiude il percorso.', piece: 'Unisce i due capi del filo.' }, stuff: { copper: 'rame', iron: 'ferro', aluminium: 'alluminio', wood: 'legno', plastic: 'plastica', glass: 'vetro', rubber: 'gomma', paper: 'carta' } },
  de: { one: 'Ein Stromkreis mit einer Schleife.', two: 'Ein Stromkreis mit zwei Zweigen.', cells: 'Batterien: {n}.', bulbs: 'Lampen hintereinander: {n}.', branch: 'Zweig {n}.', open: 'Der Schalter ist offen.', closed: 'Der Schalter ist geschlossen.', gap: 'Der Draht hat eine Lücke.', piece: 'In der Lücke ist ein Stück {m}.', lit: ['Lampe {n} ist aus.', 'Lampe {n} leuchtet schwach.', 'Lampe {n} leuchtet.', 'Lampe {n} leuchtet stark.'], value: 'Wenn der Strom mit einer Batterie und einer Lampe 1 ist, geben die Batterien hier {n}.', bulb: 'Lampe {n}', cell: 'Batterie {n}', switch: 'Schalter', switches: 'Schalter von Zweig {n}', it: 'Das Stück in der Lücke', about: { bulb: 'Eine Lampe.', cell: 'Eine Batterie. Sie treibt den Strom an.', switch: 'Er öffnet und schließt den Weg.', piece: 'Es verbindet die beiden Enden des Drahts.' }, stuff: { copper: 'Kupfer', iron: 'Eisen', aluminium: 'Aluminium', wood: 'Holz', plastic: 'Kunststoff', glass: 'Glas', rubber: 'Gummi', paper: 'Papier' } },
  pt: { one: 'Um circuito com um só caminho.', two: 'Um circuito com dois ramos.', cells: 'Pilhas: {n}.', bulbs: 'Lâmpadas, uma a seguir à outra: {n}.', branch: 'Ramo {n}.', open: 'O interruptor está aberto.', closed: 'O interruptor está fechado.', gap: 'O fio está cortado.', piece: 'No corte há um pedaço de {m}.', lit: ['A lâmpada {n} está apagada.', 'A lâmpada {n} brilha pouco.', 'A lâmpada {n} está acesa.', 'A lâmpada {n} brilha muito.'], value: 'Se a corrente com uma pilha e uma lâmpada é 1, aqui as pilhas dão {n}.', bulb: 'Lâmpada {n}', cell: 'Pilha {n}', switch: 'Interruptor', switches: 'Interruptor do ramo {n}', it: 'O pedaço no corte', about: { bulb: 'Uma lâmpada.', cell: 'Uma pilha. Empurra a corrente.', switch: 'Abre e fecha o caminho.', piece: 'Une as duas pontas do fio.' }, stuff: { copper: 'cobre', iron: 'ferro', aluminium: 'alumínio', wood: 'madeira', plastic: 'plástico', glass: 'vidro', rubber: 'borracha', paper: 'papel' } },
};

const ways = (w: CircuitValues): Branch[] => w.branches ?? [{ bulbs: w.bulbs ?? 1 }], pieces = (w: CircuitValues): Stuff[] => w.piece === undefined ? [] : Array.isArray(w.piece) ? w.piece : [w.piece];
/** How many there is room for. */
const MOST = { cells: 3, loop: 4, branch: 3 };

/**
 * The model. Wires, switches and cells have no resistance, and all bulbs have the same one, 1. Each cell pushes with 1. So every branch has the push of all the cells for itself,
 * and the current in it is that push shared out among its bulbs. Everything drawn and said about the light comes from here.
 */
export function currents(cells: number, branches: { bulbs: number; closed: boolean }[], closed: boolean): { all: number; each: number[] } {
  const each = branches.map(b => closed && b.closed ? cells / b.bulbs : 0); return { all: each.reduce((a, b) => a + b, 0), each };
}

export const circuit: Figure<CircuitValues> = {
  full: true,
  wrong(w) {
    const out: string[] = [], of = pieces(w);
    if (w.branches && w.bulbs !== undefined) out.push('has bulbs and branches, and it can\'t be both. Say how many bulbs each branch has');
    else if (!w.branches && w.bulbs === undefined) out.push('needs bulbs, such as "with": { "cells": 1, "bulbs": 2 }, or two branches');
    if (w.branches && w.branches.length !== 2) out.push(`has ${w.branches.length} branches, and it takes two. For one loop, write bulbs`);
    if (Array.isArray(w.piece) && !of.length) out.push('has an empty list of pieces');
    if (of.length > 1 && w.which === undefined) out.push('has a list of pieces, so it needs which: the one that is in the gap, counting from 1');
    return out;
  },
  values(w) {
    const one = (name: string, called: string, is: Num, from: number, to: number, whole: 'moves' | 'builds', hint?: string): Value => ({ name, called, is, from, to, whole, ...(hint ? { hint } : {}) });
    const most = w.branches ? MOST.branch : MOST.loop, of = pieces(w);
    return [one('cells', 'cells', w.cells ?? 1, 1, MOST.cells, 'builds'),
      ...ways(w).flatMap((b, i) => [one(`bulbs${i + 1}`, w.branches ? `bulbs in branch ${i + 1}` : 'bulbs', b.bulbs, 0, most, 'builds'), ...(b.switch === undefined ? [] : [one(`switch${i + 1}`, `switch in branch ${i + 1}`, b.switch, 0, 1, 'moves')])]),
      ...(w.switch === undefined ? [] : [one('switch', 'switch', w.switch, 0, 1, 'moves')]), ...(of.length ? [one('which', 'piece', w.which ?? 1, 1, of.length, 'builds')] : []), one('ask', 'ask', w.ask ?? 0, 0, 1, 'moves')];
  },
  odd: (now, w) => ways(w).some((_, i) => now[`bulbs${i + 1}`] < 1) ? `has a way without any bulb. In a real one that is a short circuit: the wires get hot, and a cell can burst. It isn't drawn, so put at least one bulb there` : undefined,
  draw(w, tools) {
    const { of, warm, cool, room } = tools, p = pen(tools), t = WORDS[tools.lang], symbols = w.as === 'symbols', branches = ways(w), items: Piece[] = [];
    // As high as the brightest bulb needs, and then as wide as the page allows, up to twice that.
    const brightest = branches.map((_, i) => tools.most('cells') / Math.max(1, tools.least(`bulbs${i + 1}`))), need = (now: number) => (symbols ? .08 : .212) + .055 + .045 * Math.min(3, now), low = symbols ? .11 : .08, first = low + (symbols && w.write ? .44 : .37), rungs = branches.map((_, i) => first + (i ? Math.max(tools.most('ask') > 0 ? .36 : .3, need(brightest[0])) + (w.write ? symbols ? .19 : .14 : symbols ? .11 : .05) : 0)), top = rungs.at(-1)!, high = top + Math.max(need(brightest.at(-1)!), symbols ? .23 : .35), W = Math.max(1.25, Math.min(room.w / room.h, 2.1) * high),
      ask = of('ask'), known = q`1 - ${ask}`, stuff = pieces(w);
    // Closed all the way, or not at all: a switch that is on its way lets nothing through.
    const shut = (name: string) => q`floor(${of(name)} + .001)`, main = both(1, ...(w.switch === undefined ? [] : [shut('switch')]), ...(stuff.length ? [q`${`pick(${of('which')}, ${stuff.map(s => +LETS[s]).join(', ')}, 0)`}`] : []))!;

    /** A switch from one place to another. Its arm turns about the first one, to the side that is free. */
    const gate = (name: string, value: string, [x, y]: [number, number], up: boolean, title: string) => {
      const long = .2, far: Spot = up ? [x, y + long] : [x + long, y], a = q`(1 - ${of(value)}) * 33 * pi / 180`, tip: Spot = up ? [q`${x} + ${long} * sin(${a})`, q`${y} + ${long} * cos(${a})`] : [q`${x} + ${long} * cos(${a})`, q`${y} + ${long} * sin(${a})`];
      items.push(p.ray(`${name}.arm`, [x, y], tip, cool, { name: title, about: t.about.switch }), { id: `${name}.start`, kind: 'dot', role: cool, at: [x, y], mute: true }, { id: `${name}.end`, kind: 'dot', role: cool, at: far, mute: true }, { ...p.line(`${name}.handle`, tip, tip, { when: 0 }) });
    };

    // The sides, with the switch for all of it on the left and the gap on the right.
    const from = low + .09, to = from + .2;
    if (w.switch === undefined) items.push(p.line('wire.left', [0, low], [0, top])); else { items.push(p.line('wire.left1', [0, low], [0, from]), p.line('wire.left2', [0, to], [0, top])); gate('switch', 'switch', [0, from], true, t.switch); }
    if (!stuff.length) items.push(p.line('wire.right', [W, low], [W, top])); else {
      items.push(p.line('wire.right1', [W, low], [W, from]), p.line('wire.right2', [W, to], [W, top]));
      const there = sum(`pick(${of('which')}, ${stuff.map(s => +(s !== 'nothing')).join(', ')}, 0)`);
      items.push(...p.box('piece', [W, (from + to) / 2], .075, .2, cool, { when: there, name: t.it, about: t.about.piece }), ...[from, to].map((y, i): Piece => ({ id: `piece.end${i + 1}`, kind: 'dot', role: cool, at: [W, y], mute: true })));
      stuff.forEach((s, i) => { if (s !== 'nothing') items.push(p.words(`piece.name${i + 1}`, [W - .07 - t.stuff[s].length * .02, (from + to) / 2], .072, t.stuff[s], { when: same(of('which'), i + 1) })); });
    }

    // The cells, in the middle below.
    const n = of('cells'), pitch = symbols ? .1 : .25, half = symbols ? .015 : .12, place = (i: Num) => q`${W / 2} + (${i} - (${n} + 1) / 2) * ${pitch}`;
    items.push(p.line('wire.low1', [0, low], [q`${place(1)} - ${half}`, low]), p.line('wire.low2', [q`${place(n)} + ${half}`, low], [W, low]));
    for (const i of range(tools.most('cells'))) {
      const x = place(i), when = q`${n} - ${i - 1}`, title = put(t.cell, { n: i });
      if (symbols) items.push(p.line(`cell${i}.minus`, [q`${x} - ${half}`, low - .045], [q`${x} - ${half}`, low + .045], { when }), p.line(`cell${i}.plus`, [q`${x} + ${half}`, low - .09], [q`${x} + ${half}`, low + .09], { when }));
      else items.push(...p.box(`cell${i}`, [q`${x} - .006`, low], .222, .125, cool, { when, name: title, about: t.about.cell }), ...p.box(`cell${i}.end`, [q`${x} + .112`, low], .015, .05, cool, { when }), p.words(`cell${i}.minus`, [q`${x} - .075`, low], .075, '−', { when }), p.words(`cell${i}.plus`, [q`${x} + .06`, low], .075, '+', { when }));
      if (i > 1) items.push(p.line(`wire.cell${i}`, [q`${place(i - 1)} + ${half}`, low], [q`${x} - ${half}`, low], { when }));
    }

    // Each branch, with its bulbs and then its switch.
    branches.forEach((b, r) => {
      const y = rungs[r], m = of(`bulbs${r + 1}`), mine = w.branches ? `branch${r + 1}.` : '', own = b.switch !== undefined, end = own ? W - .36 : W, room = own ? end - .02 : W, side = symbols ? .08 : .036, at = (i: Num) => q`${room} * (${i} - .5) / ${m}`;
      // Its current, in the unit that one cell and one bulb give, and what of that can be seen.
      const now = `${tools.define(`flow${r + 1}`, ['a'], String(q`${both(main, own ? shut(`switch${r + 1}`) : undefined)!} * ${n} / ${m}`))}(0)`;
      items.push(p.line(`${mine}wire.start`, [0, y], [q`${at(1)} - ${side}`, y]), p.line(`${mine}wire.end`, [q`${at(m)} + ${side}`, y], [end, y]));
      if (own) { gate(`${mine}switch`, `switch${r + 1}`, [end, y], false, put(t.switches, { n: r + 1 })); items.push(p.line(`${mine}wire.last`, [end + .2, y], [W, y])); }
      for (const i of range(tools.most(`bulbs${r + 1}`))) {
        const x = at(i), when = q`${m} - ${i - 1}`, id = `${mine}bulb${i}`, name = `${w.branches ? `${put(t.branch, { n: r + 1 }).slice(0, -1)}, ` : ''}${put(t.bulb, { n: i })}`, R = symbols ? .08 : .087, c: Spot = [x, symbols ? y : y + .125], lit = both(when, known, now)!;
        items.push(p.disc(`${id}.light`, c, R, warm, { when, name, about: t.about.bulb, paint: q`${known} * min(1, ceil(${now} - .001)) * min(1, .45 + .4 * ${now})` }), p.ring(`${id}.glass`, c, R, { when }));
        if (symbols) items.push(...[-1, 1].map((s, k) => p.line(`${id}.cross${k + 1}`, [q`${x} - ${R * Math.SQRT1_2}`, y - s * R * Math.SQRT1_2], [q`${x} + ${R * Math.SQRT1_2}`, y + s * R * Math.SQRT1_2], { when })));
        else items.push(...p.box(`${id}.foot`, [x, y + .003], .072, .078, cool, { when }), ...p.along(`${id}.wire`, [[q`${x} - .018`, y + .042], [q`${x} - .036`, y + .125]], { when }), ...p.along(`${id}.wires`, [[q`${x} + .018`, y + .042], [q`${x} + .036`, y + .125]], { when }), { id: `${id}.coil`, kind: 'path', role: tools.role, thin: true, mute: true, at: [q`${x} - .036 + .072 * t`, q`${y + .125} + .016 * sin(6 * pi * t)`], to: 1, when } as Piece);
        // More rays, and longer ones, for more light, so that nobody needs the colour.
        for (const [k, [a, least]] of ([[90, 0], [30, 0], [150, 0], [60, .99], [120, .99], [symbols ? -30 : 0, 1.01], [symbols ? 210 : 180, 1.01]] as const).entries()) { const [dx, dy] = [Math.cos(a * Math.PI / 180), Math.sin(a * Math.PI / 180)], far = q`${R + .045} + .045 * ${now}`; items.push(p.line(`${id}.ray${k + 1}`, [q`${x} + ${dx * (R + .025)}`, q`${c[1]} + ${dy * (R + .025)}`], [q`${x} + ${dx} * ${far}`, q`${c[1]} + ${dy} * ${far}`], { when: both(lit, q`${now} - ${least}`) })); }
        items.push(p.words(`${id}.ask`, [x, q`${c[1]} + ${R + .07}`], .1, '?', { when: both(when, ask) }));
        if (w.write) items.push(p.words(`${id}.number`, [x, y - (symbols ? .14 : .09)], .072, { value: r ? q`${of('bulbs1')} + ${i}` : i }, { when }));
      }
    });
    return { size: [W, high], items };
  },
  says(now, w, { lang, value, hushed, there }) {
    const t = WORDS[lang], branches = ways(w), stuff = pieces(w), out = [w.branches ? t.two : t.one]; let count = 0;
    const piece = stuff[Math.round(now.which ?? 1) - 1], gate = (name: string) => hushed.has(name) ? [] : [now[name] >= .5 ? t.closed : t.open];
    if (!hushed.has('cells')) out.push(put(t.cells, { n: now.cells }));
    if (w.switch !== undefined) out.push(...gate('switch'));
    if (piece && !hushed.has('which')) out.push(piece === 'nothing' ? t.gap : put(t.piece, { m: t.stuff[piece] }));
    const flow = currents(now.cells, branches.map((b, i) => ({ bulbs: now[`bulbs${i + 1}`], closed: b.switch === undefined || now[`switch${i + 1}`] > .999 })), (w.switch === undefined || now.switch > .999) && (!piece || LETS[piece]));
    const secret = now.ask >= .5 || hushed.size > 0;
    branches.forEach((b, r) => {
      const n = Math.round(now[`bulbs${r + 1}`]), c = flow.each[r], level = c < .001 ? 0 : c < .99 ? 1 : c < 1.01 ? 2 : 3;
      if (w.branches) out.push(put(t.branch, { n: r + 1 })); if (b.switch !== undefined) out.push(...gate(`switch${r + 1}`));
      if (!hushed.has(`bulbs${r + 1}`)) { out.push(put(t.bulbs, { n })); if (!secret) for (const i of range(n)) if (there(`${w.branches ? `branch${r + 1}.` : ''}bulb${i}.light`)) out.push(put(t.lit[level], { n: count + i })); }
      count += n;
    });
    if (value && !secret) out.push(put(t.value, { n: said(flow.all, 2, lang) }));
    return out.join(' ');
  },
};
