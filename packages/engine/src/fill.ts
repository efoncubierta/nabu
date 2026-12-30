import { size, wide } from './boxes.ts';
import { type P, T, apart, esc, f1, rect, svg } from './draw.ts';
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
  const t = o.title?.(tall), b = t?.block, top = b ? b.at[1] + (t!.rows.length - 1) * b.gap + b.size * .7 : 28, all: Place = { x: 36, y: top, w: W - 72, h: H - band - top - 28 }, it = film.bare!.extent(tall, o.from, o.to), k = Math.min(all.w / it.w, all.h / it.h, MOST);
  return { band, k, dx: all.x + all.w / 2 - (it.x + it.w / 2) * k, dy: all.y + all.h / 2 - (it.y + it.h / 2) * k };
}

/** The same film, with its drawing as large as the slide allows. */
export function filled(film: Film, o: Around): Film {
  const { bare } = film; if (!bare) return film;
  const kept: Record<string, ReturnType<typeof room>> = {}, at = (tall: boolean) => kept[String(tall)] ??= room(film, tall, o);
  return {
    ...film, bare: undefined,
    frame(t, tall, viewer) {
      const { W, H } = size(tall), { px, gap } = saying(tall), { band, k, dx, dy } = at(tall), { label, body } = apart(bare.frame(t, tall, viewer)), words = linesOf(bare.words(t, viewer), tall, o.say), over = o.title?.(tall), b = over?.block;
      const picture = svg(W, H, label, rect(0, 0, W, H, 'bg') + `<g transform="translate(${f1(dx)} ${f1(dy)}) scale(${Math.round(k * 1e4) / 1e4})">${body}</g>`
        + (b ? over!.rows.map((r, i) => T(b.at[0], b.at[1] + i * b.gap, esc(r), { f: b.letters.font, s: b.size, w: b.letters.weight, c: b.colour })).join('') : '')
        + (band ? rect(0, H - band, W, band, 'ink') + words.map((r, i) => T(W / 2, H - band / 2 + (i - (words.length - 1) / 2) * gap + px * .35, esc(r), { f: o.say.font, s: px, w: o.say.weight, a: 'middle', c: 'bg' })).join('') : ''));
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
  return !film.bare ? [] : [false, true].flatMap(tall => { const px = size(tall).label * room(film, tall, o).k; return px < LEAST ? [`its letters would be ${Math.floor(px)} high in the ${tall ? 'tall' : 'wide'} version, and it takes ${LEAST} to read them from the back: show fewer steps, a smaller scene, or no title`] : []; });
}
