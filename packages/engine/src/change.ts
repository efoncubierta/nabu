import { ease, f1, rect, svg } from './draw.ts';

/** How one slide takes the place of another. */
export type Change = 'cut' | 'fade' | 'push' | 'zoom' | 'carry';
export const CHANGES: Change[] = ['cut', 'fade', 'push', 'zoom', 'carry'];

/** A whole picture in two: what it measures and says, and what is drawn. */
const open = (picture: string) => { const [, w, h, label, body] = picture.match(/^<svg viewBox="0 0 (\S+) (\S+)" role="\w+" aria-label="([^"]*)">([^]*)<\/svg>$/)!; return { W: +w, H: +h, label, body }; };
const seen = (on: number, body: string) => `<g opacity="${Math.round(on * 100) / 100}">${body}</g>`;

/**
 * The moment between two pictures of the same size: here goes from 0, the first one, to 1, the second.
 * It is made of the two pictures and nothing else, so a page and a film show the same.
 */
export function between(from: string, to: string, how: Change, here: number, back = false): string {
  if (here >= 1 || how === 'cut') return to; if (here <= 0) return from;
  const a = open(from), b = open(to), k = ease(here), { W, H } = b, all = (body: string) => svg(W, H, b.label, body);
  if (how === 'push') { const side = back ? 1 : -1; return all(`<g transform="translate(${f1(side * k * W)} 0)">${a.body}</g><g transform="translate(${f1(side * (k - 1) * W)} 0)">${b.body}</g>`); }
  if (how === 'zoom') { const near = (s: number, body: string) => `<g transform="translate(${W / 2} ${H / 2}) scale(${Math.round(s * 1000) / 1000}) translate(${-W / 2} ${-H / 2})">${body}</g>`; return all(rect(0, 0, W, H, 'bg') + near(1 + .7 * k, a.body) + seen(k, rect(0, 0, W, H, 'bg') + near(.86 + .14 * k, b.body))); }
  return all(a.body + seen(k, b.body));
}
