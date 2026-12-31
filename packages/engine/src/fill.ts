import { size, wide } from './boxes.ts';
import { type P, T, apart, esc, f1, rect, svg } from './draw.ts';
import type { Bit } from './change.ts';
import type { Film, Viewer } from './player.ts';
import type { Block, Letters, Place } from './style.ts';

/** What fills a slide besides the drawing: a title above it, and the words of each step in a band at the foot. */
export interface Around { from: number; to: number; title?(tall: boolean): { rows: string[]; block: Block }; say: Letters; /** For a video: its frame is higher if it is tall, its words are larger and above the drawing, and nobody moves anything in it. */ played?: boolean }
/** A video for a phone is higher than the tall version of a scene. */
const HIGH = 1280;
/** The smallest letters of a drawing, and what they have to measure to be read from the back of a room. */
const LEAST = 18, MOST = 3;
/** The words of a step, smaller than in a scene by itself: the band is theirs alone, and the drawing needs the room. */
const saying = (tall: boolean, played?: boolean) => played ? { px: tall ? 42 : 40, gap: tall ? 54 : 50 } : { px: tall ? 30 : 32, gap: tall ? 38 : 40 };
/** The drawing without its words, as a slide or a video has it. */
const bareOf = ({ bare }: Film, o: Around) => bare && (o.played ? { ...bare, ...bare.played } : bare);
/** What the drawing and its words are in. */
const frameOf = (tall: boolean, played?: boolean) => { const { W, H } = size(tall); return { W, H: tall && played ? HIGH : H }; };

const linesOf = (say: string[], tall: boolean, face: Letters, played?: boolean): string[] => {
  const { W } = size(tall), { px } = saying(tall, played), words = say.join(' ').split(/\s+/).filter(Boolean);
  const within = (room: number) => { const out: string[] = []; for (const w of words) { const longer = out.length ? `${out.at(-1)} ${w}` : w; if (out.length && wide(longer, px, face) <= room) out[out.length - 1] = longer; else out.push(w); } return out; };
  let out = within(W - 96); if (!played) return out;
  // As many lines, and none of them with a word alone: as narrow as they can be.
  for (let least = 0, most = W - 96, k = 0; k < 9; k++) { const half = (least + most) / 2, now = within(half); if (now.length > out.length || now.some(l => wide(l, px, face) > half)) least = half; else { most = half; out = now; } }
  return out;
};
/** A background for a frame that is higher than it: larger, and cut at the sides. */
const spread = (art: string, W: number, was: number, H: number) => { const k = H / was; return `<g transform="translate(${f1(W / 2 * (1 - k))} 0) scale(${Math.round(k * 1e4) / 1e4})">${art}</g>`; };
/** Where the drawing goes, and how much larger it gets: the same for every step that is shown, so nothing jumps. */
function room(film: Film, tall: boolean, o: Around) {
  const { W, H } = frameOf(tall, o.played), { px, gap } = saying(tall, o.played), rows = Math.max(0, ...bareOf(film, o)!.sayings(o.from, o.to).map(s => linesOf(s, tall, o.say, o.played).length)), band = rows ? rows * gap + px * 1.1 : 0;
  const t = o.title?.(tall), b = t?.block, over = o.played ? band : 0, /* A phone has no room to give away at its sides. */ side = tall && o.played ? 12 : 36, foot = o.played ? 0 : band, top = b ? b.at[1] + (t!.rows.length - 1) * b.gap + b.size * .7 : over + 28, it = bareOf(film, o)!.extent(tall, o.from, o.to), whole = it.x === 0 && it.y === 0 && it.w === W && it.h === size(tall).H, up = whole && !b ? over : top, all: Place = whole ? { x: 0, y: up, w: W, h: H - foot - up } : { x: side, y: top, w: W - 2 * side, h: H - foot - top - 28 }, k = Math.min(all.w / it.w, all.h / it.h, MOST);
  return { band, whole, k, dx: all.x + all.w / 2 - (it.x + it.w / 2) * k, dy: all.y + all.h / 2 - (it.y + it.h / 2) * k };
}

/** The same film, with its drawing as large as the slide allows. */
export function filled(film: Film, o: Around): Film {
  const bare = bareOf(film, o); if (!bare) return film;
  const kept: Record<string, ReturnType<typeof room>> = {}, at = (tall: boolean) => kept[String(tall)] ??= room(film, tall, o);
  /** What leaves a frame with a camera of its own is cut there, as it would be without the rest of the slide. */
  const moved = (tall: boolean, art: string) => { const { whole, k, dx, dy } = at(tall), { W, H } = size(tall); return whole ? `<svg x="${f1(dx)}" y="${f1(dy)}" width="${f1(W * k)}" height="${f1(H * k)}" viewBox="0 0 ${W} ${H}"${o.played ? ' overflow="visible"' : ''}>${art}</svg>` : `<g transform="translate(${f1(dx)} ${f1(dy)}) scale(${Math.round(k * 1e4) / 1e4})">${art}</g>`; };
  const titled = (tall: boolean): Bit[] => {
    const it = o.title?.(tall); if (!it) return []; const { block: b, rows } = it;
    return [{ id: 'title', like: rows.join('\n'), place: { x: b.at[0], y: b.at[1] - b.size, w: Math.max(...rows.map(r => wide(r, b.size, b.letters))), h: (rows.length - 1) * b.gap + b.size * 1.3 }, art: rows.map((r, i) => T(b.at[0], b.at[1] + i * b.gap, esc(r), { f: b.letters.font, s: b.size, w: b.letters.weight, c: b.colour })).join('') }];
  };
  /** The band stays when slides change, and only its words are others. */
  const foot = (t: number, tall: boolean, viewer?: Viewer): Bit[] => {
    const { W, H } = frameOf(tall, o.played), { band } = at(tall), { px, gap } = saying(tall, o.played), rows = linesOf(bare.words(t, viewer), tall, o.say, o.played), y = o.played ? 0 : H - band, [ground, ink] = o.played ? ['raised', 'ink'] : ['ink', 'bg'];
    return band ? [{ id: 'band', like: '', place: { x: 0, y, w: W, h: band }, art: rect(0, y, W, band, ground) }, { art: rows.map((r, i) => T(W / 2, y + band / 2 + (i - (rows.length - 1) / 2) * gap + px * .35, esc(r), { f: o.say.font, s: px, w: o.say.weight, a: 'middle', c: ink })).join('') }] : [];
  };
  /** All that is on the slide. A background that would end before the slide does is drawn as large as the slide. */
  const bits = (t: number, tall: boolean, viewer?: Viewer): Bit[] => {
    const { W, H } = frameOf(tall, o.played), { k, dx, dy } = at(tall), ground = rect(0, 0, W, H, 'bg'), covers = dx <= 0 && dy <= 0 && dx + W * k >= W && dy + size(tall).H * k >= H;
    return [{ id: 'ground', like: ground, art: ground }, ...bare.bits(t, tall, viewer).filter(b => b.art).map((b): Bit => {
      if (b.id === 'ground') return b.art === rect(0, 0, W, size(tall).H, 'bg') ? { art: '' } : { id: 'background', like: b.art, ...(covers ? { place: { x: dx, y: dy, w: W * k, h: size(tall).H * k }, art: moved(tall, b.art) } : { place: { x: 0, y: 0, w: W, h: H }, art: H > size(tall).H ? spread(b.art, W, size(tall).H, H) : b.art }) };
      const art = moved(tall, b.art), p = b.place; return p ? { ...b, art, place: { x: p.x * k + dx, y: p.y * k + dy, w: p.w * k, h: p.h * k } } : { ...b, like: art, art };
    }), ...titled(tall), ...foot(t, tall, viewer)];
  };
  let label: string | undefined;
  return {
    ...film, bare: undefined, slide: undefined, bits: (t, tall, viewer) => bits(t, tall, viewer),
    frame(t, tall, viewer) {
      const { W, H } = frameOf(tall, o.played), picture = svg(W, H, label ??= apart(bare.frame(t, tall)).label, bits(t, tall, viewer).map(b => b.art).join(''));
      return viewer && !viewer.plain ? picture.replace('role="img"', 'role="group"') : picture;
    },
    ...(bare.dials ? { dials: (t: number, viewer?: Viewer, tall = false) => {
      const { k, dx, dy } = at(tall), to = ([x, y]: P): P => [x * k + dx, y * k + dy];
      return bare.dials!(t, viewer, tall).map(d => d.handle ? { ...d, handle: { at: to(d.handle.at), where: (n: number) => to(d.handle!.where(n)) } } : d);
    } } : {}),
  };
}

/** What nobody could read from the back, in words, or nothing. */
export function small(film: Film, o: Around): string[] {
  return !film.bare ? [] : [false, true].flatMap(tall => { const { k, whole } = room(film, tall, o), px = size(tall).label * k; return px < LEAST ? [`its letters would be ${Math.floor(px)} high in the ${tall ? 'tall' : 'wide'} version, and it takes ${LEAST} to read them from the back: ${whole ? 'its camera moves, so all of its frame has to fit. Leave out the title, or fill' : 'show fewer steps, a smaller scene, or no title'}`] : []; });
}
