/** What is wrong with a scene, as data. The message says it in words, for people and for agents. */
export interface Problem {
  /** What kind of problem it is: see CODES. */
  code: Code;
  /** The place in the file, as a JSON Pointer. */
  path: string;
  message: string;
  /** Where it can be seen. Left out if the file itself is wrong. */
  where?: { layout: 'wide' | 'tall'; steps: number[]; /** Where a viewer left a slider. */ with?: string };
  /** True if the fix that comes with the answer clears it. */
  fixed?: boolean;
}
export type Change = { op: 'add'; path: string; value: unknown };

/** Every code, and what it means. */
export const CODES = {
  shape: 'The file does not follow the format.',
  meaning: 'The format is right, but something it names does not exist, or cannot be used that way.',
  overlap: 'Two things are drawn on top of each other.',
  hidden: 'Something is behind something else.',
  outside: 'Something leaves the frame, its axes or its space.',
  caption: 'A caption does not fit, or something runs into it.',
  small: 'The parts are drawn too small to read.',
  letter: 'The style has no measured width for a letter.',
  slider: 'A slider cannot reach the value of the scene, or the board writes a value that its slider keeps quiet.',
  movement: 'A value that goes on by itself would flash, would jump where it starts again, or never does it.',
  language: 'Something has no translation.',
  colour: 'Two colours with different meanings look the same.',
  slide: 'A slide says too much, or something in it does not fit together.',
} as const;
export type Code = keyof typeof CODES;

/** One finding of a checker, in one step. */
export type Finding = { code: Code; text: string; owner?: string; layout?: 'wide' | 'tall'; step?: number; with?: string };
/** The sentence, with where it was seen. */
export const said = (f: Finding): string => `${f.layout ? `${f.layout}, ` : ''}${f.step ? `step ${f.step}${f.with ? ` with ${f.with}` : ''}: ` : ''}${f.text}`;

type Doc = Record<string, any>;
/** The place of something in a file, by its id. */
export function pathOf(doc: Doc, id: string | undefined): string {
  if (id) for (const list of ['nodes', 'edges', 'groups', 'notes', 'items']) { const i = (doc[list] ?? []).findIndex((x: Doc) => (x.id ?? `${x.from}->${x.to}`) === id); if (i >= 0) return `/${list}/${i}`; }
  return '';
}
/** Words are bigger on the tall version, so a long name or label is often what is in the way. */
function hint(doc: Doc, f: Finding): string {
  if (f.layout !== 'tall' || f.code !== 'overlap' || !f.owner || !/^the (label|name)/.test(f.text)) return '';
  const e = [...(doc.nodes ?? []), ...(doc.edges ?? [])].find((x: Doc) => (x.id ?? `${x.from}->${x.to}`) === f.owner), label = doc.tall?.change?.[f.owner]?.label ?? e?.label;
  return label?.length > 8 ? `; a shorter word there may be enough: "tall": {"change": {"${f.owner}": {"label": "…"}}}` : '';
}
/** The same problem in several steps is one problem. */
export function gather(doc: Doc, all: Finding[]): Problem[] {
  const out = new Map<string, Problem>();
  for (const f of all) {
    // The same thing at several places of a slider is one problem, and the first place is enough to find it.
    const key = [f.code, f.layout, f.text].join('|'), old = out.get(key);
    if (old) { if (f.step && old.where && !old.where.steps.includes(f.step)) old.where.steps.push(f.step); continue; }
    out.set(key, { code: f.code, path: f.code === 'movement' ? `/runs/${escape(f.owner ?? '')}` : f.code === 'caption' && f.step && !f.owner ? `/steps/${f.step - 1}/say` : pathOf(doc, f.owner), message: f.text + hint(doc, f), ...(f.layout ? { where: { layout: f.layout, steps: f.step ? [f.step] : [], ...(f.with ? { with: f.with } : {}) } } : {}) });
  }
  return [...out.values()];
}

const escape = (s: string) => s.replace(/~/g, '~0').replace(/\//g, '~1');
/** Applies changes that only add or replace. Leaves the original alone. */
export function apply<A>(doc: A, changes: Change[]): A {
  const out = structuredClone(doc) as any;
  for (const { path, value } of changes) {
    const keys = path.slice(1).split('/').map(k => k.replace(/~1/g, '/').replace(/~0/g, '~')); let at = out;
    for (const k of keys.slice(0, -1)) at = at[k];
    at[keys.at(-1)!] = structuredClone(value);
  }
  return out;
}

const SHIFTS = [[0, -16], [0, 16], [24, 0], [-24, 0], [0, -32], [0, 32], [48, 0], [-48, 0]];
/** Small changes that could clear a problem with a label or a name. */
function ideas(doc: Doc, p: Problem): Change[][] {
  const [, list, index] = p.path.split('/'), it: Doc | undefined = doc[list]?.[index]; if (!it) return [];
  const shift = (old: number[] | undefined) => SHIFTS.map(([x, y]) => ({ nudge: [(old?.[0] ?? 0) + x, (old?.[1] ?? 0) + y] }));
  const high = p.where?.layout === 'tall', there: Doc | undefined = high ? doc.tall?.[it.id] : undefined;
  if (list === 'items') return it.label === undefined ? [] : shift(there?.nudge ?? it.nudge).map(c => high && doc.tall ? [{ op: 'add', path: `/tall/${escape(it.id)}`, value: { ...there, ...c } }] : [{ op: 'add', path: `${p.path}/nudge`, value: c.nudge }]);
  const tall = p.where?.layout === 'tall', id: string = it.id ?? `${it.from}->${it.to}`, own = doc.tall.change?.[id], now = tall ? { ...it, ...own } : it;
  const changes: Doc[] = [...(list === 'edges' && it.label ? [{ side: now.side === 'below' ? 'above' : 'below' }] : []), ...(list === 'nodes' ? ['above', 'right', 'left', 'below'].filter(n => n !== (now.name ?? 'below')).map(name => ({ name })) : []), ...(list === 'groups' ? [{ name: now.name === 'below' ? 'above' : 'below' }] : []), ...(list === 'edges' && !it.label ? [] : shift(now.nudge))];
  return changes.map(c => tall
    ? [doc.tall.change ? { op: 'add', path: `/tall/change/${escape(id)}`, value: { ...own, ...c } } : { op: 'add', path: '/tall/change', value: { [id]: c } }]
    : Object.entries(c).map(([k, value]) => ({ op: 'add', path: `${p.path}/${k}`, value })));
}

/**
 * Looks for small changes that clear the problems, one after the other, each on top of the ones before. So they work together.
 * It tries at most `tries` in all, so the answer never depends on the clock.
 */
export function repair<A extends Doc>(doc: A, check: (doc: A) => Problem[], tries = 60): { problems: Problem[]; fix: Change[]; left: number; doc: A } {
  const key = (p: Problem) => [p.code, p.where?.layout, p.message].join('|'), first = check(doc), fix: Change[] = [], hopeless = new Set<string>();
  let now = doc, left = first;
  for (;;) {
    const p = left.find(p => ['overlap', 'hidden', 'outside'].includes(p.code) && !hopeless.has(key(p))); if (!p || tries <= 0) break;
    const known = new Set(left.map(key)); let better = false;
    for (const change of ideas(now, p)) {
      if (tries-- <= 0) break;
      const next = apply(now, change), after = check(next);
      if (after.length < left.length && after.every(q => known.has(key(q)))) { now = next; left = after; fix.push(...change); better = true; break; }
    }
    if (!better) hopeless.add(key(p));
  }
  const still = new Set(left.map(key));
  return { problems: first.map(p => ({ ...p, fixed: !still.has(key(p)) })), fix, left: left.length, doc: now };
}
