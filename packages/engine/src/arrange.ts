import type { Cell, Scene, SceneEdge } from './scene.ts';

/**
 * Finds places for the parts that have none, on the wide floor and on the tall one.
 * What has a place keeps it. The same scene always gets the same places.
 */
export type Loose = Omit<Scene, 'nodes' | 'tall'> & { nodes: (Omit<Scene['nodes'][number], 'at'> & { at?: Cell })[]; tall?: Omit<Scene['tall'], 'at'> & { at?: Record<string, Cell> } };
/** How bad a floor looks: less is better. wrong is true if there is something to mend, and not only something to like better. */
export type Verdict = { cost: number; wrong: boolean };
export type Judge = (s: Scene, tall: boolean) => Verdict;

const idOf = (e: SceneEdge) => e.id ?? `${e.from}->${e.to}`;
/** Whether something is left to place. */
export const loose = (s: Loose): boolean => s.nodes.some(n => !n.at || !s.tall?.at?.[n.id]);

/** Which column each part is in, if the story goes from left to right. An arrow that would close a circle doesn't count. */
function ranks(ids: string[], edges: SceneEdge[]): Map<string, number> {
  const out = new Map<string, number>(ids.map(id => [id, 0])), kept: SceneEdge[] = [];
  const leads = (from: string, to: string): boolean => from === to || kept.some(e => e.from === from && leads(e.to, to));
  for (const e of edges) if (out.has(e.from) && out.has(e.to) && !leads(e.to, e.from)) kept.push(e);
  for (let i = 0; i < ids.length; i++) for (const e of kept) out.set(e.to, Math.max(out.get(e.to)!, out.get(e.from)! + 1));
  return out;
}

/** First ideas for a floor: in ranks one way and the other, and in rows that turn back, with one to four parts in each. */
function starts(s: Loose): Map<string, Cell>[] {
  const ids = s.nodes.map(n => n.id), edges = (s.edges ?? []) as SceneEdge[], rank = ranks(ids, edges), out: Map<string, Cell>[] = [];
  const layers: string[][] = []; for (const id of ids) (layers[rank.get(id)!] ??= []).push(id);
  // Parts of a rank stand near what they are joined to in the one before.
  const spot = new Map<string, number>();
  layers.forEach((layer, r) => {
    const pull = (id: string) => { const near = edges.flatMap(e => e.to === id ? [e.from] : e.from === id ? [e.to] : []).filter(i => rank.get(i)! < r).map(i => spot.get(i)!); return near.length ? near.reduce((a, b) => a + b, 0) / near.length : 0; };
    const sorted = layer.map((id, i) => ({ id, at: pull(id), i })).sort((a, b) => a.at - b.at || a.i - b.i), middle = sorted.reduce((a, q) => a + q.at, 0) / sorted.length;
    sorted.forEach((q, i) => spot.set(q.id, sorted.length === 1 ? Math.round(middle) : Math.round(middle) + i - Math.floor((sorted.length - 1) / 2)));
  });
  out.push(new Map(ids.map(id => [id, [rank.get(id)!, spot.get(id)!]])), new Map(ids.map(id => [id, [spot.get(id)!, rank.get(id)!]])));
  const line = [...ids].sort((a, b) => rank.get(a)! - rank.get(b)! || spot.get(a)! - spot.get(b)!);
  for (const per of [1, 2, 3, 4]) if (per < ids.length) out.push(new Map(line.map((id, i) => { const row = Math.floor(i / per), n = i % per; return [id, [row % 2 ? per - 1 - n : n, row]]; })));
  return out;
}

type Side = NonNullable<Scene['nodes'][number]['name']>;
const SIDES: Side[] = ['below', 'above', 'left', 'right'];
const same = (a: Cell, b: Cell) => Math.abs(a[0] - b[0]) < .5 && Math.abs(a[1] - b[1]) < .5;

/** Places on one floor. `tries` is how many floors it may look at, so the answer never depends on the clock. */
function floor(s: Scene, tall: boolean, free: Set<string>, cells: [number, number][], ideas: Map<string, Cell>[], judge: Judge, tries: number): Scene {
  let bad = true;
  const at = (x: Scene, id: string) => tall ? x.tall.at[id] : x.nodes.find(n => n.id === id)!.at;
  const put = (x: Scene, places: Map<string, Cell>): Scene => tall ? { ...x, tall: { ...x.tall, at: { ...x.tall.at, ...Object.fromEntries(places) } } } : { ...x, nodes: x.nodes.map(n => places.has(n.id) ? { ...n, at: places.get(n.id)! } : n) };
  const spaced = (x: Scene, cell: [number, number]): Scene => tall ? { ...x, tall: { ...x.tall, cell } } : { ...x, cell };
  const bent = (x: Scene, id: string): Scene | undefined => {
    const e = (x.edges ?? []).find(q => idOf(q) === id)!, now = (tall && x.tall.change?.[id]?.bend) || e.bend || 'x', bend = now === 'x' ? 'y' as const : 'x' as const;
    if (e.via || s.edges!.find(q => idOf(q) === id)!.bend) return;
    return tall ? { ...x, tall: { ...x.tall, change: { ...x.tall.change, [id]: { ...x.tall.change?.[id], bend } } } } : { ...x, edges: x.edges!.map(q => idOf(q) === id ? { ...q, bend } : q) };
  };
  /** The name on another side of its part, unless someone chose the side. */
  const named = (x: Scene, id: string, name: Side): Scene => {
    if (s.nodes.find(n => n.id === id)!.name || s.tall.change?.[id]?.name) return x;
    return tall ? { ...x, tall: { ...x.tall, change: { ...x.tall.change, [id]: { ...x.tall.change?.[id], name } } } } : { ...x, nodes: x.nodes.map(n => n.id === id ? { ...n, name } : n) };
  };
  // Where a part ends up is what counts, if a step moves it.
  const moves = new Map<string, Cell>(); for (const q of s.steps ?? []) for (const [id, to] of Object.entries(q.move ?? {})) { const from = s.nodes.find(n => n.id === id)!.at, [c, r] = at(s, id); moves.set(id, tall ? [c + to[0] - from[0], r + to[1] - from[1]] : to); }
  // Whoever adds a part wants the rest as it was: the names where they were, and a picture that isn't much bigger.
  const old = s.nodes.filter(n => !free.has(n.id)), side = (x: Scene, id: string) => (tall && x.tall.change?.[id]?.name) || x.nodes.find(n => n.id === id)!.name, span = (x: Scene, of: { id: string }[], k: 0 | 1) => { const all = [...of.map(n => at(x, n.id)[k]), ...[...moves.values()].map(q => q[k])]; return Math.max(...all) - Math.min(...all); };
  const weigh = (x: Scene): Verdict => {
    const v = judge(x, tall); if (!old.length) return v;
    const moved = old.filter(n => side(x, n.id) !== side(s, n.id)).length, grown = span(x, s.nodes, 0) - span(s, old, 0) + span(x, s.nodes, 1) - span(s, old, 1);
    return { ...v, cost: v.cost + moved * 6 + grown * 3 };
  };
  type Road = { x: Scene; n: number; bad: boolean }; const road = (x: Scene): Road => { const { cost, wrong } = weigh(x); return { x, n: cost, bad: wrong }; };
  let best = s, score = Infinity; const firsts: Road[] = [], whole = free.size === s.nodes.length;
  const look = (x: Scene): boolean => { if (tries-- <= 0) return false; const { cost, wrong } = weigh(x); if (cost < score - 1e-6) { best = x; score = cost; bad = wrong; return true; } return false; };

  if (whole) { for (const idea of ideas) for (const cell of cells) { const x = spaced(put(s, idea), cell); tries--; firsts.push(road(x)); } firsts.sort((a, b) => a.n - b.n); }
  else {
    // Next to what they are joined to, one after the other.
    const rest = (y: Scene, id: string) => moves.get(id) ?? at(y, id), started = new Set([...moves.keys()]);
    let x = s; const placed = s.nodes.map(n => n.id).filter(id => !free.has(id)), waiting = [...free];
    while (waiting.length) {
      const joined = (id: string) => (s.edges ?? []).flatMap(e => e.from === id ? [e.to] : e.to === id ? [e.from] : []).filter(i => placed.includes(i));
      waiting.sort((a, b) => joined(b).length - joined(a).length); const id = waiting.shift()!, near = joined(id), around = near.length ? near : placed;
      const spots = around.flatMap(i => { const [c, r] = rest(x, i); return [[1, 0], [0, 1], [-1, 0], [0, -1], [1, 1], [-1, 1], [1, -1], [-1, -1], [2, 0], [0, 2], [-2, 0], [0, -2]].map(([a, b]): Cell => [c + a, r + b]); }).filter(q => !placed.some(i => same(rest(x, i), q)) && ![...started].some(i => same(at(x, i), q)));
      // The rest wait out of the way, and are not looked at yet.
      const part = (z: Scene): Scene => { const y = put(z, moves); const gone = new Set(waiting), on = (i: string) => !gone.has(i); return { ...y, nodes: y.nodes.filter(n => on(n.id)), edges: (y.edges ?? []).filter(e => on(e.from) && on(e.to)), groups: [], notes: [], steps: undefined, tall: { ...y.tall, at: Object.fromEntries(Object.entries(y.tall.at).filter(([i]) => on(i))), change: undefined } }; };
      let top = Infinity, chosen = spots[0]; for (const q of spots) { const n = judge(part(put(x, new Map([[id, q]]))), tall).cost; if (n < top) { top = n; chosen = q; } }
      x = put(x, new Map([[id, chosen]])); placed.push(id);
    }
    look(x);
  }

  // Then small steps, as long as they help: move a part, swap two, or turn a corner the other way. The three best ideas each get a turn, because the first can be a dead end.
  const seen = new Set<string>(), roads = whole ? firsts.filter((f, i) => { const key = JSON.stringify(s.nodes.map(n => at(f.x, n.id))); if (seen.has(key)) return false; seen.add(key); return true; }).slice(0, 3) : [{ x: best, n: score, bad }], ends: Road[] = [];
  const descend = (from: Road, most: number) => {
    best = from.x; score = from.n; bad = from.bad; const rest = tries - Math.min(most, tries); let left = tries - rest;
    const step = (x: Scene) => left-- > 0 && look(x);
    for (let better = true; better && left > 0;) {
      better = false;
      for (const id of free) {
        const [c, r] = at(best, id);
        for (const [a, b] of [[1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [-1, 1], [1, -1], [-1, -1]]) { const to: Cell = [c + a, r + b]; if (!s.nodes.some(n => n.id !== id && same(at(best, n.id), to)) && step(put(best, new Map([[id, to]])))) { better = true; break; } }
        for (const other of free) if (other > id) { const p = at(best, id), q = at(best, other); better = step(put(best, new Map([[id, q], [other, p]]))) || better; }
      }
      if (whole) for (const cell of cells) better = step(spaced(best, cell)) || better;
      for (const e of s.edges ?? []) { const x = free.has(e.from) || free.has(e.to) ? bent(best, idOf(e)) : undefined; if (x) better = step(x) || better; }
    }
    tries = rest + Math.max(left, 0); ends.push({ x: best, n: score, bad });
  };
  // A third of the tries at most, and what isn't needed is kept for later.
  const share = Math.floor(tries / 3 / roads.length); for (const r of roads) descend(r, share);
  // If something is still wrong, small steps can't mend it. Wander: at first a worse floor will often do, and later hardly ever. The dice are always the same.
  let dice = 7; const roll = (n: number) => { dice = dice * 48271 % 2147483647; return dice % n; }, ids = [...free], turns = (s.edges ?? []).filter(e => free.has(e.from) || free.has(e.to));
  const wander = (x: Scene): Scene => {
    const what = roll(12); if (what > 9) return named(x, s.nodes[roll(s.nodes.length)].id, SIDES[roll(4)]);
    if (what < 2 && turns.length) return bent(x, idOf(turns[roll(turns.length)])) ?? x;
    if (what < 3 && whole) return spaced(x, cells[roll(cells.length)]);
    const id = ids[roll(ids.length)], [c, r] = at(x, id);
    if (what < 5) { const other = ids[roll(ids.length)]; return put(x, new Map([[id, at(x, other)], [other, [c, r]]])); }
    const all = s.nodes.map(n => at(x, n.id)), lo = ([0, 1] as const).map(k => Math.min(...all.map(q => q[k])) - 1), size = ([0, 1] as const).map(k => Math.ceil(Math.max(...all.map(q => q[k])) - lo[k]!) + 2);
    const to: Cell = what < 8 ? [c + roll(3) - 1, r + roll(3) - 1] : [lo[0]! + roll(size[0]!), lo[1]! + roll(size[1]!)];
    return s.nodes.some(n => n.id !== id && same(at(x, n.id), to)) ? x : put(x, new Map([[id, to]]));
  };
  for (let round = 0; round < 3 && ends.sort((a, b) => a.n - b.n)[0].bad; round++) {
    const top = ends[0], many = Math.floor(tries / (3 - round)) - 150; let now = top, found = top;
    for (let k = 0; k < many && found.bad; k++) {
      const x = wander(now.x); if (x === now.x) continue;
      tries--; const next = road(x), heat = 10 * (1 - k / many) ** 2 + .5; if (next.n < now.n || roll(10000) / 10000 < Math.exp((now.n - next.n) / heat)) now = next; if (now.n < found.n) found = now;
    }
    descend(found, 150);
  }
  best = ends.sort((a, b) => a.n - b.n)[0].x;
  // No small step turns a whole floor round, so its mirror image gets a look of its own.
  if (whole) { const all = s.nodes.map(n => at(best, n.id)[0]), sum = Math.min(...all) + Math.max(...all), x = put(best, new Map(s.nodes.map(n => { const [c, r] = at(best, n.id); return [n.id, [sum - c, r]]; }))); if (weigh(x).cost < weigh(best).cost - 1e-6) best = x; }
  // Counted from the corner, so people can read them.
  if (whole) { const all = s.nodes.map(n => at(best, n.id)), x0 = Math.min(...all.map(q => q[0])), y0 = Math.min(...all.map(q => q[1])); best = put(best, new Map(s.nodes.map(n => { const q = at(best, n.id); return [n.id, [q[0] - x0, q[1] - y0]]; }))); }
  return best;
}

export function arrange(s: Loose, natural: [number, number], judge: Judge, tries = 7000): Scene {
  if (!loose(s)) return s as Scene;
  const ids = s.nodes.map(n => n.id), ideas = starts(s), sizes = (cell: [number, number] | undefined, all: number[][]): [number, number][] => cell ? [cell] : all.map(([a, b]) => [Math.round(natural[0] * a), Math.round(natural[1] * b)]);
  const wide = new Set(s.nodes.filter(n => !n.at).map(n => n.id)), tall = new Set(ids.filter(id => !s.tall?.at?.[id]));
  let out = { ...s, nodes: s.nodes.map(n => ({ ...n, at: n.at ?? [0, 0] })), tall: { ...s.tall, at: { ...Object.fromEntries(ids.map(id => [id, [0, 0]])), ...s.tall?.at } } } as Scene;
  const spaces = [[1, 1], [.8, .8], [.8, 1], [1, .8], [1.25, 1], [1, 1.25], [1.25, 1.25], [1.5, 1.5]];
  // A few parts have few places to go.
  const most = (n: number) => Math.min(tries, n * 1400);
  if (wide.size) out = floor(out, false, wide, sizes(s.cell, spaces), ideas, judge, most(wide.size));
  if (tall.size) out = floor(out, true, tall, sizes(s.tall?.cell, spaces), ideas, judge, most(tall.size));
  return out;
}
