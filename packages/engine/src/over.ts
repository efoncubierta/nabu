import type { Axes, Board, Item, Photo } from './board.ts';
import type { Made } from './figures/figure.ts';

/** What stands on a photo. A photo is a place to stand on as axes are, and what lies on it has to be seen on any picture. */

const placeOf = (p: Photo) => `${p.id}.place`;
/**
 * Gives each photo that something stands on a pair of axes of its own, which nobody sees: from 0 to 1 across, and up in the same units, so that a circle is round.
 * What stands there is marked, so that it gets an edge in the colour of the page. Without any, the board comes back as it was.
 */
export function standing(s: Board, wantsTall = false): Board {
  // Each version can show its own part of a photo.
  if (wantsTall && s.items.some(i => i.kind === 'photo' && s.tall?.[i.id]?.crop)) s = { ...s, items: s.items.map(i => i.kind === 'photo' && s.tall?.[i.id]?.crop ? { ...i, crop: s.tall[i.id].crop } : i) };
  const photos = s.items.filter((i): i is Photo => i.kind === 'photo' && s.items.some(x => 'on' in x && x.on === i.id)); if (!photos.length) return s;
  const under = new Map(photos.map(p => [p.id, placeOf(p)])), tall = { ...s.tall };
  for (const [id, own] of Object.entries(tall)) if (own.on !== undefined && under.has(own.on)) tall[id] = { ...own, on: under.get(own.on)! };
  for (const p of photos) { const own = tall[p.id]; if (own) tall[placeOf(p)] = { ...(own.at ? { at: own.at } : {}), ...(own.size !== undefined ? { size: own.size } : {}) }; }
  return { ...s, tall, items: s.items.flatMap((i): Item[] => {
    if (i.kind === 'photo' && under.has(i.id)) return [i, { id: placeOf(i), kind: 'axes', name: i.name, about: i.about, at: i.at, size: i.size, x: i.crop ? [i.crop[0], i.crop[0] + i.crop[2]] : [0, 1], y: i.crop ? [i.crop[1], i.crop[1] + i.crop[3]] : [0, i.size[1] / i.size[0]], ticks: [0, 0], when: 0, mute: true } as Axes & Partial<Made>];
    return 'on' in i && i.on !== undefined && under.has(i.on) ? [{ ...i, on: under.get(i.on)!, over: true } as unknown as Item] : [i];
  }) };
}

/** How many dots across and down a picture has, from its first letters. Nothing if they don't say. */
export function dotsOf(source: string): [number, number] | undefined {
  const m = /^data:image\/(jpeg|png|webp);base64,(.*)$/s.exec(source); if (!m) return undefined;
  let raw: string; try { raw = atob(m[2]); } catch { return undefined; }
  const at = (n: number) => raw.charCodeAt(n), two = (n: number) => at(n) * 256 + at(n + 1), low = (n: number, k: number) => Array.from({ length: k }, (_, i) => at(n + i) * 256 ** i).reduce((a, b) => a + b, 0);
  let got: [number, number] | undefined;
  if (m[1] === 'png') got = raw.startsWith('\x89PNG') ? [two(16) * 65536 + two(18), two(20) * 65536 + two(22)] : undefined;
  else if (m[1] === 'webp') { const kind = raw.slice(12, 16); got = kind === 'VP8X' ? [low(24, 3) + 1, low(27, 3) + 1] : kind === 'VP8L' ? [(low(21, 4) & 0x3fff) + 1, (low(21, 4) >> 14 & 0x3fff) + 1] : kind === 'VP8 ' ? [low(26, 2) & 0x3fff, low(28, 2) & 0x3fff] : undefined; }
  else for (let n = 2; n + 9 < raw.length && at(n) === 0xff;) { const mark = at(n + 1); if (mark >= 0xc0 && mark <= 0xcf && ![0xc4, 0xc8, 0xcc].includes(mark)) { got = [two(n + 7), two(n + 5)]; break; } n += 2 + two(n + 2); }
  return got && got[0] > 0 && got[1] > 0 ? got : undefined;
}
