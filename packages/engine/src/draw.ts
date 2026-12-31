/** Drawing helpers any style can use: numbers, paths, and SVG text. No parts, no brand, no projection. */
export type P = [number, number];

export const v = (token: string): string => `var(--${token})`;
export const f1 = (n: number): number => Math.round(n * 10) / 10;
export const clamp = (x: number): number => Math.max(0, Math.min(1, x));
/** Starts and stops gently. The code version of the motion-ease token. */
export const ease = (n: number): number => { const x = clamp(n); return x * x * x * (x * (x * 6 - 15) + 10); };
export const mixed = (a: number, b: number, k: number): number => a + (b - a) * k;
export const esc = (s: string): string => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/"/g, '&quot;');

/* ---------- lines ---------- */
export const lerp = (a: P, b: P, t: number): P => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t];
export const dist = (a: P, b: P): number => Math.hypot(b[0] - a[0], b[1] - a[1]);
/** The same line as evenly spaced points. L is its length. */
export function even(pts: P[], step: number): P[] & { L: number } {
  const len = [0];
  for (let i = 1; i < pts.length; i++) len.push(len[i - 1] + dist(pts[i - 1], pts[i]));
  const L = len[len.length - 1], n = Math.max(2, Math.round(L / step)), out: P[] = [];
  let j = 1;
  for (let k = 0; k <= n; k++) {
    const s = L * k / n;
    while (j < pts.length - 1 && len[j] < s) j++;
    out.push(lerp(pts[j - 1], pts[j], (s - len[j - 1]) / ((len[j] - len[j - 1]) || 1)));
  }
  return Object.assign(out, { L });
}
export const normal = (p: P[], i: number): P => { const a = p[Math.max(0, i - 1)], b = p[Math.min(p.length - 1, i + 1)], d = dist(a, b) || 1; return [-(b[1] - a[1]) / d, (b[0] - a[0]) / d]; };
/** Moves every point sideways by fn(index, count). */
export const shift = (p: P[], fn: (i: number, n: number) => number): P[] => p.map((q, i) => { const n = normal(p, i), k = fn(i, p.length); return [q[0] + n[0] * k, q[1] + n[1] * k]; });
export const dPath = (p: P[], pr?: ((q: P) => P) | null, close?: boolean): string => 'M' + p.map(q => { const s = pr ? pr(q) : q; return f1(s[0]) + ' ' + f1(s[1]); }).join('L') + (close ? 'Z' : '');

/* ---------- svg ---------- */
/** Only what is left of x, as if the rest had yet to be written. The name of the edge says where it is, so two pictures on one page can't mix theirs up. */
export const upTo = (art: string, x: number): string => { const n = f1(x), id = `up-to-${String(n).replace('.', '_')}`; return `<clipPath id="${id}"><path d="M-4000 -4000H${n}V4000H-4000Z"/></clipPath><g clip-path="url(#${id})">${art}</g>`; };
export type TextOptions = { /** Font token, without font-. */ f?: string; s?: number; w?: number; c?: string; a?: string; halo?: string };
/** How a path says that it is many small things far from each other, such as stars, which give way to words. */
export const FAR = 'data-far';
type Room = { x: number; y: number; w: number; h: number };
/** The same drawing without the small things behind it that would touch a word, or be in one of some rooms. */
export function clear(body: string, rooms: Room[] = []): string {
  if (!body.includes(FAR)) return body;
  type At = [k: number, x: number, y: number]; const words = [...rooms], far: { at: At; from: number; art: string }[] = [], open: At[] = [[1, 0, 0]];
  const num = (tag: string, name: string) => +(new RegExp(` ${name}="([^" ]+)`).exec(tag)?.[1] ?? 0), into = ([k, x, y]: At, [s, u, w]: At): At => [k * s, x + u * k, y + w * k];
  for (const m of body.matchAll(/<(\/?)(g|svg|text|path)\b([^>]*)>/g)) {
    const [tag, end, name, more] = m as unknown as [string, string, string, string], now = open.at(-1)!;
    if (end) { if (name !== 'text' && name !== 'path') open.pop(); continue; }
    if (name === 'g') { if (!more.endsWith('/')) open.push([...(/ transform="([^"]*)"/.exec(more)?.[1] ?? '').matchAll(/(translate|scale)\(([-\d.e]+)[ ,]*([-\d.e]*)/g)].reduce((at, [, what, a, b]) => into(at, what === 'scale' ? [+a!, 0, 0] : [1, +a!, +(b || 0)]), now)); }
    else if (name === 'svg') { const wide = +(/ viewBox="\S+ \S+ (\S+)/.exec(more)?.[1] ?? 0); open.push(into(now, [wide && num(more, 'width') ? num(more, 'width') / wide : 1, num(more, 'x'), num(more, 'y')])); }
    else if (name === 'path') { if (more.includes(FAR)) far.push({ at: now, from: m.index, art: tag }); }
    else {
      const from = m.index + tag.length, said = body.slice(from, body.indexOf('</text>', from)).replace(/<[^>]*>/g, '').replace(/&\w+;/g, '-').trim(); if (!said) continue;
      const [k, x, y] = now, px = num(more, 'font-size') || 16, w = said.length * px * .64, a = /text-anchor="(\w+)"/.exec(more)?.[1], left = num(more, 'x') - (a === 'middle' ? w / 2 : a === 'end' ? w : 0);
      words.push({ x: x + left * k, y: y + (num(more, 'y') - px) * k, w: w * k, h: px * 1.35 * k });
    }
  }
  let out = '', to = 0;
  for (const { at: [k, x, y], from, art } of far) {
    const left = art.replace(/ d="([^"]*)"/, (_, d: string) => ` d="${d.split(/(?=M)/).filter(one => { const [px, py] = one.slice(1).split(/[ clz]/, 2).map(Number) as [number, number], [u, w] = [x + px * k, y + py * k]; return !words.some(r => u > r.x - 14 && u < r.x + r.w + 14 && w > r.y - 14 && w < r.y + r.h + 14); }).join('')}"`);
    out += body.slice(to, from) + left; to = from + art.length;
  }
  return out + body.slice(to);
}
export const svg = (w: number, h: number, label: string, body: string): string => `<svg viewBox="0 0 ${w} ${h}" role="img" aria-label="${label}">${clear(body)}</svg>`;
/** A whole picture taken apart: what it measures, what it says to a screen reader, and what is drawn. */
export const apart = (picture: string): { W: number; H: number; label: string; body: string } => { const [, w, h, label, body] = picture.match(/^<svg viewBox="0 0 (\S+) (\S+)" role="\w+" aria-label="([^"]*)">([^]*)<\/svg>$/)!; return { W: +w, H: +h, label, body }; };
export const T = (x: number, y: number, s: string, o: TextOptions = {}): string =>
  `<text x="${f1(x)}" y="${f1(y)}" font-family="${v('font-' + (o.f || 'body'))}" font-size="${o.s || 16}" font-weight="${o.w || 400}" fill="${v(o.c || 'ink')}" text-anchor="${o.a || 'start'}"${o.f === 'code' ? ' font-variant-ligatures="none"' : ''} xml:space="preserve"${o.halo ? ` paint-order="stroke" stroke="${v(o.halo)}" stroke-width="5" stroke-linejoin="round"` : ''}>${s}</text>`;
export const lines = (x: number, y: number, a: string[], gap: number, o?: TextOptions): string => a.map((t, i) => T(x, y + i * gap, t, o)).join('');
export const rect = (x: number, y: number, w: number, h: number, fill: string, stroke?: string): string => `<rect x="${x}" y="${y}" width="${w}" height="${h}" fill="${v(fill)}"${stroke ? ` stroke="${v(stroke)}" stroke-width="${v('line-main')}"` : ''}/>`;
