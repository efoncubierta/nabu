import { type Loose, type Verdict, arrange } from './arrange.ts';
import { type Box, type Key, caption as lines, inside, letters, size, spread, track, wide } from './boxes.ts';
import type { Bit } from './change.ts';
import { type P, T, clamp, dPath, ease, esc, even, f1, mixed, rect, svg, v } from './draw.ts';
import { paced } from './filming.ts';
import { type Hug, add, hug, nothing, asSlide, put } from './hug.ts';
import type { Film, Thing, Viewer } from './player.ts';
import { type Code, type Finding, said } from './problems.ts';
import type { Camera, Letters, Motion, Place, Style } from './style.ts';

/**
 * Scenes: a diagram described as data, drawn in any style, wide or tall, at any
 * moment. Drawing is a pure function of the style, the scene and the time.
 */

/** A place on the floor. */
export type Cell = [column: number, row: number, face?: 1 | -1];
type Side = 'above' | 'below' | 'left' | 'right';
/** Pixels to the right, and down. */
type Move = [dx: number, dy: number];

export interface SceneNode<Part = string> {
  id: string;
  kind: Part;
  /** Column and row on the floor. A face of 1 or -1 turns a long part to follow the other axis. */
  at: Cell;
  /** Defaults to the name of the part. */
  label?: string;
  /** Where the name goes. Below by default. */
  name?: Side;
  /** Moves the name, in pixels. */
  nudge?: Move;
  /** What a viewer reads after choosing it. Defaults to the note in the parts list. */
  about?: string;
}
export interface SceneEdge<Arrow = string> {
  /** Defaults to "from->to". */
  id?: string;
  from: string;
  to: string;
  kind: Arrow;
  /** What the arrow carries, not its type. */
  label?: string;
  /** For a corner: travel along columns first (x, the default) or rows first (y). */
  bend?: 'x' | 'y';
  /** Cells to pass through, instead of a corner. */
  via?: Cell[];
  /** Which side of the arrow the label is on. Above by default. */
  side?: 'above' | 'below';
  nudge?: Move;
  /** What a viewer reads after choosing it. Defaults to the two parts it joins. */
  about?: string;
}
export interface SceneGroup {
  id: string;
  label: string;
  /** The parts inside it, and other groups for a box in a box. A group with all the parts of another one, and more, also goes around it. */
  around: string[];
  name?: 'above' | 'below';
  nudge?: Move;
  about?: string;
}
export interface SceneNote { id: string; on: string; text: string[]; nudge: Move }
export interface SceneStep<Part = string> {
  /** One or two words for the step buttons. No two steps of a scene share one. */
  name?: string;
  /** One or two short lines. */
  say?: string[];
  /** Ids to bring in. Anything never mentioned in show or hide follows what it is attached to. */
  show?: string[];
  hide?: string[];
  move?: Record<string, Cell>;
  /** A part folds flat and another rises in its place. */
  become?: Record<string, Part>;
  /** Everything else fades back for this step. */
  highlight?: string[];
  /** Arrows that carry something across once. */
  flow?: string[];
  /** Fly to a part. Leave out to see the whole scene. */
  camera?: { on: string; zoom: number };
  /** How what this step shows, hides or turns into something does it. Leave it out for the way of the style, which is right for most. Arrows are drawn along their way, or fade if this is fade or slide. */
  motion?: Motion;
  /** Seconds, if the caption needs longer than the default. */
  hold?: number;
}
/** What a part, arrow, group or note can do differently in the portrait version. */
export interface TallChange { label?: string; name?: Side; nudge?: Move; bend?: 'x' | 'y'; via?: Cell[]; side?: 'above' | 'below'; text?: string[] }
/** Part and Arrow are the kinds a style pack offers. A pack narrows them, so an editor can suggest them. */
export interface Scene<Part = string, Arrow = string, View = string, Background = string> {
  id: string;
  /** What the picture says, for people who can't see it. */
  alt: string;
  /** One of the views of the style. Its first one by default. */
  view?: View;
  background?: 'plain' | Background;
  /** Distance between cells on the floor. */
  cell?: [column: number, row: number];
  nodes: SceneNode<Part>[];
  edges?: SceneEdge<Arrow>[];
  groups?: SceneGroup[];
  notes?: SceneNote[];
  steps?: SceneStep<Part>[];
  legend?: boolean;
  /** Changes for the portrait version. Same parts and words, other places. */
  tall: { at: Record<string, Cell>; cell?: [number, number]; change?: Record<string, TallChange> };
}
export interface FrameOptions { tall?: boolean; caption?: boolean; /** Trim the height to the drawing, for stills. */ trim?: boolean; /** The whole frame, also if the kit has frames that hug the drawing. For whoever keeps places of a picture in numbers. */ whole?: boolean; /** A frame that hugs, as high as any other: for a slide. */ slide?: boolean; /** What the viewer is doing, for a player. Leave it out for a plain picture. */ viewer?: Viewer }

type State = { on: Record<string, number>; at: Record<string, Cell>; kind: Record<string, [string, number]>; motion: Record<string, Motion | undefined>; dim: Record<string, number>; flow: Record<string, number>; camera: { on: string; zoom: number; k: number }[] };

/** The engine, drawing in one style. */
export function engine(style: Style) {
  const M = style.motion, { name: NAME, label: LABEL, say: SAY, note: NOTE } = style.letters;
  const edgeId = (e: SceneEdge) => e.id ?? `${e.from}->${e.to}`;

  const viewOf = (s: Scene) => style.views[s.view ?? Object.keys(style.views)[0]];

  /** What is in a group, through the groups inside it. */
  const groupOf = (s: Pick<Scene, 'groups'>, id: string) => (s.groups ?? []).find(g => g.id === id);
  function inGroup(s: Pick<Scene, 'groups'>, id: string) {
    const nodes = new Set<string>(), groups = new Set<string>(), open = [id];
    for (let next = open.pop(); next !== undefined; next = open.pop()) for (const i of groupOf(s, next)?.around ?? []) if (!groupOf(s, i)) nodes.add(i); else if (!groups.has(i)) { groups.add(i); open.push(i); }
    return { nodes, groups };
  }
  /** The groups from the outside in, each with the ones inside it. Saying so is one way; having all the parts of another one, and more, is the other. */
  function nested<G extends SceneGroup>(s: { groups?: G[] }) {
    const all = (s.groups ?? []).map(g => ({ g, ...inGroup(s, g.id) })), holds = (a: typeof all[0], b: typeof all[0]) => a.groups.has(b.g.id) || a.nodes.size > b.nodes.size && [...b.nodes].every(i => a.nodes.has(i));
    return all.map(a => ({ g: a.g, nodes: a.nodes, inner: all.filter(b => b !== a && holds(a, b)).map(b => b.g.id), depth: all.filter(b => b !== a && holds(b, a)).length })).sort((a, b) => a.depth - b.depth);
  }

  /** Problems in the data itself. Drawing needs these to be empty. */
  function validate(s: Scene): string[] {
    const out: string[] = [], nodes = new Set(s.nodes.map(n => n.id)), all = new Set<string>();
    const add = (id: string) => { if (all.has(id)) out.push(`two things are called ${id}`); all.add(id); };
    const node = (id: string, who: string) => { if (!nodes.has(id)) out.push(`${who} points at ${id}, which is not a part`); };
    if (!s.alt) out.push('no alt text');
    if (!viewOf(s)) return [...out, `there is no view called ${s.view}`];
    if (s.background && s.background !== 'plain' && !viewOf(s).backgrounds.includes(s.background)) out.push(`there is no background called ${s.background}`);
    for (const n of s.nodes) { add(n.id); if (!style.parts[n.kind]) out.push(`${n.id} has unknown kind ${n.kind}`); if (!s.tall.at[n.id]) out.push(`${n.id} has no place in the tall version`); }
    for (const e of s.edges ?? []) { const id = edgeId(e); add(id); node(e.from, id); node(e.to, id); if (!style.arrows[e.kind]) out.push(`${id} has unknown kind ${e.kind}`); }
    for (const g of s.groups ?? []) { add(g.id); g.around.forEach(i => { if (!groupOf(s, i)) node(i, g.id); }); }
    for (const g of s.groups ?? []) if (inGroup(s, g.id).groups.has(g.id)) out.push(`${g.id} is inside itself`); else if (!inGroup(s, g.id).nodes.size) out.push(`${g.id} has no parts in it`);
    for (const n of s.notes ?? []) { add(n.id); node(n.on, n.id); }
    for (const id of Object.keys(s.tall.at)) node(id, 'the tall version');
    for (const id of Object.keys(s.tall.change ?? {})) if (!all.has(id)) out.push(`the tall version changes ${id}, which does not exist`);
    (s.steps ?? []).forEach((step, i) => {
      const who = `step ${i + 1}`;
      for (const id of [...(step.show ?? []), ...(step.hide ?? []), ...(step.highlight ?? [])]) if (!all.has(id)) out.push(`${who} mentions ${id}, which does not exist`);
      for (const id of step.flow ?? []) if (!(s.edges ?? []).some(e => edgeId(e) === id)) out.push(`${who} sends something along ${id}, which is not an arrow`);
      for (const id of [...Object.keys(step.move ?? {}), ...Object.keys(step.become ?? {}), ...(step.camera ? [step.camera.on] : [])]) node(id, who);
      for (const k of Object.values(step.become ?? {})) if (!style.parts[k]) out.push(`${who} uses unknown kind ${k}`);
      if (step.name && (s.steps ?? []).findIndex(q => q.name === step.name) < i) out.push(`two steps are called ${step.name}`);
      if ((step.say ?? []).length > 2) out.push(`${who} has more than two caption lines`);
    });
    return out;
  }

  /* ---------- time ---------- */
  type Plan = { end: number; beats: { from: number; rest: number; name?: string; say: string[] }[]; on: Record<string, { start: number; keys: Key[] }>; dim: Record<string, { start: number; keys: Key[] }>; moves: { id: string; t: number; dur: number; to: Cell }[]; becomes: { id: string; t: number; to: string }[]; motions: { id: string; t: number; motion?: Motion }[]; flows: { id: string; t: number; dur: number }[]; cams: { t: number; on: string; zoom: number }[] };
  const plans = new WeakMap<Scene, Plan>();

  function plan(s: Scene): Plan {
    const known = plans.get(s);
    if (known) return known;
    const wrong = validate(s);
    if (wrong.length) throw new Error(`Scene ${s.id}: ${wrong.join('; ')}`);
    const steps = s.steps?.length ? s.steps : [{}], edges = s.edges ?? [], groups = s.groups ?? [], notes = s.notes ?? [];
    const told = new Set(steps.flatMap(q => [...(q.show ?? []), ...(q.hide ?? [])])), firstHidden = new Set<string>();
    const seen = new Set<string>();
    for (const q of steps) { for (const id of q.show ?? []) if (!seen.has(id)) { firstHidden.add(id); seen.add(id); } for (const id of q.hide ?? []) seen.add(id); }
    const vis: Record<string, boolean> = {}, everything = [...s.nodes.map(n => n.id), ...edges.map(edgeId), ...groups.map(g => g.id), ...notes.map(n => n.id)];
    const follow = () => {
      for (const e of edges) if (!told.has(edgeId(e))) vis[edgeId(e)] = vis[e.from] && vis[e.to]; else if (!vis[e.from] || !vis[e.to]) vis[edgeId(e)] = false;
      for (const g of groups) if (!told.has(g.id)) vis[g.id] = [...inGroup(s, g.id).nodes].some(i => vis[i]);
      for (const n of notes) if (!told.has(n.id)) vis[n.id] = vis[n.on];
    };
    // What the first step hides was never there: nobody is to see it go.
    const never = new Set(steps[0].hide); for (const id of everything) vis[id] = !firstHidden.has(id) && !never.has(id);
    follow();
    const p: Plan = { end: 0, beats: [], on: {}, dim: {}, moves: [], becomes: [], motions: [], flows: [], cams: [] };
    for (const id of everything) { p.on[id] = { start: vis[id] ? 1 : 0, keys: [] }; p.dim[id] = { start: 0, keys: [] }; }
    let t = 0, dimmed = new Set<string>(), camera = '';
    steps.forEach((q: SceneStep, i) => {
      const before = { ...vis }, from = t;
      for (const id of q.show ?? []) vis[id] = true;
      for (const id of q.hide ?? []) vis[id] = false;
      follow();
      let at = from + (i ? .2 : .3), end = at;
      // A drawing needs the time of a line.
      const fall = q.motion === 'draw' ? M.grow : M.fall, how = (id: string, when: number) => p.motions.push({ id, t: when, motion: q.motion });
      const set = (id: string, when: number, dur: number) => { how(id, when); p.on[id].keys.push({ t: when, dur, to: vis[id] ? 1 : 0 }); end = Math.max(end, when + dur); };
      const wanted = q.camera ? `${q.camera.on} ${q.camera.zoom}` : '';
      if (wanted !== camera) { p.cams.push({ t: at, on: q.camera?.on ?? '', zoom: q.camera?.zoom ?? 1 }); camera = wanted; end = at + M.change; at = end; }
      const gone = everything.filter(id => before[id] && !vis[id]);
      gone.forEach(id => set(id, at, fall));
      if (gone.length) at += fall;
      const moving = Object.entries(q.move ?? {}), turning = Object.entries(q.become ?? {});
      const slow = moving.length ? paced(q, at - from, M.change) : M.change; moving.forEach(([id, to]) => p.moves.push({ id, t: at, dur: slow, to }));
      turning.forEach(([id, to]) => { how(id, at); p.becomes.push({ id, t: at, to }); });
      if (moving.length || turning.length) { at += moving.length ? Math.max(slow, turning.length ? 2 * M.grow : 0) : 2 * M.grow; end = Math.max(end, at); }
      const fresh = (ids: string[]) => ids.filter(id => !before[id] && vis[id]);
      // Places first, then the parts one by one, then the arrows between them.
      const order = (ids: string[]) => { const list = q.show ?? []; return [...ids].sort((a, b) => (list.indexOf(a) + 1 || 99) - (list.indexOf(b) + 1 || 99)); };
      const g = fresh(groups.map(x => x.id)), n = order(fresh(s.nodes.map(x => x.id))), e = order(fresh(edges.map(edgeId))), w = fresh(notes.map(x => x.id));
      g.forEach(id => set(id, at, M.fall)); if (g.length) at += M.fall;
      n.forEach((id, k) => set(id, at + k * .25, fall)); if (n.length) at += (n.length - 1) * .25 + fall;
      e.forEach((id, k) => set(id, at + k * .4, M.grow)); if (e.length) at += (e.length - 1) * .4 + M.grow;
      w.forEach(id => set(id, at, M.fall)); if (w.length) at += M.fall;
      const focus = new Set(q.highlight ?? []), back = focus.size ? new Set(everything.filter(id => !focus.has(id))) : new Set<string>();
      for (const id of everything) if (back.has(id) !== dimmed.has(id)) { p.dim[id].keys.push({ t: from + .2, dur: M.grow, to: back.has(id) ? 1 : 0 }); }
      dimmed = back;
      const crosses = q.flow?.length ? paced(q, at - from, M.change, q.flow.length) : 0; (q.flow ?? []).forEach((id, k) => { p.flows.push({ id, t: at + k * crosses, dur: crosses }); end = Math.max(end, at + (k + 1) * crosses); });
      t = from + Math.max(q.hold ?? M.beat, end - from + 1.5);
      p.beats.push({ from, rest: t - .05, name: q.name, say: q.say ?? [] });
    });
    p.end = t;
    plans.set(s, p);
    return p;
  }


  /** What the caption of a step says, in lines that fit. A phone has room for three. */
  const sayRoom = (tall: boolean) => size(tall).W - (tall ? 60 : 100), sayLines = (say: string[], tall: boolean) => lines(say, size(tall).say, SAY, sayRoom(tall), tall ? 3 : 2);

  function layout(s: Scene, tall: boolean) {
    const change = (tall && s.tall.change) || {}, put = <X extends object>(x: X, id: string): X => ({ ...x, ...change[id] });
    return {
      nodes: s.nodes.map(n => ({ ...put(n, n.id), at: tall ? s.tall.at[n.id] : n.at })), edges: (s.edges ?? []).map(e => put(e, edgeId(e))),
      groups: (s.groups ?? []).map(g => put(g, g.id)), notes: (s.notes ?? []).map(n => put(n, n.id)),
      cell: (tall && s.tall.cell) || s.cell || viewOf(s).cell,
    };
  }

  function stateAt(s: Scene, t: number, tall: boolean): State {
    const p = plan(s), L = layout(s, tall), st: State = { on: {}, at: {}, kind: {}, motion: {}, dim: {}, flow: {}, camera: [] };
    for (const id of Object.keys(p.on)) { st.on[id] = clamp(track(p.on[id], t)); st.dim[id] = clamp(track(p.dim[id], t)); }
    for (const n of L.nodes) { st.at[n.id] = n.at; st.kind[n.id] = [n.kind, 1]; }
    // A move is written for the wide version; the tall one makes the same change of cell.
    for (const m of p.moves) if (t > m.t) { const a = st.at[m.id], k = ease((t - m.t) / m.dur), wide = s.nodes.find(n => n.id === m.id)!.at, to: P = tall ? [s.tall.at[m.id][0] + m.to[0] - wide[0], s.tall.at[m.id][1] + m.to[1] - wide[1]] : [m.to[0], m.to[1]]; st.at[m.id] = [mixed(a[0], to[0], k), mixed(a[1], to[1], k), a[2]]; }
    for (const b of p.becomes) if (t > b.t) { const k = (t - b.t) / M.grow; st.kind[b.id] = k < 1 ? [st.kind[b.id][0], 1 - ease(k)] : [b.to, ease(k - 1)]; }
    for (const m of p.motions) if (t > m.t) st.motion[m.id] = m.motion;
    for (const f of p.flows) { const k = (t - f.t) / f.dur; if (k > 0 && k < 1) st.flow[f.id] = k; }
    for (const c of p.cams) if (t > c.t) st.camera.push({ on: c.on, zoom: c.zoom, k: ease((t - c.t) / M.change) });
    return st;
  }

  /* ---------- places ---------- */
  function textBox(what: string, owner: string, x: number, y: number, text: string, px: number, anchor: string, face: Letters): Box {
    const w = wide(text, px, face), l = anchor === 'end' ? x - w : anchor === 'middle' ? x - w / 2 : x;
    return { what, owner, kind: 'text', points: [[l, y - px * .75], [l + w, y - px * .75], [l + w, y + px * .22], [l, y + px * .22]] };
  }
  const foot = (s: Scene, kind: string, face = 0) => viewOf(s).foot(kind, face);

  /** Corners bend instead of folding, so a tube or conveyor can follow them. */
  function rounded(p: P[]): P[] {
    const out: P[] = [p[0]];
    for (let i = 1; i < p.length - 1; i++) {
      const [a, b, c] = [p[i - 1], p[i], p[i + 1]], la = Math.hypot(b[0] - a[0], b[1] - a[1]), lc = Math.hypot(c[0] - b[0], c[1] - b[1]), r = Math.min(34, la / 2, lc / 2);
      if (r < 1) continue;
      const s: P = [mixed(b[0], a[0], r / la), mixed(b[1], a[1], r / la)], e: P = [mixed(b[0], c[0], r / lc), mixed(b[1], c[1], r / lc)];
      for (let k = 0; k <= 8; k++) { const t = k / 8; out.push([mixed(mixed(s[0], b[0], t), mixed(b[0], e[0], t), t), mixed(mixed(s[1], b[1], t), mixed(b[1], e[1], t), t)]); }
    }
    return [...out, p[p.length - 1]];
  }

  /** What a viewer can choose, in words. */
  function thing(s: Scene, st: State, id: string): Thing | undefined {
    const called = (n: SceneNode) => n.label ?? style.parts[st.kind[n.id][0]][0], end = (i: string) => called(s.nodes.find(n => n.id === i)!);
    const n = s.nodes.find(x => x.id === id), e = (s.edges ?? []).find(x => edgeId(x) === id), g = (s.groups ?? []).find(x => x.id === id);
    if (!(st.on[id] > 0)) return;
    if (n) return { id, what: 'part', name: called(n), about: n.about ?? style.parts[st.kind[id][0]][2] };
    if (e) return { id, what: 'arrow', name: e.label ?? style.arrows[e.kind].name, about: e.about ?? `${end(e.from)} → ${end(e.to)}` };
    if (g) return { id, what: 'group', name: g.label, about: g.about ?? g.around.map(i => groupOf(s, i)?.label ?? end(i)).join(', ') };
  }

  /** The chosen thing stays, what touches it steps back a little, and the rest fades. */
  function spotlight(s: Scene, id: string): Record<string, number> {
    const near = new Set<string>(), edges = s.edges ?? [], groups = s.groups ?? [], notes = s.notes ?? [];
    for (const e of edges) { if (edgeId(e) === id) { near.add(e.from); near.add(e.to); } if (e.from === id || e.to === id) near.add(edgeId(e)); }
    for (const g of groups) { const { nodes, groups: within } = inGroup(s, g.id); if (g.id === id) [...nodes, ...within].forEach(i => near.add(i)); if (nodes.has(id) || within.has(id)) near.add(g.id); }
    for (const n of notes) if (n.on === id) near.add(n.id);
    return Object.fromEntries([...s.nodes, ...groups, ...notes].map(x => x.id).concat(edges.map(edgeId)).map(i => [i, i === id ? 0 : near.has(i) ? .4 : 1]));
  }

  /** Everything on screen at one moment: the markup, and the boxes the checker looks at. Bare is only the boxes, which is much quicker. */
  function place(s: Scene, st: State, tall: boolean, cam: Camera, viewer?: Viewer, bare = false) {
    const L = layout(s, tall), Z = size(tall), view = viewOf(s), flatView = !view.solid, [cw, ch] = L.cell, boxes: Box[] = [];
    const floor = (c: Cell | P): P => [c[0] * cw, c[1] * ch];
    const pr = (p: number[]): P => view.project(cam, p);
    const left = (id: string, on = 1) => on * (1 - .72 * st.dim[id]);
    const fade = (id: string, on: number) => { const o = left(id, on); return (g: string) => o > .995 ? g : `<g opacity="${Math.round(o * 100) / 100}">${g}</g>`; };
    const role = (k: string) => style.parts[k][1];
    // For a viewer, each thing is a button with its id on it, and an unseen area that is easier to hit than the drawing.
    const button = (id: string, area: string, body: string) => {
      if (!viewer) return body;
      const { what, name, about } = thing(s, st, id)!;
      return `<g data-id="${esc(id)}" role="button" tabindex="0" aria-pressed="${viewer.chosen === id}" aria-label="${esc(what === 'part' ? name : `${name}, ${about}`)}">${area}${body}</g>`;
    };
    const area = (p: P[]) => `<path d="${dPath(p, null, true)}" fill="none" pointer-events="all"/>`, band = (p: P[]) => `<path d="${dPath(p)}" fill="none" stroke="none" stroke-width="${tall ? 44 : 32}" pointer-events="stroke"/>`;
    const caption = (id: string, body: string) => viewer ? `<g data-id="${esc(id)}" aria-hidden="true">${body}</g>` : body;
    let under = '', words = '', notes = '';
    const parts: [number, Bit][] = [], said: Bit[] = [], arrows: Bit[] = [], roomOf = (p: P[]): Place => { const xs = p.map(q => q[0]), ys = p.map(q => q[1]), x = Math.min(...xs), y = Math.min(...ys); return { x, y, w: Math.max(...xs) - x, h: Math.max(...ys) - y }; };

    // The floor under a point of the page, to make room around words. Both views are straight, so three points say it all.
    const o = pr([0, 0, 0]), ux = pr([1, 0, 0]), uy = pr([0, 1, 0]), ax = [ux[0] - o[0], ux[1] - o[1]], ay = [uy[0] - o[0], uy[1] - o[1]], det = ax[0] * ay[1] - ay[0] * ax[1];
    const ground = (p: P): P => { const dx = p[0] - o[0], dy = p[1] - o[1]; return [(dx * ay[1] - ay[0] * dy) / det, (ax[0] * dy - dx * ax[1]) / det]; };
    const nameOf = (n: SceneNode) => {
      const at = st.at[n.id], [kind] = st.kind[n.id], p = floor(at), [w, d, h, f] = foot(s, kind, at[2]), front = f ?? d, q = pr(p);
      const hull: P[] = flatView ? [[p[0] - w, p[1] - d], [p[0] + w, p[1] - d], [p[0] + w, p[1] + front], [p[0] - w, p[1] + front]].map(pr) : [[-w, d, 0], [w, d, 0], [w, -d, 0], [w, -d, h], [-w, -d, h], [-w, d, h]].map(c => pr([p[0] + c[0], p[1] + c[1], c[2]]));
      const xs = hull.map(c => c[0]), ys = hull.map(c => c[1]), where = n.name ?? 'below', m = n.nudge ?? [0, 0], label = n.label ?? style.parts[kind][0];
      const low = Math.max(...ys, ...(flatView ? [] : [pr([p[0] - w, p[1] + front])[1]]));
      const [x, y, a] = where === 'above' ? [flatView ? q[0] : (hull[3][0] + hull[4][0] + hull[5][0] + hull[1][0]) / 4, Math.min(...ys) - 12, 'middle'] : where === 'left' ? [Math.min(...xs) - 12, q[1] + Z.name * .35, 'end'] : where === 'right' ? [Math.max(...xs) + 12, q[1] + Z.name * .35, 'start'] : [q[0], low + Z.name + 2, 'middle'];
      return { hull, where, x: x + m[0], y: y + m[1], a: a as string, label, box: textBox(`the name of ${n.id}`, n.id, x + m[0], y + m[1], label, Z.name, a as string, NAME) };
    };

    const rooms: Record<string, { rect: number[]; name: Box }> = {}, drawn = nested(L);
    // Sizes from the inside out, then drawn from the outside in. What is not there yet has its room, so nothing jumps when it comes.
    for (const { g, nodes, inner } of [...drawn].reverse()) {
      const pad = flatView ? 34 : 40, near = (flatView ? 3 : 12) / cam.s, about = (b: Box) => { const c = b.points.map(ground), xs = c.map(p => p[0]), ys = c.map(p => p[1]); return [Math.min(...xs) - near, Math.min(...ys) - near, Math.max(...xs) + near, Math.max(...ys) + near]; };
      const q = [...nodes].flatMap(id => {
        const [x, y] = floor(st.at[id]), [fw, b] = foot(s, st.kind[id][0], st.at[id][2]), part = L.nodes.find(q => q.id === id)!, a = flatView ? Math.max(fw, wide(part.label ?? style.parts[st.kind[id][0]][0], Z.name, NAME) / 2 / cam.s - 14) : fw, own = [x - a - pad, y - b - pad, x + a + pad, y + b + pad + (flatView ? 24 : 0)];
        // Words don't shrink with the drawing, and on a floor seen from a corner a name reaches further than its part.
        return !flatView && part.name === 'above' ? [own] : [own, about(nameOf(part).box)];
      });
      for (const i of inner) if (rooms[i]) { const r = rooms[i].rect; q.push([r[0] - pad / 2, r[1] - pad / 2, r[2] + pad / 2, r[3] + pad / 2], about(rooms[i].name)); }
      const rect = [Math.min(...q.map(r => r[0])), Math.min(...q.map(r => r[1])), Math.max(...q.map(r => r[2])), Math.max(...q.map(r => r[3]))], [x0, y0, x1, y1] = rect;
      const c = [[x0, y0], [x1, y0], [x1, y1], [x0, y1]].map(pr), low = g.name === 'below', n = g.nudge ?? [0, 0];
      const at: P = flatView ? [c[low ? 3 : 0][0] + 4, low ? c[3][1] + Z.name : c[0][1] - 12] : low ? [c[2][0], c[2][1] + Z.name + 4] : [c[0][0], c[0][1] - 12];
      rooms[g.id] = { rect, name: textBox(`the name of ${g.id}`, g.id, at[0] + n[0], at[1] + n[1], g.label, Z.name, flatView ? 'start' : 'middle', NAME) };
    }
    for (const { g, depth } of drawn) {
      if (st.on[g.id] <= 0) continue;
      const { rect: [x0, y0, x1, y1], name } = rooms[g.id], c = [[x0, y0], [x1, y0], [x1, y1], [x0, y1]].map(pr), show = fade(g.id, st.on[g.id]), [l, , e] = name.points;
      under += button(g.id, area(c), bare ? '' : show(style.boundary(c, depth)));
      words += caption(g.id, show(T(flatView ? l[0] : (l[0] + e[0]) / 2, l[1] + Z.name * .75, esc(g.label), { f: NAME.font, s: Z.name, w: NAME.weight, a: flatView ? 'start' : 'middle', halo: 'bg' })));
      boxes.push(name, { what: g.id, owner: g.id, kind: 'path', points: c });
    }

    // Arrows between the same two parts run side by side.
    const lanes = new Map<string, string[]>();
    for (const e of L.edges) { const k = [e.from, e.to].sort().join(' '); lanes.set(k, [...(lanes.get(k) ?? []), edgeId(e)]); }
    for (const e of L.edges) {
      const id = edgeId(e), on = st.on[id], fades = st.motion[id] === 'fade' || st.motion[id] === 'slide', along = fades ? 1 : on; if (on <= 0) continue;
      const lane = lanes.get([e.from, e.to].sort().join(' '))!, off = (lane.indexOf(id) - (lane.length - 1) / 2) * (flatView ? 40 : 46);
      const A = floor(st.at[e.from]), B = floor(st.at[e.to]), fa = foot(s, st.kind[e.from][0], st.at[e.from][2]), fb = foot(s, st.kind[e.to][0], st.at[e.to][2]);
      const mids: P[] = e.via ? e.via.map(floor) : Math.abs(A[0] - B[0]) < 1 || Math.abs(A[1] - B[1]) < 1 ? [] : [e.bend === 'y' ? [A[0], B[1]] : [B[0], A[1]]];
      const pts: P[] = [A, ...mids, B].map(p => [...p] as P);
      const alongX = (i: number) => Math.abs(pts[i + 1][0] - pts[i][0]) >= Math.abs(pts[i + 1][1] - pts[i][1]);
      if (off) { const first = alongX(0) ? 1 : 0, last = alongX(pts.length - 2) ? 1 : 0; if (pts.length === 2) { pts[0][first] += off; pts[1][first] += off; } else { pts[0][first] += off; pts[1][first] += off; pts[pts.length - 1][last] += off; pts[pts.length - 2][last] += off; } }
      // Leave the first part, and stop short of the second. Coming from behind, stop where a tall solid no longer hides the head.
      const named = L.nodes.find(n => n.id === e.from)!.name ?? 'below';
      const trim = (p: P, q: P, f: ReturnType<typeof foot>, end: boolean) => {
        const x = Math.abs(q[0] - p[0]) >= Math.abs(q[1] - p[1]), i = x ? 0 : 1, d = Math.sign(q[i] - p[i]), behind = d < 0;
        const gap = flatView ? (!x && d > 0 && !end && named === 'below' ? Math.max(46, (Z.name * 1.22 + 3) / cam.s) : 12) : end && behind ? Math.min(f[2], f[1 - i]! + Math.abs(off)) + 10 : 8;
        p[i] += d * (f[i] + gap);
      };
      trim(pts[0], pts[1], fa, false); trim(pts[pts.length - 1], pts[pts.length - 2], fb, true);
      // Letters like p hang lower than the others. An arrow with length to spare begins below them too.
      if (flatView && named === 'below' && Math.abs(pts[1][0] - pts[0][0]) < 1 && pts[1][1] > pts[0][1]) pts[0][1] += clamp((pts[1][1] - pts[0][1] - 48 / cam.s) / (Z.name * .2 / cam.s)) * Z.name * .2 / cam.s;
      const line: P[] = pts.map(pr), path = rounded(line), whole = even(path, 4) as P[] & { L: number }, shown = whole.slice(0, Math.max(2, Math.round(whole.length * along)));
      const show = fade(id, fades ? on : 1);
      if (!bare && whole.L * along > 40) { const place = roomOf(whole), k = 10 / Math.max(place.w, place.h, 1); arrows.push({ ...(along < 1 ? {} : { id: `arrow:${id}`, like: `${e.kind} ${line.map(q => q.map((n, i) => Math.round((n - line[0][i]) * k)).join()).join(' ')}`, place, on: left(id, fades ? on : 1) }), art: button(id, band(shown), show(style.arrow(e.kind, along < 1 ? shown : path))) }); }
      const n = whole.length;
      boxes.push({ what: `the arrow ${id}`, owner: id, kind: 'path', points: whole, short: whole.L <= 40 }, { what: `the head of ${id}`, owner: id, kind: 'head', points: whole.slice(-6) });
      if (st.flow[id] !== undefined) {
        const k = ease(st.flow[id]), q = whole[Math.min(n - 1, Math.round(k * (n - 1)))], fl = pts, total = fl.slice(1).reduce((a, p, i) => a + Math.hypot(p[0] - fl[i][0], p[1] - fl[i][1]), 0);
        let left = total * k, i = 0, spot: P = fl[0];
        while (i < fl.length - 1) { const d = Math.hypot(fl[i + 1][0] - fl[i][0], fl[i + 1][1] - fl[i][1]); if (left <= d || i === fl.length - 2) { const r = Math.min(1, left / (d || 1)); spot = [mixed(fl[i][0], fl[i + 1][0], r), mixed(fl[i][1], fl[i + 1][1], r)]; break; } left -= d; i++; }
        const o = Math.min(1, st.flow[id] * 8, (1 - st.flow[id]) * 8), r = role(st.kind[e.from][0]);
        const crate = view.cargo(cam, q, spot, r);
        parts.push([spot[0] + spot[1], { art: `<g opacity="${Math.round(o * 100) / 100}">${crate}</g>` }]);
      }
      if (e.label) {
        // The label sits by the longest straight run, on the side asked for.
        let best = 0; for (let i = 1; i < line.length - 1; i++) if (Math.hypot(line[i + 1][0] - line[i][0], line[i + 1][1] - line[i][1]) > Math.hypot(line[best + 1][0] - line[best][0], line[best + 1][1] - line[best][1])) best = i;
        const a = line[best], b = line[best + 1], d = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1; let nx = -(b[1] - a[1]) / d, ny = (b[0] - a[0]) / d;
        const up = Math.abs(ny) < .1 ? nx > 0 : ny < 0; if (up !== (e.side !== 'below')) { nx = -nx; ny = -ny; }
        const gap = style.arrows[e.kind].room, anchor = nx > .2 ? 'start' : nx < -.2 ? 'end' : 'middle', m = e.nudge ?? [0, 0];
        const x = (a[0] + b[0]) / 2 + nx * gap + m[0], y = (a[1] + b[1]) / 2 + ny * gap + (Math.abs(ny) < .1 ? Z.label * .3 : ny > 0 ? Z.label * .7 : 0) + m[1];
        const room = textBox(`the label "${e.label}"`, id, x, y, e.label, Z.label, anchor, LABEL); boxes.push(room);
        said.push({ id: `label:${id}`, like: e.label, place: roomOf(room.points), on: left(id, clamp(on * 2 - 1)), art: caption(id, fade(id, clamp(on * 2 - 1))(T(x, y, esc(e.label), { f: LABEL.font, s: Z.label, w: LABEL.weight, a: anchor, halo: 'bg' }))) });
      }
    }

    for (const n of L.nodes) {
      const on = st.on[n.id]; if (on <= 0) continue;
      const at = st.at[n.id], [kind, rise] = st.kind[n.id], p = floor(at), q = pr(p), show = fade(n.id, Math.min(1, on * 2.5));
      const art = bare ? '' : view.part(cam, q, kind, { here: on, rise: Math.max(.02, rise), face: at[2] ?? 0, motion: st.motion[n.id] });
      const { hull, x, y, a, label, box } = nameOf(n);
      parts.push([p[0] + p[1], { id: `part:${n.id}`, like: `${s.view ?? ''} ${kind} ${at[2] ?? 0}`, place: roomOf(hull), on: left(n.id, Math.min(1, on * 2.5)), art: button(n.id, area(hull), show(art)) }]);
      boxes.push({ what: n.id, owner: n.id, kind: 'solid', points: hull });
      said.push({ id: `name:${n.id}`, like: label, place: roomOf(box.points), on: left(n.id, clamp(on * 2 - 1) * rise), art: caption(n.id, fade(n.id, clamp(on * 2 - 1) * rise)(T(x, y, esc(label), { f: NAME.font, s: Z.name, w: NAME.weight, c: role(kind) + '-text', a, halo: 'bg' }))) });
      boxes.push(box);
    }

    for (const n of L.notes) {
      const on = st.on[n.id]; if (on <= 0) continue;
      const p = floor(st.at[n.on]), h = foot(s, st.kind[n.on][0])[2], q = pr([p[0], p[1], h * .85]), x = q[0] + n.nudge[0], y = q[1] + n.nudge[1], right = n.nudge[0] >= 0, a = right ? 'start' : 'end', show = fade(n.id, on);
      const end: P = [x + (right ? -10 : 10), y - Z.label * .3];
      notes += show(style.leader(end, q) + n.text.map((l, i) => T(x, y + i * Z.label * 1.3, esc(l), { f: NOTE.font, s: Z.label, w: NOTE.weight, a, halo: 'bg' })).join(''));
      n.text.forEach((l, i) => boxes.push(textBox(`the note "${l}"`, n.id, x, y + i * Z.label * 1.3, l, Z.label, a, NOTE)));
    }
    parts.sort((a, b) => a[0] - b[0]);
    const bits: Bit[] = [{ art: under }, ...arrows, ...parts.map(p => p[1]), { art: words }, ...said, { art: notes }];
    return { art: bits.map(b => b.art).join(''), bits, boxes };
  }

  /* ---------- the frame around it ---------- */
  /** Two arrows on one line look like one arrow. */
  const together = (a: P[], b: P[]) => { const thin = (p: P[]) => p.filter((_, i) => i % 6 === 0 || i === p.length - 1), q = thin(b); return thin(a).filter(p => q.some(r => Math.hypot(p[0] - r[0], p[1] - r[1]) < 14)).length > 2; };
  /** Two boxes that share some ground: something of one, on its edges or in its middle, is inside the other. */
  const cross = (a: P[], b: P[]) => { const some = (q: P[]) => [...q, ...q.flatMap((p, i) => Array.from({ length: 40 }, (_, k): P => [mixed(p[0], q[(i + 1) % 4][0], k / 40), mixed(p[1], q[(i + 1) % 4][1], k / 40)])), [(q[0][0] + q[2][0]) / 2, (q[0][1] + q[2][1]) / 2] as P]; return some(a).some(p => inside(p, b)) || some(b).some(p => inside(p, a)); };
  const legendKinds = (s: Scene) => s.legend === false ? [] : Object.keys(style.arrows).filter(k => (s.edges ?? []).some(e => e.kind === k));
  const legendRows = (s: Scene, tall: boolean) => Math.ceil(legendKinds(s).length / (tall ? 2 : 6));
  function legend(s: Scene, tall: boolean, W: number, H: number) {
    const kinds = legendKinds(s), rows = legendRows(s, tall), per = tall ? 2 : Math.min(6, kinds.length);
    const px = tall ? 28 : 21, step = (W - 2 * (tall ? 36 : 48)) / (tall ? 2 : Math.max(4, per));
    return kinds.map((k, i) => { const x = (tall ? 36 : 48) + (i % per) * step, y = H - (tall ? 34 : 32) - (rows - 1 - Math.floor(i / per)) * 48; return style.arrow(k, [[x, y], [x + (tall ? 110 : 76), y]]) + T(x + (tall ? 128 : 88), y + px * .32, style.arrows[k].name, { s: px, c: 'muted' }); }).join('');
  }

  const fits = new WeakMap<Scene, Record<string, { cam: Camera; H: number }>>();
  /** One camera that holds every step, so nothing jumps between them. */
  function fit(s: Scene, o: FrameOptions, quick = false) {
    const tall = !!o.tall, said = o.caption !== false && plan(s).beats.some(b => b.say.length), key = `${tall} ${said} ${!!o.trim}`, all = fits.get(s) ?? {};
    if (all[key]) return all[key];
    const Z = size(tall), top = said ? Z.sayY + Z.sayGap * (Math.max(2, ...plan(s).beats.map(b => sayLines(b.say, tall).length)) - 1) + 28 : Z.m * .6, bottom = legendRows(s, tall) * 48 + (legendRows(s, tall) ? 28 : Z.m * .6), room = Z.H - top - bottom;
    const states = plan(s).beats.map(b => ({ ...stateAt(s, b.rest, tall), camera: [] }));
    for (let k = viewOf(s).zoom, less = .97; ; k *= less) {
      const pts = states.flatMap(st => place(s, st, tall, { x: 0, y: 0, s: k }, undefined, true).boxes.flatMap(b => b.points)), xs = pts.map(p => p[0]), ys = pts.map(p => p[1]);
      const x0 = Math.min(...xs), x1 = Math.max(...xs), y0 = Math.min(...ys), y1 = Math.max(...ys);
      // Words don't shrink, so this never goes too far.
      if (quick) less = Math.max(.5, Math.min(.97, (Z.W - 2 * Z.m) / (x1 - x0), room / (y1 - y0)));
      if ((x1 - x0 > Z.W - 2 * Z.m || y1 - y0 > room) && k > .2) continue;
      const H = o.trim ? Math.ceil((top + y1 - y0 + bottom) / 2) * 2 : Z.H;
      all[key] = { cam: { x: Z.W / 2 - (x0 + x1) / 2, y: top + ((o.trim ? y1 - y0 : room) - y0 - y1) / 2, s: k }, H };
      fits.set(s, all);
      return all[key];
    }
  }

  function look(s: Scene, st: State, tall: boolean, base: Camera, W: number, H: number) {
    let cam = base;
    const [cw, ch] = layout(s, tall).cell;
    for (const c of st.camera) {
      let to = base;
      if (c.on) { const k = base.s * c.zoom, at = st.at[c.on], z = foot(s, st.kind[c.on][0])[2] / 2, p = viewOf(s).project({ x: 0, y: 0, s: k }, [at[0] * cw, at[1] * ch, z]); to = { x: W / 2 - p[0], y: H * .56 - p[1], s: k }; }
      cam = { x: mixed(cam.x, to.x, c.k), y: mixed(cam.y, to.y, c.k), s: mixed(cam.s, to.s, c.k) };
    }
    return cam;
  }

  /** The scene at a moment, as SVG. Same scene, same time, same picture. */
  const sceneFrame = (s: Scene, seconds: number, o: FrameOptions = {}): string => {
    const { W, H, bits } = drawn(s, seconds, o), picture = svg(W, H, esc(s.alt), bits.map(b => b.art).join(''));
    // A picture hides what is inside it from a screen reader. A group of buttons must not.
    return o.viewer ? picture.replace('role="img"', 'role="group"') : picture;
  };
  /** covers is for a trimmed drawing whose background still has to be as high as the frame. */
  function drawn(s: Scene, seconds: number, o: FrameOptions = {}, covers = false): { W: number; H: number; bits: Bit[] } {
    const h = hugged(s, o); if (!h) return plainly(s, seconds, o, covers);
    // The list of arrows belongs just below the drawing, and the words above it stay where they are.
    const { W, bits } = plainly(s, seconds, { ...o, caption: false, trim: true }, true), say = o.caption === false ? { art: '' } : plainly(s, seconds, o).bits.at(-1)!;
    return { W, H: h.H, bits: [bits[0], ...bits.slice(1, -1).map(b => put(b, h)), say] };
  }
  const hugs = new WeakMap<Scene, Record<string, Hug>>();
  /** The frame that hugs a drawing, if the kit wants that. A camera chose its frame, and keeps it. */
  function hugged(s: Scene, { tall = false, caption, trim, whole, slide }: FrameOptions): Hug | undefined {
    if (style.frame !== 'fit' || whole || caption === false && !trim || plan(s).cams.length) return;
    const says = caption === false ? 0 : Math.max(0, ...plan(s).beats.map(b => sayLines(b.say, tall).length)), key = `${tall} ${caption === false} ${says}`, all = hugs.get(s) ?? {}; hugs.set(s, all);
    const h = all[key] ??= (() => {
      const { cam, H } = fit(s, { tall, caption: false, trim: true }), Z = size(tall), d = nothing(); for (const b of plan(s).beats) add(d, place(s, stateAt(s, b.rest, tall), tall, cam, undefined, true).boxes);
      if (legendRows(s, tall)) { d.x0 = Math.min(d.x0, Z.m); d.x1 = Math.max(d.x1, Z.W - Z.m); d.y1 = Math.max(d.y1, H - 14); } return hug(d, tall, caption === false ? undefined : says ? Z.sayY + (says - 1) * Z.sayGap : 0);
    })(); return slide ? asSlide(h, tall) : h;
  }
  function plainly(s: Scene, seconds: number, o: FrameOptions = {}, covers = false): { W: number; H: number; bits: Bit[] } {
    const p = plan(s), t = Math.max(0, Math.min(p.end, seconds)), tall = !!o.tall, Z = size(tall), { cam, H } = fit(s, o), st = stateAt(s, t, tall), chosen = o.viewer?.chosen, now = look(s, st, tall, cam, Z.W, H);
    if (chosen && st.on[chosen] > 0) st.dim = spotlight(s, chosen);
    let beat = p.beats[0]; for (const b of p.beats) if (t >= b.from) beat = b;
    const say = o.caption === false ? '' : sayLines(beat.say, tall).map((l, i) => T(tall ? 40 : 64, Z.sayY + i * Z.sayGap, esc(l), { f: SAY.font, s: Z.say, w: SAY.weight, halo: 'bg' })).join('');
    const G = covers ? Z.H : H, ground = rect(0, 0, Z.W, G, 'bg') + (s.background && s.background !== 'plain' ? viewOf(s).ground(s.background, now, Z.W, G) : ''), key = legend(s, tall, Z.W, H);
    return { W: Z.W, H, bits: [{ id: 'ground', like: ground, art: ground }, ...place(s, st, tall, now, o.viewer).bits, { id: 'legend', like: key, art: key }, { art: say }] };
  }
  /** One step at rest, trimmed to the drawing and without the caption: a picture for an article. */
  const sceneStill = (s: Scene, step?: number, o: FrameOptions = {}) => { const b = plan(s).beats; return sceneFrame(s, b[(step ?? b.length) - 1].rest, { caption: false, trim: true, ...o }); };

  /* ---------- the checker ---------- */

  /** What a reader would trip over, in every step, wide and tall. Empty means the scene is clean. */
  function findings(s: Scene, floors = [false, true], captions = [true, false]): Finding[] {
    const wrong = validate(s); if (wrong.length) return wrong.map(text => ({ code: 'meaning', text }));
    const out: Finding[] = [];
    for (const tall of floors) for (const caption of captions) {
      const Z = size(tall), { cam, H } = fit(s, { tall, caption, trim: !caption });
      plan(s).beats.forEach((beat, i) => {
        const st = stateAt(s, beat.rest, tall), say = (code: Code, text: string, owner?: string) => { out.push({ code, text, owner, layout: tall ? 'tall' : 'wide', step: i + 1 }); };
        const { boxes } = place(s, st, tall, look(s, st, tall, cam, Z.W, H), undefined, true), texts = boxes.filter(b => b.kind === 'text'), solids = boxes.filter(b => b.kind === 'solid'), zoomed = !!st.camera.at(-1)?.on;
        const edge = (id: string) => (s.edges ?? []).find(e => edgeId(e) === id), group = (id: string) => (s.groups ?? []).some(g => g.id === id);
        if (cam.s < (tall ? .62 : .5)) say('small', `parts are drawn very small (${Math.floor(cam.s * 100) / 100}, and it takes ${tall ? .62 : .5}); use fewer parts, shorter names, or places that are closer together, or leave the places out and Nabu finds them`);
        if (sayLines(beat.say, tall).some(l => wide(l, Z.say, SAY) > sayRoom(tall))) { const all = beat.say.join(' '), n = letters(all, Z.say, SAY, sayRoom(tall)), rows = tall ? 3 : 2; say('caption', `the caption "${all}" is too long: it has ${all.length} letters, and ${rows} lines of about ${n} fit`); }
        texts.forEach((a, k) => {
          const pts = spread(a);
          if (!zoomed && a.points.some(p => p[0] < 6 || p[0] > Z.W - 6 || p[1] < 0 || p[1] > H)) say('outside', `${a.what} leaves the frame`, a.owner);
          for (const b of texts.slice(k + 1)) if (pts.some(p => inside(p, b.points)) || spread(b).some(p => inside(p, a.points))) say('overlap', `${a.what} overlaps ${b.what}`, a.owner);
          for (const b of solids) if (pts.some(p => inside(p, b.points))) say('overlap', `${a.what} covers ${b.what}`, a.owner);
          for (const b of boxes) if (group(b.owner) && b.kind === 'path' && b.owner !== a.owner && b.points.some((p, n) => { const q = b.points[(n + 1) % 4]; return Array.from({ length: 120 }, (_, i) => [mixed(p[0], q[0], i / 120), mixed(p[1], q[1], i / 120)] as P).some(c => inside(c, a.points)); })) say('overlap', `${a.what} crosses the edge of ${b.what}`, a.owner);
          for (const b of boxes) if (b.kind === 'path' && !group(b.owner) && b.points.some(p => inside(p, a.points))) say('overlap', `${a.what} sits on ${b.what}`, a.owner);
        });
        for (const b of boxes) for (const n of solids) {
          if (b.kind === 'path' && b.short && n.owner === edge(b.owner)?.to) say('hidden', `${b.what} is too short to see; put ${edge(b.owner)!.from} and ${n.owner} further apart`, b.owner);
          if (b.kind === 'head' && b.points.some(p => inside(p, n.points))) say('hidden', `${b.what} is hidden by ${n.what}`, b.owner);
          if (b.kind === 'path' && !group(b.owner) && n.owner !== edge(b.owner)?.from && n.owner !== edge(b.owner)?.to && b.points.some(p => inside(p, n.points))) say('hidden', `${b.what} runs behind ${n.what}`, b.owner);
        }
        const lanes = boxes.filter(b => b.kind === 'path' && !group(b.owner)); lanes.forEach((a, k) => { for (const b of lanes.slice(k + 1)) if (together(a.points, b.points)) say('overlap', `${a.what} and ${b.what} share a line`, a.owner); });
        // A box around something says that it belongs there.
        for (const { g, nodes, inner } of nested(s)) {
          const box = boxes.find(b => b.owner === g.id && b.kind === 'path'); if (!box) continue;
          for (const n of s.nodes) if (!nodes.has(n.id) && st.on[n.id] > 0 && inside(viewOf(s).project(look(s, st, tall, cam, Z.W, H), [st.at[n.id][0] * layout(s, tall).cell[0], st.at[n.id][1] * layout(s, tall).cell[1], 0]) as P, box.points)) say('overlap', `${n.id} stands inside ${g.id}, but is not part of it`, n.id);
          for (const b of boxes) if (group(b.owner) && b.kind === 'path' && b.owner > g.id && !inner.includes(b.owner) && !nested(s).find(q => q.g.id === b.owner)!.inner.includes(g.id) && cross(box.points, b.points)) say('overlap', `${g.id} and ${b.owner} overlap, but neither is inside the other`, g.id);
        }
        solids.forEach((a, k) => { for (const b of solids.slice(k + 1)) { const c: P = [a.points.reduce((x, p) => x + p[0], 0) / a.points.length, a.points.reduce((x, p) => x + p[1], 0) / a.points.length]; if (inside(c, b.points) || a.points.some(p => inside(p, b.points)) || b.points.some(p => inside(p, a.points))) say('overlap', `${a.what} and ${b.what} overlap`, a.owner); } });
      });
    }
    return out;
  }
  /** How bad a floor looks: what is wrong with it, arrows that cross, share a line or go far, and parts that are small. */
  function judge(asked: Scene, tall: boolean): Verdict {
    // If nothing leaves or changes, everything together says it all, and one moment is quicker than all the steps.
    const still = !(asked.steps ?? []).some(q => q.hide || q.become || q.move || q.camera), s: Scene = still ? { ...asked, steps: [{ say: [' '] }] } : { ...asked }, { cam, H } = fit(s, { tall }, true);
    const seen = new Set(findings(s, [tall], [true]).filter(f => f.code !== 'caption').map(f => f.text)), beats = plan(s).beats, Z = size(tall), edges = s.edges ?? [];
    const { boxes } = place(s, stateAt(s, beats[beats.length - 1].rest, tall), tall, cam, undefined, true), paths = boxes.filter(b => b.kind === 'path' && edges.some(e => edgeId(e) === b.owner)).map(b => b.points);
    const turn = (a: P, b: P, c: P) => (b[0] - a[0]) * (c[1] - a[1]) - (b[1] - a[1]) * (c[0] - a[0]), thin = paths.map(b => b.filter((_, i) => i % 6 === 0 || i === b.length - 1)); let crossed = 0, far = 0, short = 0;
    thin.forEach((a, i) => {
      thin.slice(i + 1).forEach((b, n) => {
        if (!together(paths[i], paths[i + 1 + n]) && (a.some((p, k) => k > 0 && b.some((q, j) => j > 0 && turn(a[k - 1], p, b[j - 1]) * turn(a[k - 1], p, q) < 0 && turn(b[j - 1], q, a[k - 1]) * turn(b[j - 1], q, p) < 0)))) crossed++;
      });
      const long = a.reduce((n, p, k) => k ? n + Math.hypot(p[0] - a[k - 1][0], p[1] - a[k - 1][1]) : 0, 0); far += long; if (long < 46) short++;
    });
    const at = (id: string) => tall ? s.tall.at[id] : s.nodes.find(n => n.id === id)!.at; let back = 0, corners = 0, against = 0;
    for (const e of edges) {
      const [a, b, goes] = [at(e.from), at(e.to), style.arrows[e.kind].goes];
      if (a[0] !== b[0] && a[1] !== b[1]) corners++;
      // What falls goes down. For the rest, reading goes to the right and down, so going back needs a reason.
      if (goes) { if (goes === 'down' ? b[1] <= a[1] : b[1] >= a[1]) against++; } else if (b[0] < a[0] || b[1] < a[1]) back++;
    }
    const aside = s.nodes.filter(n => ((tall && s.tall.change?.[n.id]?.name) || n.name || 'below') !== 'below').length;
    const level = (n: SceneNode) => style.levels?.[n.kind]; let upside = 0;
    for (const n of s.nodes) for (const m of s.nodes) if (level(n)! < level(m)! && at(n.id)[1] > at(m.id)[1]) upside++;
    // A little more than the checker asks, because this camera is not exactly the one of the picture.
    const least = (tall ? .62 : .5) * 1.05, tight = cam.s < least ? 14 + (1 - cam.s / least) * 60 : 0, wrong = seen.size * 14 + tight + upside * 5 + crossed * 12 + against * 9 + short * 8;
    return { wrong: wrong > 0, cost: wrong + back * 2 + corners * 2.5 + aside + far / (Z.W + H) * 2 - Math.min(cam.s, 1.2) * 14 };
  }
  /** The scene with a place for everything. */
  const placed = (s: Loose): Scene => {
    const moved = s.nodes.find(n => !n.at && (s.steps ?? []).some(q => q.move?.[n.id])); if (moved) throw new Error(`a step moves ${moved.id} to a cell, so it needs its own "at" to start from`);
    const rough = { ...s, nodes: s.nodes.map(n => ({ ...n, at: n.at ?? [0, 0] })), tall: { ...s.tall, at: { ...Object.fromEntries(s.nodes.map(n => [n.id, [0, 0]])), ...s.tall?.at } } } as Scene, wrong = validate(rough); if (wrong.length) return rough;
    return arrange(s, viewOf(rough).cell, judge);
  };

  const checkScene = (s: Scene): string[] => [...new Set(findings(s).map(said))];

  /** The room that the drawing takes in some steps, without its caption. A camera that moves already chose what is seen, so it keeps the whole frame. */
  function extent(s: Scene, tall: boolean, from: number, to: number, trim = false): Place {
    const { W, H, m } = size(tall), { cam, H: end } = fit(s, { tall, caption: false, trim }), all = plan(s).beats.slice(from - 1, to).map(b => stateAt(s, b.rest, tall)); if (all.some(st => st.camera.at(-1)?.on)) return { x: 0, y: 0, w: W, h: H };
    const pts = all.flatMap(st => place(s, st, tall, cam, undefined, true).boxes.flatMap(b => b.points)), xs = pts.map(p => p[0]), ys = pts.map(p => p[1]); if (!pts.length) return { x: 0, y: 0, w: W, h: H };
    if (legendRows(s, tall)) { xs.push(m, W - m); ys.push(end - 14); }
    const x = Math.min(...xs) - 8, y = Math.min(...ys) - 8; return { x, y, w: Math.max(...xs) + 8 - x, h: Math.max(...ys) + 8 - y };
  }
  const sceneFilm = (s: Scene, slide = false): Film => {
    const p = plan(s), flies = p.cams.length > 0; // a camera chose its frame, and the drawing keeps it
    return { bits: (t, tall) => drawn(s, t, { tall, slide }).bits, bare: { bits: (t, tall, viewer) => drawn(s, t, { tall, viewer, caption: false }).bits, frame: (t, tall, viewer) => sceneFrame(s, t, { tall, viewer, caption: false }), words: t => { let b = p.beats[0]; for (const x of p.beats) if (t >= x.from) b = x; return b.say; }, sayings: (from, to) => p.beats.slice(from - 1, to).map(b => b.say), extent: (tall, from, to) => extent(s, tall, from, to), ...(flies ? {} : { played: { bits: (t: number, tall: boolean, viewer?: Viewer) => drawn(s, t, { tall, viewer, caption: false, trim: true, whole: true }, true).bits, extent: (tall: boolean, from: number, to: number) => extent(s, tall, from, to, true) } }) }, end: p.end, beats: p.beats, frame: (t: number, tall: boolean, viewer?: Viewer) => sceneFrame(s, t, { tall, viewer, slide }), ...(style.frame === 'fit' && !slide && !flies ? { slide: sceneFilm(s, true) } : {}), thing: (id: string, t: number) => thing(s, stateAt(s, t, false), id) };
  };
  return { sceneFrame, sceneStill, sceneFilm, checkScene, findings, placed };
}
