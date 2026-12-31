import type { Maths, Num } from 'nabu/engine/maths.ts';
import type { Lang } from 'nabu/engine/words.ts';
import { type Figure, type FigureBase, type Piece, type Value, sum } from 'nabu/engine/figures/figure.ts';
import { columns, letters, unitOf } from './layout.ts';

export interface GroupsValues {
  /** How many groups. A whole number, or a sum that gives one. */ groups?: Num;
  /** How many in each group. */ each?: Num;
  /** How many are left over, beside the groups. */ over?: Num;
  /** How many there are in all, to share them out equally. It takes the place of each and over, which are worked out. */ things?: Num;
  /** With things: how many have been shared out so far, one by one, for steps or a slider. Left out, all of them. */ shared?: Num;
  /** How many have colour, from the first one on, such as 3 of 8. Left out, all of them. */ taken?: Num;
  /** Something to count from the style or its kits, such as apple. Left out, plain counters. */ of?: string;
  /** On plates, in rows one below the other, or loose. Plates are the usual ones. */ as?: 'plates' | 'rows' | 'loose';
  /** Colour behind each row, or behind each column, to say that the same things can be counted both ways. Only in rows. Their pieces are row1 and column1, so with 'both' a step can show one and then the other. */ bands?: 'rows' | 'columns' | 'both';
  /** Writes it below, such as 3 × 4 + 1 = 13, or 13 = 3 × 4 + 1 with things. It is the piece called value, so a step can show it later. With shared, it is there once all that can be shared equally is shared out, and 'always' writes it from the start. 'added' writes 4 + 4 + 4 = 12 over it too, for groups that are not shared out, and that is the piece called added. */ write?: boolean | 'always' | 'added';
}
export interface GroupsItem extends FigureBase { /** Things to count, in equal groups. */ figure: 'groups'; with: GroupsValues }

const GROUPS = 12, EACH = 20, THINGS = 100;
/** How wide a counter is, and a picture, where each thing has 1. A picture has room round it. */
const COUNTER = .76, PICTURE = 1.04, GAP = .5;

type Said = { plates: [string, string]; rows: [string, string]; loose: [string, string]; one: string; left: string; share: string; shares: [string, string, string]; taken: string; all: string; wrote: string; is: string; thing: string; about: string };
const WORDS: Record<Lang, Said> = {
  en: { plates: ['Plates: {n}.', 'On each: {n}.'], rows: ['Rows: {n}.', 'In each: {n}.'], loose: ['Groups: {n}.', 'In each: {n}.'], one: 'Things: {n}.', left: 'Left over: {n}.', share: 'Shared out: {n}. Still together: {k}.', shares: ['On the plates: {n}.', 'In the rows: {n}.', 'In the groups: {n}.'], taken: 'Coloured: {n}.', all: 'In all: {n}.', wrote: 'Written: {n}.', is: 'Each one: {n}.', thing: 'Thing {n}', about: 'One of the things to count.' },
  es: { plates: ['Platos: {n}.', 'En cada uno: {n}.'], rows: ['Filas: {n}.', 'En cada una: {n}.'], loose: ['Grupos: {n}.', 'En cada uno: {n}.'], one: 'Cosas: {n}.', left: 'Sobran: {n}.', share: 'Repartidas: {n}. Todavía juntas: {k}.', shares: ['En los platos: {n}.', 'En las filas: {n}.', 'En los grupos: {n}.'], taken: 'Con color: {n}.', all: 'En total: {n}.', wrote: 'Escrito: {n}.', is: 'Cada cosa: {n}.', thing: 'Cosa {n}', about: 'Una de las cosas para contar.' },
  fr: { plates: ['Assiettes : {n}.', 'Dans chacune : {n}.'], rows: ['Lignes : {n}.', 'Dans chacune : {n}.'], loose: ['Groupes : {n}.', 'Dans chacun : {n}.'], one: 'Objets : {n}.', left: 'Il en reste : {n}.', share: 'Distribués : {n}. Encore ensemble : {k}.', shares: ['Dans les assiettes : {n}.', 'Dans les lignes : {n}.', 'Dans les groupes : {n}.'], taken: 'En couleur : {n}.', all: 'En tout : {n}.', wrote: 'Écrit : {n}.', is: 'Chaque objet : {n}.', thing: 'Objet {n}', about: 'Un des objets à compter.' },
  it: { plates: ['Piatti: {n}.', 'In ognuno: {n}.'], rows: ['Righe: {n}.', 'In ognuna: {n}.'], loose: ['Gruppi: {n}.', 'In ognuno: {n}.'], one: 'Oggetti: {n}.', left: 'Avanzano: {n}.', share: 'Distribuiti: {n}. Ancora insieme: {k}.', shares: ['Nei piatti: {n}.', 'Nelle righe: {n}.', 'Nei gruppi: {n}.'], taken: 'Colorati: {n}.', all: 'In tutto: {n}.', wrote: 'Scritto: {n}.', is: 'Ogni oggetto: {n}.', thing: 'Oggetto {n}', about: 'Uno degli oggetti da contare.' },
  de: { plates: ['Teller: {n}.', 'Auf jedem: {n}.'], rows: ['Reihen: {n}.', 'In jeder: {n}.'], loose: ['Gruppen: {n}.', 'In jeder: {n}.'], one: 'Dinge: {n}.', left: 'Übrig: {n}.', share: 'Verteilt: {n}. Noch zusammen: {k}.', shares: ['Auf den Tellern: {n}.', 'In den Reihen: {n}.', 'In den Gruppen: {n}.'], taken: 'Farbig: {n}.', all: 'Zusammen: {n}.', wrote: 'Geschrieben: {n}.', is: 'Jedes Ding: {n}.', thing: 'Ding {n}', about: 'Eines der Dinge zum Zählen.' },
  pt: { plates: ['Pratos: {n}.', 'Em cada um: {n}.'], rows: ['Filas: {n}.', 'Em cada uma: {n}.'], loose: ['Grupos: {n}.', 'Em cada um: {n}.'], one: 'Coisas: {n}.', left: 'Sobram: {n}.', share: 'Distribuídas: {n}. Ainda juntas: {k}.', shares: ['Nos pratos: {n}.', 'Nas filas: {n}.', 'Nos grupos: {n}.'], taken: 'Com cor: {n}.', all: 'Ao todo: {n}.', wrote: 'Escrito: {n}.', is: 'Cada coisa: {n}.', thing: 'Coisa {n}', about: 'Uma das coisas para contar.' },
};
const put = (s: string, n: number | string, k: number | string = '') => s.replace('{n}', String(n)).replace('{k}', String(k));
const formOf = (w: GroupsValues) => w.as ?? 'plates', sharing = (w: GroupsValues) => w.things !== undefined;

/** Where the things of one group go round its middle, for how many it has: in rows as near to a square as they can be, the last one in the middle. */
const spots = (n: number): [number, number][] => { const c = Math.ceil(Math.sqrt(n)), rows = Math.ceil(n / c); return Array.from({ length: n }, (_, i) => { const r = Math.floor(i / c), long = r === rows - 1 ? n - r * c : c; return [i - r * c - (long - 1) / 2, (rows - 1) / 2 - r]; }); };
/** Loose things are a little out of place, always in the same way. */
const nudge = (i: number, k: number) => Math.round(Math.sin(i * 12.9898 + k * 78.233) * 12) / 100;
/** A sum that can go inside another one. */
const term = (n: Num): Num => { const x = sum(n); return typeof x === 'string' ? `(${x})` : x; };

export const groups: Figure<GroupsValues> = {
  wrong(w) {
    const out: string[] = [];
    if (sharing(w)) { if (w.groups === undefined) out.push('has things to share out, and needs to know in how many groups'); if (w.each !== undefined || w.over !== undefined) out.push('has things, and also each or over. With things, those are worked out'); }
    else { if (w.each === undefined) out.push('needs each, such as "with": { "groups": 3, "each": 4 }, or things to share out, such as { "groups": 3, "things": 13 }'); if (w.shared !== undefined) out.push('has shared, which goes with things: { "groups": 3, "things": 13, "shared": 5 }'); }
    if (w.taken !== undefined && w.shared !== undefined) out.push('has taken and shared, and it can\'t have both');
    if (w.bands !== undefined && formOf(w) !== 'rows') out.push('has bands, which are for "as": "rows"');
    if (w.write === 'added' && sharing(w)) out.push('writes what is added, and has things to share out. That is for groups with each');
    return out;
  },
  values(w) {
    const one = (name: string, called: string, is: Num, from: number, to: number, more: Partial<Value> = {}): Value => ({ name, called, is, from, to, whole: 'builds', ...more });
    return [one('groups', 'number of groups', w.groups ?? 1, 1, GROUPS), ...(sharing(w) ? [one('things', 'number of things', w.things!, 0, THINGS), ...(w.shared === undefined ? [] : [one('shared', 'number shared out', w.shared, 0, Infinity, { whole: 'moves' })])] : [one('each', 'number in each group', w.each!, 0, EACH), one('over', 'number left over', w.over ?? 0, 0, EACH)]), ...(w.taken === undefined ? [] : [one('taken', 'number with colour', w.taken, 0, Infinity, { whole: 'moves' })])];
  },
  odd(now, w) {
    const all = sharing(w) ? now.things : now.groups * now.each + now.over;
    if (all > THINGS) return `has ${all} things, and more than ${THINGS} can't be counted`;
    if (sharing(w) && Math.floor(all / now.groups) > EACH) return `puts ${Math.floor(all / now.groups)} things in each group, and ${EACH} are the most`;
    if (now.shared > all) return `has shared out ${now.shared} things of ${all}. If a slider goes too far, "min(shared, things)" stops it`;
    if (now.taken > all) return `gives colour to ${now.taken} things of ${all}. If a slider goes too far, "min(taken, …)" stops it`;
    return undefined;
  },
  draw(w, tools) {
    const form = formOf(w), t = WORDS[tools.lang], { tall } = tools, G = tools.of('groups'), T = sharing(w) ? tools.of('things') : 0, E = sharing(w) ? term(`floor(${T} / ${G})`) : tools.of('each'), O = sharing(w) ? term(`${T} - ${G} * ${E}`) : tools.of('over');
    const mostG = tools.most('groups'), mostT = sharing(w) ? tools.most('things') : 0, mostE = sharing(w) ? Math.min(EACH, Math.floor(mostT / tools.least('groups'))) : tools.most('each'), rows = form === 'rows';
    // The things that are not in a group are together, beside the groups if the page is wide and under them if it is tall.
    const mostP = !sharing(w) ? tools.most('over') : w.shared !== undefined ? mostT : typeof O === 'number' ? O : Math.min(mostT, mostG - 1);
    let reach = .5; for (let n = 1; n <= mostE; n++) for (const [x, y] of spots(n)) reach = Math.max(reach, form === 'plates' ? Math.hypot(x, y) + .62 : Math.max(Math.abs(x), Math.abs(y)) + .5);
    const room = 2 * reach, gap = form === 'loose' ? .9 : GAP, cols = rows ? 1 : columns(mostG, [room, room], gap, tools.room).cols, down = Math.ceil(mostG / cols), W = rows ? Math.max(1, mostE) : cols * room + (cols - 1) * gap, H = rows ? mostG : down * room + (down - 1) * gap;
    const across = !mostP ? 0 : tall ? Math.max(1, Math.min(mostP, Math.floor(Math.max(W, 6)))) : Math.ceil(mostP / Math.max(1, Math.floor(Math.max(H, mostP > 8 ? 3 : 1)))), deep = across ? Math.ceil(mostP / across) : 0;
    // A slider in rows takes hold beside the first column and over the last thing of the first row, so there is room for that.
    const held = rows && [G, E].some(n => typeof n === 'string') ? .7 : 0, wide = held + (tall ? Math.max(W, across) : W + (across ? .8 + across : 0)), top = tall ? H + (across ? .8 + deep : 0) : Math.max(H, deep), unit = unitOf([wide, top + held], tools.room), added = w.write === 'added', long = mostG * (String(tools.most('each')).length + 1.9) + 4, Z = added ? Math.max(.5, Math.min(46, .95 * tools.room.w / (.56 * long)) / unit) : .5, L = letters(Z, unit), adds = w.write === 'added' ? 1.35 * L : 0, low = w.write ? 1.7 * L + adds : 0, high = low + top + held;
    const left = held + (tall ? (wide - held - W) / 2 : 0), roof = high - held - (tall ? 0 : (top - H) / 2);
    const steady = tools.least('groups') === mostG, last = mostG - (down - 1) * cols;
    /** Places are for the most groups there can be, so nothing moves when a slider brings one more. Where their number stays, the last row goes in the middle. */
    const middle = (g: number): [number, number] => rows ? [left + .5, roof - g - .5] : [left + reach + (g % cols + (steady && g >= mostG - last ? (cols - last) / 2 : 0)) * (room + gap), roof - reach - Math.floor(g / cols) * (room + gap)];
    const pileX = tall ? held + (wide - held - across) / 2 + .5 : held + W + .8 + .5, pileY = tall ? roof - H - .8 - .5 : high - held - (top - deep) / 2 - .5, pile = (i: number): [number, number] => [pileX + i % across, pileY - Math.floor(i / across)];
    // Where something goes depends on numbers that can change, so the places are lists that a sum looks up. Without that they are numbers.
    const list = (name: string, takes: string[], at: string, all: number[]) => tools.define(name, takes, `pick(${at}, ${all.length ? all.map(n => Math.round(n * 1e4) / 1e4).join(', ') : 0})`);
    const centres = Array.from({ length: mostG }, (_, g) => middle(g)), gx = list('gx', ['g'], 'round(g) + 1', centres.map(c => c[0])), gy = list('gy', ['g'], 'round(g) + 1', centres.map(c => c[1]));
    const inner = Array.from({ length: mostE }, (_, n) => spots(n + 1)).flat(), slot = 'round(n * (n - 1) / 2 + j) + 1', sx = rows ? '' : list('sx', ['n', 'j'], slot, inner.map(c => c[0])), sy = rows ? '' : list('sy', ['n', 'j'], slot, inner.map(c => c[1]));
    const place = (g: Num, j: Num): [Num, Num] => {
      if (typeof g === 'number' && typeof j === 'number' && (rows || typeof E === 'number')) { const c = middle(g), s = rows ? [j, 0] : spots(E as number)[j] ?? [0, 0]; return [sum(c[0] + s[0]) as number, sum(c[1] + s[1]) as number]; }
      return rows ? [sum(`${left + .5} + ${j}`), sum(`${roof - .5} - ${g}`)] : [`${gx}(${g}) + ${sx}(${E}, ${j})`, `${gy}(${g}) + ${sy}(${E}, ${j})`];
    };
    const items: Piece[] = [], quiet = (id: string, more: object): Piece => ({ id, role: tools.role, mute: true, ...more }) as Piece;
    if (form === 'plates') centres.forEach(([x, y], g) => items.push(quiet(`plate${g + 1}`, { kind: 'path', thin: true, when: sum(`${G} - ${g}`), at: [`${x} + ${reach} * cos(t)`, `${y} + ${reach} * sin(t)`], to: '2 * pi' })));
    // Behind the things, with a little of the page between one and the next.
    if (rows && w.bands) {
      const band = (id: string, when: Num, [x0, x1]: [Num, Num], [y0, y1]: [Num, Num]) => items.push(quiet(id, { kind: 'area', role: tools.second, when, from: x0, to: x1, base: y0, y: y1 }));
      if (w.bands !== 'columns') for (let g = 0; g < mostG; g++) band(`row${g + 1}`, sum(`min(${G} - ${g}, ${E})`), [left, sum(`${left} + ${E}`)], [roof - g - .96, roof - g - .04]);
      if (w.bands !== 'rows') for (let j = 0; j < mostE; j++) band(`column${j + 1}`, sum(`${E} - ${j}`), [left + j + .04, left + j + .96], [sum(`${roof} - ${G}`), roof]);
    }
    let count = 0;
    const thing = (id: string, at: [Num, Num], when: Num, first: Num): Piece => {
      const k = count++, [x, y] = form === 'loose' ? at.map((n, d) => sum(typeof n === 'number' ? n + nudge(k, d) : `${n} + ${nudge(k, d)}`)) : at, paint = w.taken === undefined ? {} : { paint: sum(`${tools.of('taken')} - ${first}`) }, base = { id, name: put(t.thing, k + 1), about: t.about, when: sum(when), at: [x, y] as [Num, Num], ...paint };
      return w.of ? { ...base, kind: 'part', part: w.of, size: PICTURE } : { ...base, kind: 'dot', role: tools.role, size: COUNTER };
    };
    if (sharing(w)) {
      const S = w.shared === undefined ? undefined : tools.of('shared');
      for (let i = 0; i < mostT; i++) {
        // One for each group, and round again. Those that don't make a whole round stay together.
        const j = term(`floor(${i} / ${G})`), g = term(`${i} - ${G} * ${j}`), fair = `min(1, max(0, ${G} * ${E} - ${i}))`, to = place(g, j), k = S === undefined ? sum(fair) : sum(`min(1, max(0, ${S} - ${i})) * ${fair}`);
        // Without sharing, what is left over is in the first places of the pile.
        const from = !across ? undefined : S === undefined ? undefined : pile(i), late = term(`max(0, ${i} - ${G} * ${E})`), px = from ? from[0] : `${pileX} + ${late} - ${across || 1} * floor(${late} / ${across || 1})`, py = from ? from[1] : `${pileY} - floor(${late} / ${across || 1})`;
        const at = k === 1 ? to : k === 0 ? [sum(px), sum(py)] as [Num, Num] : [sum(`(${px}) + (${to[0]} - (${px})) * ${k}`), sum(`(${py}) + (${to[1]} - (${py})) * ${k}`)] as [Num, Num];
        items.push(thing(`thing${i + 1}`, at, `${T} - ${i}`, i));
      }
    } else {
      for (let g = 0; g < mostG; g++) for (let j = 0; j < mostE; j++) items.push(thing(`group${g + 1}.thing${j + 1}`, place(g, j), `min(${G} - ${g}, ${E} - ${j})`, `(${g} * ${E} + ${j})`));
      for (let i = 0; i < mostP; i++) items.push(thing(`left${i + 1}`, pile(i), `${O} - ${i}`, `(${G} * ${E} + ${i})`));
    }
    const handle = (id: string, x: Num, y: Num): Piece => quiet(`${id}.handle`, { kind: 'line', when: 0, from: [x, y], to: [x, y] });
    if (typeof G === 'string') items.push(rows ? handle('groups', left - .35, sum(`${roof + .5} - ${G}`)) : handle('groups', `${gx}(${G} - 1)`, `${gy}(${G} - 1) + ${reach}`));
    if (rows && typeof E === 'string' && !sharing(w)) items.push(handle('each', sum(`${left - .5} + ${E}`), roof + .35));
    if (w.taken !== undefined && !sharing(w) && typeof tools.of('taken') === 'string') { const last = term(`max(0, ceil(${tools.of('taken')}) - 1)`), row = term(`floor(${last} / max(1, ${E}))`), at = place(row, term(`${last} - ${row} * max(1, ${E})`)), none = `min(1, ${tools.of('taken')})`; items.push(handle('taken', sum(`${at[0]} - .6 * (1 - ${none})`), at[1])); }
    if (w.write) {
      const n = (value: Num): Maths => ({ value }), product: Maths = [n(G), ' × ', n(E)], rest: Maths = [product, ' + ', n(O)], all = sharing(w) ? T : sum(`${G} * ${E} + ${O}`), whole = (m: Maths): Maths => sharing(w) ? [n(all), ' = ', m] : [m, ' = ', n(all)],  long = [String(sharing(w) ? mostT : mostG * mostE + tools.most('over')), String(mostG), String(mostE), ...(mostP ? [String(mostP)] : [])].join('').length * .6 * L + (mostP ? 2.9 : 2) * L;
      // It goes under what is there now: its middle, and its bottom. What is left over counts while there is any, and what is still being shared out always.
      const row = rows ? G : `ceil(${G} / ${cols})`, foot = `${roof} - ${rows ? row : `(${row} * ${room + gap} - ${gap})`}`, right = rows ? `max(1, ${E})` : steady ? W : `min(${G}, ${cols}) * ${room + gap} - ${gap}`, pileRight = pileX + .5, inside = (x: string) => sum(`min(${wide} - ${Math.min(long, wide) / 2}, max(${Math.min(long, wide) / 2}, ${x}))`);
      const under = (over: boolean, less = adds): [Num, Num] => {
        const n = w.shared !== undefined ? mostP : O, some = over || w.shared !== undefined, deepNow = `(floor((max(1, ${n}) - 1) / ${across || 1}) + 1)`, groupsX = `${left} + (${right}) / 2`, y = (bottom: string) => sum(`${bottom} - ${1.05 * L + less}`);
        if (!some || !across) return [inside(groupsX), y(foot)];
        const low = `${pileY + .5} - ${deepNow}`; return tall ? [inside(groupsX), y(low)] : [inside(`(${left} + ${pileRight} - 1 + min(${n}, ${across})) / 2`), y(`min(${foot}, ${low})`)];
      };
      // Over plates that are still empty it would say what nobody can see yet.
      const done = w.shared === undefined || w.write === 'always' ? undefined : `(1 - min(1, 1000 * max(0, ${G} * ${E} - ${tools.of('shared')})))`, once = (x: Num): Num => done === undefined ? x : sum(`min(${x}, ${done})`);
      items.push(quiet('value.sum', { kind: 'equation', at: under(false), size: Z, when: once(sum(`1 - ${O}`)), is: whole(product) }), quiet('value.rest', { kind: 'equation', at: under(true), size: Z, when: once(O), is: whole(rest) }));
      // A sum has as many terms as there are groups, so there is one written for each number of them.
      if (w.write === 'added') for (let g = Math.max(2, tools.least('groups')); g <= mostG; g++) for (const over of mostP ? [false, true] : [false]) items.push(quiet(`added.${over ? 'rest' : 'sum'}${g}`, { kind: 'equation', at: under(over, 0), size: Z, when: sum(`min(1 - abs(${G} - ${g}), ${over ? O : `1 - ${O}`})`), is: [...Array.from({ length: g }, (_, i): Maths => [i ? ' + ' : '', n(E)]), ...(over ? [' + ', n(O)] : []), ' = ', n(all)] }));
    }
    return { size: [wide, high], items };
  },
  says(now, w, { lang, value, hushed, there, called }) {
    // Without its plates, a group is only a group.
    const t = WORDS[lang], form = formOf(w) === 'plates' && !there('plate') ? 'loose' : formOf(w), names = t[form], share = sharing(w), n = Math.round(now.groups), has = (...ids: string[]) => !ids.some(id => hushed.has(id)), out: string[] = [];
    const all = Math.round(share ? now.things : now.groups * now.each + now.over), each = Math.round(share ? Math.floor(all / n) : now.each), over = all - n * each, single = (w.groups === undefined || w.groups === 1) && !share && formOf(w) !== 'plates';
    if (single) { if (has('each')) out.push(put(t.one, each)); } else if (has('groups')) out.push(put(names[0], n));
    if (w.of) out.push(put(t.is, called(w.of)));
    const done = share && w.shared !== undefined ? Math.min(Math.round(now.shared), n * each) : n * each;
    if (share && w.shared !== undefined && done < n * each) { if (has('shared', 'things', 'groups')) out.push(put(t.share, done, all - done), ...(done ? [put(t.shares[['plates', 'rows', 'loose'].indexOf(form)], Array.from({ length: n }, (_, g) => Math.floor(done / n) + +(g < done % n)).join(', '))] : [])); }
    else { if (!single && has(...(share ? ['things', 'groups', 'shared'] : ['each']))) out.push(put(names[1], each)); if (over && has(...(share ? ['things', 'groups', 'shared'] : ['over']))) out.push(put(t.left, over)); }
    if (w.taken !== undefined && has('taken')) out.push(put(t.taken, Math.round(now.taken)));
    const known = has('groups', 'each', 'over', 'things'), sentence = `${n} × ${each}${over ? ` + ${over}` : ''}`;
    if (there('added') && known && n > 1) out.push(put(t.wrote, `${[...Array(n).fill(each), ...(over ? [over] : [])].join(' + ')} = ${all}`));
    if (there('value') && known && (w.write === 'always' || done >= n * each)) out.push(put(t.wrote, share ? `${all} = ${sentence}` : `${sentence} = ${all}`)); else if (value && known && !single) out.push(put(t.all, all));
    if (value && known && w.taken !== undefined && has('taken')) out.push(`${Math.round(now.taken)}/${all}.`);
    return out.join(' ');
  },
};
