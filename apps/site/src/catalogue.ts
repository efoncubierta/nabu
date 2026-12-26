import { decks } from '../../../packages/engine/src/deck.ts';
import { drawn } from '../../../packages/engine/src/pictures.ts';
import { type Material, load } from '../../../packages/player/src/index.ts';

/** The page to look at what a server has. It asks the same API as everybody, and only reads. Its address says where it is: #/workspace/project/id/document, #/workspace/kits/id and #/workspace/styles/id. */

type Doc = Record<string, any>;
type Child = Node | string | false | undefined | null;

const HOME = 'default', page = document.documentElement, main = document.querySelector('main')!, trail = document.querySelector('header nav')!, toggle = document.querySelector<HTMLButtonElement>('.theme')!;

// Whatever somebody wrote goes in as text, never as HTML. Only the engine's own drawings are markup.
function h(name: string, has: Record<string, string | undefined> = {}, ...inside: Child[]): HTMLElement {
  const el = document.createElement(name);
  for (const [k, v] of Object.entries(has)) if (v !== undefined) el.setAttribute(k, v);
  el.append(...inside.filter((x): x is Node | string => !!x)); return el;
}
const ICONS = {
  workspace: 'M4 5h16v14H4zM4 10h16M10 10v9', project: 'M3 7a2 2 0 0 1 2-2h4l2 2h8a2 2 0 0 1 2 2v8a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z', kit: 'M4 4h6v6H4zM14 7a3 3 0 1 0 6 0 3 3 0 1 0-6 0M7 14l3.5 6h-7zM14 14h6v6h-6z', style: 'M4 20l1-4L16 5l3 3L8 19zM13.5 7.5l3 3',
  night: 'M20 14.5A8 8 0 0 1 9.5 4a8 8 0 1 0 10.5 10.5z', bright: 'M8 12a4 4 0 1 0 8 0 4 4 0 1 0-8 0M12 2.5v2M12 19.5v2M2.5 12h2M19.5 12h2M5.3 5.3l1.4 1.4M17.3 17.3l1.4 1.4M5.3 18.7l1.4-1.4M17.3 6.7l1.4-1.4',
};
function icon(name: keyof typeof ICONS): Element { const t = document.createElement('template'); t.innerHTML = `<svg class="icon" viewBox="0 0 24 24" aria-hidden="true"><path d="${ICONS[name]}"/></svg>`; return t.content.firstElementChild!; }

const to = (...way: string[]) => `#/${way.map(w => w.split('/').map(encodeURIComponent).join('/')).join('/')}`;
const count = (n: number, one: string, more = `${one}s`) => `${n} ${n === 1 ? one : more}`;
const day = (when?: string) => { const d = new Date(when ?? ''); return isNaN(+d) ? '' : d.toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' }); };

/** One request to the API: in a workspace, or in none, which is ''. */
async function ask(room: string, ...way: string[]): Promise<any> {
  let r: Response; const query = way.at(-1)!.startsWith('?') ? way.pop()! : '';
  try { r = await fetch(['api', ...room ? ['workspaces', room] : [], 'v1', ...way.flatMap(w => w.split('/'))].map(encodeURIComponent).join('/') + query); } catch { throw new Error('The server doesn’t answer. If it stopped, run nabu catalogue again.'); }
  if (r.status === 401) throw new Error('Your visit has ended. Run nabu catalogue again.');
  const out = await r.json(); if (!r.ok) throw new Error(out.error?.message ?? `The server answered ${r.status}`); return out;
}
const e = encodeURIComponent, shown = (room: string, kind: 'project' | 'style', id: string) => load(`shown/${room}/${kind}/${e(id)}`);

/** Something drawn with the colours and fonts of a material, which stay inside. */
const sheets = new WeakMap<Material, CSSStyleSheet>();
function paper(m: Material, markup: string): HTMLElement {
  const el = h('div', { class: 'still' }), root = el.attachShadow({ mode: 'open' }), box = h('div', { class: 'nabu', 'data-theme': page.dataset.theme });
  let sheet = sheets.get(m); if (!sheet) { sheet = new CSSStyleSheet(); sheet.replaceSync(`${m.css.replaceAll(':root', '.nabu')}\n.nabu { background: var(--bg); color: var(--ink); font-family: var(--font-body); height: 100%; display: grid; align-items: center; border-radius: 6px; } .nabu svg { display: block; width: 100%; height: auto; max-height: 260px; }`); sheets.set(m, sheet); }
  root.adoptedStyleSheets = [sheet]; box.innerHTML = markup; root.append(box); return el;
}
/** A picture that is drawn when it comes into view. */
const seen = new IntersectionObserver(all => { for (const x of all) if (x.isIntersecting) { seen.unobserve(x.target); later.get(x.target)?.(); } }, { rootMargin: '200px' }), later = new WeakMap<Element, () => void>();
function frame(draw: () => Promise<Node>): HTMLElement {
  const el = h('div', { class: 'frame', 'aria-hidden': 'true' });
  later.set(el, async () => { try { el.replaceChildren(await draw()); } catch (x) { console.warn(`nabu: ${(x as Error).message}`); /* its own page tells the reader */ } }); seen.observe(el); return el;
}
const part = (m: Material, id: string) => paper(m, drawn(m.kit.style, id, ''));
const scene = async (m: Material, id: string) => paper(m, (m.kit as any).sceneStill(await m.data(id)));
/** The first slide, as it ends. */
async function slide(m: Material, id: string) {
  const deck = await (await fetch(new URL(m.about.decks[id].file, m.url))).json(), used: string[] = [...new Set<string>(deck.slides.flatMap((s: Doc) => s.scene ?? []))];
  const first = decks(m.kit.style, Object.fromEntries(await Promise.all(used.map(async s => [s, await m.film(s)])))).show(deck, true).slides[0]; return paper(m, first.film.frame(first.film.beats[first.stops.at(-1)!].rest, false));
}
const preview = async (m: Material) => { const [s] = Object.keys(m.about.scenes), [d] = Object.keys(m.about.decks); return s ? scene(m, s) : d ? slide(m, d) : h('p', { class: 'none' }, 'Empty'); };
const card = (href: string, picture: HTMLElement, title: string, ...more: Child[]) => h('li', {}, h('a', { class: 'card', href }, picture, h('h3', {}, title), ...more));
const heading = (name: keyof typeof ICONS, text: string) => h('h2', {}, icon(name), text);
const say = (text?: string, kind = 'lead') => text ? h('p', { class: kind }, text) : undefined;

interface Page { title: string; way: [name: string, href?: string][]; body: Child[]; /** Of its words, if they are not in English. */ lang?: string }

async function home(): Promise<Page> {
  const all: Doc[] = await ask('', 'workspaces'), list = h('ul', { class: 'rows' }), filter = h('input', { type: 'search', placeholder: 'Find a workspace', 'aria-label': 'Find a workspace' }) as HTMLInputElement, MOST = 200;
  if (!all.some(w => w.id === HOME)) all.unshift({ id: HOME, projects: 0, kits: 0 });
  const fill = () => {
    const found = all.filter(w => w.id.includes(filter.value.trim().toLowerCase()));
    list.replaceChildren(...found.slice(0, MOST).map(w => h('li', {}, h('a', { href: to(w.id) }, icon('workspace'), h('b', {}, w.id), h('span', {}, `${count(w.projects, 'project')}, ${count(w.kits, 'kit')} of its own`)))), ...found.length > MOST ? [h('li', { class: 'none' }, `And ${found.length - MOST} more. Write some of the name to find one.`)] : [], ...found.length ? [] : [h('li', { class: 'none' }, 'No workspace is called that.')]);
  };
  filter.oninput = fill; fill();
  return { title: 'Workspaces', way: [], body: [say('Each one is a closed room, with projects and kits of its own. Choose one to look inside.'), all.length > 8 && h('div', { class: 'tools' }, filter), list] };
}

async function workspace(room: string, keeps: boolean): Promise<Page> {
  const [styles, kits, projects]: Doc[][] = await Promise.all([ask(room, 'styles'), ask(room, 'kits'), keeps ? ask(room, 'projects') : []]), pens = styles.filter(s => !s.base);
  const kitCard = (k: Doc) => card(to(room, 'kits', k.id), frame(async () => { const [m, whole] = await Promise.all([shown(room, 'style', `${k.base},${k.id}`), ask(room, 'kits', k.id)]); return h('div', { class: 'four' }, ...Object.keys(whole.content.parts ?? {}).slice(0, 4).map(id => part(m, id))); }), k.title, say(k.about, 'two'), say(k.starter ? 'Comes with the server' : `Its own, revision ${k.revision}`, ''));
  return {
    title: room === HOME ? 'Default workspace' : room, way: [[room]],
    body: [
      ...keeps ? [heading('project', 'Projects'), projects.length ? h('ul', { class: 'cards' }, ...projects.map(p => card(to(room, 'project', p.id), frame(async () => preview(await shown(room, 'project', p.id))), p.title || p.id, say([p.style, day(p.updated)].filter(Boolean).join(' · '), '')))) : say('There are no projects here yet.', 'none')] : [],
      heading('kit', 'Kits'), h('ul', { class: 'cards' }, ...[...kits].sort((a, b) => +!!a.starter - +!!b.starter).map(kitCard)),
      heading('style', 'Styles'), h('ul', { class: 'cards' }, ...pens.map(s => card(to(room, 'styles', s.name), frame(async () => preview(await shown(room, 'style', s.name))), s.title, say(s.about, 'two')))),
    ],
  };
}

async function project(room: string, id: string): Promise<Page> {
  const p: Doc = await ask(room, 'projects', id), docs: Doc[] = p.documents ?? [], title = p.title || p.id;
  const look = p.style.split(',').map((x: string) => x.split('@')[0]);
  const drawing = (d: Doc) => frame(async () => { const m = await shown(room, 'project', id); return m.about.scenes[d.id] ? scene(m, d.id) : m.about.decks[d.id] ? slide(m, d.id) : h('span'); });
  return {
    title, way: [[room, to(room)], [title]],
    body: [h('div', { class: 'facts' }, h('span', {}, 'Drawn with ', ...look.flatMap((x: string, i: number) => [i > 0 && ', ', h('a', { href: to(room, i ? 'kits' : 'styles', x) }, x)])), h('span', {}, `Language: ${p.lang}`), h('span', {}, count(docs.length, 'document')), p.updated && h('span', {}, `Changed ${day(p.updated)}`)), h('div', { style: 'height:32px' }),
      docs.length ? h('ul', { class: 'cards' }, ...docs.map(d => card(to(room, 'project', id, d.id), drawing(d), d.id, say(d.about, 'two'), say(d.kind, ''), d.problems > 0 && say(count(d.problems, 'problem'), 'wrong')))) : say('There is nothing in this project yet.', 'none')],
  };
}

const player = (name: 'nabu-scene' | 'nabu-slides', src: string, what: string, id: string) => {
  const el = h(name, { class: 'play', src, [what]: id, theme: page.dataset.theme });
  el.addEventListener('failed', x => el.replaceWith(say(`This can’t be drawn: ${(x as CustomEvent).detail.message}`, 'wrong')!)); return el;
};

async function doc(room: string, id: string, name: string): Promise<Page> {
  const [p, d]: Doc[] = await Promise.all([ask(room, 'projects', id), ask(room, 'projects', id, 'documents', name)]), src = `shown/${room}/project/${e(id)}`;
  const text = JSON.stringify(d.content, null, 2), copy = h('button', { type: 'button' }, 'Copy'); copy.onclick = async () => { try { await navigator.clipboard.writeText(text); copy.textContent = 'Copied'; } catch { copy.textContent = 'Could not copy'; } };
  return {
    title: name, way: [[room, to(room)], [p.title || p.id, to(room, 'project', id)], [name]],
    body: [say(d.about), h('div', { class: 'facts' }, h('span', {}, d.kind), h('span', {}, `Revision ${d.revision}`), d.updated && h('span', {}, `Changed ${day(d.updated)}`), d.problems > 0 && h('span', { class: 'wrong' }, `${count(d.problems, 'problem')} when it was saved`)),
      ['scene', 'board'].includes(d.kind) ? player('nabu-scene', src, 'scene', name) : d.kind === 'deck' ? player('nabu-slides', src, 'deck', name) : say('This kind of document comes from an extension, and has no picture of its own.', 'none'),
      h('details', {}, h('summary', {}, 'Its description, as JSON'), h('pre', { tabindex: '0' }, text), copy)],
  };
}

const partList = (m: Material, parts: Doc[]) => h('ul', { class: 'parts' }, ...parts.map(p => h('li', {}, part(m, p.kind), h('h3', {}, p.name), h('code', {}, p.kind), say(p.use, ''))));
function colourList(m: Material, roles: Doc[]) {
  return h('ul', { class: 'colours' }, ...roles.map(r => { const chip = paper(m, '<div>Aa</div>'), inside = chip.shadowRoot!.querySelector<HTMLElement>('.nabu > div')!; Object.assign(inside.style, { background: `var(--${r.role})`, color: `var(--on-${r.role}, var(--ink))`, border: '2px solid var(--outline)', borderRadius: '6px', padding: '10px 0', textAlign: 'center', fontWeight: '600' }); return h('li', {}, chip, h('div', {}, h('code', {}, r.role), say(r.use, ''))); }));
}

/** The backgrounds, and in which views each one can be. use is only known for the ones of kits. */
function backgroundList(m: Material, all: { id: string; use?: string; views?: string[] }[]) {
  const views = m.kit.style.views, sheet = (id: string) => { const view = Object.values(views).find(x => x.backgrounds.includes(id)); return `<svg viewBox="0 0 480 270">${view?.ground(id, { x: 0, y: 0, s: 1 }, 480, 270) ?? ''}</svg>`; };
  return h('ul', { class: 'cards' }, ...all.map(b => h('li', {}, h('div', { class: 'frame wide' }, paper(m, sheet(b.id))), h('code', {}, b.id), say(b.use, ''), b.views && say(`Views: ${b.views.join(', ')}`, ''))));
}

const chosen: { style?: string; lang?: string } = {};
function choice(label: string, all: [value: string, name: string][], now: string, change: (v: string) => void) {
  const s = h('select', {}, ...all.map(([value, name]) => h('option', { value }, name))) as HTMLSelectElement; s.value = now; s.onchange = async () => { change(s.value); await show(true); for (const l of document.querySelectorAll('.tools label')) if (l.firstChild!.textContent === label) l.querySelector('select')!.focus(); }; return h('label', {}, label, s);
}

async function kit(room: string, id: string): Promise<Page> {
  const [k, styles]: any[] = await Promise.all([ask(room, 'kits', id), ask(room, 'styles')]), own: Doc = k.content, langs = ['en', ...Object.keys(own.words ?? {})], pens: Doc[] = styles.filter((s: Doc) => !s.base);
  const style = pens.some(s => s.name === chosen.style) ? chosen.style! : own.base, lang = langs.includes(chosen.lang!) ? chosen.lang! : 'en', look = `${style},${id}`;
  const about: Doc = await ask(room, 'styles', look, `?lang=${lang}`), wrong: string[] = (about.problems ?? []).map((x: Doc) => x.message);
  const parts: Doc[] = about.parts.filter((x: Doc) => Object.hasOwn(own.parts ?? {}, x.kind)), roles = about.roles.filter((r: Doc) => Object.hasOwn(own.colours ?? {}, r.role)), named = (x: string) => new Intl.DisplayNames('en-GB', { type: 'language' }).of(x) ?? x;
  const papers = (about.backgrounds ?? []).filter((b: Doc) => Object.hasOwn(own.backgrounds ?? {}, b.background)).map((b: Doc) => ({ id: b.background, use: b.use }));
  const m = wrong.length ? undefined : await shown(room, 'style', look), sections: Doc[] = about.sections ?? [], rest = parts.filter(x => !sections.some(s => s.section === x.section));
  return {
    title: about.title ?? k.title, lang, way: [[room, to(room)], [k.title]],
    body: [say(about.about ?? k.about), h('div', { class: 'facts' }, h('span', {}, k.starter ? 'Comes with the server' : `Revision ${k.revision}`), own.by && h('span', {}, `By ${own.by}`), own.licence && h('span', {}, own.licence), h('span', {}, `Made for ${own.base}`), h('span', {}, count(parts.length, 'part'))),
      h('div', { class: 'tools' }, choice('Style', pens.map(s => [s.name, s.title]), style, v => { chosen.style = v; }), langs.length > 1 && choice('Language', langs.map(x => [x, named(x)]), lang, v => { chosen.lang = v; })),
      ...wrong.map(x => say(x, 'wrong')),
      ...m ? [...sections.flatMap(s => [h('h2', {}, s.title), say(s.about, 'none'), partList(m, parts.filter(x => x.section === s.section))]), ...rest.length ? [h('h2', {}, sections.length ? 'Other parts' : 'Parts'), partList(m, rest)] : [], ...roles.length ? [h('h2', {}, 'Colours'), colourList(m, roles)] : [], ...papers.length ? [h('h2', {}, 'Backgrounds'), backgroundList(m, papers)] : []] : []],
  };
}

async function style(room: string, id: string): Promise<Page> {
  const [about, all, m]: [Doc, Doc[], Material] = await Promise.all([ask(room, 'styles', id), ask(room, 'styles'), shown(room, 'style', id)]), src = `shown/${room}/style/${e(id)}`, kinds = { ...Object.fromEntries(Object.keys(m.about.scenes).map(s => [s, 'scene'])), ...Object.fromEntries(Object.keys(m.about.decks).map(s => [s, 'deck'])) };
  const papers = [...new Set<string>(about.views.flatMap((x: Doc) => x.backgrounds))].filter(b => b !== 'plain').map(id => ({ id, views: about.views.length > 1 ? about.views.filter((x: Doc) => x.backgrounds.includes(id)).map((x: Doc) => x.view) : undefined }));
  return {
    title: about.title, way: [[room, to(room)], [about.title]],
    body: [say(all.find(s => s.name === id)?.about), h('div', { class: 'facts' }, h('span', {}, `Views: ${about.views.map((v: Doc) => v.view).join(', ')}`), h('span', {}, `Arrows: ${about.arrows.map((a: Doc) => a.name).join(', ')}`)),
      ...Object.keys(kinds).length ? [h('h2', {}, 'Examples'), ...Object.entries(kinds).map(([x, kind]) => kind === 'deck' ? player('nabu-slides', src, 'deck', x) : player('nabu-scene', src, 'scene', x))] : [],
      h('h2', {}, 'Parts'), partList(m, about.parts), h('h2', {}, 'Colours'), colourList(m, about.roles), ...papers.length ? [h('h2', {}, 'Backgrounds'), backgroundList(m, papers)] : []],
  };
}

let turn = 0, keeps: boolean | undefined;
async function show(stay = false) {
  const mine = ++turn, way = location.hash.replace(/^#\/?/, '').split('/').filter(Boolean).map(decodeURIComponent); main.setAttribute('aria-busy', 'true');
  let made: Page;
  try {
    keeps ??= (await ask('', 'health')).workspaces as boolean;
    const [room, what, id, ...rest] = way;
    made = !room ? keeps ? await home() : await workspace(HOME, false) : !what ? await workspace(room, keeps) : what === 'project' && id ? rest.length ? await doc(room, id, rest.join('/')) : await project(room, id) : what === 'kits' && id ? await kit(room, id) : what === 'styles' && id ? await style(room, id) : { title: 'There is nothing here', way: [[room, to(room)]], body: [say('This address leads nowhere.')] };
  } catch (x) { made = { title: 'This can’t be shown', way: way[0] ? [[way[0], to(way[0])]] : [], body: [say((x as Error).message, 'wrong')] }; }
  if (mine !== turn) return;
  document.title = way.length ? `${made.title} · Nabu catalogue` : 'Nabu catalogue';
  trail.replaceChildren(h('ol', {}, ...([['Nabu', '#/'], ...made.way] as Page['way']).map(([name, href], i, all) => h('li', {}, href && i < all.length - 1 ? h('a', { href }, name) : i ? h('span', { 'aria-current': 'page' }, name) : h('a', { href: '#/' }, name)))));
  main.replaceChildren(h('h1', {}, made.title), ...made.body.filter((x): x is Node | string => !!x)); main.lang = made.lang ?? ''; if (!made.lang) main.removeAttribute('lang'); main.removeAttribute('aria-busy');
  if (!stay) { scrollTo(0, 0); main.focus({ preventScroll: true }); }
}

function paint(theme: string) {
  page.dataset.theme = theme; toggle.setAttribute('aria-label', theme === 'dark' ? 'Use the light theme' : 'Use the dark theme'); toggle.title = toggle.getAttribute('aria-label')!; toggle.replaceChildren(icon(theme === 'dark' ? 'bright' : 'night'));
  for (const el of document.querySelectorAll('.still')) el.shadowRoot!.querySelector<HTMLElement>('.nabu')!.dataset.theme = theme;
  for (const el of document.querySelectorAll('.play')) el.setAttribute('theme', theme);
}
toggle.onclick = () => paint(page.dataset.theme === 'dark' ? 'light' : 'dark');
document.querySelector<HTMLAnchorElement>('.skip')!.onclick = x => { x.preventDefault(); main.focus(); }; // the address is for where you are
paint(matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light');
addEventListener('hashchange', () => show());
show();
