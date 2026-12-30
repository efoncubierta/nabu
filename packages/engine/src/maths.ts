
import type { MathLetters } from './style.ts';

/* ---------- expressions: numbers written as text, so a scene stays plain data ---------- */
export type Values = Record<string, number>;
/** The values of a moment, with the functions a board defines. */
export type Scope = Record<string, number | ((...a: number[]) => number)>;
/** A number, or a sum such as '1 / n' or 'cos(turn) * 2' that uses the values of the scene. */
export type Num = number | string;

const CALLS: Record<string, (...a: number[]) => number> = { sinh: Math.sinh, cosh: Math.cosh, tanh: Math.tanh, asin: Math.asin, acos: Math.acos, atan: Math.atan, hypot: Math.hypot, sign: Math.sign, ceil: Math.ceil, sin: Math.sin, cos: Math.cos, tan: Math.tan, atan2: Math.atan2, exp: Math.exp, log: Math.log, log2: Math.log2, sqrt: Math.sqrt, abs: Math.abs, min: Math.min, max: Math.max, /** pick(2, a, b, c) is b: a list of numbers. */ pick: (i, ...of) => of[Math.round(i) - 1] ?? NaN, floor: Math.floor, round: Math.round };
const known = new Map<string, { run: (v: Scope) => number; uses: string[] }>();
/**
 * Calls that bring a letter of their own, which stands for a number only inside them:
 * sum(i, 1, n, i ^ 2) adds up whole steps, slope(x, 2, f(x)) is the derivative at 2, area(x, 0, 1, f(x)) is the integral.
 * repeat(x, 5, n, x / 2) starts at 5 and halves it n times. Between two whole numbers it is part of the way through a step.
 */
const OVER: Record<string, { ends: number; run: (f: (x: number) => number, a: number, b: number) => number }> = {
  sum: { ends: 2, run: (f, a, b) => { if (!(b - a < 1e5)) throw new Error('that sum is too long'); let s = 0; for (let i = Math.round(a); i <= Math.round(b); i++) s += f(i); return s; } },
  slope: { ends: 1, run: (f, a) => { const h = 1e-3 * Math.max(1, Math.abs(a)); return (f(a - 2 * h) - 8 * f(a - h) + 8 * f(a + h) - f(a + 2 * h)) / (12 * h); } },
  area: { ends: 2, run: (f, a, b) => { const n = 200, h = (b - a) / n; let s = f(a) + f(b); for (let i = 1; i < n; i++) s += f(a + i * h) * (i % 2 ? 4 : 2); return s * h / 3; } },
  repeat: { ends: 2, run: (f, a, n) => { if (!(n < 1e4)) throw new Error('that repeats too often'); let x = a; for (let i = 1; i <= n; i++) x = f(x); const rest = n - Math.floor(n); return n > 0 && rest > 1e-9 ? x + (f(x) - x) * rest : x; } },
};

/** Reads a sum: + - * / ^, brackets, the calls above, pi, and names of values and functions. It can't reach anything else. */
export function compile(text: string): { run: (v: Scope) => number; uses: string[] } {
  const old = known.get(text); if (old) return old;
  const words = text.match(/\d*\.?\d+|[a-z]\w*|\S/gi) ?? [], uses: string[] = [];
  let i = 0;
  const wrong = () => { throw new Error(`can't read the sum "${text}"`); };
  const eat = (w: string) => words[i] === w && ++i > 0, need = (w: string) => { if (!eat(w)) wrong(); };
  type Run = (v: Scope) => number;
  const one = (): Run => {
    const w = words[i++];
    if (w === undefined) return wrong() as never;
    if (w === '(') { const a = sum(); need(')'); return a; }
    if (/^[\d.]/.test(w)) { const n = Number(w); return () => n; }
    if (w === 'pi') return () => Math.PI;
    if (Object.hasOwn(CALLS, w)) { need('('); const args = [sum()]; while (eat(',')) args.push(sum()); need(')'); return v => CALLS[w](...args.map(a => a(v))); }
    if (!/^[a-z]/i.test(w)) wrong();
    if (Object.hasOwn(OVER, w)) {
      need('('); const name = words[i++]; if (!name || !/^[a-z]/i.test(name)) wrong();
      const ends = Array.from({ length: OVER[w].ends }, () => { need(','); return sum(); }); need(',');
      const start = uses.length, body = sum(), inner = uses.splice(start).filter(u => u !== name); uses.push(...inner); need(')');
      return v => { const [a, b] = ends.map(e => e(v)); const own = { ...v }; return OVER[w].run(x => { own[name] = x; return body(own); }, a, b); };
    }
    if (eat('(')) {
      uses.push(`${w}()`); const args = [sum()]; while (eat(',')) args.push(sum()); need(')');
      return v => { const f = Object.hasOwn(v, w) ? v[w] : undefined; if (typeof f !== 'function') throw new Error(`there is no function called ${w}`); return f(...args.map(a => a(v))); };
    }
    uses.push(w); return v => v[w] as number;
  };
  const power = (): Run => { const a = one(); if (!eat('^')) return a; const b = minus(); return v => a(v) ** b(v); };
  const minus = (): Run => { if (!eat('-')) return power(); const a = minus(); return v => -a(v); };
  const times = (): Run => { let a = minus(); for (;;) { const l = a; if (eat('*')) { const r = minus(); a = v => l(v) * r(v); } else if (eat('/')) { const r = minus(); a = v => l(v) / r(v); } else return a; } };
  const sum = (): Run => { let a = times(); for (;;) { const l = a; if (eat('+')) { const r = times(); a = v => l(v) + r(v); } else if (eat('-')) { const r = times(); a = v => l(v) - r(v); } else return a; } };
  const run = sum(); if (i < words.length) wrong();
  const made = { run, uses }; known.set(text, made); return made;
}
export const num = (n: Num, v: Scope): number => typeof n === 'number' ? n : compile(n).run(v);

/** Functions as a board writes them: { 'loss(x)': '(x - 2) ^ 2 + 1' }. Each may use the values, and the functions above it. */
export type Functions = Record<string, string>;
export const signature = (s: string): { name: string; takes: string[] } => { const m = s.match(/^([a-z]\w*)\(([a-z]\w*(?:, ?[a-z]\w*)*)\)$/i); if (!m) throw new Error(`"${s}" is not a function, such as f(x)`); return { name: m[1], takes: m[2].split(/, ?/) }; };
export const reserved = (name: string): boolean => name === 'pi' || Object.hasOwn(CALLS, name) || Object.hasOwn(OVER, name);
/** What each scope was made of. */
const made = new WeakMap<Scope, [Functions | undefined, Values] | string>();
/** By what a scope was made of, and then by the sum and where it goes. */
const walked = new Map<string, Map<string, readonly number[]>>();
/**
 * The sum at n + 1 places from a to b, where letter stands for the place. What was worked out once is remembered:
 * a check draws the same board a hundred times, and moving a label changes no curve. v has to come from scope().
 */
export function along(y: Num, letter: string, a: number, b: number, n: number, v: Scope): readonly number[] {
  let of = made.get(v); if (of === undefined) throw new Error('these values were not made by scope()'); if (typeof of !== 'string') made.set(v, of = JSON.stringify(of));
  let here = walked.get(of); if (!here) { if (walked.size >= 200) walked.clear(); walked.set(of, here = new Map()); }
  const key = [y, letter, a, b, n].join('|'), old = here.get(key); if (old) return old;
  const own: Scope = { ...v }, out = Array.from({ length: n + 1 }, (_, k) => { own[letter] = a + (b - a) * (k / n); return num(y, own); }); here.set(key, out); return out;
}
/** The values, with the functions beside them. */
export function scope(functions: Functions | undefined, values: Values): Scope {
  const out: Scope = { ...values }; made.set(out, [functions, values]);
  for (const [s, body] of Object.entries(functions ?? {})) { const { name, takes } = signature(s), { run } = compile(body), own: Scope = { ...out };
    // A surface asks thousands of times for each picture, so the letters are lent and given back, not copied.
    out[name] = (...a) => { const old = takes.map(t => own[t]); takes.forEach((t, i) => { own[t] = a[i]; }); const n = run(own); takes.forEach((t, i) => { own[t] = old[i]; }); return n; };
  }
  return out;
}

/* ---------- equations ---------- */
/**
 * An equation as data. A string is symbols, with a space where there should be one.
 * Give a term an id, and it moves to its new place when the equation is rewritten.
 */
export type Maths = string | Maths[]
  | { id?: string; role?: string; is: Maths }
  | { over: [top: Maths, bottom: Maths] }
  | { base: Maths; sup?: Maths; sub?: Maths }
  | { root: Maths }
  | { matrix: Maths[][] }
  /** A live number. */
  | { value: Num; digits?: number; unit?: string; /** What goes between the thousands: ',' writes 1,000, and ' ' or '.' write 10 000 or 10.000, and leave 1000 as it is. Left out, nothing. */ group?: string };

type Mark = { key: string; role?: string; x: number; y: number } & ({ text: string; px: number } | { path: [number, number][] });
type Laid = { w: number; up: number; down: number; marks: Mark[] };

/** Every sum inside an equation, to check it. */
export const sums = (m: Maths): Num[] => typeof m === 'string' ? [] : Array.isArray(m) ? m.flatMap(sums) : 'is' in m ? sums(m.is) : 'over' in m ? m.over.flatMap(sums) : 'base' in m ? [m.base, m.sup ?? '', m.sub ?? ''].flatMap(sums) : 'root' in m ? sums(m.root) : 'matrix' in m ? m.matrix.flat().flatMap(sums) : [m.value];
export const roles = (m: Maths): string[] => typeof m === 'string' ? [] : Array.isArray(m) ? m.flatMap(roles) : 'is' in m ? [...(m.role ? [m.role] : []), ...roles(m.is)] : 'over' in m ? m.over.flatMap(roles) : 'base' in m ? [m.base, m.sup ?? '', m.sub ?? ''].flatMap(roles) : 'root' in m ? roles(m.root) : 'matrix' in m ? m.matrix.flat().flatMap(roles) : [];

const italic = (s: string) => /^[a-z]$/i.test(s) ? s === 'h' ? 'ℎ' : String.fromCodePoint((s < 'a' ? 0x1D434 - 65 : 0x1D44E - 97) + s.charCodeAt(0)) : s;
export const written = (n: number, digits: number, unit = '', comma = false, group = ''): string => {
  const [whole, rest] = (Math.abs(n) < .5 / 10 ** digits ? 0 : n).toFixed(digits).split('.'), long = whole.replace('-', '').length >= (group === ',' ? 4 : 5);
  return ((group && long ? whole.replace(/\B(?=(\d{3})+$)/g, group) : whole) + (rest ? (comma ? ',' : '.') + rest : '') + unit).replace('-', '−');
};

/** Minutes from midnight as a time of day: 445 is 7:25. */
export const timeOf = (minutes: number): string => { const m = (Math.round(minutes) % 1440 + 1440) % 1440; return `${Math.floor(m / 60)}:${String(m % 60).padStart(2, '0')}`; };

/** The equation in words, for people who listen to it. */
export const spoken = (m: Maths, v: Scope, comma = false): string => (typeof m === 'string' ? m : Array.isArray(m) ? m.map(x => spoken(x, v, comma)).join('') : 'is' in m ? spoken(m.is, v, comma) : 'over' in m ? `${spoken(m.over[0], v, comma)} / ${spoken(m.over[1], v, comma)}` : 'base' in m ? spoken(m.base, v, comma) + (m.sub ? ` ${spoken(m.sub, v, comma)}` : '') + (m.sup ? ` ^ ${spoken(m.sup, v, comma)}` : '') : 'root' in m ? `√(${spoken(m.root, v, comma)})` : 'matrix' in m ? `[${m.matrix.map(r => r.map(x => spoken(x, v, comma)).join(', ')).join('; ')}]` : written(num(m.value, v), m.digits ?? 0, m.unit, comma, m.group));

/** Places every symbol, with the start of the baseline at 0, 0. */
export function lay(m: Maths, px: number, v: Scope, face: MathLetters): Laid {
  const width = (s: string, at: number) => [...s].reduce((w, c) => w + (face.widths[c] ?? face.width), 0) * at, count = new Map<string, number>();
  const put = (a: Laid, x: number, y: number): Mark[] => a.marks.map(k => ({ ...k, x: k.x + x, y: k.y + y }));
  const go = (m: Maths, px: number, id: string, role?: string): Laid => {
    // The same symbol in the same term keeps its key, so it can be followed from one equation to the next.
    const key = (what: string) => { const k = `${id}/${id ? '' : what}`, n = count.get(k) ?? 0; count.set(k, n + 1); return `${k}#${n}`; };
    const text = (s: string): Laid => { const shown = face.italic ? italic(s) : s; return { w: width(shown, px), up: px * .74, down: px * .22, marks: [{ key: key(s), role, x: 0, y: 0, text: shown, px }] }; };
    const row = (all: Laid[]): Laid => { let x = 0; const marks: Mark[] = []; for (const a of all) { marks.push(...put(a, x, 0)); x += a.w; } return { w: x, up: Math.max(0, ...all.map(a => a.up)), down: Math.max(0, ...all.map(a => a.down)), marks }; };
    if (typeof m === 'string') return row((m.match(/\s+|\S+/g) ?? []).map(s => s.trim() ? text(s) : { w: px * .26, up: 0, down: 0, marks: [] }));
    if (Array.isArray(m)) return row(m.map(x => go(x, px, id, role)));
    if ('is' in m) return go(m.is, px, m.id ?? id, m.role ?? role);
    if ('value' in m) { const s = written(num(m.value, v), m.digits ?? 0, m.unit, face.comma, m.group); return { w: width(s, px), up: px * .74, down: px * .22, marks: [{ key: key('value'), role, x: 0, y: 0, text: s, px }] }; }
    if ('over' in m) {
      const a = go(m.over[0], px * .84, id, role), b = go(m.over[1], px * .84, id, role), w = Math.max(a.w, b.w) + px * .24, bar = -px * .27, gap = px * .16, ay = bar - gap - a.down * .5, by = bar + gap + b.up;
      return { w: w + px * .12, up: a.up - ay, down: b.down + by, marks: [{ key: key('bar'), role, x: px * .06, y: bar, path: [[0, 0], [w, 0]] }, ...put(a, px * .06 + (w - a.w) / 2, ay), ...put(b, px * .06 + (w - b.w) / 2, by)] };
    }
    if ('base' in m) {
      const a = go(m.base, px, id, role), up = m.sup && go(m.sup, px * .62, id, role), low = m.sub && go(m.sub, px * .62, id, role), x = a.w + px * .04;
      return { w: x + Math.max(up ? up.w : 0, low ? low.w : 0), up: Math.max(a.up, up ? up.up + px * .4 : 0), down: Math.max(a.down, low ? low.down + px * .2 : 0), marks: [...a.marks, ...(up ? put(up, x, -px * .4) : []), ...(low ? put(low, x, px * .2) : [])] };
    }
    if ('root' in m) {
      const a = go(m.root, px, id, role), x = px * .58, top = -a.up - px * .08;
      return { w: x + a.w + px * .1, up: -top + px * .05, down: a.down, marks: [{ key: key('root'), role, x: 0, y: 0, path: [[px * .04, -px * .24], [px * .16, -px * .32], [px * .32, a.down * .6], [px * .52, top], [x + a.w + px * .06, top]] }, ...put(a, x, 0)] };
    }
    const cells = m.matrix.map(r => r.map(c => go(c, px, id, role))), cols = cells[0].map((_, j) => Math.max(...cells.map(r => r[j].w))), step = px * 1.32, gap = px * .7, w = cols.reduce((a, b) => a + b, 0) + gap * (cols.length - 1);
    const top = -px * .27 - step * cells.length / 2, bottom = top + step * cells.length, lip = px * .16, x0 = px * .28, W = w + 2 * x0;
    const marks: Mark[] = [{ key: key('open'), role, x: px * .06, y: 0, path: [[lip, top], [0, top], [0, bottom], [lip, bottom]] }, { key: key('close'), role, x: W - px * .06, y: 0, path: [[-lip, top], [0, top], [0, bottom], [-lip, bottom]] }];
    cells.forEach((r, i) => { let x = x0; r.forEach((c, j) => { marks.push(...put(c, x + (cols[j] - c.w) / 2, top + step * (i + .5) + px * .27)); x += cols[j] + gap; }); });
    return { w: W, up: -top, down: bottom, marks };
  };
  return go(m, px, '', undefined);
}

/** Two equations, part of the way from one to the other. What they share moves; the rest fades. */
export function between(a: Laid, b: Laid, k: number): { mark: Mark; on: number }[] {
  if (k <= 0) return a.marks.map(mark => ({ mark, on: 1 }));
  if (k >= 1) return b.marks.map(mark => ({ mark, on: 1 }));
  // Both are centred on the same spot, so they are lined up by their middles.
  const mid = (l: Laid, m: Mark): Mark => ({ ...m, x: m.x - l.w / 2 }), was = new Map(a.marks.map(m => [m.key, mid(a, m)])), out: { mark: Mark; on: number }[] = [], w = a.w + (b.w - a.w) * k;
  for (const m of b.marks) {
    const to = mid(b, m), from = was.get(m.key); was.delete(m.key);
    if (!from || 'text' in from !== 'text' in to) { if (from) out.push({ mark: from, on: Math.max(0, 1 - 2 * k) }); out.push({ mark: to, on: Math.max(0, 2 * k - 1) }); continue; }
    const mix = (p: number, q: number) => p + (q - p) * k, at = { x: mix(from.x, to.x), y: mix(from.y, to.y) };
    if ('text' in from && 'text' in to) {
      const px = mix(from.px, to.px);
      if (from.text === to.text) out.push({ mark: { ...to, ...at, px }, on: 1 }); else out.push({ mark: { ...from, ...at, px }, on: Math.max(0, 1 - 2 * k) }, { mark: { ...to, ...at, px }, on: Math.max(0, 2 * k - 1) });
    } else if ('path' in from && 'path' in to) out.push({ mark: { ...to, ...at, path: to.path.map((q, i) => { const p = from.path[Math.min(i, from.path.length - 1)]; return [mix(p[0], q[0]), mix(p[1], q[1])]; }) }, on: 1 });
  }
  for (const m of was.values()) out.push({ mark: m, on: Math.max(0, 1 - 2 * k) });
  return out.filter(o => o.on > 0).map(o => ({ ...o, mark: { ...o.mark, x: o.mark.x + w / 2 } }));
}
