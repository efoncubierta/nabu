import type { Problem } from './problems.ts';

/** The part of JSON Schema that our generated schemas use. */
export type Schema = { $ref?: string; type?: string | string[]; const?: unknown; enum?: unknown[]; anyOf?: Schema[]; properties?: Record<string, Schema>; required?: string[]; additionalProperties?: boolean | Schema; items?: Schema | Schema[]; minItems?: number; maxItems?: number; definitions?: Record<string, Schema>; description?: string };

const kind = (x: unknown) => x === null ? 'nothing' : Array.isArray(x) ? 'a list' : typeof x === 'object' ? 'an object' : typeof x === 'string' ? 'a text' : typeof x === 'number' ? 'a number' : typeof x === 'boolean' ? 'true or false' : 'nothing';
const NAMES: Record<string, string> = { array: 'a list', object: 'an object', string: 'a text', number: 'a number', integer: 'a number', boolean: 'true or false', null: 'nothing' };
const step = (path: string, key: string | number) => `${path}/${String(key).replace(/~/g, '~0').replace(/\//g, '~1')}`;
const or = (all: unknown[]) => { const s = all.map(String); return s.length < 2 ? s.join('') : `${s.slice(0, -1).join(', ')} or ${s.at(-1)}`; };

/** How many letters to change to turn one word into the other. */
function apart(a: string, b: string): number {
  let row = Array.from({ length: b.length + 1 }, (_, i) => i);
  for (let i = 1; i <= a.length; i++) { const next = [i]; for (let j = 1; j <= b.length; j++) next[j] = Math.min(next[j - 1] + 1, row[j] + 1, row[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1)); row = next; }
  return row[b.length];
}
const near = (word: string, all: string[]) => { const [best] = all.map(w => [apart(word.toLowerCase(), w.toLowerCase()), w] as const).sort((a, b) => a[0] - b[0]); return best && best[0] <= Math.ceil(word.length / 3) ? `; did you mean ${best[1]}?` : ''; };

/** Where a file leaves its format. It says what was expected, because the reader is often an agent that can't see the format. */
export function shape(root: Schema, doc: unknown): Problem[] {
  const out: Problem[] = [], at = (s: Schema): Schema => s.$ref ? at(root.definitions![decodeURIComponent(s.$ref.split('/').at(-1)!)]) : s;
  const flat = (s: Schema): Schema[] => { const t = at(s); return t.anyOf ? t.anyOf.flatMap(flat) : [t]; };
  const fits = (s: Schema, x: unknown): boolean => s.const !== undefined ? s.const === x : s.enum ? s.enum.includes(x) : s.type === undefined || [s.type].flat().some(t => t === 'array' ? Array.isArray(x) : t === 'object' ? kind(x) === 'an object' : t === 'integer' ? Number.isInteger(x) : t === 'null' ? x === null : typeof x === t);
  const wants = (s: Schema): string => s.const !== undefined ? String(s.const) : s.enum ? or(s.enum) : or([s.type].flat().map(t => NAMES[t!] ?? 'something else'));
  const walk = (schema: Schema, x: any, path: string, out: Problem[]): void => {
    const say = (message: string, p = path) => out.push({ code: 'shape', path: p, message }), here = path || 'the file';
    const all = flat(schema);
    if (all.length > 1) {
      let might = all.filter(s => fits(s, x)); if (!might.length) return void say(`${here} should be ${or([...new Set(all.map(wants))])}, not ${typeof x === 'string' ? `"${x}"${near(x, all.flatMap(s => (s.enum ?? [s.const]).filter(c => typeof c === 'string') as string[]))}` : kind(x)}`);
      // A field with one fixed value, such as kind, says which of the formats was meant. Every figure is of one kind, so there the next one says it.
      if (kind(x) === 'an object') for (const tag of ['kind', 'figure', 'layout', 'does']) if (might.some(s => s.properties?.[tag])) {
        const values = (s: Schema) => { const t = s.properties?.[tag]; return t ? flat(t).flatMap(q => q.const !== undefined ? [q.const] : q.enum ?? []) : []; }, known = [...new Set(might.flatMap(values))];
        if (x[tag] === undefined && might.some(s => !s.properties?.[tag] && s.required?.every(r => r in x))) break;
        if (x[tag] === undefined) return void say(`${here} needs a ${tag}: ${or(known)}`);
        const [chosen, other] = might.filter(s => values(s).includes(x[tag])); if (!chosen) return void say(`there is no ${tag} called ${x[tag]}${near(String(x[tag]), known.map(String))} There is ${or(known)}`.replace(/ There/, near(String(x[tag]), known.map(String)) ? ' There' : '. There'), step(path, tag));
        if (other && tag === 'kind') { might = might.filter(s => values(s).includes(x[tag])); continue; }
        return walk(chosen, x, path, out);
      }
      // Otherwise the format with the fewest problems is the one that was meant.
      const tries = might.map(s => { const o: Problem[] = []; walk(s, x, path, o); return o; }).sort((a, b) => a.length - b.length); out.push(...tries[0]); return;
    }
    const [s] = all;
    if (!fits(s, x)) return void say(`${here} should be ${wants(s)}, not ${typeof x === 'string' ? `"${x}"${near(x, (s.enum ?? []).map(String))}` : kind(x)}`);
    if (Array.isArray(x)) {
      const { minItems: a = 0, maxItems: b = Infinity } = s;
      if (x.length < a || x.length > b) return void say(`${here} should have ${a === b ? a : b === Infinity ? `at least ${a}` : `${a} to ${b}`} entries, not ${x.length}`);
      x.forEach((y, i) => { const q = Array.isArray(s.items) ? s.items[i] : s.items; if (q) walk(q, y, step(path, i), out); });
    } else if (kind(x) === 'an object') {
      const props = s.properties ?? {};
      for (const r of s.required ?? []) if (x[r] === undefined) { const about = at(props[r] ?? {}).description ?? props[r]?.description; say(`${here} needs ${r}${about ? `: ${about.split('\n')[0]}` : ''}`); }
      for (const [k, y] of Object.entries(x)) {
        if (y === undefined) continue;
        if (Object.hasOwn(props, k)) walk(props[k], y, step(path, k), out);
        else if (typeof s.additionalProperties === 'object') walk(s.additionalProperties, y, step(path, k), out);
        else if (s.additionalProperties === false) say(`${here} can't have ${k}${near(k, Object.keys(props)) || `. It can have ${or(Object.keys(props))}`}`, step(path, k));
      }
    }
  };
  walk(root, doc, '', out);
  return out;
}
