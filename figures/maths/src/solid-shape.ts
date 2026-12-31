import type { Num } from 'nabu/engine/maths.ts';
import type { Lang } from 'nabu/engine/words.ts';
import { type Figure, type FigureBase, type Piece, type Value, sum } from 'nabu/engine/figures/figure.ts';
import { unitOf } from './layout.ts';

export interface SolidValues {
  /** Which solid. A prism and a pyramid stand on a shape with as many sides as `sides` says. */ shape: 'cube' | 'cuboid' | 'prism' | 'pyramid' | 'cylinder' | 'cone' | 'sphere';
  /** How long a cuboid is, from left to right. For a cube and a sphere, how large they are. Left out, 2, and 4 for a cuboid. */ long?: Num;
  /** How wide a cuboid is, from front to back. For a prism, a pyramid, a cylinder and a cone, how wide they are. Left out, 2, and 3 for a cuboid. */ wide?: Num;
  /** How high it is. Left out, 2. */ high?: Num;
  /** With a prism or a pyramid: how many sides its base has, from 3 to 8. Left out, 3 for a prism and 4 for a pyramid. */ sides?: number;
  /** With a cuboid: how many cubes of 1 lie in it. They fill the row in front, then the rows behind, and then the next layer. true fills it. The empty part is a box of lines. */ cubes?: Num | true;
  /** With cubes: every other layer has another colour, so that layers can be counted. */ layers?: boolean;
  /** 1 is glass, so that the sides behind can be counted, and 0 is not. */ glass?: Num;
  /** How many degrees it has turned. Give it a slider with "drag": "round", so that a viewer turns it. Left out, 30. */ turn?: Num;
  /** From how high it is seen, in degrees: 0 is from the side, and 90 from above. Left out, 22. */ tilt?: Num;
  /** Puts colour on its edges, or a ball on each vertex, or both. The pieces are edge1 and vertex1, so a step can show them later. For solids with flat faces. */ mark?: 'edges' | 'vertices' | 'both';
  /** Writes a number on each face, so that they can be counted while it turns. */ numbers?: boolean;
  /** Writes how long, wide and high a cuboid is, beside its edges. The piece is size. */ write?: boolean;
  /** The unit after those, such as cm. */ unit?: string;
  /** Doesn't say which solid it is to whoever can't see it, only what it has, for a page that asks for its name. */ unnamed?: boolean;
}
export interface SolidItem extends FigureBase { /** A solid shape in three dimensions, which can be turned. */ figure: 'solid-shape'; with: SolidValues }

type P3 = [Num, Num, Num];
type Said = { cube: string; cuboid: string; prism: string; pyramid: string; cylinder: string; cone: string; sphere: string; bases: string[]; solid: string; sizes: string; one: string; full: string; cubes: string; glass: string; parts: string; round: Record<'cylinder' | 'cone' | 'sphere', string>; face: string; edge: string; vertex: string; cap: string; side: string; piece: string; about: string };
const WORDS: Record<Lang, Said> = {
  en: { cube: 'A cube.', cuboid: 'A cuboid.', prism: 'A prism that stands on {b}.', pyramid: 'A pyramid that stands on {b}.', cylinder: 'A cylinder.', cone: 'A cone.', sphere: 'A sphere.', bases: ['a triangle', 'a square', 'a pentagon', 'a hexagon', 'a shape with 7 sides', 'a shape with 8 sides'], solid: 'A solid shape.', sizes: 'Length {l}, width {w}, height {h}{u}.', one: 'Edges of {l}{u}.', full: 'It is full of cubes of 1.', cubes: 'Cubes of 1 in it: {n}.', glass: 'It is made of glass, and what is behind can be seen.', parts: 'Faces: {f}. Edges: {e}. Vertices: {v}.', round: { cylinder: 'Two flat circles and a curved side.', cone: 'One flat circle, a curved side and a point.', sphere: 'Round all over.' }, face: 'Face {n}', edge: 'Edge {n}', vertex: 'Vertex {n}', cap: 'A flat circle', side: 'The curved side', piece: 'A cube', about: 'Turn it to see it from the other side.' },
  es: { cube: 'Un cubo.', cuboid: 'Un ortoedro, o prisma rectangular.', prism: 'Un prisma que se apoya en {b}.', pyramid: 'Una pirámide que se apoya en {b}.', cylinder: 'Un cilindro.', cone: 'Un cono.', sphere: 'Una esfera.', bases: ['un triángulo', 'un cuadrado', 'un pentágono', 'un hexágono', 'una figura de 7 lados', 'una figura de 8 lados'], solid: 'Un cuerpo geométrico.', sizes: 'Largo {l}, ancho {w}, alto {h}{u}.', one: 'Aristas de {l}{u}.', full: 'Está lleno de cubos de 1.', cubes: 'Cubos de 1 que hay dentro: {n}.', glass: 'Es de cristal, y se ve lo que queda detrás.', parts: 'Caras: {f}. Aristas: {e}. Vértices: {v}.', round: { cylinder: 'Dos círculos planos y una parte curva.', cone: 'Un círculo plano, una parte curva y una punta.', sphere: 'Redonda por todas partes.' }, face: 'Cara {n}', edge: 'Arista {n}', vertex: 'Vértice {n}', cap: 'Un círculo plano', side: 'La parte curva', piece: 'Un cubo', about: 'Gíralo para verlo por el otro lado.' },
  fr: { cube: 'Un cube.', cuboid: 'Un pavé droit.', prism: 'Un prisme posé sur {b}.', pyramid: 'Une pyramide posée sur {b}.', cylinder: 'Un cylindre.', cone: 'Un cône.', sphere: 'Une sphère.', bases: ['un triangle', 'un carré', 'un pentagone', 'un hexagone', 'une figure à 7 côtés', 'une figure à 8 côtés'], solid: 'Un solide.', sizes: 'Longueur {l}, largeur {w}, hauteur {h}{u}.', one: 'Arêtes de {l}{u}.', full: 'Il est rempli de cubes de 1.', cubes: 'Cubes de 1 à l’intérieur : {n}.', glass: 'Il est en verre, et on voit ce qui est derrière.', parts: 'Faces : {f}. Arêtes : {e}. Sommets : {v}.', round: { cylinder: 'Deux disques plats et une partie courbe.', cone: 'Un disque plat, une partie courbe et une pointe.', sphere: 'Ronde de partout.' }, face: 'Face {n}', edge: 'Arête {n}', vertex: 'Sommet {n}', cap: 'Un disque plat', side: 'La partie courbe', piece: 'Un cube', about: 'Tourne-le pour voir l’autre côté.' },
  it: { cube: 'Un cubo.', cuboid: 'Un parallelepipedo.', prism: 'Un prisma che poggia su {b}.', pyramid: 'Una piramide che poggia su {b}.', cylinder: 'Un cilindro.', cone: 'Un cono.', sphere: 'Una sfera.', bases: ['un triangolo', 'un quadrato', 'un pentagono', 'un esagono', 'una figura di 7 lati', 'una figura di 8 lati'], solid: 'Un solido.', sizes: 'Lunghezza {l}, larghezza {w}, altezza {h}{u}.', one: 'Spigoli di {l}{u}.', full: 'È pieno di cubi da 1.', cubes: 'Cubi da 1 all’interno: {n}.', glass: 'È di vetro, e si vede ciò che sta dietro.', parts: 'Facce: {f}. Spigoli: {e}. Vertici: {v}.', round: { cylinder: 'Due cerchi piatti e una parte curva.', cone: 'Un cerchio piatto, una parte curva e una punta.', sphere: 'Rotonda dappertutto.' }, face: 'Faccia {n}', edge: 'Spigolo {n}', vertex: 'Vertice {n}', cap: 'Un cerchio piatto', side: 'La parte curva', piece: 'Un cubo', about: 'Giralo per vederlo dall’altro lato.' },
  de: { cube: 'Ein Würfel.', cuboid: 'Ein Quader.', prism: 'Ein Prisma, das auf {b} steht.', pyramid: 'Eine Pyramide, die auf {b} steht.', cylinder: 'Ein Zylinder.', cone: 'Ein Kegel.', sphere: 'Eine Kugel.', bases: ['einem Dreieck', 'einem Quadrat', 'einem Fünfeck', 'einem Sechseck', 'einer Figur mit 7 Seiten', 'einer Figur mit 8 Seiten'], solid: 'Ein Körper.', sizes: 'Länge {l}, Breite {w}, Höhe {h}{u}.', one: 'Kanten von {l}{u}.', full: 'Er ist voll mit Einerwürfeln.', cubes: 'Einerwürfel darin: {n}.', glass: 'Er ist aus Glas, und man sieht, was dahinter ist.', parts: 'Flächen: {f}. Kanten: {e}. Ecken: {v}.', round: { cylinder: 'Zwei flache Kreise und eine gekrümmte Seite.', cone: 'Ein flacher Kreis, eine gekrümmte Seite und eine Spitze.', sphere: 'Überall rund.' }, face: 'Fläche {n}', edge: 'Kante {n}', vertex: 'Ecke {n}', cap: 'Ein flacher Kreis', side: 'Die gekrümmte Seite', piece: 'Ein Würfel', about: 'Drehe ihn, um die andere Seite zu sehen.' },
  pt: { cube: 'Um cubo.', cuboid: 'Um paralelepípedo.', prism: 'Um prisma apoiado num {b}.', pyramid: 'Uma pirâmide apoiada num {b}.', cylinder: 'Um cilindro.', cone: 'Um cone.', sphere: 'Uma esfera.', bases: ['triângulo', 'quadrado', 'pentágono', 'hexágono', 'polígono de 7 lados', 'polígono de 8 lados'], solid: 'Um sólido.', sizes: 'Comprimento {l}, largura {w}, altura {h}{u}.', one: 'Arestas de {l}{u}.', full: 'Está cheio de cubos de 1.', cubes: 'Cubos de 1 lá dentro: {n}.', glass: 'É de vidro, e vê-se o que está atrás.', parts: 'Faces: {f}. Arestas: {e}. Vértices: {v}.', round: { cylinder: 'Dois círculos planos e uma parte curva.', cone: 'Um círculo plano, uma parte curva e uma ponta.', sphere: 'Redonda por todo o lado.' }, face: 'Face {n}', edge: 'Aresta {n}', vertex: 'Vértice {n}', cap: 'Um círculo plano', side: 'A parte curva', piece: 'Um cubo', about: 'Roda-o para o veres do outro lado.' },
};
const put = (text: string, of: Record<string, string | number>) => text.replace(/\{(\w)\}/g, (_, k) => String(of[k]));
const inside = (n: Num): string => { const s = sum(n); return typeof s === 'string' ? `(${s})` : String(s); };
const q = (text: TemplateStringsArray, ...of: Num[]): Num => sum(text.reduce((all, part, i) => `${all}${inside(of[i - 1])}${part}`));
const range = (n: number) => Array.from({ length: n }, (_, i) => i);
const ROUND = 36, SEEN = 22, TURNED = 30, LENS = .06, MOST = 125;
const boxy = (w: SolidValues) => w.shape === 'cuboid' || w.shape === 'cube', curved = (w: SolidValues) => w.shape === 'cylinder' || w.shape === 'cone' || w.shape === 'sphere';
const sidesOf = (w: SolidValues) => boxy(w) ? 4 : w.sides ?? (w.shape === 'prism' ? 3 : 4);
/** How many faces, edges and vertices a solid with flat faces has. */
export const partsOf = (w: SolidValues): { faces: number; edges: number; vertices: number } => { const n = sidesOf(w); return w.shape === 'pyramid' ? { faces: n + 1, edges: 2 * n, vertices: n + 1 } : { faces: n + 2, edges: 3 * n, vertices: 2 * n }; };

export const solid: Figure<SolidValues> = {
  wrong(w) {
    const out: string[] = [], only = (k: keyof SolidValues, fine: boolean, what: string) => { if (w[k] !== undefined && !fine) out.push(`has ${k}, which is for ${what}`); };
    if (!w.shape) return ['needs its shape, such as "with": { "shape": "cuboid", "long": 4, "wide": 3, "high": 2 }'];
    only('sides', w.shape === 'prism' || w.shape === 'pyramid', 'a prism or a pyramid'); only('cubes', w.shape === 'cuboid', 'a cuboid'); only('layers', w.cubes !== undefined, 'a cuboid with cubes in it'); only('write', w.shape === 'cuboid', 'a cuboid'); only('mark', !curved(w), 'solids with flat faces'); only('numbers', !curved(w) && w.cubes === undefined, 'solids with flat faces, and not for cubes in a box'); only('glass', w.cubes === undefined, 'a solid without cubes in it');
    only('long', boxy(w) || w.shape === 'sphere', 'a cuboid, a cube or a sphere'); only('wide', w.shape !== 'cube' && w.shape !== 'sphere', 'solids other than a cube or a sphere, which only have long'); only('high', w.shape !== 'cube' && w.shape !== 'sphere', 'solids other than a cube or a sphere, which only have long');
    if (w.shape === 'sphere' && w.glass !== undefined) out.push('has glass, which is not for a sphere');
    if (w.sides !== undefined && !(Number.isInteger(w.sides) && w.sides >= 3 && w.sides <= 8)) out.push('takes a whole number of sides from 3 to 8');
    if (w.unit !== undefined && !w.write) out.push('has a unit, which goes with "write": true'); return out;
  },
  values(w) {
    const block = w.shape === 'cuboid', whole = w.cubes === undefined ? {} : { whole: 'builds' as const }, one = (name: string, called: string, is: Num): Value => ({ name, called, is, from: w.cubes === undefined ? .1 : 1, to: w.cubes === undefined ? 1000 : 12, ...whole });
    const alone = w.shape === 'cube' || w.shape === 'sphere';
    return [...(boxy(w) || w.shape === 'sphere' ? [one('long', alone ? 'size' : 'length', w.long ?? (block ? 4 : 2))] : []), ...(alone ? [] : [one('wide', 'width', w.wide ?? (block ? 3 : 2)), one('high', 'height', w.high ?? 2)]), ...(w.cubes === undefined || w.cubes === true ? [] : [{ name: 'cubes', called: 'number of cubes', is: w.cubes, from: 0, to: Infinity, whole: 'builds' as const }]), { name: 'glass', called: 'glass', is: w.glass ?? 0, from: 0, to: 1, whole: 'moves' }, { name: 'turn', called: 'turn', is: w.turn ?? TURNED, from: -720, to: 720 }, { name: 'tilt', called: 'tilt', is: w.tilt ?? SEEN, from: 0, to: 90 }];
  },
  odd(now, w) {
    if (w.cubes === undefined) return undefined; const all = now.long * now.wide * now.high;
    if (all > MOST) return `holds ${all} cubes, and more than ${MOST} are too many to see`;
    if (now.cubes > all) return `has ${now.cubes} cubes, and ${all} fill it`; return undefined;
  },
  draw(w, { of, most, least, define, role, second, lang, choosable, room }) {
    const t = WORDS[lang], items: Piece[] = [], alone = w.shape === 'cube' || w.shape === 'sphere', L = boxy(w) || w.shape === 'sphere' ? of('long') : of('wide'), W = alone ? L : of('wide'), H = alone ? L : of('high');
    const big = (name: string) => most(name), l = boxy(w) || w.shape === 'sphere' ? big('long') : big('wide'), d = alone ? l : big('wide'), h = alone ? l : big('high');
    // How far it reaches to each side while it turns, and up and down when it is seen from above.
    const reach = w.shape === 'sphere' ? l / 2 : boxy(w) ? Math.hypot(l, d) / 2 : l / 2, tilts = [least('tilt'), most('tilt')].map(x => x * Math.PI / 180), spun = least('turn') !== most('turn'), a = least('turn') * Math.PI / 180, across = !boxy(w) || spun ? reach : (l * Math.abs(Math.cos(a)) + d * Math.abs(Math.sin(a))) / 2, deep = !boxy(w) || spun ? reach : (l * Math.abs(Math.sin(a)) + d * Math.abs(Math.cos(a))) / 2;
    const up = w.shape === 'sphere' ? reach : Math.max(...tilts.map(e => h / 2 * Math.cos(e) + deep * Math.sin(e))), wide = 2 * across * 1.06, high = 2 * up * 1.08, side = Math.max(wide, high), words = w.write ? side * (.17 + .05 * (w.unit ? w.unit.length + 1 : 0)) : 0, size: [number, number] = [wide + 2 * words, high + 2 * words * .8];
    const half = Math.max(l, d, h) / 2 + 1e-3, box = 3.1 * half; items.push({ id: 'room', kind: 'space', at: [size[0] / 2 - box / 2, size[1] / 2 - box / 2], size: [box, box], x: [-half, half], y: [-half, half], z: [-half, half], turn: of('turn'), tilt: of('tilt'), lens: LENS, open: true, when: 0, mute: true });
    const X = (k: number) => q`${L} * ${k}`, Y = (k: number) => q`${W} * ${k}`, Z = (k: number) => q`${H} * ${k}`, name = (text: string, n?: number) => ({ name: put(text, { n: n ?? '' }).trim(), about: t.about });
    const flat = (id: string, corners: P3[], more: object): Piece => ({ id, kind: 'face', in: 'room', role, corners, ...more }) as Piece, glassy = most('glass') > .5, opaque = least('glass') < .5;
    /** One side, and once more in glass if it can be that. */
    const face = (n: string, corners: P3[], more: object = {}) => { const g = of('glass'); if (opaque) items.push(flat(`face${n}`, corners, { ...more, ...(glassy ? { when: q`.5 - ${g}` } : {}) })); if (glassy) items.push(flat(`glass${n}`, corners, { ...more, clear: true, label: undefined, ...(opaque ? { when: q`${g} - .5`, mute: true } : {}) })); };

    if (w.shape === 'sphere') { items.push({ id: 'face1', kind: 'ball', in: 'room', role, at: [0, 0, 0], size: q`${L} / 2`, ...name(t.side) } as Piece); return { size, items }; }
    if (w.cubes !== undefined) {
      const [nl, nw, nh] = [l, d, h], all = w.cubes === true, fixed = ['long', 'wide', 'high'].every(k => most(k) === least(k)) && (all || most('cubes') === least('cubes')), many = all ? nl * nw * nh : most('cubes');
      // Whether a cube is there: more than 0 if it is.
      const is = fixed ? undefined : define('there', ['i', 'j', 'k'], `min(${inside(L)} - i, ${inside(W)} - j, ${inside(H)} - k${all ? '' : `, ${inside(of('cubes'))} - (k * ${inside(L)} * ${inside(W)} + j * ${inside(L)} + i)`}) - .5`), there = (i: number, j: number, k: number) => i >= 0 && j >= 0 && k >= 0 && i < nl && j < nw && k < nh && (!fixed || k * nl * nw + j * nl + i < many);
      const at = (i: number, j: number, k: number): P3 => [q`${i} - ${L} / 2`, q`${j} - ${W} / 2`, q`${k} - ${H} / 2`];
      const SIDES: [string, number[], number[][]][] = [['front', [0, -1, 0], [[0, 0, 0], [1, 0, 0], [1, 0, 1], [0, 0, 1]]], ['back', [0, 1, 0], [[0, 1, 0], [1, 1, 0], [1, 1, 1], [0, 1, 1]]], ['left', [-1, 0, 0], [[0, 0, 0], [0, 1, 0], [0, 1, 1], [0, 0, 1]]], ['right', [1, 0, 0], [[1, 0, 0], [1, 1, 0], [1, 1, 1], [1, 0, 1]]], ['top', [0, 0, 1], [[0, 0, 1], [1, 0, 1], [1, 1, 1], [0, 1, 1]]]];
      for (const k of range(nh)) for (const j of range(nw)) for (const i of range(nl)) if (there(i, j, k)) for (const [id, [x, y, z], corners] of SIDES) {
        const next = there(i + x, j + y, k + z); if (fixed && next) continue;
        items.push({ ...flat(`cube${k * nl * nw + j * nl + i + 1}.${id}`, corners.map(([a, b, c]) => at(i + a, j + b, k + c)), { ...(w.layers && k % 2 ? { role: second } : {}), ...name(t.piece), mute: !choosable }), ...(is ? { when: next ? `min(${is}(${i}, ${j}, ${k}), 0 - ${is}(${i + x}, ${j + y}, ${k + z}))` : `${is}(${i}, ${j}, ${k})` } : {}) } as Piece);
      }
    }
    const n = sidesOf(w), corner = (k: number, r = 1): [Num, Num] => { if (boxy(w)) return [X([-.5, .5, .5, -.5][k % 4]), Y([-.5, -.5, .5, .5][k % 4])]; const turned = -Math.PI / 2 - Math.PI / n + k * 2 * Math.PI / n; return [q`${L} * ${r * Math.cos(turned) / 2}`, q`${L} * ${r * Math.sin(turned) / 2}`]; };
    if (curved(w)) {
      const ring = (z: number): P3[] => range(ROUND).map(k => { const a = k * 2 * Math.PI / ROUND; return [q`${L} * ${Math.cos(a) / 2}`, q`${L} * ${Math.sin(a) / 2}`, Z(z)]; }), low = ring(-.5), top = ring(.5), tip: P3 = [0, 0, Z(.5)], cone = w.shape === 'cone';
      face('1', low, name(t.cap)); if (!cone) face('2', top, name(t.cap));
      low.forEach((p, k) => { const j = (k + 1) % ROUND; face(`${cone ? 2 : 3}.piece${k + 1}`, cone ? [p, low[j], tip] : [p, low[j], top[j], top[k]], { smooth: true, ...name(t.side), mute: k > 0 && !choosable }); });
      // Its two edges are where it turns away from the viewer, so they go with whoever turns it.
      const a = q`${of('turn')} * pi / 180`, lift = cone ? q`asin(min(1, ${L} / 2 * tan(min(89, ${of('tilt')}) * pi / 180) / ${H}))` : 0, there = cone ? { when: q`1 - ${L} / 2 * tan(min(89, ${of('tilt')}) * pi / 180) / ${H}` } : {};
      [lift, q`pi - ${lift}`].forEach((b, k) => { const c = q`${b} - ${a}`, at = [q`${L} / 2 * cos(${c})`, q`${L} / 2 * sin(${c})`] as const; items.push({ id: `rim${k + 1}`, kind: 'line', in: 'room', role, thin: true, mute: true, from: [...at, Z(-.5)], to: cone ? tip : [...at, Z(.5)], ...there } as Piece); });
      return { size, items };
    }
    const foot = range(n).map((k): P3 => [...corner(k), Z(-.5)]), roof = range(n).map((k): P3 => [...corner(k), Z(.5)]), tip: P3 = [0, 0, Z(.5)], sharp = w.shape === 'pyramid', number = (k: number) => ({ ...name(t.face, k), ...(w.numbers ? { label: [String(k)] } : {}) });
    if (w.cubes === undefined) { foot.forEach((p, k) => { const j = (k + 1) % n; face(String(k + 1), sharp ? [p, foot[j], tip] : [p, foot[j], roof[j], roof[k]], number(k + 1)); }); if (!sharp) face(String(n + 1), roof, number(n + 1)); face(String(n + (sharp ? 1 : 2)), foot, number(n + (sharp ? 1 : 2))); }
    const edges: [P3, P3][] = foot.flatMap((p, k): [P3, P3][] => [[p, foot[(k + 1) % n]], ...(sharp ? [[p, tip] as [P3, P3]] : [[roof[k], roof[(k + 1) % n]] as [P3, P3], [p, roof[k]] as [P3, P3]])]);
    if (w.cubes !== undefined) edges.forEach(([from, to], k) => items.push({ id: `box${k + 1}`, kind: 'line', in: 'room', role, thin: true, mute: true, from, to } as Piece));
    if (w.mark === 'edges' || w.mark === 'both') edges.forEach(([from, to], k) => items.push({ id: `edge${k + 1}`, kind: 'line', in: 'room', role: second, thick: true, from, to, ...name(t.edge, k + 1) } as Piece));
    if (w.mark === 'vertices' || w.mark === 'both') [...foot, ...(sharp ? [tip] : roof)].forEach((at, k) => items.push({ id: `vertex${k + 1}`, kind: 'dot', in: 'room', role: second, at, free: true, ...name(t.vertex, k + 1) } as Piece));
    if (w.write) {
      // Outside the drawing, beside the two edges in front at the bottom and the one that goes up at the right. Which ones those are changes with each quarter of a turn.
      const [ta, te] = [q`${of('turn')} * pi / 180`, q`${of('tilt')} * pi / 180`], unit = w.unit ? ` ${w.unit}` : '', letters = Math.max(.085 * size[0], 30 / unitOf(size, room)), decimals = ['long', 'wide', 'high'].every(k => Number.isInteger(most(k)) && Number.isInteger(least(k))) ? 0 : 1, long = 1 + unit.length + (decimals ? 2 : 0) + (Math.max(l, d, h) >= 10 ? 1 : 0);
      const spot = (x: Num, y: Num, z: Num, out: number, down: number): [Num, Num] => { const side = q`${x} * cos(${ta}) - ${y} * sin(${ta})`, back = q`${x} * sin(${ta}) + ${y} * cos(${ta})`, lift = q`${z} * cos(${te}) + ${back} * sin(${te})`, near = q`1 + (${back} * cos(${te}) - ${z} * sin(${te})) * ${LENS / half}`; return [q`${size[0] / 2} + ${side} / ${near} + ${out}`, q`${size[1] / 2} + ${lift} / ${near} - ${down}`]; };
      for (const k of range(4)) {
        const whole = [least('turn'), most('turn')].map(x => Math.floor(x / 90)); if (!range(whole[1] - whole[0] + 1).some(i => ((whole[0] + i) % 4 + 4) % 4 === k)) continue;
        const near = (4 - k) % 4, mid = (i: number, j: number): [Num, Num] => { const [p, r] = [corner(i), corner(j)]; return [q`(${p[0]} + ${r[0]}) / 2`, q`(${p[1]} + ${r[1]}) / 2`]; }, right = (near + 1) % 4, left = (near + 3) % 4, there = whole[0] === whole[1] ? {} : { when: q`cos(${ta} - ${(45 + 90 * k) * Math.PI / 180}) - .7072` }, [r, l] = near % 2 ? [W, L] : [L, W], [names1, names2] = near % 2 ? ['wide', 'long'] : ['long', 'wide'];
        const word = (id: string, at: [Num, Num], value: Num): Piece => ({ id: `size.${id}${k + 1}`, kind: 'equation', at, size: letters, is: { value, digits: decimals, unit }, mute: true, ...there });
        items.push(word(names1, spot(...mid(near, right), Z(-.5), letters * (.35 + .13 * long), letters * .75), r), word(names2, spot(...mid(near, left), Z(-.5), -letters * (.35 + .13 * long), letters * .75), l), word('high', spot(...corner(right), 0, letters * (.5 + .28 * long), 0), H));
      }
    }
    return { size, items };
  },
  says(now, w, { lang, value, hushed, there }) {
    const t = WORDS[lang], n = (x: number) => { const s = String(Math.round(x * 100) / 100); return lang === 'en' ? s : s.replace('.', ','); }, u = w.unit ? ` ${w.unit}` : '', out = [w.unnamed ? t.solid : put(t[w.shape], { b: t.bases[sidesOf(w) - 3] })];
    const sized = (['long', 'wide', 'high'] as const).filter(k => now[k] !== undefined), quiet = sized.some(k => hushed.has(k));
    if (!quiet && (w.shape === 'cuboid') && (w.long !== undefined || w.wide !== undefined || w.high !== undefined)) out.push(put(t.sizes, { l: n(now.long), w: n(now.wide), h: n(now.high), u }));
    if (!quiet && w.shape === 'cube' && w.long !== undefined) out.push(put(t.one, { l: n(now.long), u }));
    if (w.cubes === true) out.push(t.full); else if (w.cubes !== undefined && !hushed.has('cubes')) out.push(put(t.cubes, { n: n(now.cubes) }));
    if (now.glass > .5) out.push(t.glass);
    if (value || w.unnamed) { if (curved(w)) out.push(t.round[w.shape as 'cone']); else { const { faces: f, edges: e, vertices: v } = partsOf(w); out.push(put(t.parts, { f, e, v })); } }
    return out.join(' ');
  },
};
