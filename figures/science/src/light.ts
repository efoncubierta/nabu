import { type Figure, type FigureBase, type Piece, type Tools, type Value } from 'nabu/engine/figures/figure.ts';
import type { Num } from 'nabu/engine/maths.ts';
import { type Spot, call, pen, put, q, quiet, range, said } from './pen.ts';

/** Places along a table, all in the same unit. The lamp comes first, then the object, then the screen. */
export interface Shadow {
  /** Where the lamp is. Left out, 0. */ lamp?: Num; /** Where the object is. */ object: Num; /** Where the screen is. */ screen: Num; /** How high the object is. */ height: Num;
}
/** A ray that falls on a flat mirror. */
export interface Mirror { /** How far the ray is from standing upright on the mirror, in degrees: from 0 to 80. */ angle: Num }
export interface LightValues {
  /** A lamp, an object and its shadow on a screen. */ shadow?: Shadow;
  /** A ray and a mirror, in place of shadow. */ mirror?: Mirror;
  /** Writes the distances and heights, or the two angles. */ write?: boolean;
  /** What the distances and heights are in. Left out, cm. */ unit?: 'cm' | 'm';
  /** 1 keeps the shadow, or the ray that leaves the mirror, to itself: there is a question mark in its place. A step sets it to 0 to show it. */ ask?: Num;
}
export interface LightItem extends FigureBase { /** Light that goes straight on: a shadow, or a ray on a mirror. */ figure: 'light'; with: LightValues }

const WORDS = {
  en: { scene: 'A lamp, an object and a screen in a row.', object: 'From the lamp to the object: {n}.', screen: 'From the lamp to the screen: {n}.', height: 'Height of the object: {n}.', shadow: 'The light goes past the edges of the object, and there is a shadow on the screen.', high: 'Height of the shadow: {n}.', times: 'The shadow is {n} times as high as the object, as the screen is {n} times as far from the lamp.', mirror: 'A ray goes from a lamp to a flat mirror.', angle: 'Angle between the ray and the upright line: {n}.', back: 'It leaves on the other side of the upright line.', same: 'It leaves at the same angle: {n}.', names: { lamp: 'Lamp', object: 'Object', screen: 'Screen', shadow: 'Shadow', mirror: 'Mirror', in: 'Ray that arrives', out: 'Ray that leaves' }, about: { lamp: 'It gives light to all sides.', object: 'No light goes through it.', screen: 'The light of the lamp falls on it.', shadow: 'Here the light of the lamp doesn’t arrive.', mirror: 'Flat and smooth.', in: 'It goes from the lamp to the mirror.', out: 'It goes away from the mirror.' } },
  es: { scene: 'Una lámpara, un objeto y una pantalla en fila.', object: 'De la lámpara al objeto: {n}.', screen: 'De la lámpara a la pantalla: {n}.', height: 'Altura del objeto: {n}.', shadow: 'La luz pasa junto a los bordes del objeto, y en la pantalla hay una sombra.', high: 'Altura de la sombra: {n}.', times: 'La sombra es {n} veces tan alta como el objeto, igual que la pantalla está {n} veces tan lejos de la lámpara.', mirror: 'Un rayo va de una lámpara a un espejo plano.', angle: 'Ángulo entre el rayo y la línea vertical: {n}.', back: 'Sale por el otro lado de la línea vertical.', same: 'Sale con el mismo ángulo: {n}.', names: { lamp: 'Lámpara', object: 'Objeto', screen: 'Pantalla', shadow: 'Sombra', mirror: 'Espejo', in: 'Rayo que llega', out: 'Rayo que sale' }, about: { lamp: 'Da luz hacia todos los lados.', object: 'La luz no lo atraviesa.', screen: 'Le llega la luz de la lámpara.', shadow: 'Aquí no llega la luz de la lámpara.', mirror: 'Plano y liso.', in: 'Va de la lámpara al espejo.', out: 'Se aleja del espejo.' } },
  fr: { scene: 'Une lampe, un objet et un écran alignés.', object: 'De la lampe à l’objet : {n}.', screen: 'De la lampe à l’écran : {n}.', height: 'Hauteur de l’objet : {n}.', shadow: 'La lumière passe au ras de l’objet, et il y a une ombre sur l’écran.', high: 'Hauteur de l’ombre : {n}.', times: 'L’ombre est {n} fois aussi haute que l’objet, comme l’écran est {n} fois aussi loin de la lampe.', mirror: 'Un rayon va d’une lampe à un miroir plat.', angle: 'Angle entre le rayon et la ligne verticale : {n}.', back: 'Il repart de l’autre côté de la ligne verticale.', same: 'Il repart avec le même angle : {n}.', names: { lamp: 'Lampe', object: 'Objet', screen: 'Écran', shadow: 'Ombre', mirror: 'Miroir', in: 'Rayon qui arrive', out: 'Rayon qui repart' }, about: { lamp: 'Elle éclaire de tous les côtés.', object: 'La lumière ne le traverse pas.', screen: 'La lumière de la lampe y arrive.', shadow: 'Ici, la lumière de la lampe n’arrive pas.', mirror: 'Plat et lisse.', in: 'Il va de la lampe au miroir.', out: 'Il s’éloigne du miroir.' } },
  it: { scene: 'Una lampada, un oggetto e uno schermo in fila.', object: 'Dalla lampada all’oggetto: {n}.', screen: 'Dalla lampada allo schermo: {n}.', height: 'Altezza dell’oggetto: {n}.', shadow: 'La luce passa accanto ai bordi dell’oggetto, e sullo schermo c’è un’ombra.', high: 'Altezza dell’ombra: {n}.', times: 'L’ombra è alta {n} volte l’oggetto, come lo schermo è {n} volte più distante dalla lampada.', mirror: 'Un raggio va da una lampada a uno specchio piano.', angle: 'Angolo tra il raggio e la linea verticale: {n}.', back: 'Riparte dall’altro lato della linea verticale.', same: 'Riparte con lo stesso angolo: {n}.', names: { lamp: 'Lampada', object: 'Oggetto', screen: 'Schermo', shadow: 'Ombra', mirror: 'Specchio', in: 'Raggio che arriva', out: 'Raggio che riparte' }, about: { lamp: 'Fa luce da tutte le parti.', object: 'La luce non lo attraversa.', screen: 'Riceve la luce della lampada.', shadow: 'Qui la luce della lampada non arriva.', mirror: 'Piano e liscio.', in: 'Va dalla lampada allo specchio.', out: 'Si allontana dallo specchio.' } },
  de: { scene: 'Eine Lampe, ein Gegenstand und ein Schirm in einer Reihe.', object: 'Von der Lampe zum Gegenstand: {n}.', screen: 'Von der Lampe zum Schirm: {n}.', height: 'Höhe des Gegenstands: {n}.', shadow: 'Das Licht geht an den Rändern des Gegenstands vorbei, und auf dem Schirm ist ein Schatten.', high: 'Höhe des Schattens: {n}.', times: 'Der Schatten ist {n}-mal so hoch wie der Gegenstand, so wie der Schirm {n}-mal so weit von der Lampe weg ist.', mirror: 'Ein Strahl geht von einer Lampe zu einem flachen Spiegel.', angle: 'Winkel zwischen dem Strahl und der senkrechten Linie: {n}.', back: 'Er geht auf der anderen Seite der senkrechten Linie wieder weg.', same: 'Er geht im gleichen Winkel weg: {n}.', names: { lamp: 'Lampe', object: 'Gegenstand', screen: 'Schirm', shadow: 'Schatten', mirror: 'Spiegel', in: 'Strahl, der ankommt', out: 'Strahl, der weggeht' }, about: { lamp: 'Sie leuchtet nach allen Seiten.', object: 'Kein Licht geht hindurch.', screen: 'Das Licht der Lampe fällt darauf.', shadow: 'Hier kommt das Licht der Lampe nicht an.', mirror: 'Flach und glatt.', in: 'Er geht von der Lampe zum Spiegel.', out: 'Er geht vom Spiegel weg.' } },
  pt: { scene: 'Uma lâmpada, um objeto e um ecrã em fila.', object: 'Da lâmpada ao objeto: {n}.', screen: 'Da lâmpada ao ecrã: {n}.', height: 'Altura do objeto: {n}.', shadow: 'A luz passa junto às bordas do objeto, e no ecrã há uma sombra.', high: 'Altura da sombra: {n}.', times: 'A sombra é {n} vezes tão alta como o objeto, tal como o ecrã está {n} vezes tão longe da lâmpada.', mirror: 'Um raio vai de uma lâmpada a um espelho plano.', angle: 'Ângulo entre o raio e a linha vertical: {n}.', back: 'Sai pelo outro lado da linha vertical.', same: 'Sai com o mesmo ângulo: {n}.', names: { lamp: 'Lâmpada', object: 'Objeto', screen: 'Ecrã', shadow: 'Sombra', mirror: 'Espelho', in: 'Raio que chega', out: 'Raio que sai' }, about: { lamp: 'Dá luz para todos os lados.', object: 'A luz não o atravessa.', screen: 'Recebe a luz da lâmpada.', shadow: 'Aqui a luz da lâmpada não chega.', mirror: 'Plano e liso.', in: 'Vai da lâmpada ao espelho.', out: 'Afasta-se do espelho.' } },
};

/** The model: light goes straight, from one point. So the shadow is to the object as their distances from the lamp are to each other. */
export const shadowOf = (height: number, object: number, screen: number): number => height * screen / object;
/** How many digits a length has at the most. */
const fine = (w: LightValues) => w.unit === 'm' ? 2 : 1;
/** A shadow can be this much of the distance to the screen. Beyond that it would not fit in the picture. */
const FITS = .7;
/** How a flat thing that faces the lamp is seen from the side: what is deep goes this much across, and up. */
const ACROSS = .55, UP = .22;

const lampAt = (p: ReturnType<typeof pen>, at: Spot, colour: string, title: { name: string; about: string }): Piece[] => [{ id: 'lamp.light', kind: 'dot', role: colour, at, size: .084, ...title }, ...range(8).map(i => { const [a, b] = [Math.cos(i * Math.PI / 4 + .39), Math.sin(i * Math.PI / 4 + .39)]; return p.line(`lamp.ray${i}`, [q`${at[0]} + ${a * .06}`, q`${at[1]} + ${b * .06}`], [q`${at[0]} + ${a * .085}`, q`${at[1]} + ${b * .085}`]); })];

function drawShadow(w: LightValues, tools: Tools) {
  const { of, most, least, warm, glow, cool, tall, define } = tools, p = pen(tools), t = WORDS[tools.lang], unit = ` ${w.unit ?? 'cm'}`, digits = fine(w), items: Piece[] = [], ask = of('ask'), known = q`1 - ${ask}`;
  // One scale for all, across and up, so that the triangles are the true ones.
  const long = most('screen') - least('lamp'), k = (tall ? .95 : 1.4) / long, left = .12, X = (n: Num) => q`${left} + (${n} - ${least('lamp')}) * ${k}`;
  const [lamp, object, screen] = [X(of('lamp')), X(of('object')), X(of('screen'))], h = q`${of('height')} * ${k}`, grown = q`(${of('screen')} - ${of('lamp')}) / (${of('object')} - ${of('lamp')})`, H = `${define('shadow', ['a'], String(q`${h} * ${grown}`))}(0)`;
  const highest = Math.min(FITS * long, most('height') * long / Math.max(least('object') - most('lamp'), long * .01)) * k, S = Math.max(.2, highest / 2 * 1.12), wide = S * .72, foot = w.write ? .27 : .02, table = foot, Y = table + S + wide * UP + .03, size: [number, number] = [left + long * k + wide * ACROSS + (w.write ? .34 : .03), Y + S + wide * UP + .02];
  // A tree of card on a stick, 1 high, with its middle at 0. u is how far to the back.
  const top = define('top', ['u'], 'pick(1 + sign(max(0, abs(u) - .4)), .5 - 1.75 * abs(u), 0 - .2)'), low = define('low', ['u'], 'pick(1 + sign(max(0, abs(u) - .075)), 0 - .5, 0 - .2)');
  const flat = (id: string, x: Num, high: Num, more: object): Piece => { const u = q`(x - ${x}) / (${ACROSS} * ${high})`, y = q`${Y} + (x - ${x}) * ${UP / ACROSS}`; return { id, kind: 'area', role: tools.role, y: q`${y} + ${high} * ${call(top, u)}`, base: q`${y} + ${high} * ${call(low, u)}`, from: q`${x} - ${.4 * ACROSS} * ${high}`, to: q`${x} + ${.4 * ACROSS} * ${high}`, ...more } as Piece; };
  const corner = (x: Num, high: Num, u: number, v: number): Spot => [q`${x} + ${u * ACROSS} * ${high}`, q`${Y} + ${v + u * UP} * ${high}`];
  const edge = (id: string, x: Num, high: Num, when?: Num) => p.along(id, ([[0, .5], [.4, -.2], [.075, -.2], [.075, -.5], [-.075, -.5], [-.075, -.2], [-.4, -.2], [0, .5]] as const).map(([u, v]) => corner(x, high, u, v)), when === undefined ? {} : { when });
  // The table, and the screen on it. It has its colour twice, so that what is lit is far from what is not.
  const sheet = ([[-1, -1], [1, -1], [1, 1], [-1, 1], [-1, -1]] as const).map(([u, v]): Spot => [q`${screen} + ${u * wide * ACROSS}`, Y + v * S + u * wide * UP]);
  items.push(p.line('table', [0, table], [size[0] - (w.write ? .3 : 0), table]));
  items.push(...[true, false].map((mute): Piece => ({ id: mute ? 'screen.bright' : 'screen.lit', kind: 'area', role: warm, mute, name: t.names.screen, about: t.about.screen, y: q`${Y + S} + (x - ${screen}) * ${UP / ACROSS}`, base: q`${Y - S} + (x - ${screen}) * ${UP / ACROSS}`, from: q`${screen} - ${wide * ACROSS}`, to: q`${screen} + ${wide * ACROSS}` })), ...p.along('screen.edge', sheet), p.line('screen.foot', sheet[0], [sheet[0][0], table]), p.line('screen.foot2', [sheet[1][0], q`${sheet[1][1]}`], [sheet[1][0], table + .02]));
  // Its shadow, and the stick's.
  items.push(flat('shadow.dark', screen, H, { dark: true, name: t.names.shadow, about: t.about.shadow, when: known }));
  items.push(...edge('shadow.edge', screen, H, known), p.words('shadow.ask', [screen, Y], .16, '?', { when: ask }));
  // Rays that just pass above and below it.
  for (const [i, v] of [.5, -.5].entries()) items.push(p.ray(`ray${i + 1}.in`, [q`${lamp} + ${.045}`, q`${Y} + ${v} * ${h} * .045 / (${object} - ${lamp})`], corner(object, h, 0, v), warm), p.ray(`ray${i + 1}.on`, corner(object, h, 0, v), corner(screen, H, 0, v), warm, { when: known }));
  items.push(p.line('lamp.stand', [lamp, Y - .042], [lamp, table]), p.line('lamp.foot', [q`${lamp} - .05`, table + .004], [q`${lamp} + .05`, table + .004]), ...lampAt(p, [lamp, Y], glow, { name: t.names.lamp, about: t.about.lamp }));
  items.push(p.line('object.stick', corner(object, h, 0, -.5), [object, table]), flat('object.card', object, h, { role: cool, name: t.names.object, about: t.about.object }), ...edge('object.edge', object, h));
  for (const [name, x] of [['lamp', lamp], ['object', object], ['screen', screen]] as const) items.push(p.line(`${name}.handle`, [x, Y], [x, Y], { when: 0 }));
  if (w.write) {
    const row = (id: string, to: Num, y: number, n: Num, more = {}) => { items.push(p.line(`${id}.line`, [lamp, y], [to, y]), p.line(`${id}.from`, [lamp, y - .02], [lamp, y + .02]), p.line(`${id}.to`, [to, y - .02], [to, y + .02]), ...p.number(`${id}.number`, [q`(${lamp} + ${to}) / 2`, y - .056], .072, n, digits, unit, more)); };
    row('far1', object, table - .04, q`${of('object')} - ${of('lamp')}`); row('far2', screen, table - .16, q`${of('screen')} - ${of('lamp')}`);
    items.push(...p.number('high1.number', [q`min(${object} - .1, ${screen} - ${wide * ACROSS + .15})`, q`${Y} + ${h} / 2 + .06`], .072, of('height'), digits, unit), ...p.number('high2.number', [q`${screen} + ${wide * ACROSS + .17}`, Y], .072, q`${of('height')} * ${grown}`, digits, unit, { when: known }));
  }
  return { size, items };
}

function drawMirror(w: LightValues, tools: Tools) {
  const { of, warm, glow, cool } = tools, p = pen(tools), t = WORDS[tools.lang], items: Piece[] = [], ask = of('ask'), known = q`1 - ${ask}`, a = q`${of('angle')} * pi / 180`, far = .84, x = Math.max(.55, Math.sin(tools.most('angle') * Math.PI / 180) * far + .12), y = .13;
  const at = (side: number, r: Num): Spot => [q`${x} + ${side} * ${r} * sin(${a})`, q`${y} + ${r} * cos(${a})`], lamp = at(-1, far);
  items.push(...p.box('mirror', [x, y - .02], 2 * x - .1, .04, cool, { name: t.names.mirror, about: t.about.mirror }), ...range(Math.floor(20 * x - 2)).map(i => p.line(`mirror.back${i}`, [i * .1 + .05, y - .04], [i * .1, y - .09])));
  items.push(p.line('upright', [x, y], [x, y + .75]));
  items.push(p.arrow('in.ray', at(-1, far - .06), [x, y], warm, { name: t.names.in, about: t.about.in }), p.arrow('out.ray', [x, y], at(1, far), warm, { name: t.names.out, about: t.about.out, when: known }));
  const arc = (id: string, side: number, when?: Num): Piece => ({ id, kind: 'path', role: tools.role, thin: true, mute: true, at: [q`${x} + ${side * .26} * sin(${a} * t)`, q`${y} + .26 * cos(${a} * t)`], to: 1, ...(when === undefined ? {} : { when }) });
  items.push(arc('in.angle', -1), arc('out.angle', 1, known), p.words('out.ask', [x + .5, y + .45], .16, '?', { when: ask }), ...lampAt(p, lamp, glow, { name: t.names.lamp, about: t.about.lamp }), p.line('handle', lamp, lamp, { when: 0 }));
  // Between the lines while there is room, and beside the ray where the angle is small.
  if (w.write) { const mid = q`pick(1 + floor(${of('angle')} / 44), ${of('angle')} + 17, ${of('angle')} / 2, ${of('angle')} / 2) * pi / 180`; for (const [id, side, when] of [['in.number', -1, undefined], ['out.number', 1, known]] as const) items.push(...p.number(id, [q`${x} + ${side * .4} * sin(${mid})`, q`${y} + .4 * cos(${mid})`], .075, of('angle'), 1, '°', when === undefined ? {} : { when })); }
  return { size: [2 * x, y + Math.max(.77, far * Math.cos(tools.least('angle') * Math.PI / 180) + .1)] as [number, number], items };
}

export const light: Figure<LightValues> = {
  full: true,
  wrong: w => !w.shadow === !w.mirror ? ['needs shadow or mirror, and one of them only, such as "with": { "shadow": { "object": 30, "screen": 90, "height": 20 } }'] : [],
  values(w) {
    const ask: Value = { name: 'ask', called: 'ask', is: w.ask ?? 0, from: 0, to: 1, whole: 'moves' }, s = w.shadow; if (!s) return [{ name: 'angle', called: 'angle', is: w.mirror!.angle, from: 0, to: 80, hint: 'It is counted from the line that stands upright on the mirror, and further down the ray would lie on it' }, ask];
    return [...(['lamp', 'object', 'screen'] as const).map((name): Value => ({ name, called: `place of the ${name}`, is: s[name] ?? 0, from: -Infinity, to: Infinity })), { name: 'height', called: 'height of the object', is: s.height, from: 0, to: Infinity }, ask];
  },
  odd(now, w) {
    if (!w.shadow) return; const near = now.object - now.lamp, far = now.screen - now.lamp;
    if (!(near > 0)) return `has the object at ${now.object} and the lamp at ${now.lamp}. The object goes after the lamp`; if (!(far > near)) return `has the screen at ${now.screen} and the object at ${now.object}. The screen goes after the object`;
    if (!(now.height > 0)) return 'has an object without any height';
    const high = shadowOf(now.height, near, far); if (high > FITS * far + 1e-9) return `has a shadow ${said(high, 1, 'en')} high, which doesn't fit. Keep the object at least ${said(Math.ceil(now.height / FITS * 10) / 10, 1, 'en')} from the lamp, or make it lower`;
    if (far - near < .08 * far) return `has the object so near the screen that they touch in the picture. Keep it at least ${said(Math.ceil(far * .8) / 10, 1, 'en')} before the screen`;
  },
  draw: (w, tools) => w.shadow ? drawShadow(w, tools) : drawMirror(w, tools),
  says(now, w, { lang, value, hushed, there }) {
    const t = WORDS[lang], unit = ` ${w.unit ?? 'cm'}`, secret = now.ask >= .5, long = (n: number) => said(n, fine(w), lang) + unit;
    if (!w.shadow) { const n = `${said(now.angle, 1, lang)}°`, tell = (value || there('in.number')) && !hushed.has('angle'); return [t.mirror, ...(tell ? [put(t.angle, { n })] : []), ...(secret || !there('out') ? [] : [t.back, ...(tell ? [put(t.same, { n })] : [])])].join(' '); }
    const near = now.object - now.lamp, far = now.screen - now.lamp, secrets = (...names: string[]) => quiet(hushed, ...names);
    return [t.scene, ...(secrets('lamp', 'object') ? [] : [put(t.object, { n: long(near) })]), ...(secrets('lamp', 'screen') ? [] : [put(t.screen, { n: long(far) })]), ...(secrets('height') ? [] : [put(t.height, { n: long(now.height) })]),
      ...(secret || !there('shadow') ? [] : [t.shadow, ...(secrets('lamp', 'object', 'screen', 'height') || !(value || there('high2.number')) ? [] : [put(t.high, { n: long(shadowOf(now.height, near, far)) })]), ...(value && !secrets('lamp', 'object', 'screen') ? [put(t.times, { n: said(far / near, 1, lang) })] : [])])].join(' ');
  },
};
