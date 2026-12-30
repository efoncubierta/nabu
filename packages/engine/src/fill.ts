import { size, wide } from './boxes.ts';
import { type P, T, apart, esc, f1, rect, svg } from './draw.ts';
import type { Bit } from './change.ts';
import type { Film, Viewer } from './player.ts';
import type { Block, Letters, Place } from './style.ts';

/** What fills a slide besides the drawing: a title above it, and the words of each step in a band at the foot. */
export interface Around { from: number; to: number; title?(tall: boolean): { rows: string[]; block: Block }; say: Letters }
/** The smallest letters of a drawing, and what they have to measure to be read from the back of a room. */
const LEAST = 18, MOST = 3;
/** The words of a step, smaller than in a scene by itself: the band is theirs alone, and the drawing needs the room. */
const saying = (tall: boolean) => ({ px: tall ? 30 : 32, gap: tall ? 38 : 40 });

const linesOf = (say: string[], tall: boolean, face: Letters): string[] => {
  const { W } = size(tall), { px } = saying(tall), room = W - 96, out: string[] = [];
  for (const w of say.join(' ').split(/\s+/).filter(Boolean)) { const longer = out.length ? `${out.at(-1)} ${w}` : w; if (out.length && wide(longer, px, face) <= room) out[out.length - 1] = longer; else out.push(w); }
  return out;
};
/** Where the drawing goes, and how much larger it gets: the same for every step that is shown, so nothing jumps. */
function room(film: Film, tall: boolean, o: Around) {
  const { W, H } = size(tall), { px, gap } = saying(tall), rows = Math.max(0, ...film.bare!.sayings(o.from, o.to).map(s => linesOf(s, tall, o.say).length)), band = rows ? rows * gap + px * 1.1 : 0;
  const t = o.title?.(tall), b = t?.block, top = b ? b.at[1] + (t!.rows.length - 1) * b.gap + b.size * .7 : 28, it = film.bare!.extent(tall, o.from, o.to), whole = it.x === 0 && it.y === 0 && it.w === W && it.h === H, up = whole && !b ? 0 : top, all: Place = whole ? { x: 0, y: up, w: W, h: H - band - up } : { x: 36, y: top, w: W - 72, h: H - band - top - 28 }, k = Math.min(all.w / it.w, all.h / it.h, MOST);
  return { band, whole, k, dx: all.x + all.w / 2 - (it.x + it.w / 2) * k, dy: all.y + all.h / 2 - (it.y + it.h / 2) * k };
}

/** The same film, with its drawing as large as the slide allows. */
export function filled(film: Film, o: Around): Film {
  const { bare } = film; if (!bare) return film;
  const kept: Record<string, ReturnType<typeof room>> = {}, at = (tall: boolean) => kept[String(tall)] ??= room(film, tall, o);
  /** What leaves a frame with a camera of its own is cut there, as it would be without the rest of the slide. */
  const moved = (tall: boolean, art: string) => { const { whole, k, dx, dy } = at(tall), { W, H } = size(tall); return whole ? `<svg x="${f1(dx)}" y="${f1(dy)}" width="${f1(W * k)}" height="${f1(H * k)}" viewBox="0 0 ${W} ${H}">${art}</svg>` : `<g transform="translate(${f1(dx)} ${f1(dy)}) scale(${Math.round(k * 1e4) / 1e4})">${art}</g>`; };
  const titled = (tall: boolean): Bit[] => {
    const it = o.title?.(tall); if (!it) return []; const { block: b, rows } = it;
    return [{ id: 'title', like: rows.join('\n'), place: { x: b.at[0], y: b.at[1] - b.size, w: Math.max(...rows.map(r => wide(r, b.size, b.letters))), h: (rows.length - 1) * b.gap + b.size * 1.3 }, art: rows.map((r, i) => T(b.at[0], b.at[1] + i * b.gap, esc(r), { f: b.letters.font, s: b.size, w: b.letters.weight, c: b.colour })).join('') }];
  };
  /** The band stays when slides change, and only its words are others. */
  const foot = (t: number, tall: boolean, viewer?: Viewer): Bit[] => {
    const { W, H } = size(tall), { band } = at(tall), { px, gap } = saying(tall), rows = linesOf(bare.words(t, viewer), tall, o.say);
    return band ? [{ id: 'band', like: '', place: { x: 0, y: H - band, w: W, h: band }, art: rect(0, H - band, W, band, 'ink') }, { art: rows.map((r, i) => T(W / 2, H - band / 2 + (i - (rows.length - 1) / 2) * gap + px * .35, esc(r), { f: o.say.font, s: px, w: o.say.weight, a: 'middle', c: 'bg' })).join('') }] : [];
  };
  /** All that is on the slide. A background that would end before the slide does is drawn as large as the slide. */
  const bits = (t: number, tall: boolean, viewer?: Viewer): Bit[] => {
    const { W, H } = size(tall), { k, dx, dy } = at(tall), ground = rect(0, 0, W, H, 'bg'), covers = dx <= 0 && dy <= 0 && dx + W * k >= W && dy + H * k >= H;
    return [{ id: 'ground', like: ground, art: ground }, ...bare.bits(t, tall, viewer).filter(b => b.art).map((b): Bit => {
      if (b.id === 'ground') return b.art === ground ? { art: '' } : { id: 'background', like: b.art, ...(covers ? { place: { x: dx, y: dy, w: W * k, h: H * k }, art: moved(tall, b.art) } : { place: { x: 0, y: 0, w: W, h: H }, art: b.art }) };
      const art = moved(tall, b.art), p = b.place; return p ? { ...b, art, place: { x: p.x * k + dx, y: p.y * k + dy, w: p.w * k, h: p.h * k } } : { ...b, like: art, art };
    }), ...titled(tall), ...foot(t, tall, viewer)];
  };
  let label: string | undefined;
  return {
    ...film, bare: undefined, bits: (t, tall, viewer) => bits(t, tall, viewer),
    frame(t, tall, viewer) {
      const { W, H } = size(tall), picture = svg(W, H, label ??= apart(bare.frame(t, tall)).label, bits(t, tall, viewer).map(b => b.art).join(''));
      return viewer && !viewer.plain ? picture.replace('role="img"', 'role="group"') : picture;
    },
    ...(film.dials ? { dials: (t: number, viewer?: Viewer, tall = false) => {
      const { k, dx, dy } = at(tall), to = ([x, y]: P): P => [x * k + dx, y * k + dy];
      return film.dials!(t, viewer, tall).map(d => d.handle ? { ...d, handle: { at: to(d.handle.at), where: (n: number) => to(d.handle!.where(n)) } } : d);
    } } : {}),
  };
}

/** What nobody could read from the back, in words, or nothing. */
export function small(film: Film, o: Around): string[] {
  return !film.bare ? [] : [false, true].flatMap(tall => { const { k, whole } = room(film, tall, o), px = size(tall).label * k; return px < LEAST ? [`its letters would be ${Math.floor(px)} high in the ${tall ? 'tall' : 'wide'} version, and it takes ${LEAST} to read them from the back: ${whole ? 'its camera moves, so all of its frame has to fit. Leave out the title, or fill' : 'show fewer steps, a smaller scene, or no title'}`] : []; });
}
