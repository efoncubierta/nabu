import { type AnyScene, type Kit, connect } from '../../../packages/engine/src/index.ts';
import { type Deck, decks } from '../../../packages/engine/src/deck.ts';
import { type Loose, loose } from '../../../packages/engine/src/arrange.ts';
import type { FigureSet } from '../../../packages/engine/src/figures/figure.ts';
import { strangers, withFigures } from '../../../packages/engine/src/figures/index.ts';
import { framed, spoken } from '../../../packages/engine/src/filming.ts';
import { sharedNotes, talk as filmed } from '../../../packages/engine/src/talk.ts';
import type { Film } from '../../../packages/engine/src/player.ts';
import { size } from '../../../packages/engine/src/boxes.ts';
import { type Change, type Problem } from '../../../packages/engine/src/problems.ts';
import { type Schema, shape } from '../../../packages/engine/src/shape.ts';
import { type OwnKit, dress, dye, join, kitProblems, lookalikes, misfit, told } from '../../../packages/engine/src/kits.ts';
import { T, clear, esc, rect, svg } from '../../../packages/engine/src/draw.ts';
import type { View } from '../../../packages/engine/src/style.ts';
import { tokens } from '../../../packages/engine/src/tokens.ts';
import { type Kind, bare, kindOf } from '../../../packages/engine/src/version.ts';
import { type Translation, langOf } from '../../../packages/engine/src/words.ts';

/**
 * What the server asks of the engine. It runs in a page of headless Chrome, with one style, one language and any kits.
 * Everything that comes in and goes out is JSON.
 */
/** What a page draws with, besides its style. words are the style's own translations. */
export interface With { kits?: OwnKit[]; lang?: string; words?: Record<string, Translation> | null }
export interface Look { lang?: string; step?: number; tall?: boolean; caption?: boolean; theme?: 'light' | 'dark'; }
type Doc = Record<string, any>;
/** What a set of figures says about itself, in set.json. */
interface About { id: string; title: string; about: string; figures: Record<string, string> }
/** The sets of figures that the look asks for, ready to draw, and what the other ones say about themselves. */
export interface Sets { here: (About & { set: FigureSet; schema: Schema; guide?: string })[]; more: About[] }
/** The scenes that a document needs, by id. */
type Scenes = Record<string, Doc>;

export function host(raw: Kit, pack: Doc, source: string, css: string, schemas: Record<Kind, Schema>, guide: string, faces: string, stage: () => void, { kits = [], ...rest }: With = {}, sets: Sets = { here: [], more: [] }) {
  const extra = { ...rest, kit: join(kits) }; dress(raw.style, { ...extra, figures: sets.here.map(s => s.set), elsewhere: Object.fromEntries(sets.more.flatMap(s => Object.keys(s.figures).map(f => [f, s.id]))) });
  const kit = connect(raw, {}), { style } = kit, own = tokens(extra.kit ? dye(source, extra.kit) : source), page = window as any;
  page[pack.namespace] = kit;
  document.documentElement.dataset.kit = pack.namespace;
  const sheet = document.createElement('style'); sheet.textContent = `${own.css()}\n${css}\nbody { margin: 0; overflow: hidden; } #stage { background: var(--bg); } #stage svg { display: block; width: 100%; height: auto; } #stage.film { display: grid; align-content: center; height: 100vh; } [data-grey="yes"] #stage { filter: grayscale(1); } #stage.sheet { display: grid; grid-template-columns: 1fr 1fr; gap: 8px; padding: 8px; background: var(--line); }`; document.head.append(sheet);
  // The colours of a kit that is only being looked at.
  const trial = document.createElement('style'); document.head.append(trial);

  const roles = [...new Set([...Object.values(style.parts).map(p => p[1]), ...style.roles ?? []])];

  /** A kit may count on colours that only the style it was made with has. */
  const lacking: Problem[] = kits.flatMap(k => { const less = misfit(k, source); return less.length ? [{ code: 'meaning', path: '', message: `${k.id} draws with ${less.join(', ')}, colours that this style hasn't got. It was made for ${k.base}` }] : []; });

  /** The format, with the words this style knows in the places where they go. */
  function schema(kind: Kind): Schema {
    if (kind === 'kit') return schemas.kit;
    const s = structuredClone(kind === 'board' ? withFigures(schemas.board, sets.here) : schemas[kind]) as any, all = s.definitions, one = (values: string[]) => ({ type: 'string', enum: values });
    const views = Object.keys(style.views), grounds = ['plain', ...new Set(Object.values(style.views).flatMap(v => v.backgrounds))];
    const seen = new Set<unknown>(), visit = (x: any): void => {
      if (!x || typeof x !== 'object' || seen.has(x)) return; seen.add(x);
      if (x.properties?.role) x.properties.role = { ...one(roles), description: x.properties.role.description };
      if (x.properties?.view) x.properties.view = one(views);
      if (x.properties?.background && x.properties.alt) x.properties.background = one(grounds);
      if (x.properties?.at && x.properties.kind?.type === 'string' && kind === 'scene') x.properties.kind = one(Object.keys(style.parts));
      if (x.properties?.from && x.properties.kind && x.properties.to && !x.properties.at && kind === 'scene') x.properties.kind = one(Object.keys(style.arrows));
      if (x.properties?.part && x.properties.size && kind === 'board') x.properties.part = { ...one(Object.keys(style.parts)), description: x.properties.part.description };
      if (x.properties?.part && x.properties.layout) x.properties.part = { ...one(Object.keys(style.parts)), description: x.properties.part.description };
      if (x.properties?.parts?.items && kind === 'deck') x.properties.parts = { ...x.properties.parts, items: one(Object.keys(style.parts)) };
      // Whoever writes a scene may leave out where things go.
      if (x.properties?.nodes && x.properties.alt) x.required = x.required.filter((r: string) => r !== 'tall');
      if (x.properties?.at && (x.properties.change || x.properties.kind?.enum) && x.required) x.required = x.required.filter((r: string) => r !== 'at');
      if (x.properties?.become) x.properties.become = { ...x.properties.become, additionalProperties: one(Object.keys(style.parts)) };
      Object.values(x).forEach(visit);
    };
    visit(all); return s;
  }
  const formats = { scene: schema('scene'), board: schema('board'), deck: schema('deck'), kit: schema('kit') };

  /** A deck with its films. A scene that can't be drawn counts as one that is not there. */
  const filmsOf = (scenes?: Scenes | null) => { const films: Record<string, Film> = {}; for (const [id, s] of Object.entries(scenes ?? {})) try { films[id] = kit.sceneFilm(strip(s)); } catch { /* its own check says why */ } return films; };
  const talk = (scenes?: Scenes | null) => decks(style, filmsOf(scenes));
  /** A scene with a place for everything. If all of them are ours, its names and labels get out of the way too. Asked for several times in a row, so the last ones are kept. */
  const settled = new Map<string, Doc>();
  function settle(d: Doc): Doc {
    if (kindOf(d) !== 'scene' || !loose(d as any as Loose)) return d;
    const key = JSON.stringify(d), known = settled.get(key); if (known) return known;
    const { head, rest: s } = bare(d), ours = !s.nodes.some((n: Doc) => n.at) && !s.tall?.at; let out: Doc = kit.placed(s);
    if (ours) {
      let { doc, left } = kit.repair(out);
      // Whoever didn't ask for a view gets the main one of the style, unless another one is clearer.
      if (left && !s.view) for (const view of Object.keys(style.views).slice(1)) if (s.background === undefined || s.background === 'plain' || style.views[view].backgrounds.includes(s.background)) { const other = kit.repair(kit.placed({ ...s, view })); if (other.left < left) ({ doc, left } = other); }
      out = doc;
    }
    out = { ...head, ...out };
    if (settled.size > 20) settled.delete(settled.keys().next().value!);
    settled.set(key, out); return out;
  }
  /** What settling changed, as a patch. */
  function changes(from: Doc, to: Doc): Change[] {
    const out: Change[] = [], same = (a: unknown, b: unknown) => JSON.stringify(a) === JSON.stringify(b);
    for (const list of ['nodes', 'edges', 'groups']) (to[list] ?? []).forEach((x: Doc, i: number) => { for (const k of Object.keys(x)) if (!same(x[k], from[list][i][k])) out.push({ op: 'add', path: `/${list}/${i}/${k}`, value: x[k] }); });
    for (const k of ['view', 'cell', 'tall']) if (!same(from[k], to[k])) out.push({ op: 'add', path: `/${k}`, value: to[k] });
    return out;
  }
  const homeless = (d: Doc): string[] => kindOf(d) === 'scene' ? d.nodes.filter((n: Doc) => !n.at || !d.tall?.at?.[n.id]).map((n: Doc) => n.id) : [];
  const strip = (d: Doc): AnyScene => { return bare(settle(d)).rest as any as AnyScene; };
  /** What leaves the format. A figure whose set is not here comes first, because the format has no place for it. */
  const misshapen = (d: Doc): Problem[] => { const lost = kindOf(d) === 'board' ? strangers(d, style) : []; return lost.length ? lost.map(p => ({ code: 'meaning', ...p })) : shape(formats[kindOf(d)], d); };
  /** Everything wrong with a scene, and a fix that has been tried. The format first: nothing else makes sense until that is right. */
  function check(d: Doc, scenes?: Scenes): { problems: Problem[]; fix: Change[]; left: number; doc: Doc; placed?: string[] } {
    const alone = (problems: Problem[]) => ({ problems, fix: [], left: problems.length, doc: d }), wrong = misshapen(d); if (wrong.length) return alone(wrong);
    if (lacking.length) return alone(lacking);
    if (kindOf(d) === 'kit') return alone(kitProblems(d as OwnKit, style, source));
    if (kindOf(d) === 'deck') return alone(talk(scenes).findings(strip(d) as any).map(({ message: m, fits }) => { const [, n] = m.match(/^slide (\d+): /) ?? []; return { code: fits ? 'slide' : 'meaning', path: n ? `/slides/${+n - 1}` : '', message: m }; }));
    // Some mistakes only show when a sum is worked out.
    try { const { head } = bare(d), out = kit.repair(strip(d)), same = mixed(d); return { ...out, problems: [...out.problems, ...same], left: out.left + same.length, fix: [...changes(d, settle(d)), ...out.fix], doc: { ...head, ...out.doc }, placed: homeless(d) }; } catch (e) { return alone([{ code: 'meaning', path: '', message: (e as Error).message }]); }
  }
  /** Colours from two kits, or two sections of one, that a viewer would mix up. */
  function mixed(d: Doc): Problem[] {
    if (!extra.kit) return [];
    const used = new Map<string, string>(), add = (role: string | undefined, path: string) => { if (role && !used.has(role)) used.set(role, path); };
    (d.nodes ?? []).forEach((n: Doc, i: number) => add(style.parts[n.kind]?.[1], `/nodes/${i}`)); (d.items ?? []).forEach((x: Doc, i: number) => add(x.role ?? style.parts[x.part]?.[1], `/items/${i}`));
    return lookalikes(extra.kit, dye(source, extra.kit), used);
  }
  /** What stops a scene from being drawn. One with overlaps can be drawn. */
  function blocked(d: Doc, scenes?: Scenes): Problem[] {
    const wrong = misshapen(d); if (wrong.length) return wrong; if (lacking.length) return lacking; if (['kit', 'deck'].includes(kindOf(d))) return check(d, scenes).problems.filter(p => p.code === 'meaning');
    try { kit.sceneStill(strip(d), 1); return []; } catch (e) { const all = check(d).problems.filter(p => p.code === 'meaning'); return all.length ? all : [{ code: 'meaning', path: '', message: (e as Error).message }]; }
  }

  /** What is on screen at each step, in words. */
  function outline(d: Doc, scenes?: Scenes) {
    if (kindOf(d) === 'kit' && d.sections) return { id: d.id, title: d.title, steps: Object.entries((d as OwnKit).sections!).map(([id, s], i) => ({ step: i + 1, name: s.title, says: s.about, shows: Object.entries((d as OwnKit).parts ?? {}).filter(([, p]) => p.section === id).map(([part, p]) => `${part} (${p.name})`) })) };
    if (kindOf(d) === 'kit') return { id: d.id, title: d.title, steps: Object.entries((d as OwnKit).parts ?? {}).map(([id, p], i) => ({ step: i + 1, name: p.name, says: p.use, shows: [id] })) };
    if (kindOf(d) === 'deck') { let step = 0; const show = talk(scenes).show(strip(d) as any as Deck, true), { id, title } = show; return { id, title, steps: show.slides.flatMap((s, i) => { const notes = sharedNotes((d as any as Deck).slides[i].notes, s.stops.length); return s.stops.map((stop, j) => ({ step: ++step, slide: i + 1, name: s.film.beats[stop].name ?? s.name, says: s.film.beats[stop].say, notes: notes[j] || undefined })); }) }; }
    const s = strip(d) as any, film = kit.sceneFilm(s), list = [...(s.nodes ?? []), ...(s.edges ?? []), ...(s.groups ?? []), ...(s.items ?? [])], ids = list.map((x: Doc) => x.id ?? `${x.from}->${x.to}`) as string[];
    let before: string[] = [];
    return { id: s.id, alt: film.heard?.(film.beats.at(-1).rest).alt ?? s.alt, seconds: Math.round(film.end * 10) / 10, steps: film.beats.map((b: any, i: number) => {
      const figures = film.heard?.(b.rest).figures ?? {}, things = ids.map(id => Object.hasOwn(figures, id) ? { id, name: figures[id] } : film.thing(id, b.rest)).filter(Boolean) as { id: string; name: string }[], on = things.map(t => t.id), step = s.steps?.[i] ?? {};
      const out = { step: i + 1, name: b.name, says: b.say, shows: things.map(t => t.name.toLowerCase() === t.id ? t.id : `${t.id} (${t.name})`), arrived: i ? on.filter(id => !before.includes(id)) : undefined, left: i ? before.filter(id => !on.includes(id)) : undefined, moved: step.move && Object.keys(step.move), became: step.become, set: step.set };
      before = on; return Object.fromEntries(Object.entries(out).filter(([, v]) => v !== undefined && !(Array.isArray(v) && !v.length)));
    }) };
  }

  /** The fonts and the stage, at the first picture. A check needs neither. A pack without its own fonts gets them from the web. */
  let ready: Promise<void> | undefined;
  const prepare = async (theme?: string) => { await (ready ??= begin()); document.documentElement.dataset.theme = theme === 'dark' ? 'dark' : 'light'; }; // the stage starts with a theme of its own
  const begin = async () => {
    page.fonts = { ...pack.fonts, faces }; const link = document.createElement(faces ? 'style' : 'link') as HTMLLinkElement;
    try {
      if (faces) { link.textContent = faces; document.head.append(link); }
      else { link.rel = 'stylesheet'; link.href = pack.fonts.sheet; await new Promise((yes, no) => { link.onload = yes; link.onerror = () => no(new Error('the fonts could not be fetched, so a picture would look wrong')); document.head.append(link); }); }
      stage(); await page.ready;
    } catch (e) { link.remove(); ready = undefined; throw e; }
  };

  /** Every part of a kit in every view, with its name, and then its colours and backgrounds. A step is one of its sections. It is drawn as if this page had the kit. */
  function sample(d: OwnKit, lang?: string, step = 0): string {
    const undo = dress(style, { kit: d, lang });
    try {
      const { title: all, colours, backgrounds, sections } = told(d, lang), only = Object.keys(sections)[step - 1], title = only ? `${all}: ${sections[only].title}` : all, order = [...Object.keys(sections), undefined], at = (id: string) => order.indexOf(d.parts![id].section), views = Object.values(style.views), parts = Object.entries(style.parts).filter(([id]) => Object.hasOwn(d.parts ?? {}, id) && (!only || d.parts![id].section === only)).sort(([a], [b]) => at(a) - at(b)), high = 190, each = 150 + 160 * views.length, across = Math.floor(1240 / each), wide = 1240 / across;
      const name = style.letters.name, fits = (view: View, id: string) => { const [w, deep, h, front = deep] = view.foot(id, 0); return 140 / Math.max(2 * w, view.solid ? h + (w + deep) / 2 : deep + front); };
      // One size for all of them, as in a scene. Otherwise a thin part looks larger than a wide one.
      const sizes = new Map(views.map(v => [v, Math.min(1.3, ...parts.map(([id]) => fits(v, id)))])), draw = (view: View, id: string, x: number, y: number) => { const h = view.foot(id, 0)[2], s = sizes.get(view)!; const cam = { x, y: view.solid ? y + h * s / 2 : y, s }; return view.part(cam, view.project(cam, [0, 0, 0]), id, { here: 1, rise: 1, face: 0 }); };
      const rows = Math.ceil(parts.length / across), chips = Object.entries(colours).filter(([role]) => !only || [undefined, only].includes(d.colours![role].section)), papers = only ? [] : Object.entries(backgrounds), below = 90 + rows * high + (chips.length ? 40 + Math.ceil(chips.length / 3) * 62 : 0), H = below + (papers.length ? 20 + Math.ceil(papers.length / 3) * 270 : 0);
      const cells = parts.map(([id, [called, role]], i) => { const x = 20 + (i % across) * wide, y = 80 + Math.floor(i / across) * high; return views.map((view, k) => draw(view, id, x + wide / 2 + (k - (views.length - 1) / 2) * 170, y + 76)).join('') + T(x + wide / 2, y + 170, esc(called), { f: name.font, s: 20, w: name.weight, a: 'middle', c: `${role}-text` }); }).join('');
      const swatches = chips.map(([role, use], i) => { const x = 30 + (i % 3) * 410, y = 110 + rows * high + Math.floor(i / 3) * 62; return rect(x, y, 86, 44, role, 'outline') + T(x + 43, y + 29, 'Aa', { f: name.font, s: 20, w: name.weight, a: 'middle', c: `on-${role}` }) + T(x + 100, y + 18, esc(role), { f: name.font, s: 18, w: name.weight, c: `${role}-text` }) + T(x + 100, y + 40, esc(use.length > 40 ? `${use.slice(0, 39)}…` : use), { s: 14, c: 'muted' }); }).join('');
      const sheets = papers.map(([id, use], i) => { const x = 30 + (i % 3) * 410, y = below + 10 + Math.floor(i / 3) * 270; return `<svg x="${x}" y="${y}" width="390" height="200" viewBox="0 0 390 200">${views[0].ground(id, { x: 0, y: 0, s: 1 }, 390, 200)}</svg>` + `<rect x="${x}" y="${y}" width="390" height="200" fill="none" stroke="var(--line)" stroke-width="1.5"/>` + T(x, y + 226, esc(id), { f: name.font, s: 18, w: name.weight }) + T(x, y + 248, esc(use.length > 52 ? `${use.slice(0, 51)}…` : use), { s: 14, c: 'muted' }); }).join('');
      return svg(1280, H, esc(title), rect(0, 0, 1280, H, 'bg') + T(30, 48, esc(title), { f: name.font, s: 28, w: name.weight }) + cells + swatches + sheets);
    } finally { undo(); }
  }

  /** Puts a picture on the stage and gives its size. A step of 'all' is every step on one sheet. */
  async function show(d: Doc, o: Look & { all?: boolean; grey?: boolean }, scenes?: Scenes) {
    const stage = document.getElementById('stage')!, s = strip(d); stage.className = ''; trial.textContent = ''; document.documentElement.dataset.grey = o.grey ? 'yes' : '';
    await prepare(o.theme);
    if (kindOf(d) === 'kit') { trial.textContent = tokens(dye(source, d as OwnKit)).css(); stage.innerHTML = sample(d as OwnKit, o.lang, o.step); await document.fonts.ready; const { width, height } = stage.querySelector('svg')!.viewBox.baseVal; return { width, height, alt: d.title }; }
    let frames: string[], alt: string;
    if (kindOf(d) === 'deck') {
      const play = talk(scenes).show(s as any as Deck, true); alt = play.title; frames = play.slides.flatMap(x => x.stops.map(n => x.film.frame(x.film.beats[n].rest, !!o.tall)));
      if (!o.all) { stage.innerHTML = frames.at((o.step || 0) - 1)!; await document.fonts.ready; const { W, H } = size(!!o.tall); return { width: W, height: H, alt: stage.querySelector('svg')!.getAttribute('aria-label') }; }
    } else {
      page.put(s);
      if (!o.all) return page.still({ step: o.step ?? 0, tall: o.tall, caption: o.caption });
      const film = kit.sceneFilm(s); alt = film.heard?.(film.beats.at(-1)!.rest).alt ?? (s as Doc).alt; frames = film.beats.map((b: any) => film.frame(b.rest, !!o.tall));
    }
    const width = 1280, one = (width - 24) / 2, { W, H } = size(!!o.tall), rows = Math.ceil(frames.length / 2);
    stage.className = 'sheet'; stage.innerHTML = frames.join('');
    await document.fonts.ready;
    return { width, height: Math.ceil(rows * one * H / W + (rows + 1) * 8), alt };
  }

  const about = extra.kit && told(extra.kit, extra.lang);
  /** What there is to draw with. */
  const describe = () => ({
    ...about ? { title: about.title, about: about.about, base: extra.kit!.base } : { title: pack.title }, lang: style.lang,
    sections: about && Object.keys(about.sections).length ? Object.entries(about.sections).map(([section, s]) => ({ section, ...s })) : undefined,
    parts: Object.entries(style.parts).map(([kind, [name, role, use]]) => ({ kind, name, role, use, section: extra.kit?.parts?.[kind]?.section })), problems: lacking.length ? lacking : undefined,
    arrows: Object.entries(style.arrows).map(([kind, a]) => ({ kind, name: a.name })),
    roles: roles.map(role => ({ role, use: about?.colours[role] ?? (extra.words?.[extra.lang ?? 'en'] ?? extra.words?.[langOf(extra.lang)])?.colours?.[role] ?? own.colours.find(c => c.name === role)?.usage })),
    views: Object.entries(style.views).map(([view, v]) => ({ view, backgrounds: ['plain', ...v.backgrounds] })),
    backgrounds: about && Object.keys(about.backgrounds).length ? Object.entries(about.backgrounds).map(([background, use]) => ({ background, use })) : undefined,
    figures: sets.here.length ? sets.here.flatMap(s => Object.entries(s.figures).map(([figure, use]) => ({ figure, use, set: s.id }))) : undefined,
    // What somebody could ask for besides.
    sets: sets.more.length ? sets.more.map(({ id, title, about, figures }) => ({ set: id, title, about, figures: Object.keys(figures) })) : undefined,
    layouts: Object.keys(style.slides), guide,
  });

  /**
   * Gets a scene or a deck ready to be filmed, from one of its steps to another, and says when it begins and ends and when each of those steps does.
   * said has the seconds of the sound of each step, from the first one. The steps of a deck are its stops, and its notes can be written below.
   */
  async function film(d: Doc, theme: string, { from = 1, to, said = [], tall = false, written = false }: { from?: number; to?: number; said?: (number | null)[]; tall?: boolean; written?: boolean } = {}, scenes?: Scenes) {
    document.getElementById('stage')!.className = 'film'; await prepare(theme);
    const s = strip(d) as any, deck = kindOf(d) === 'deck', told = deck ? filmed(s, { style, tall, written, said, scene: (id, change = x => x) => scenes?.[id] && kit.sceneFilm(change(strip(scenes[id]) as any)) }) : undefined;
    const slow = deck ? s : spoken(s, said), whole = told?.film ?? kit.sceneFilm(slow) as Film, all = whole.beats.length, last = to ?? all, what = deck ? 'stops' : 'steps', wrong = from > last || last > all ? `it has ${all} ${what}, not ${Math.max(from, last)}` : said.length > all ? `it has ${all} ${what}, and there is a sound for ${deck ? 'stop' : 'step'} ${said.length}` : undefined; if (wrong) return { wrong, steps: [] };
    // Photographs are ready before the first frame, or it would be made without them.
    await Promise.all(Object.values((s.pictures ?? {}) as Record<string, { data?: string }>).map(async ({ data }) => { if (data) { const i = new Image(); i.src = data; await i.decode(); } }));
    page.put(slow, told ? whole : framed(whole, style.letters.say, from, last)); return { from: whole.beats[from - 1].from, to: whole.beats[last]?.from ?? whole.end, steps: whole.beats.map(b => b.from), still: told?.still, subtitles: told?.subtitles };
  }

  /** The first slide of a deck as a picture to share, in the proportions that are usual for one: 1200 by 630. */
  async function card(d: Doc, theme: string, scenes?: Scenes) {
    const stage = document.getElementById('stage')!; stage.className = ''; await prepare(theme);
    const show = talk(scenes).show(strip(d) as any as Deck, true, tall => tall ? 960 : 672), { film, stops } = show.slides[0]; stage.innerHTML = film.frame(film.beats[stops.at(-1)!].rest, false); await document.fonts.ready;
    return { width: 1280, height: 672, alt: show.title };
  }
  /** The drawing of the first slide without its words, for the head of a page that writes them itself. Nothing if that slide isn't filled by a drawing. */
  function cover(d: Doc): { wide: string; tall: string } | null {
    const deck = strip(d) as any as Deck, first = deck.slides[0] as any; if (!first?.fill || !first.part) return null;
    const { film } = decks(style, {}).show({ ...deck, slides: [{ ...first, title: ' ', text: undefined }] }, true, tall => tall ? 720 : 600).slides[0]; const cut = (svg: string, how: string) => svg.replace('<svg ', `<svg preserveAspectRatio="${how} slice" `); /* The page writes over the left half. */ const words = [{ x: -9999, y: -9999, w: 9999 + 640, h: 19999 }]; return { wide: cut(clear(film.frame(film.end, false), words), 'xMaxYMid'), tall: cut(film.frame(film.end, true), 'xMidYMax') };
  }

  /** What to keep when a scene is saved. One that breaks the format stays as it is, and its check says why. */
  const finish = (d: Doc) => { try { return misshapen(d).length ? { doc: d, placed: [] } : { doc: settle(d), placed: homeless(d) }; } catch { return { doc: d, placed: [] }; } };

  /** `follows` is for a kind of document that somebody else brings, with its own format. */
  return { check, follows: shape, finish, blocked, film, card, cover, kind: kindOf, css: () => `${own.css()}\n${css}`, outline, show, describe, schema: (k: Kind) => formats[k], svg: () => page.svgFile() };
}
