import { apart, clamp, ease, f1, rect, svg } from './draw.ts';
import type { Place } from './style.ts';

/** How one slide takes the place of another. */
export type Change = 'cut' | 'fade' | 'push' | 'zoom' | 'carry';
export const CHANGES: Change[] = ['cut', 'fade', 'push', 'zoom', 'carry'];

/** Something in a picture. With an id and a place it can be found again in another picture, where like says if it is the same thing: the same drawing, or the same words. */
export interface Bit { id?: string; like?: string; /** What it looks like in the words of another kind of picture, which says it in its own way. */ also?: string[]; place?: Place; /** How much of it is there, from 0 to 1, as its art already shows it. */ on?: number; /** It lies behind everything, and reaches the edges: in a larger frame it gets larger. */ whole?: true; art: string }
const alike = (x: Bit, y: Bit) => y.like === x.like || !!x.also?.includes(y.like!) || !!y.also?.includes(x.like!);
/** What two pictures have in common, each with where it was. */
const common = (a: Bit[], b: Bit[]): Map<Bit, Bit> => { const was = new Map(a.filter(x => x.id).map(x => [x.id, x])); return new Map(b.flatMap(x => { const y = x.id === undefined ? undefined : was.get(x.id); return y && alike(x, y) ? [[x, y] as [Bit, Bit]] : []; })); };

/** From how many times larger the lines of a thing would look wrong on its way. */
const FAR = 1.5;
const seen = (on: number, body: string) => `<g opacity="${Math.round(on * 100) / 100}">${body}</g>`;

/**
 * The moment between two pictures of the same size: here goes from 0, the first one, to 1, the second.
 * It is made of the two pictures and nothing else, so a page and a film show the same. zoom and carry look better with what is in each picture: without anything in common, carry is a fade.
 */
export function between(from: string, to: string, how: Change, here: number, back = false, parts?: { from: Bit[]; to: Bit[] }): string {
  if (here >= 1 || how === 'cut') return to; if (here <= 0) return from;
  const a = apart(from), b = apart(to), k = ease(here), { W, H } = b, all = (body: string) => svg(W, H, b.label, body);
  if (how === 'push') { const side = back ? 1 : -1; return all(`<g transform="translate(${f1(side * k * W)} 0)">${a.body}</g><g transform="translate(${f1(side * (k - 1) * W)} 0)">${b.body}</g>`); }
  const same = parts ? common(parts.from, parts.to) : new Map<Bit, Bit>(), moving = [...same].filter(([x, y]) => x.place && y.place);
  if (how === 'carry' && moving.length) {
    const kept = new Set(same.values()), behind = parts!.to.findIndex(x => !same.has(x)), still = behind < 0 ? [] : parts!.to.slice(0, behind).filter(x => x.id !== undefined && /^(ground|background|under)$/.test(x.id)), alone = moving.every(([x]) => still.includes(x)), first = 1 - ease(clamp(here * 2)), last = ease(clamp(here * 2 - 1)), gone = alone ? 1 - k : first, come = alone ? k : last,
      // Two titles in one place are never seen one over the other.
      titles = [parts!.from, parts!.to].map(all => all.find(x => x.id === 'title')?.place), [t, u] = titles, meet = !!t && !!u && t.x < u.x + u.w && u.x < t.x + t.w && t.y < u.y + u.h && u.y < t.y + t.h, rest = (on: number, art: string) => on <= 0 || !art ? '' : on >= 1 ? art : seen(on, art), move = (n: number, m: number) => n + (m - n) * k;
    const drawn = (x: Bit) => {
      const y = same.get(x); if (!y) return rest(meet && x.id === 'title' ? last : come, x.art); const p = x.place, q = y.place; if (!p || !q) return x.art;
      // Of the two, the one that is more there, made as quiet as this moment asks.
      const was = y.on ?? 1, is = x.on ?? 1, loud = Math.max(was, is), [own, art] = was > is ? [q, y.art] : [p, x.art], on = loud ? move(was, is) / loud : 1;
      const large = (o: Place) => Math.max(o.w, o.h) || 1, s = Math.round(move(large(q), large(p)) / large(own) * 1e4) / 1e4, [ox, oy] = [own.x + own.w / 2, own.y + own.h / 2], mid = (o: Place) => [o.x + o.w / 2, o.y + o.h / 2] as const, [px, py] = mid(p), [qx, qy] = mid(q);
      const [big, little] = large(q) > large(p) ? [y, x] : [x, y];
      if (was === is && large(big.place!) > FAR * large(little.place!)) {
        // Lines keep their width when a thing is drawn larger. So it is the larger drawing that shrinks, and the smaller one comes over it near its own size, where its lines fit.
        const now = move(large(q), large(p)), here = (b: Bit) => { const o = b.place!, [mx, my] = mid(o); return `translate(${f1(move(qx, px))} ${f1(move(qy, py))}) scale(${Math.round(now / large(o) * 1e4) / 1e4}) translate(${f1(-mx)} ${f1(-my)})`; }, near = clamp(1 - Math.log(now / large(little.place!)) / Math.log(Math.min(2, large(big.place!) / large(little.place!))));
        return `<g transform="${here(big)}">${big.art}</g>` + (near > 0 ? `<g transform="${here(little)}">${seen(near, little.art)}</g>` : '');
      }
      return `<g transform="translate(${f1(move(qx, px))} ${f1(move(qy, py))}) scale(${s}) translate(${f1(-ox)} ${f1(-oy)})">${on > .995 ? art : seen(on, art)}</g>`;
    };
    // What lies behind both stays behind what leaves. If they have nothing else in common, one fades while the other comes, so that there is always something to look at.
    return all(rect(0, 0, W, H, 'bg') + still.map(drawn).join('') + parts!.from.filter(x => !kept.has(x)).map(x => rest(meet && x.id === 'title' ? first : gone, x.art)).join('') + parts!.to.filter(x => !still.includes(x)).map(drawn).join(''));
  }
  if (how === 'zoom') {
    // Into the part that both have, if there is one.
    const it = moving.find(([x]) => x.id!.startsWith('part:')), mid = (o?: Place) => o ? [o.x + o.w / 2, o.y + o.h / 2] as const : [W / 2, H / 2] as const, near = (s: number, body: string, [x, y]: readonly [number, number]) => `<g transform="translate(${f1(x)} ${f1(y)}) scale(${Math.round(s * 1000) / 1000}) translate(${f1(-x)} ${f1(-y)})">${body}</g>`; return all(rect(0, 0, W, H, 'bg') + near(1 + .7 * k, a.body, mid(it?.[1].place)) + seen(k, rect(0, 0, W, H, 'bg') + near(.86 + .14 * k, b.body, mid(it?.[0].place))));
  }
  return all(a.body + seen(k, b.body));
}
