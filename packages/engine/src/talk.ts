import { size } from './boxes.ts';
import { type Bit, between } from './change.ts';
import { type Deck, decks } from './deck.ts';
import { T, apart, esc, rect, svg } from './draw.ts';
import type { AnyScene } from './draws.ts';
import { HIGH, evenly } from './fill.ts';
import { BREATH, LEAD, held, spoken } from './filming.ts';
import type { Film, Viewer } from './player.ts';
import type { Style } from './style.ts';

/**
 * A deck as one film: every stop lasts what it takes to say or to read it, and slides change as they do in front of a room.
 * It is a pure function of the deck, of how long each sound is, and of the time.
 */

/** Letters that somebody says in a second, without hurry. */
const PACE = 15, /** The least time that a stop without a sound lasts, in seconds. */ LEAST = 3, /** The most lines of code that are waited for, one second each. */ CODE = 10;
/** The most letters of a subtitle: two lines of 42, as is usual. */
const MOST = 84;
/** How long a text is, in letters of a language like English. One of Chinese, Japanese or Korean says as much as three. */
const weight = (text: string) => [...text].reduce((n, c) => n + (/[\p{sc=Han}\p{sc=Hiragana}\p{sc=Katakana}\p{sc=Hangul}]/u.test(c) ? 3 : 1), 0);
/** How many seconds it takes to say a text. */
export const pace = (text: string): number => weight(text.trim()) / PACE;
const flat = (s: string) => s.replace(/\s+/g, ' ').trim();
const sentences = (text: string): string[] => flat(text).split(/(?<=[.!?…]["'”’»)]*)\s+|(?<=[。！？])/).filter(Boolean);

/** One text for several stops: its sentences in order, in parts of about the same length. If there are fewer sentences than stops, the last stops have none. */
export function share(text: string, stops: number): string[] {
  const all = sentences(text), out = Array.from({ length: stops }, () => [] as string[]), whole = weight(all.join('')); let done = 0, at = 0;
  all.forEach((s, i) => {
    // It goes on when this sentence belongs more to the next part, and never so late that a stop is left with nothing.
    const mine = out[at]!.length, left = all.length - i, after = stops - at - 1;
    if (mine && after && (left <= after || done + weight(s) / 2 >= whole * (at + 1) / stops)) at++;
    out[at]!.push(s); done += weight(s);
  });
  return out.map(x => x.join(' '));
}
/** What the speaker says at each stop of a slide. A list is as somebody wrote it. */
export const sharedNotes = (notes: string | string[] | undefined, stops: number): string[] => Array.isArray(notes) ? Array.from({ length: stops }, (_, i) => flat(notes[i] ?? '')) : share(notes ?? '', stops);

/** A text in pieces that can be read as a subtitle, cut after a sentence, after a comma or between two words. */
export function pieces(text: string): string[] {
  const out: string[] = [];
  for (const s of sentences(text)) {
    const words = s.split(' ').flatMap(w => weight(w) <= MOST ? [w] : [...w].reduce((a, c) => { const last = a.at(-1)!; if (weight(last + c) <= MOST) a[a.length - 1] = last + c; else a.push(c); return a; }, [''])), many = Math.ceil(weight(s) / MOST), wanted = weight(s) / many; let now = '';
    words.forEach((w, i) => {
      const longer = now ? `${now} ${w}` : w, over = weight(longer) - wanted, rest = weight(words.slice(i).join(' '));
      // Never too long, and otherwise where the sentence breathes, near the length that all of them should have.
      if (now && (weight(longer) > MOST || (many > 1 && rest > 12 && (over > wanted * .15 || (over > -wanted * .35 && /[,;:—–]$/.test(now)))))) { out.push(now); now = w; } else now = longer;
    });
    if (now) out.push(now);
  }
  // Two short sentences are read at once.
  return out.reduce<string[]>((all, s) => { const last = all.at(-1); if (last && (weight(last) < 25 || weight(s) < 25) && weight(last) + weight(s) < MOST) all[all.length - 1] = `${last} ${s}`; else all.push(s); return all; }, []);
}

export interface Subtitle { from: number; to: number; text: string }
export interface Filmed {
  /** A video of the shape that was asked for. */ film: Film;
  /** When each stop begins, in seconds. */ stops: number[];
  subtitles: Subtitle[];
  /** From when to when nothing changes, so that one picture is enough. */ still: [from: number, to: number][];
}
export interface Telling { style: Style; /** The film of a scene, once something was changed in it. */ scene(id: string, change?: (s: AnyScene) => AnyScene): Film | undefined; tall?: boolean; /** The seconds of the sound of each stop. */ said?: readonly (number | null | undefined)[]; /** The notes, written below the slide. */ written?: boolean }

const video: Viewer = { plain: true, ran: 'film' };
/** What goes on by itself does so by the time of the film. */
const viewer = (film: Film) => film.runs ? video : undefined;
/** When a step has come to rest: from then on its picture is the last one. */
function settled(film: Film, n: number, tall: boolean): number {
  const { from, rest } = film.beats[n]!, last = film.frame(rest, tall); let t = rest;
  for (const by of [.25, .05]) while (t - by > from && film.frame(t - by, tall) === last) t -= by;
  return t;
}

export function talk(d: Deck, { style, scene, tall = false, said = [], written = false }: Telling): Filmed {
  const once: Record<string, Film> = {}; for (const s of d.slides) if ('scene' in s && !once[s.scene]) { const f = scene(s.scene); if (f) once[s.scene] = f; }
  const live = decks(style, once).show(d, true); let count = 0;
  const all = live.slides.flatMap((slide, i) => { const s = d.slides[i]!, notes = sharedNotes(s.notes, slide.stops.length); return slide.stops.map((n, j) => {
    const k = count++, change = j ? undefined : slide.change, wait = change?.time ?? 0, x = said[k] || 0, beat = slide.film.beats[n]!, usual = (slide.film.beats[n + 1]?.from ?? slide.film.end) - beat.from;
    // After these two the first stop is there at once, as in front of a room: drawing it again would undo what was just carried there.
    const there = change?.how === 'carry' || change?.how === 'zoom';
    const read = flat((beat.say ?? []).join(' ')) || (j ? '' : slide.name), lines = !j && 'layout' in s && s.layout === 'code' ? Math.min(CODE, s.code.trim().split('\n').length) : 0;
    const wanted = LEAD + BREATH + (x || Math.max(pace(notes[j]!), wait + lines + pace(read), LEAST - LEAD - BREATH));
    return { i, n, change, wait, x, usual, there, wanted, note: notes[j]! };
  }); });

  // The same scenes again, with the time that each of their steps has here. One that two slides show has two films.
  const again = { ...d, slides: d.slides.map((s, i) => 'scene' in s ? { ...s, scene: String(i) } : s) }, own: Record<string, Film> = {};
  d.slides.forEach((s, i) => { if (!('scene' in s)) return; const sounds: number[] = [], least: number[] = []; for (const q of all) if (q.i === i) if (q.x && !q.there) sounds[q.n] = Math.max(.1, q.x - q.wait); else least[q.n] = q.usual + q.wanted; own[i] = scene(s.scene, x => held(spoken(x, Array.from(sounds)), least))!; });

  const area = (t: boolean): number => (t ? HIGH : size(false).H) - strip, face = style.letters.say, px = tall ? 36 : 32, gap = tall ? 46 : 40, room = size(tall).W - (tall ? 60 : 96);
  const cues = all.map(q => pieces(q.note)), rows = (text: string) => evenly(text.split(' '), px, face, room), strip = written ? Math.round(Math.max(1, ...cues.flat().map(c => rows(c).length)) * gap + px * .8) : 0;
  const show = decks(style, own).show(again, true, tall || written ? area : undefined, written);

  let t = 0; const still: Filmed['still'] = [], subtitles: Subtitle[] = [];
  const stops = all.map((q, k) => {
    const { film } = show.slides[q.i]!, beat = film.beats[q.n]!, end = settled(film, q.n, tall), first = q.there ? end : beat.from, goes = !!film.runs?.(beat.rest, video).some(r => r.on);
    // What was chosen for the eyes counts too, unless a sound takes its place. A value that goes on by itself was always chosen for them.
    const own = q.x && !q.there ? (film.beats[q.n + 1]?.from ?? film.end) - beat.from : q.x && !goes ? 0 : q.usual - (first - beat.from), from = t, to = from + Math.max(q.wanted, q.wait + own); t = to;
    if (!goes) still.push([from + q.wait + end - first, to]);
    const sum = weight(cues[k]!.join('')), long = q.x || to - from - LEAD - BREATH / 2; let at = from + LEAD;
    cues[k]!.forEach((text, n, { length }) => { const until = n === length - 1 ? to - .1 : at + long * weight(text) / sum; subtitles.push({ from: at, to: until, text }); at = until; });
    return { ...q, film, from, to, first, rest: beat.rest };
  });

  const H = area(tall), { W } = size(tall), whole = H + strip;
  /** Where the film of a stop is, some seconds after the stop began. */
  const inside = (k: number, u: number) => { const s = stops[k]!; return Math.min(s.rest, s.first + Math.max(0, u - s.wait)); };
  type Shot = { art: string; bits?: Bit[] }; const kept = new Map<number, [Shot, Shot]>();
  const shot = (k: number, at: number): Shot => { const { film } = stops[k]!, v = viewer(film); return { art: film.frame(at, tall, v), bits: film.bits?.(at, tall, v) }; };
  /** The two pictures of a change are the same all the way. */
  const both = (k: number): [Shot, Shot] => { let two = kept.get(k); if (!two) { kept.clear(); kept.set(k, two = [shot(k - 1, inside(k - 1, stops[k - 1]!.to - stops[k - 1]!.from)), shot(k, stops[k]!.first)]); } return two; };
  const at = (sec: number) => { let k = 0; while (k + 1 < stops.length && sec >= stops[k + 1]!.from - 1e-6) k++; return k; };
  function frame(sec: number): string {
    const k = at(sec), s = stops[k]!, u = Math.max(0, sec - s.from); let art: string;
    if (s.change && u < s.wait) { const [a, b] = both(k); art = between(a.art, b.art, s.change.how, u / s.wait, false, a.bits && b.bits ? { from: a.bits, to: b.bits } : undefined); }
    else art = s.film.frame(inside(k, u), tall, viewer(s.film));
    if (!strip) return art;
    const { label, body } = apart(art), now = subtitles.find(c => sec >= c.from - 1e-6 && sec < c.to - 1e-6), text = now ? rows(now.text) : [];
    return svg(W, whole, label, `<svg x="0" y="0" width="${W}" height="${H}" viewBox="0 0 ${W} ${H}">${body}</svg>${rect(0, H, W, strip, 'raised')}` + text.map((r, i) => T(W / 2, H + strip / 2 + (i - (text.length - 1) / 2) * gap + px * .35, esc(r), { f: face.font, s: px, w: face.weight, a: 'middle' })).join(''));
  }
  // What is written changes while the slide stands still.
  const cut = !written ? still : still.flatMap(([a, z]) => { const marks = [a, ...subtitles.flatMap(c => [c.from, c.to]).filter(x => x > a && x < z), z]; return marks.slice(1).map((x, i): [number, number] => [marks[i]!, x]); });
  return { film: { end: t, beats: stops.map(s => ({ from: s.from, rest: s.to - .01, name: s.film.beats[s.n]!.name, say: s.film.beats[s.n]!.say })), frame: sec => frame(sec) }, stops: stops.map(s => s.from), subtitles, still: cut.filter(([a, z]) => z - a > .05) };
}
