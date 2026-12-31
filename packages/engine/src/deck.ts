import { size, letters, wide } from './boxes.ts';
import { type Bit, CHANGES, type Change } from './change.ts';
import { T, clamp, ease, esc, rect, svg } from './draw.ts';
import { type Around, filled, laid, small, spread } from './fill.ts';
import { FILLS, type Fill, counted, fitted, large, layouts, lone } from './layouts.ts';
import { FRAMES, type Frame, type Picture, QUIET, amiss, behind, chip, cover, framed, inside, placed, pointed, rim } from './photos.ts';
import type { Film } from './player.ts';
import type { Block, Motion, Place, Style } from './style.ts';

/**
 * Decks: slides described as data. A slide either plays a scene, one step at a time, or shows words
 * in one of the style's layouts. Both become films, so whatever plays them needs to know only films.
 */

type Arriving = { /** How what arrives on the slide does so: its points, its marks or its options, or its words if it has none of those. Leave it out for most slides. Lines of code only fade, or are drawn. */ motion?: Motion };
/** What every slide can have: what the speaker reads, and how it comes. */
type Notes = { /** How it takes the place of the slide before it, if not in the way of the whole deck. */ change?: Change; /** What the speaker reads. One text for the slide, or one for each stop. */ notes?: string | string[] };
export interface SceneSlide extends Notes { /** The id of a scene. */ scene: string; /** The first and last step to play, counting from 1. */ from?: number; to?: number; /** The drawing gets as large as the slide allows, and what each step says goes to a band at the foot. */ fill?: boolean; /** A title above the drawing. It needs fill. */ title?: string }
export interface WordSlide<Part extends string = string> extends Notes, Arriving {
  layout: 'title' | 'section' | 'statement' | 'points' | 'close';
  /** Lines break by themselves. A line break in the title is kept in the wide version. */
  title: string; text?: string;
  /** For the points layout: they arrive one at a time. */
  points?: string[];
  /** The part to draw beside the words. */
  part?: Part;
  /** One of the pictures of the deck, behind the words. Not with points, and not with a part. */
  picture?: string;
  /** For a few words, and not for points: they get as large as they can, and the part goes off the edge. With true it is beside the words, or below them on a phone. foot is a horizon that rises from below, and corner is something that leaves by the top. */
  fill?: Fill;
}
/** Code, and what to say about it: first all of it, then one mark at a time. */
export interface CodeSlide extends Notes, Arriving {
  layout: 'code'; title: string;
  /** Shared indentation is taken away, so it can be indented along with the deck. */
  code: string;
  /** lines is one line or the first and last, counting from 1. */
  marks?: { lines: number | [first: number, last: number]; say: string }[];
}
export interface Option<Part extends string = string> { name: string; text: string; /** Up to three. */ parts?: Part[]; /** Which one is right. Leave it out if that is up to the audience. */ verdict?: 'yes' | 'no' }
/** Two options side by side. The second one arrives with a click. */
export interface CompareSlide<Part extends string = string> extends Notes, Arriving { layout: 'compare'; title: string; sides: [Option<Part>, Option<Part>] }
/** One large number, with what it means as its title. If there is one number in it, it counts up. */
export interface NumberSlide extends Notes, Arriving { layout: 'number'; /** With its sign and its unit, as it is written: 97 %. */ number: string; title: string }
/** What somebody said. The title is what, without quotation marks. */
export interface QuoteSlide extends Notes, Arriving { layout: 'quote'; title: string; /** Who said it, and where. */ by: string }
export interface Card<Part extends string = string> { name: string; text?: string; part?: Part }
/** Two to four things side by side. They arrive one at a time. */
export interface CardsSlide<Part extends string = string> extends Notes, Arriving { layout: 'cards'; title: string; cards: Card<Part>[] }
/** A photo or a screenshot. First all of it, and then one mark at a time. */
export interface PictureSlide extends Notes, Arriving {
  layout: 'picture';
  /** One of the pictures of the deck. */ picture: string;
  /** Without a title, and without marks, it goes to the edges if that doesn't cut much off. */ title?: string;
  /** For a screenshot: the window of a program, or a phone. */ frame?: Frame;
  /** What to look at, and what to say about it. at is a box: how far from the left and from the top, how wide and how high, each from 0 to 1. */
  marks?: { at: [x: number, y: number, w: number, h: number]; say: string }[];
}
type Told<Part extends string = string> = WordSlide<Part> | CodeSlide | CompareSlide<Part> | NumberSlide | QuoteSlide | CardsSlide<Part> | PictureSlide;
export interface Deck<Part extends string = string> { id: string; title: string; /** A short line at the foot of slides with words. */ sign?: string; /** How one slide takes the place of another: cut, which is what it does without this; fade; push, from the side; zoom, into it; or carry, where what both slides have moves to its new place. */ change?: Change; /** What is behind the slides with words: one of the backgrounds of the style or of a kit. A scene says its own. */ background?: string; /** Photos and screenshots, by the name that slides use. */ pictures?: Record<string, Picture>; slides: (SceneSlide | Told<Part>)[] }

/** A deck ready to play. A stop is a moment where the talk waits for the speaker. */
export interface Slide { name: string; film: Film; /** The steps of the film to stop at. */ stops: number[]; notes: string[]; /** How it comes after the one before it, and in how many seconds. Without it, at once. */ change?: { how: Change; time: number } }
export interface Show { id: string; title: string; slides: Slide[] }

export function decks(style: Style, films: Record<string, Film>) {
  /** Breaks a text into lines that fit. */
  const wrap = (text: string, b: Block): string[] => {
    const out: string[] = [];
    for (const word of text.split(/\s+/)) { const longer = out.length ? `${out.at(-1)} ${word}` : word; if (out.length && wide(longer, b.size, b.letters) <= b.room) out[out.length - 1] = longer; else out.push(word); }
    return out;
  };
  const more = layouts(style), OWN = ['number', 'quote', 'cards', 'picture'];
  /** The first view of the style that has a background. */
  const behindOf = (id: string) => Object.values(style.views).find(v => v.backgrounds.includes(id));
  type Book = Record<string, Picture>;
  const flat = (s: string) => s.replace(/\s+/g, ' ');
  const LAST = 60;
  /** Code without the indentation it shares, or the blank lines around it. */
  const rowsOf = (code: string): string[] => {
    const rows = code.replace(/\t/g, '    ').replace(/^(\s*\n)+|\s+$/g, '').split('\n').map(r => r.trimEnd()), shared = Math.min(...rows.filter(Boolean).map(r => r.search(/\S/)));
    return rows.map(r => r.slice(shared));
  };
  const linesOf = (m: { lines: number | [number, number] }): [number, number] => typeof m.lines === 'number' ? [m.lines, m.lines] : m.lines;

  /** Something on a slide: a block of words, or a drawing. It is there from one stop to another. */
  type Piece = { what: string; from?: number; to?: number; art?: string; b?: Block; rows?: string[]; y?: number; colour?: string; /** Where its art is. */ place?: Place; /** It belongs where it is, so it never moves. */ still?: boolean; /** It reaches the edges, behind everything. */ whole?: true; /** What it is on other slides too. */ known?: Partial<Bit> };
  const stopsOf = (s: Told): number => s.layout === 'code' || s.layout === 'picture' ? 1 + (s.marks?.length ?? 0) : s.layout === 'compare' ? s.sides.length : s.layout === 'cards' ? s.cards.length : s.layout === 'number' || s.layout === 'quote' ? 1 : Math.max(1, s.points?.length ?? 0);
  /** What a slide is called. */
  const called = (s: Told, book: Book): string => flat(s.layout === 'number' ? `${s.number} ${s.title}` : s.title ?? book[(s as PictureSlide).picture]?.alt ?? '');

  /** What a style has under all its slides, if it has one. */
  const sheet = (tall: boolean) => sheets[tall ? 1 : 0] ??= style.slides.points({ count: 1, tall, plain: true }).art, sheets: string[] = [];
  /** What makes use of a frame of any height by itself. */
  const grows = (s: Told): boolean => s.layout === 'cards' && s.cards.some(c => c.part) || 'fill' in s && !!s.fill;
  /** Everything on a slide, in the order it is drawn. here is how far a number has counted, and come how far each mark on a picture has. */
  function pieces(s: Told, tall: boolean, book: Book, { count = 1, sign, here = 1, come = [], H = size(tall).H }: { count?: number; sign?: string; here?: number; come?: number[]; /** How high the frame is, for what can fill it. */ H?: number } = {}): Piece[] {
    /** What the style has at the foot stays there when the frame has another height. */
    const foot = (art: string) => { const rest = sheet(tall) ? art.replace(sheet(tall), '') : art; return (rest === art ? '' : sheet(tall)) + (rest && H !== size(tall).H ? `<g transform="translate(0 ${H - size(tall).H})">${rest}</g>` : rest); };
    const title = (b: Block): Piece => ({ what: 'the title', b, rows: (tall ? [s.title!] : s.title!.split('\n')).flatMap(r => wrap(r, b)), y: b.at[1] });
    if (s.layout === 'code') {
      const rows = rowsOf(s.code), l = style.slides.code({ lines: rows.length, aside: !!s.marks?.length, tall, sign }), { at: [, y0], gap, size: px } = l.text;
      return [{ what: 'the art', art: l.art }, title(l.title), { what: 'the code', b: l.text, rows, y: y0 }, ...(s.marks ?? []).flatMap((m, i): Piece[] => {
        const [a, z] = linesOf(m), one = { from: i + 1, to: i + 1 }, top = y0 + (a - 1) * gap - px * .35 - gap / 2, bottom = top + (z - a + 1) * gap, words = wrap(m.say, l.note);
        const middle = (top + bottom) / 2 + l.note.size * .35, y = l.beside ? Math.min(middle, l.note.floor - (words.length - 1) * l.note.gap) : l.note.at[1];
        return [{ what: 'the band', ...one, still: true, place: { x: l.text.at[0] - 20, y: top, w: l.text.room + 40, h: bottom - top }, art: l.band(top, bottom) }, { what: `lines ${a} to ${z}`, ...one, still: true, place: { x: l.text.at[0] - 20, y: top, w: l.text.room + 40, h: bottom - top }, b: l.text, rows: rows.slice(a - 1, z), y: y0 + (a - 1) * gap, colour: l.marked }, { what: `what is said about line ${a}`, ...one, b: l.note, rows: words, y }];
      })];
    }
    if (s.layout === 'compare') {
      const l = style.slides.compare({ sides: s.sides.map(({ parts = [], verdict }) => ({ parts, verdict })), tall, sign });
      return [{ what: 'the art', art: l.art }, title(l.title), ...l.sides.flatMap((side, i): Piece[] => [{ what: 'the box', from: i, art: side.art, place: side.place }, { what: `the name of option ${i + 1}`, from: i, b: side.name, rows: wrap(s.sides[i].name, side.name), y: side.name.at[1] }, { what: `the text of option ${i + 1}`, from: i, b: side.text, rows: wrap(s.sides[i].text, side.text), y: side.text.at[1] }])];
    }
    /** Whose a picture is, in small words that end at x. */
    const whose = (p: Picture, x: number, y: number, over: boolean): Piece[] => { if (!p.by) return []; const letters = style.letters.note, px = tall ? 20 : 18, w = wide(p.by, px, letters), at: [number, number] = [Math.max(24, x - w), y]; return [{ what: 'whose the picture is', b: { at, size: px, gap: px * 1.3, room: x - 24, floor: y, letters, colour: over ? 'ink' : 'muted' }, rows: [flat(p.by)], y, ...(over ? { art: chip(at, w, px) } : {}) }]; };
    if (s.layout === 'picture') {
      const p = book[s.picture]!, { W, H } = size(tall), frame = s.frame ?? 'none', marks = s.marks ?? [], all = { x: 0, y: 0, w: W, h: H }, whole = cover(all, p.w!, p.h!);
      if (!s.title && !marks.length && frame === 'none' && whole.lost < .2) return [{ what: 'the picture', whole: true, art: placed(p, all, whole.seen) }, ...whose(p, W - 28, H - 24, true)];
      const l = style.slides.points({ count, tall, sign, plain: true }), words = style.slides.points({ count, tall, plain: true }).text, top = s.title ? tall ? 210 : 172 : 48, m = l.title.at[0], small = (words: string, px: number) => wide(words, px, style.letters.note);
      // The sign of the deck has the line at the foot. Whose the picture is goes above it if both don't fit there.
      const above = !!p.by && !!sign && m + small(sign, 24) + 40 > W - m - small(p.by, tall ? 20 : 18), foot = (tall ? 880 : 640) - (above ? 30 : 0), [head, side] = rim(frame);
      const room = (y: number, w: number, bottom: number) => inside({ x: m + side, y: y + head, w: w - 2 * side, h: bottom - y - head - side }, p.w!, p.h!), first = room(top, W - 2 * m, foot), then = tall ? room(top, W - 2 * m, 640) : room(top, 800, foot), k = come[0] ?? 0;
      // It makes room for what is said about it.
      const at = { x: first.x + (then.x - first.x) * k, y: first.y + (then.y - first.y) * k, w: first.w + (then.w - first.w) * k, h: first.h + (then.h - first.h) * k }, { under, over } = framed(frame, at);
      return [{ what: 'the art', art: l.art }, ...(s.title ? [title(l.title)] : []), { what: 'the picture', art: under + pointed(p, at, marks.map(x => x.at), come) + over }, ...whose(p, W - m, above ? foot + 24 : tall ? 924 : 676, false), ...marks.map((x, i): Piece => {
        const b: Block = tall ? { ...words, at: [m, 706], size: 30, gap: 40, room: W - 2 * m, floor: foot, colour: undefined } : { ...words, at: [896, 0], size: 28, gap: 38, room: 1280 - 896 - 48, floor: foot - 10, colour: undefined }, rows = wrap(x.say, b), y = tall ? 706 : Math.max(top + 30, (then.y + then.h / 2) - (rows.length - 1) * b.gap / 2 + 10);
        return { what: `what is said about mark ${i + 1}`, from: i + 1, to: i + 1, b, rows, y };
      })];
    }
    if (s.layout === 'number') {
      const l = more.number({ tall, sign }), b = fitted(s.number, l.number);
      return [{ what: 'the art', art: l.art }, { what: 'the number', b, rows: [counted(s.number, here)], y: b.at[1] }, { what: 'the title', b: l.text, rows: wrap(s.title, l.text), y: l.text.at[1] }];
    }
    if (s.layout === 'quote') {
      // It stands in the middle, whatever its length.
      const l = more.quote({ tall, sign }), larger = [1.4, 1.2, 1].map(k => ({ ...l.title, size: l.title.size * k, gap: l.title.gap * k })), b = larger.find(x => wrap(s.title, x).length <= 3) ?? l.title, rows = wrap(s.title, b), by = wrap(s.by, l.by), high = (rows.length - 1) * b.gap + b.size * .2 + 56 + (by.length - 1) * l.by.gap, y = Math.max(l.title.at[1], (size(tall).H - high) / 2 + b.size * .3), under = y + (rows.length - 1) * b.gap + b.size * .2 + 56;
      return [{ what: 'the art', art: l.art }, { what: 'the title', b, rows, y, art: l.line(y - b.size * .75, y + (rows.length - 1) * b.gap + b.size * .2) }, { what: 'who said it', b: l.by, rows: by, y: under }];
    }
    if (s.layout === 'cards') {
      const boxes = (o: { cards: (string | undefined)[]; tall: boolean; sign?: string; room?: number }): { all: Piece[]; fits: boolean } => {
      const first = more.cards(o), names = s.cards.map((c, i) => wrap(c.name, first.cards[i]!.name)), lines = tall ? 0 : Math.max(...names.map(r => r.length));
      const start = (card: typeof first.cards[number], i: number) => card.name.at[1] + ((lines || names[i]!.length) - 1) * card.name.gap + card.text.size * 1.65;
      // The boxes are as high as the longest of them needs.
      const l = more.cards({ ...o, high: Math.max(...first.cards.map((card, i) => { const c = s.cards[i]!; return (c.text ? start(card, i) + (wrap(c.text, card.text).length - 1) * card.text.gap : card.name.at[1] + (names[i]!.length - 1) * card.name.gap) - card.place.y + 34; })) });
      const down = l.cards.map((card, i) => { const c = s.cards[i]!, n = card.name, end = c.text ? start(card, i) + (wrap(c.text, card.text).length - 1) * card.text.gap : n.at[1] + (names[i]!.length - 1) * n.gap; return o.room ? Math.max(0, (card.place.h - (end - n.at[1] + n.size)) / 2 - (n.at[1] - n.size * .8 - card.place.y)) : 0; });
      const all = [{ what: 'the art', art: foot(l.art) }, title(l.title), ...l.cards.flatMap((card, i): Piece[] => {
        const c = s.cards[i]!, n = card.name;
        return [{ what: 'the box', from: i, art: card.art, place: card.place }, { what: `the name of card ${i + 1}`, from: i, b: n, rows: names[i]!, y: n.at[1] + down[i]! }, ...(c.text ? [{ what: `the text of card ${i + 1}`, from: i, b: card.text, rows: wrap(c.text, card.text), y: start(card, i) + down[i]! }] : [])];
      })];
      return { all, fits: all.every(({ b, rows = [], y = 0 }) => !b || y + (rows.length - 1) * b.gap <= b.floor && rows.every(r => wide(r, b.size, b.letters) <= b.room)) };
      };
      // Tall there is room for larger drawings, if the words still have theirs. They stand in the middle of their box.
      const o = { cards: s.cards.map(c => c.part), tall, sign }, roomy = tall ? boxes({ ...o, room: H }) : undefined;
      return roomy?.fits ? roomy.all : boxes(o).all;
    }
    if (grows(s) && 'fill' in s) {
      const l = large(style, { title: s.title, text: s.text, part: s.part, fill: s.fill!, tall, H, count: s.layout === 'section' ? count : undefined }, wrap), kind = s.part!;
      const known: Partial<Bit> | undefined = l.part && { id: `part:${kind}`, like: `${kind}  {}`, also: Object.keys({ '': 0, ...style.views }).map(v => `${v} ${kind} 0`), place: l.part.place };
      return [{ what: 'the art', art: foot(style.slides.points({ count, tall, sign: s.fill === true && !(tall && s.part) ? sign : undefined, plain: true }).art) }, ...(l.part ? [{ what: 'the part', art: l.part.art, place: l.part.place, known }] : []), { what: 'the title', art: l.count, b: l.title, rows: l.rows, y: l.title.at[1] }, ...(l.said.length ? [{ what: 'the text', b: l.text, rows: l.said, y: l.text.at[1] }] : [])];
    }
    const seen = s.picture ? book[s.picture] : undefined, look = style.slides[s.layout]({ part: s.part, count, tall, sign });
    // Words over a picture stay where it was made quiet for them, in the colour that can be read there.
    const quiet = (b: Block): Block => ({ ...b, colour: 'ink', ...(tall ? { floor: Math.min(b.floor, QUIET.tall) } : { room: Math.min(b.room, QUIET.wide - b.at[0]) }) }), l = seen ? { ...look, title: quiet(look.title), text: quiet(look.text) } : look;
    const out: Piece[] = [{ what: 'the art', art: seen ? behind(seen, tall) : l.art, ...(seen && { whole: true }) }, title(l.title), ...(seen ? whose(seen, size(tall).W - 28, size(tall).H - 24, true) : [])];
    if (s.text) out.push({ what: 'the text', b: l.text, rows: wrap(s.text, l.text), y: l.text.at[1] });
    let y = l.text.at[1];
    (s.points ?? []).forEach((p, i) => { const rows = wrap(p, l.text); out.push({ what: `point ${i + 1}`, from: i, art: l.mark?.([l.text.at[0], y], i + 1), b: l.text, rows, y, ...(l.mark && { place: { x: l.text.at[0] - l.text.size * 2.4, y: y - l.text.size, w: l.text.size, h: l.text.size * 1.2 } }) }); y += rows.length * l.text.gap + l.text.size * .8; });
    return out;
  }

  /** What goes around a scene that fills its slide. Its title has the place that titles have in the style. */
  const outside = (s: SceneSlide, from: number, to: number, told = false): Around => ({ from, to, say: style.letters.say, ...(told ? { lead: (tall: boolean): Block => {
    const { title: b } = style.slides.points({ count: 1, tall }), title = s.title ? wrap(s.title, b).length : 0, k = title ? .6 : .85, one = { ...b, size: Math.round(b.size * k), gap: Math.round(b.gap * k) };
    return title ? { ...one, at: [b.at[0], b.at[1] + (title - 1) * b.gap + one.gap * 1.15] } : one;
  } } : {}), ...(s.title ? { title: (tall: boolean) => { const { title: block } = style.slides.points({ count: 1, tall }); return { block, rows: wrap(s.title!, block) }; } } : {}) });
  /** The least room that holds some pieces. */
  function around(all: Piece[]): Place {
    const each = all.flatMap(({ b, rows = [], y = 0, place }): Place[] => [...(place ? [place] : []), ...(b && rows.length ? [{ x: b.at[0], y: y - b.size, w: Math.max(...rows.map(r => wide(r, b.size, b.letters))), h: (rows.length - 1) * b.gap + b.size * 1.3 }] : [])]);
    if (!each.length) return { x: 0, y: 0, w: 0, h: 0 };
    const x = Math.min(...each.map(p => p.x)), y = Math.min(...each.map(p => p.y));
    return { x, y, w: Math.max(...each.map(p => p.x + p.w)) - x, h: Math.max(...each.map(p => p.y + p.h)) - y };
  }

  /** What is new at each stop, in words. The first also has the title. */
  const told = (s: Told): string[] => s.layout === 'picture' ? ['', ...(s.marks ?? []).map(m => m.say)] : s.layout === 'code' ? ['', ...(s.marks ?? []).map(m => m.say)] : s.layout === 'compare' ? s.sides.map(o => `${o.name}: ${o.text}`) : s.layout === 'cards' ? s.cards.map(c => [c.name, c.text].filter(Boolean).join(': ')) : s.layout === 'quote' ? [s.by] : s.layout === 'number' ? [''] : s.points ?? [s.text ?? ''];

  /** high is for a slide that fills a frame of another height by itself. */
  function wordFilm(s: Told, count: number, book: Book, sign?: string, background?: string, high?: (tall: boolean) => number): Film {
    const beat = style.motion.grow + .4, title = called(s, book), say = told(s), shown = 'picture' in s && s.picture ? book[s.picture]!.alt : '';
    const beats = say.map((w, i) => ({ from: i * beat, rest: (i + 1) * beat - .01, name: w || title, say: (i ? [w] : [title, w]).filter(Boolean) }));
    const alt = esc([title, shown === title ? '' : shown, ...(s.layout === 'code' ? rowsOf(s.code) : []), ...say].filter(Boolean).join(s.layout === 'code' ? '\n' : '. '));
    /** All that is on the slide at a moment, each with how much of it is there. */
    const bits = (t: number, tall: boolean): Bit[] => {
      // What stays only for one stop waits until the last one has left, so their words never mix.
      const { W, H: usual } = size(tall), H = high?.(tall) ?? usual, part = (n: number) => clamp((t - n * beat) / style.motion.grow), come = (n: number) => ease(part(n)), after = (n: number) => ease((part(n) - .45) / .55), gone = (n: number) => ease(part(n) / .45);
      const { motion } = s, arrive = motion && style.arrive, all = pieces(s, tall, book, { count, sign, H, here: ease(t / (beat - .01)), come: s.layout === 'picture' ? (s.marks ?? []).map((_, i) => come(i + 1)) : [] }), some = !all.some(p => p.from !== undefined);
      // On a slide where nothing arrives, its words do.
      if (arrive && some) for (const p of all) if (p.b) p.from = 0;
      // The same as behind a scene, to the letter, so that it stays where it is when slides change.
      const ground = rect(0, 0, W, H, 'bg'), below = background && background !== 'plain' ? rect(0, 0, W, usual, 'bg') + behindOf(background)!.ground(background, { x: 0, y: 0, s: 1 }, W, usual) : '';
      return [{ id: 'ground', like: ground, art: ground }, ...(below ? [{ id: 'background', like: below, place: { x: 0, y: 0, w: W, h: H }, art: H > usual ? spread(below, W, usual, H) : below }] : []), ...all.flatMap((piece): Bit[] => { const below = sheet(tall); return piece.what === 'the art' && !piece.whole && below && piece.art?.startsWith(below) ? [{ id: 'under', like: below, whole: true, art: H > usual ? spread(below, W, usual, H) : below }, bit({ ...piece, art: piece.art.slice(below.length) })] : [bit(piece)]; })];
      function bit(piece: Piece): Bit {
        const { what, from, to, art = '', b, rows = [], y = 0, colour, still, whole } = piece, known: Partial<Bit> = piece.known ?? (whole ? { ...(what === 'the art' && { id: 'art', like: art }), whole } : what === 'the title' ? { id: 'title', like: rows.join('\n'), place: around([piece]) } : what === 'the art' ? { id: 'art', like: art } : {});
        const on = (from === undefined ? 1 : to === undefined ? come(from) : after(from)) * (to === undefined ? 1 : 1 - gone(to + 1)); if (on <= 0) return { art: '' };
        const made = art + (b ? rows.map((r, i) => T(b.at[0], y + i * b.gap, esc(r), { f: b.letters.font, s: b.size, w: b.letters.weight, c: colour ?? b.colour })).join('') : '');
        // What comes at one stop comes as one thing, and the words of a slide each where they are.
        if (arrive && from !== undefined) return { ...known, art: arrive(made, around(still || some ? [piece] : all.filter(p => p.from === from && !p.still)), on, still && motion !== 'draw' ? 'fade' : motion) };
        return { ...known, art: on < 1 ? `<g opacity="${Math.round(on * 100) / 100}">${made}</g>` : made };
      }
    };
    return { end: say.length * beat, beats, bits, frame: (t, tall) => { const { W, H } = size(tall); return svg(W, high?.(tall) ?? H, alt, bits(t, tall).map(b => b.art).join('')); } };
  }

  /** What would go wrong in front of people. Empty means clean. */
  function findings(d: Deck): { message: string; /** It can be drawn, only not well. */ fits: boolean }[] {
    const out: { message: string; fits: boolean }[] = [];
    if (!d.title) out.push({ message: 'the deck has no title', fits: true });
    if (!d.slides.length) out.push({ message: 'the deck has no slides', fits: false });
    if (d.slides.length > LAST) out.push({ message: `${d.slides.length} slides is a hostage situation`, fits: true });
    if (d.change !== undefined && !CHANGES.includes(d.change)) out.push({ message: `there is no change called ${d.change}: there is ${CHANGES.join(', ')}`, fits: false });
    if (d.background !== undefined && d.background !== 'plain' && !behindOf(d.background)) out.push({ message: `there is no background called ${d.background}`, fits: false });
    const book = d.pictures ?? {}, bad = amiss(book); out.push(...bad); const broken = bad.some(x => !x.fits);
    d.slides.forEach((s, i) => {
      const say = (m: string, fits = false) => out.push({ message: `slide ${i + 1}: ${m}`, fits }); let stops = 1;
      if (s.change !== undefined && !CHANGES.includes(s.change)) return say(`there is no change called ${s.change}: there is ${CHANGES.join(', ')}`);
      if ('scene' in s) {
        const film = films[s.scene]; if (!film) return say(`there is no scene called ${s.scene}`);
        const from = s.from ?? 1, to = s.to ?? film.beats.length;
        if (!(from >= 1 && from <= to && to <= film.beats.length)) return say(`${s.scene} has steps 1 to ${film.beats.length}, not ${from} to ${to}`);
        stops = to - from + 1;
        if (s.title && !s.fill) say('a scene has a title only if it fills the slide', true);
        if (s.fill) {
          for (const why of small(film, outside(s, from, to))) say(why, true);
          if (s.title) for (const tall of [false, true]) { const { block: b, rows } = outside(s, from, to).title!(tall); if (b.at[1] + (rows.length - 1) * b.gap > b.floor || rows.some(r => wide(r, b.size, b.letters) > b.room)) say(`the title in the ${tall ? 'tall' : 'wide'} version is too long: about ${letters(rows.join(''), b.size, b.letters, b.room)} letters fit in a line`, true); }
        }
      } else {
        if (!Object.hasOwn(style.slides, s.layout) && !OWN.includes(s.layout)) return say(`there is no layout called ${s.layout}`);
        const drawn = s.layout === 'compare' ? s.sides.flatMap(o => o.parts ?? []) : s.layout === 'cards' ? s.cards.flatMap(c => c.part ?? []) : 'part' in s && s.part ? [s.part] : [], unknown = drawn.find(p => !Object.hasOwn(style.parts, p));
        if (unknown) return say(`there is no part called ${unknown}`);
        const named = 'picture' in s ? s.picture : undefined; if (named !== undefined && !Object.hasOwn(book, named)) return say(`there is no picture called ${named} in the deck`);
        if (named !== undefined && broken) return;
        const fill = (s as WordSlide).fill;
        if (fill) {
          if (!['title', 'section', 'statement', 'close'].includes(s.layout)) return say('fill is for a few words: a title, a section, a statement or a close');
          if (!FILLS.includes(fill)) return say(`there is no fill called ${fill}: there is ${FILLS.join(', ')}`);
          if (named !== undefined) return say('a picture behind the words fills the slide already: leave out fill');
          if (drawn.length && !lone(style)) return say('this style draws no parts among words: leave out fill');
        }
        if (s.layout === 'picture') {
          if (s.frame !== undefined && !FRAMES.includes(s.frame)) return say(`there is no frame called ${s.frame}: there is ${FRAMES.join(', ')}`);
          const off = (s.marks ?? []).findIndex(({ at }) => !(Array.isArray(at) && at.length === 4 && at.every(Number.isFinite) && at[0] >= 0 && at[1] >= 0 && at[2] > 0 && at[3] > 0 && at[0] + at[2] <= 1.0001 && at[1] + at[3] <= 1.0001));
          if (off >= 0) return say(`mark ${off + 1} is not inside the picture: at is how far from the left and from the top, how wide and how high, each from 0 to 1`);
        } else if (named !== undefined && (s as WordSlide).part) return say('a slide has a part or a picture behind its words, not both');
        else if (named !== undefined && s.layout === 'points') return say('points are not read well over a picture: use the layout picture, or a part');
        if (s.layout === 'picture') { /* Its marks were looked at already. */ } else if (s.layout === 'code') {
          const n = rowsOf(s.code).length, off = (s.marks ?? []).find(m => { const [a, z] = linesOf(m); return !(a >= 1 && a <= z && z <= n); });
          if (off) return say(`the code has lines 1 to ${n}, not ${linesOf(off).join(' to ')}`);
        } else if (s.layout === 'compare') {
          if (s.sides.length !== 2) return say(`it compares ${s.sides.length} options, not 2`);
          if (s.sides.some(o => (o.parts?.length ?? 0) > 3)) return say('an option has more than three parts');
        } else if (s.layout === 'cards') {
          if (s.cards.length < 2 || s.cards.length > 4) return say(`it has ${s.cards.length} cards, and there is room for two to four`);
          if (!style.more?.cards && !lone(style) && s.cards.some(c => c.part)) return say('this style draws no parts on cards: leave them out');
        } else if (s.layout === 'number') {
          if (!s.number.trim()) return say('it has no number');
          for (const tall of [false, true]) { const b = fitted(s.number, more.number({ tall }).number); if (b.size < (tall ? 80 : 110)) say(`the number in the ${tall ? 'tall' : 'wide'} version is too long: put its unit in the title`, true); }
        } else if (s.layout !== 'quote') {
          if ((s.layout === 'points') !== !!s.points?.length) return say('points go with the points layout, and only there');
          if (s.points && s.text) say('a slide has points or a text, not both');
        }
        stops = stopsOf(s);
        for (const tall of [false, true]) for (const { what, b, rows = [], y = 0 } of pieces(s, tall, book)) {
          if (!b) continue;
          const where = `${what} in the ${tall ? 'tall' : 'wide'} version`, wideRow = rows.find(r => wide(r, b.size, b.letters) > b.room);
          if (wideRow !== undefined) say(`"${wideRow.trim()}" is too long for ${where}: lines of about ${letters(wideRow, b.size, b.letters, b.room)} letters fit`, true);
          if (y + (rows.length - 1) * b.gap > b.floor) say(`${where} is too long: it takes ${rows.length} lines, and ${Math.max(1, Math.floor((b.floor - y) / b.gap) + 1)} fit, of about ${letters(rows.join(''), b.size, b.letters, b.room * rows.length)} letters`, true);
        }
      }
      if (Array.isArray(s.notes) && s.notes.length !== stops) say(`it has ${stops} stops and ${s.notes.length} notes; give one for each stop, or one text for all`, true);
    });
    return out;
  }

  const checkDeck = (d: Deck): string[] => findings(d).map(f => f.message);
  /** With anyway, a slide can have too many words. It never can show something that doesn't exist. high is for frames that aren't as high as a slide, such as those of a video, and played for one with subtitles below, where the words of a scene go above it. */
  function show(d: Deck, anyway = false, high?: (tall: boolean) => number, played = false): Show {
    const wrong = findings(d).filter(f => !anyway || !f.fits).map(f => f.message); if (wrong.length) throw new Error(`Deck ${d.id}: ${wrong.join('; ')}`);
    const seen: Record<string, number> = {};
    return { id: d.id, title: d.title, slides: d.slides.map((s, n): Slide => {
      const own = 'scene' in s ? films[s.scene].slide ?? films[s.scene] : wordFilm(s, seen[s.layout] = (seen[s.layout] ?? 0) + 1, d.pictures ?? {}, d.sign, d.background, high && grows(s) ? high : undefined), film = 'scene' in s && s.fill ? filled(own, { ...outside(s, s.from ?? 1, s.to ?? own.beats.length, played), high }) : high && ('scene' in s || !grows(s)) ? laid(own, high) : own;
      const from = 'scene' in s ? s.from ?? 1 : 1, to = 'scene' in s ? s.to ?? film.beats.length : film.beats.length, stops = Array.from({ length: to - from + 1 }, (_, i) => from - 1 + i);
      const how = s.change ?? d.change ?? 'cut';
      return { film, stops, ...(n && how !== 'cut' ? { change: { how, time: style.motion.change } } : {}), name: 'scene' in s ? s.fill && s.title || (film.beats[from - 1].say ?? []).join(' ') || film.beats[from - 1].name || s.scene : called(s, d.pictures ?? {}), notes: stops.map((_, i) => (Array.isArray(s.notes) ? s.notes[i] : s.notes) ?? '') };
    }) };
  }
  return { show, checkDeck, findings };
}
