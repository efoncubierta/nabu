import { size, letters, wide } from './boxes.ts';
import { T, clamp, ease, esc, rect, svg } from './draw.ts';
import type { Film } from './player.ts';
import type { Block, Style } from './style.ts';

/**
 * Decks: slides described as data. A slide either plays a scene, one step at a time, or shows words
 * in one of the style's layouts. Both become films, so whatever plays them needs to know only films.
 */

/** What the speaker reads. */
type Notes = { /** What the speaker reads. One text for the slide, or one for each stop. */ notes?: string | string[] };
export interface SceneSlide extends Notes { /** The id of a scene. */ scene: string; /** The first and last step to play, counting from 1. */ from?: number; to?: number }
export interface WordSlide<Part extends string = string> extends Notes {
  layout: 'title' | 'section' | 'statement' | 'points' | 'close';
  /** Lines break by themselves. A line break in the title is kept in the wide version. */
  title: string; text?: string;
  /** For the points layout: they arrive one at a time. */
  points?: string[];
  /** The part to draw beside the words. */
  part?: Part;
}
/** Code, and what to say about it: first all of it, then one mark at a time. */
export interface CodeSlide extends Notes {
  layout: 'code'; title: string;
  /** Shared indentation is taken away, so it can be indented along with the deck. */
  code: string;
  /** lines is one line or the first and last, counting from 1. */
  marks?: { lines: number | [first: number, last: number]; say: string }[];
}
export interface Option<Part extends string = string> { name: string; text: string; /** Up to three. */ parts?: Part[]; /** Which one is right. Leave it out if that is up to the audience. */ verdict?: 'yes' | 'no' }
/** Two options side by side. The second one arrives with a click. */
export interface CompareSlide<Part extends string = string> extends Notes { layout: 'compare'; title: string; sides: [Option<Part>, Option<Part>] }
type Told<Part extends string = string> = WordSlide<Part> | CodeSlide | CompareSlide<Part>;
export interface Deck<Part extends string = string> { id: string; title: string; /** A short line at the foot of slides with words. */ sign?: string; slides: (SceneSlide | Told<Part>)[] }

/** A deck ready to play. A stop is a moment where the talk waits for the speaker. */
export interface Slide { name: string; film: Film; /** The steps of the film to stop at. */ stops: number[]; notes: string[] }
export interface Show { id: string; title: string; slides: Slide[] }

export function decks(style: Style, films: Record<string, Film>) {
  /** Breaks a text into lines that fit. */
  const wrap = (text: string, b: Block): string[] => {
    const out: string[] = [];
    for (const word of text.split(/\s+/)) { const longer = out.length ? `${out.at(-1)} ${word}` : word; if (out.length && wide(longer, b.size, b.letters) <= b.room) out[out.length - 1] = longer; else out.push(word); }
    return out;
  };
  const flat = (s: string) => s.replace(/\s+/g, ' ');
  const LAST = 60;
  /** Code without the indentation it shares, or the blank lines around it. */
  const rowsOf = (code: string): string[] => {
    const rows = code.replace(/\t/g, '    ').replace(/^(\s*\n)+|\s+$/g, '').split('\n').map(r => r.trimEnd()), shared = Math.min(...rows.filter(Boolean).map(r => r.search(/\S/)));
    return rows.map(r => r.slice(shared));
  };
  const linesOf = (m: { lines: number | [number, number] }): [number, number] => typeof m.lines === 'number' ? [m.lines, m.lines] : m.lines;

  /** Something on a slide: a block of words, or a drawing. It is there from one stop to another. */
  type Piece = { what: string; from?: number; to?: number; art?: string; b?: Block; rows?: string[]; y?: number; colour?: string };
  const stopsOf = (s: Told): number => s.layout === 'code' ? 1 + (s.marks?.length ?? 0) : s.layout === 'compare' ? s.sides.length : Math.max(1, s.points?.length ?? 0);

  /** Everything on a slide, in the order it is drawn. */
  function pieces(s: Told, tall: boolean, count = 1, sign?: string): Piece[] {
    const title = (b: Block): Piece => ({ what: 'the title', b, rows: (tall ? [s.title] : s.title.split('\n')).flatMap(r => wrap(r, b)), y: b.at[1] });
    if (s.layout === 'code') {
      const rows = rowsOf(s.code), l = style.slides.code({ lines: rows.length, aside: !!s.marks?.length, tall, sign }), { at: [, y0], gap, size: px } = l.text;
      return [{ what: 'the art', art: l.art }, title(l.title), { what: 'the code', b: l.text, rows, y: y0 }, ...(s.marks ?? []).flatMap((m, i): Piece[] => {
        const [a, z] = linesOf(m), one = { from: i + 1, to: i + 1 }, top = y0 + (a - 1) * gap - px * .35 - gap / 2, bottom = top + (z - a + 1) * gap, words = wrap(m.say, l.note);
        const middle = (top + bottom) / 2 + l.note.size * .35, y = l.beside ? Math.min(middle, l.note.floor - (words.length - 1) * l.note.gap) : l.note.at[1];
        return [{ what: 'the band', ...one, art: l.band(top, bottom) }, { what: `lines ${a} to ${z}`, ...one, b: l.text, rows: rows.slice(a - 1, z), y: y0 + (a - 1) * gap, colour: l.marked }, { what: `what is said about line ${a}`, ...one, b: l.note, rows: words, y }];
      })];
    }
    if (s.layout === 'compare') {
      const l = style.slides.compare({ sides: s.sides.map(({ parts = [], verdict }) => ({ parts, verdict })), tall, sign });
      return [{ what: 'the art', art: l.art }, title(l.title), ...l.sides.flatMap((side, i): Piece[] => [{ what: 'the box', from: i, art: side.art }, { what: `the name of option ${i + 1}`, from: i, b: side.name, rows: wrap(s.sides[i].name, side.name), y: side.name.at[1] }, { what: `the text of option ${i + 1}`, from: i, b: side.text, rows: wrap(s.sides[i].text, side.text), y: side.text.at[1] }])];
    }
    const l = style.slides[s.layout]({ part: s.part, count, tall, sign }), out: Piece[] = [{ what: 'the art', art: l.art }, title(l.title)];
    if (s.text) out.push({ what: 'the text', b: l.text, rows: wrap(s.text, l.text), y: l.text.at[1] });
    let y = l.text.at[1];
    (s.points ?? []).forEach((p, i) => { const rows = wrap(p, l.text); out.push({ what: `point ${i + 1}`, from: i, art: l.mark?.([l.text.at[0], y], i + 1), b: l.text, rows, y }); y += rows.length * l.text.gap + l.text.size * .8; });
    return out;
  }

  /** What is new at each stop, in words. The first also has the title. */
  const told = (s: Told): string[] => s.layout === 'code' ? ['', ...(s.marks ?? []).map(m => m.say)] : s.layout === 'compare' ? s.sides.map(o => `${o.name}: ${o.text}`) : s.points ?? [s.text ?? ''];

  function wordFilm(s: Told, count: number, sign?: string): Film {
    const beat = style.motion.grow + .4, title = flat(s.title), say = told(s);
    const beats = say.map((w, i) => ({ from: i * beat, rest: (i + 1) * beat - .01, name: w || title, say: (i ? [w] : [title, w]).filter(Boolean) }));
    const alt = esc([title, ...(s.layout === 'code' ? rowsOf(s.code) : []), ...say].filter(Boolean).join(s.layout === 'code' ? '\n' : '. '));
    return {
      end: say.length * beat, beats,
      frame(t, tall) {
        // What stays only for one stop waits until the last one has left, so their words never mix.
        const { W, H } = size(tall), part = (n: number) => clamp((t - n * beat) / style.motion.grow), come = (n: number) => ease(part(n)), after = (n: number) => ease((part(n) - .45) / .55), gone = (n: number) => ease(part(n) / .45);
        return svg(W, H, alt, rect(0, 0, W, H, 'bg') + pieces(s, tall, count, sign).map(({ from, to, art = '', b, rows = [], y = 0, colour }) => {
          const on = (from === undefined ? 1 : to === undefined ? come(from) : after(from)) * (to === undefined ? 1 : 1 - gone(to + 1)); if (on <= 0) return '';
          const all = art + (b ? rows.map((r, i) => T(b.at[0], y + i * b.gap, esc(r), { f: b.letters.font, s: b.size, w: b.letters.weight, c: colour ?? b.colour })).join('') : '');
          return on < 1 ? `<g opacity="${Math.round(on * 100) / 100}">${all}</g>` : all;
        }).join(''));
      },
    };
  }

  /** What would go wrong in front of people. Empty means clean. */
  function findings(d: Deck): { message: string; /** It can be drawn, only not well. */ fits: boolean }[] {
    const out: { message: string; fits: boolean }[] = [];
    if (!d.title) out.push({ message: 'the deck has no title', fits: true });
    if (!d.slides.length) out.push({ message: 'the deck has no slides', fits: false });
    if (d.slides.length > LAST) out.push({ message: `${d.slides.length} slides is a hostage situation`, fits: true });
    d.slides.forEach((s, i) => {
      const say = (m: string, fits = false) => out.push({ message: `slide ${i + 1}: ${m}`, fits }); let stops = 1;
      if ('scene' in s) {
        const film = films[s.scene]; if (!film) return say(`there is no scene called ${s.scene}`);
        const from = s.from ?? 1, to = s.to ?? film.beats.length;
        if (!(from >= 1 && from <= to && to <= film.beats.length)) return say(`${s.scene} has steps 1 to ${film.beats.length}, not ${from} to ${to}`);
        stops = to - from + 1;
      } else {
        if (!Object.hasOwn(style.slides, s.layout)) return say(`there is no layout called ${s.layout}`);
        const drawn = s.layout === 'compare' ? s.sides.flatMap(o => o.parts ?? []) : s.layout === 'code' ? [] : s.part ? [s.part] : [], unknown = drawn.find(p => !Object.hasOwn(style.parts, p));
        if (unknown) return say(`there is no part called ${unknown}`);
        if (s.layout === 'code') {
          const n = rowsOf(s.code).length, off = (s.marks ?? []).find(m => { const [a, z] = linesOf(m); return !(a >= 1 && a <= z && z <= n); });
          if (off) return say(`the code has lines 1 to ${n}, not ${linesOf(off).join(' to ')}`);
        } else if (s.layout === 'compare') {
          if (s.sides.length !== 2) return say(`it compares ${s.sides.length} options, not 2`);
          if (s.sides.some(o => (o.parts?.length ?? 0) > 3)) return say('an option has more than three parts');
        } else {
          if ((s.layout === 'points') !== !!s.points?.length) return say('points go with the points layout, and only there');
          if (s.points && s.text) say('a slide has points or a text, not both');
        }
        stops = stopsOf(s);
        for (const tall of [false, true]) for (const { what, b, rows = [], y = 0 } of pieces(s, tall)) {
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
  /** With anyway, a slide can have too many words. It never can show something that doesn't exist. */
  function show(d: Deck, anyway = false): Show {
    const wrong = findings(d).filter(f => !anyway || !f.fits).map(f => f.message); if (wrong.length) throw new Error(`Deck ${d.id}: ${wrong.join('; ')}`);
    const seen: Record<string, number> = {};
    return { id: d.id, title: d.title, slides: d.slides.map((s): Slide => {
      const film = 'scene' in s ? films[s.scene] : wordFilm(s, seen[s.layout] = (seen[s.layout] ?? 0) + 1, d.sign);
      const from = 'scene' in s ? s.from ?? 1 : 1, to = 'scene' in s ? s.to ?? film.beats.length : film.beats.length, stops = Array.from({ length: to - from + 1 }, (_, i) => from - 1 + i);
      return { film, stops, name: 'scene' in s ? (film.beats[from - 1].say ?? []).join(' ') || film.beats[from - 1].name || s.scene : flat(s.title), notes: stops.map((_, i) => (Array.isArray(s.notes) ? s.notes[i] : s.notes) ?? '') };
    }) };
  }
  return { show, checkDeck, findings };
}
