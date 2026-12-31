import type { Num } from 'nabu/engine/maths.ts';
import type { Lang } from 'nabu/engine/words.ts';
import { type Figure, type FigureBase, type Piece } from 'nabu/engine/figures/figure.ts';
import { LAND, type Part } from './earth.ts';
import { pen, put, q, range } from './pen.ts';

type Place = [lon: number, lat: number];
export interface GlobeValues {
  /** How many degrees it has turned, towards the east. At 0 the meridian of Greenwich faces the viewer, and at 90 America does. Give it a slider with "drag": "round", so that a viewer turns it. */ turn?: Num;
  /** From how far north it is seen, in degrees: 0 is from over the equator, and 90 from over the North Pole. Left out, 20. */ tilt?: Num;
  /** The land, in a few straight pieces: to tell one continent from another, and not to measure a coast. true is all of it, and a list only some, such as ["africa", "greenland"]. Left out, all of it. false is a globe without land. */ land?: boolean | Part[];
  /** Lines of latitude and longitude, 30 degrees apart. Left out, only the equator. */ lines?: boolean;
  /** Round patches, to compare sizes: those that are as wide have the same area wherever they are. wide is how many degrees each reaches from its middle, and 10 of those are 1,100 km. */ patches?: { at: Place; wide: number }[];
  /** Points with a short name, such as a city. */ places?: { at: Place; name: string }[];
  /** Ways from one place to another: the shortest one over the globe, or with "level": true one that keeps the same latitude all the way, for two places at the same latitude. They are the pieces way1, way2. */ ways?: { from: Place; to: Place; level?: boolean }[];
  /** Writes how long each way is, below the globe. The pieces are length1, length2. */ write?: boolean;
}
export interface GlobeItem extends FigureBase { /** A round Earth that can be turned, with land, places, ways and patches on it. */ figure: 'globe'; with: GlobeValues }

type Said = { globe: string; land: string; some: string; bare: string; front: string; parts: Record<Part, string>; patches: string; places: string; way: string; level: string; is: string; names: { globe: string; land: string; patch: string; place: string; way: string }; about: string };
const WORDS: Record<Lang, Said> = {
  en: { globe: 'A globe of the Earth.', land: 'It has all the continents, roughly drawn.', some: 'On it, roughly drawn: {n}.', bare: 'It has no land on it.', front: 'In front now, more or less: {n}.', parts: { africa: 'Africa', antarctica: 'Antarctica', asia: 'Asia', australia: 'Australia', europe: 'Europe', greenland: 'Greenland', northamerica: 'North America', southamerica: 'South America', islands: 'islands' }, patches: 'Round patches: {n}.', places: 'Places on it: {n}.', way: 'The shortest way from {a} to {b}{n}.', level: 'A way from {a} to {b} that stays at the same latitude{n}.', is: ', {n} km', names: { globe: 'Globe', land: 'Land', patch: 'Patch {n}', place: 'Place', way: 'Way {n}' }, about: 'Turn the globe to see the other side.' },
  es: { globe: 'Un globo terráqueo.', land: 'Tiene todos los continentes, dibujados a grandes rasgos.', some: 'Lleva, a grandes rasgos: {n}.', bare: 'No lleva tierras.', front: 'Ahora de frente, más o menos: {n}.', parts: { africa: 'África', antarctica: 'la Antártida', asia: 'Asia', australia: 'Australia', europe: 'Europa', greenland: 'Groenlandia', northamerica: 'América del Norte', southamerica: 'América del Sur', islands: 'islas' }, patches: 'Manchas redondas: {n}.', places: 'Lugares que lleva: {n}.', way: 'El camino más corto de {a} a {b}{n}.', level: 'Un camino de {a} a {b} que no cambia de latitud{n}.', is: ', {n} km', names: { globe: 'Globo', land: 'Tierra', patch: 'Mancha {n}', place: 'Lugar', way: 'Camino {n}' }, about: 'Gira el globo para ver el otro lado.' },
  fr: { globe: 'Un globe terrestre.', land: 'Il porte tous les continents, dessinés à grands traits.', some: 'Il porte, à grands traits : {n}.', bare: 'Il ne porte pas de terres.', front: 'De face maintenant, à peu près : {n}.', parts: { africa: 'l’Afrique', antarctica: 'l’Antarctique', asia: 'l’Asie', australia: 'l’Australie', europe: 'l’Europe', greenland: 'le Groenland', northamerica: 'l’Amérique du Nord', southamerica: 'l’Amérique du Sud', islands: 'des îles' }, patches: 'Taches rondes : {n}.', places: 'Lieux indiqués : {n}.', way: 'Le chemin le plus court de {a} à {b}{n}.', level: 'Un chemin de {a} à {b} qui garde la même latitude{n}.', is: ', {n} km', names: { globe: 'Globe', land: 'Terre', patch: 'Tache {n}', place: 'Lieu', way: 'Chemin {n}' }, about: 'Tourne le globe pour voir l’autre côté.' },
  it: { globe: 'Un mappamondo.', land: 'Ha tutti i continenti, disegnati a grandi linee.', some: 'Porta, a grandi linee: {n}.', bare: 'Non ha terre.', front: 'Ora di fronte, più o meno: {n}.', parts: { africa: 'Africa', antarctica: 'Antartide', asia: 'Asia', australia: 'Australia', europe: 'Europa', greenland: 'Groenlandia', northamerica: 'America del Nord', southamerica: 'America del Sud', islands: 'isole' }, patches: 'Macchie rotonde: {n}.', places: 'Luoghi indicati: {n}.', way: 'La via più breve da {a} a {b}{n}.', level: 'Una via da {a} a {b} che resta alla stessa latitudine{n}.', is: ', {n} km', names: { globe: 'Mappamondo', land: 'Terra', patch: 'Macchia {n}', place: 'Luogo', way: 'Via {n}' }, about: 'Gira il mappamondo per vedere l’altro lato.' },
  de: { globe: 'Ein Globus der Erde.', land: 'Er zeigt alle Kontinente, grob gezeichnet.', some: 'Er zeigt, grob gezeichnet: {n}.', bare: 'Er zeigt kein Land.', front: 'Jetzt ungefähr vorne: {n}.', parts: { africa: 'Afrika', antarctica: 'Antarktis', asia: 'Asien', australia: 'Australien', europe: 'Europa', greenland: 'Grönland', northamerica: 'Nordamerika', southamerica: 'Südamerika', islands: 'Inseln' }, patches: 'Runde Flecken: {n}.', places: 'Orte darauf: {n}.', way: 'Der kürzeste Weg von {a} nach {b}{n}.', level: 'Ein Weg von {a} nach {b}, der auf derselben Breite bleibt{n}.', is: ', {n} km', names: { globe: 'Globus', land: 'Land', patch: 'Fleck {n}', place: 'Ort', way: 'Weg {n}' }, about: 'Drehe den Globus, um die andere Seite zu sehen.' },
  pt: { globe: 'Um globo terrestre.', land: 'Tem todos os continentes, desenhados em traços largos.', some: 'Tem, em traços largos: {n}.', bare: 'Não tem terras.', front: 'Agora de frente, mais ou menos: {n}.', parts: { africa: 'África', antarctica: 'Antártida', asia: 'Ásia', australia: 'Austrália', europe: 'Europa', greenland: 'Gronelândia', northamerica: 'América do Norte', southamerica: 'América do Sul', islands: 'ilhas' }, patches: 'Manchas redondas: {n}.', places: 'Lugares marcados: {n}.', way: 'O caminho mais curto de {a} a {b}{n}.', level: 'Um caminho de {a} a {b} que fica na mesma latitude{n}.', is: ', {n} km', names: { globe: 'Globo', land: 'Terra', patch: 'Mancha {n}', place: 'Lugar', way: 'Caminho {n}' }, about: 'Roda o globo para veres o outro lado.' },
};
const RAD = Math.PI / 180, RADIUS = 6371;
const apart = ([a, b]: Place, [c, d]: Place) => Math.acos(Math.max(-1, Math.min(1, Math.sin(b * RAD) * Math.sin(d * RAD) + Math.cos(b * RAD) * Math.cos(d * RAD) * Math.cos((c - a) * RAD))));
type Way = NonNullable<GlobeValues['ways']>[number];
/** The turn from one longitude to the next, the shorter way round. */
const across = (a: number, b: number) => ((b - a + 540) % 360 + 360) % 360 - 180;
/** The first way is light and whole, and the second dark and in pieces, so that nobody needs their colours. */
const LOOK = [{ tone: 'light' as const }, { tone: 'dark' as const, dashed: true }];
/** How many kilometres a way is. */
export const lengthOf = (w: Way): number => RADIUS * (w.level ? Math.abs(across(w.from[0], w.to[0])) * RAD * Math.cos(w.from[1] * RAD) : apart(w.from, w.to));
/** A length for reading, to the nearest hundred. */
const written = (km: number, lang: string) => { const n = String(Math.round(km / 100) * 100); return n.length < 5 && lang !== 'en' ? n : n.replace(/(\d)(?=(\d{3})+$)/g, `$1${lang === 'en' ? ',' : ' '}`); };
const partsOf = (w: GlobeValues): Part[] => w.land === false ? [] : Array.isArray(w.land) ? w.land : Object.keys(LAND) as Part[];
const MIDDLES: [Part, Place][] = [['africa', [18, 5]], ['antarctica', [0, -90]], ['asia', [95, 45]], ['australia', [134, -25]], ['europe', [20, 50]], ['greenland', [-41, 74]], ['northamerica', [-100, 46]], ['southamerica', [-59, -13]]];

export const globe: Figure<GlobeValues> = {
  wrong(w) {
    const out: string[] = [], there = (p: Place, what: string) => { if (!Array.isArray(p) || p.length !== 2 || !(Math.abs(p[0]) <= 180 && Math.abs(p[1]) <= 90)) out.push(`has ${what} that is not on the Earth: write [longitude, latitude], from −180 to 180 and from −90 to 90`); };
    for (const n of Array.isArray(w.land) ? w.land : []) if (!Object.hasOwn(LAND, n)) out.push(`has land called ${n}. There is ${Object.keys(LAND).join(', ')}`);
    for (const p of w.patches ?? []) { there(p.at, 'a patch'); if (!(p.wide >= 1 && p.wide <= 60)) out.push('has a patch that reaches less than 1 degree or more than 60'); }
    for (const p of w.places ?? []) there(p.at, 'a place');
    for (const y of w.ways ?? []) { there(y.from, 'a way'); there(y.to, 'a way'); if (y.level && Math.abs(y.from[1] - y.to[1]) > .01) out.push('has a level way between two latitudes'); if (y.from && y.to && apart(y.from, y.to) > 179 * RAD) out.push('has a way between two opposite places, and every way there is as short'); }
    if (w.write && !w.ways?.length) out.push('writes how long its ways are, and has no ways'); return out;
  },
  values: w => [{ name: 'turn', called: 'turn', is: w.turn ?? 0, from: -720, to: 720 }, { name: 'tilt', called: 'tilt', is: w.tilt ?? 20, from: -90, to: 90 }],
  odd: () => undefined,
  draw(w, tools) {
    const { of, sea: cool, land, warm, second, role, room, lang } = tools, t = WORDS[lang], ways = w.ways ?? [], lines = w.write ? ways.length : 0, loud = [role, second, warm].find(r => r !== cool && r !== land) ?? role, p = pen(tools), items: Piece[] = [];
    // The globe is 2 across. What is written goes below it, or beside it if there is room, in letters that can be read.
    const beside = lines > 0 && room.w > room.h * 1.3 + 340, px = room.h > 0 ? 2.1 / Math.max(80, Math.min(room.w, room.h - (beside ? 0 : lines * 46))) : .01, letter = 34 * px, foot = lines && !beside ? lines * letter * 1.35 + letter * .5 : 0, size: [number, number] = beside ? [2.1 + 10 * letter, 2.1] : [Math.max(2.1, lines ? 9.5 * letter : 0), 2.1 + foot], middle: [number, number] = [beside ? 1.05 : size[0] / 2, foot + 1.05], list = beside ? [2.1 + 5.4 * letter, 1.05 + lines * letter * .8] : [middle[0], foot], name = (text: string, n = 0) => ({ name: put(text, { n }), about: t.about });
    items.push({ id: 'room', kind: 'space', at: [middle[0] - 1.55, middle[1] - 1.55], size: [3.1, 3.1], x: [-1, 1], y: [-1, 1], z: [-1, 1], turn: 0, tilt: of('tilt'), lens: 0, open: true, when: 0, mute: true });
    // Longitude 0 looks at the viewer when it has not turned.
    items.push({ id: 'earth', kind: 'ball', in: 'room', role: cool, at: [0, 0, 0], size: 1, spin: q`${of('turn')} - 90`, ...name(t.names.globe) } as Piece);
    const mark = (id: string, more: object): Piece => ({ id, kind: 'mark', in: 'earth', mute: !('name' in more), ...more }) as Piece, level = (y: number): Place[] => range(5).map(k => [(k - 1) * 90 - 180, y]);
    for (const part of partsOf(w)) LAND[part].forEach((shape, k) => items.push(mark(`land.${part}${k + 1}`, { role: land, shape, ...name(t.names.land) })));
    items.push(mark('lines.equator', { role: cool, way: level(0), level: true, thin: true }));
    if (w.lines) { for (const y of [-60, -30, 30, 60]) items.push(mark(`lines.level${y + 90}`, { role: cool, way: level(y), level: true, thin: true })); for (const k of range(12)) items.push(mark(`lines.up${k}`, { role: cool, way: [[k * 30 - 180, -90], [k * 30 - 180, 0], [k * 30 - 180, 90]], level: true, thin: true })); }
    (w.patches ?? []).forEach((a, k) => items.push(mark(`patch${k + 1}`, { role: loud, round: [...a.at, a.wide], ...name(t.names.patch, k + 1) })));
    const colours = [loud, [warm, second].find(r => r !== loud && r !== land && r !== cool) ?? second];
    ways.forEach((y, k) => { const to: Place = [y.from[0] + across(y.from[0], y.to[0]), y.to[1]]; items.push(mark(`way${k + 1}`, { role: colours[k % 2], ...LOOK[k % 2], way: [y.from, y.level ? to : y.to], ...(y.level ? { level: true } : {}), ...name(t.names.way, k + 1) })); });
    (w.places ?? []).forEach((a, k) => items.push(mark(`place${k + 1}`, { role: tools.role, at: a.at, big: true, label: [a.name], name: a.name, about: t.about })));
    if (w.write) ways.forEach((y, k) => { const at = list[1] - letter * (1.1 + (beside ? 1.8 : 1.35) * k); items.push(p.ray(`length${k + 1}.line`, [list[0] - 4.6 * letter, at], [list[0] - 2.2 * letter, at], colours[k % 2], LOOK[k % 2]), p.words(`length${k + 1}.km`, [list[0] + 1 * letter, at], letter, `${written(lengthOf(y), lang)} km`)); });
    return { size, items };
  },
  says(now, w, { lang, hushed, there }) {
    const t = WORDS[lang], parts = partsOf(w), out = [t.globe, !parts.length ? t.bare : Array.isArray(w.land) ? put(t.some, { n: parts.map(k => t.parts[k]).join(', ') }) : t.land];
    if (!hushed.has('turn') && parts.length) { const near = MIDDLES.filter(([k, m]) => parts.includes(k) && apart([-((now.turn % 360 + 540) % 360 - 180), now.tilt], m) < 50 * RAD).map(([k]) => t.parts[k]); if (near.length) out.push(put(t.front, { n: near.join(', ') })); }
    if (w.patches?.length && there('patch')) out.push(put(t.patches, { n: w.patches.length })); if (w.places?.length && there('place')) out.push(put(t.places, { n: w.places.map(p => p.name).join(', ') }));
    const called = (p: Place) => w.places?.find(x => x.at[0] === p[0] && x.at[1] === p[1])?.name ?? `(${p.join(', ')})`;
    w.ways?.forEach((y, k) => { if (there(`way${k + 1}`)) out.push(put(y.level ? t.level : t.way, { a: called(y.from), b: called(y.to), n: w.write && there(`length${k + 1}`) ? put(t.is, { n: written(lengthOf(y), lang) }) : '' })); });
    return out.join(' ');
  },
};
