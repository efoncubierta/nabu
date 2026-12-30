// Makes Nabu's design system: guidelines for whoever draws a part, a kit or a style. node design/build.ts [folder]
// Every picture is drawn by Nabu from the real kit, and every value comes from its tokens, so it can't say something else than they do.
import { cpSync, globSync, mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { basename, dirname, join } from 'node:path';
import { type OwnKit, type OwnPart, type Shape, art, join as together } from '../packages/engine/src/kits.ts';
import { type AnyScene, connect, drawn, dress, dye, esc, size, stillOf } from '../packages/engine/src/public.ts';
import { TOKENS } from '../packages/engine/src/style.ts';
import { kit as raw } from '../packs/clean/src/kit.js';
import { kit as pencil } from '../packs/sketchbook/src/kit.js';

const root = join(import.meta.dirname, '..'), text = (f: string) => readFileSync(join(root, f), 'utf8');
export const kits: OwnKit[] = ['everyday', 'software', 'business', 'home-energy', 'euros'].map(k => JSON.parse(text(`kits/${k}.json`))), kit = together(kits)!;
const scene: AnyScene = JSON.parse(text('projects/how-it-works/scenes/one-description.json'));
const parts = kit.parts!, base = structuredClone(parts), style = raw.style;

/** Runs with some parts of its own on top of the kit. */
function withParts<A>(more: Record<string, OwnPart>, run: () => A): A { const undo = dress(style, { kit: { ...kit, parts: { ...base, ...more } }, lang: 'en' }); try { return run(); } finally { undo(); } }
const part = (id: string, alt = '') => drawn(style, id, alt);
const change = (id: string, over: Partial<OwnPart>): OwnPart => ({ ...structuredClone(base[id]), ...over });
/** The same shapes, smaller or moved. */
const scaled = (s: Shape, k: number, y = 0): Shape => { const at = ([a, b]: [number, number]): [number, number] => [a * k, b * k + y]; return 'points' in s ? { ...s, points: s.points.map(at) } : s.kind === 'circle' ? { ...s, at: at(s.at), r: typeof s.r === 'number' ? s.r * k : [s.r[0] * k, s.r[1] * k] } : { ...s, at: at(s.at), size: [s.size[0] * k, s.size[1] * k] }; };

const page = (group: string, height: number, subtitle: string, title: string, body: string) => `<!-- @dsCard group="${group}" height=${height} subtitle="${esc(subtitle)}" -->
<!doctype html><html lang="en"><head><meta charset="utf-8"><title>${esc(title)}</title></head><body><main class="nk">${body}</main></body></html>
`;
/** The same thing on both papers. */
const both = (body: string) => `<div class="nk-two"><section class="nk-paper" data-theme="light">${body}</section><section class="nk-paper" data-theme="dark">${body}</section></div>`;
const figure = (picture: string, says: string, mark = '') => `<figure${mark ? ` class="nk-${mark}"` : ''}>${picture}<figcaption>${mark ? `<b>${mark === 'yes' ? '✓ Do' : '✗ Don’t'}</b> ` : ''}${says}</figcaption></figure>`;
const row = (cells: string[], small = false) => `<div class="nk-row${small ? ' nk-small' : ''}">${cells.join('')}</div>`;

const roles: { role: string; use: string; from: string }[] = [
  ...['main', 'calm', 'choice', 'done'].map(role => ({ role, use: JSON.parse(text('packs/clean/tokens.json')).color.tokens.find((t: any) => t.name === role).usage as string, from: 'The style' })),
  ...Object.entries(kit.colours!).map(([role, c]) => ({ role, use: c.use, from: kit.sections![c.section!].title }))];

/** The box that a drawing has to fill, with the dog in it. */
function theBox(id: string): string {
  const s = 3, X = (x: number) => 300 + x * s, Y = (y: number) => 200 + y * s, say = (x: number, y: number, t: string, a = 'middle') => `<text x="${x}" y="${y}" text-anchor="${a}">${t}</text>`;
  const lines = art(base[id]).strokes.map(k => `<path d="M${k.points.map(([x, y]) => `${X(x).toFixed(1)} ${Y(y).toFixed(1)}`).join('L')}${k.closed ? 'Z' : ''}" fill="${k.fill ? `var(--${k.fill})` : 'none'}" stroke="var(--outline)" stroke-width="${k.thin ? 3 : 5}" stroke-linejoin="round" stroke-linecap="round"/>`).join('');
  return `<svg class="nk-box" viewBox="0 0 640 400" role="img" aria-label="A dog inside its box, from 74 left to 74 right, and from 52 up to 50 down, where it stands">
<rect x="${X(-74)}" y="${Y(-52)}" width="${148 * s}" height="${102 * s}" class="nk-guide"/>${lines}
<path d="M${X(0)} ${Y(-52)}V${Y(50)}M${X(-74)} ${Y(0)}H${X(74)}" class="nk-axis"/><path d="M${X(-74)} ${Y(50)}H${X(74)}" class="nk-floor"/>
${say(X(-74), Y(-52) - 10, '-74, -52', 'start')}${say(X(74), Y(-52) - 10, '74, -52', 'end')}${say(X(-74) - 8, Y(0) + 6, 'x -74', 'end')}${say(X(74) + 8, Y(0) + 6, 'x 74', 'start')}${say(X(0), Y(50) + 26, 'It stands here, on y 50')}</svg>`;
}

export function files(): Record<string, string> {
  const out: Record<string, string> = {}, add = (name: string, group: string, height: number, subtitle: string, title: string, body: string) => { out[`components/${name}/preview.html`] = page(group, height, subtitle, title, body); };
  const undo = dress(style, { kit, lang: 'en' });
  try {
    add('TheBox', 'Drawing a part', 440, 'Where a drawing goes', 'The box', theBox('dog'));
    const bird = base.bird.shapes, says = ['One leg', 'The other leg', 'The tail, because it is behind', 'The body, over the end of the tail', 'The wing', 'The beak', 'The eye'];
    add('BackToFront', 'Drawing a part', 370, 'The big shapes first', 'From back to front', withParts(Object.fromEntries(bird.map((_, i) => [`bird-${i}`, change('bird', { shapes: bird.slice(0, i + 1) })])), () => row(bird.map((_, i) => figure(part(`bird-${i}`), `${i + 1}. ${says[i]}`)), true)));
    const own = (role: string, shapes: Shape[]): OwnPart => ({ name: 'x', role, use: 'x', shapes }), zig: [number, number][] = [[-60, 40], [-40, -40], [0, 10], [40, -40], [60, 40]];
    const kinds: [string, string, OwnPart][] = [
      ['shape', 'A closed outline through points', own('living', [{ kind: 'shape', points: zig, fill: 'living' }])], ['smooth', 'A curve through the same points', own('living', [{ kind: 'shape', points: zig, smooth: true, fill: 'living' }])],
      ['circle', 'One radius, or two for an oval', own('bright', [{ kind: 'circle', at: [0, 0], r: [60, 40], fill: 'bright' }])], ['box', 'By its middle and size. round and turn if you want', own('travel', [{ kind: 'box', at: [0, 0], size: [104, 64], round: 14, turn: -10, fill: 'travel' }])],
      ['line', 'Open, for what has no inside', own('home', [{ kind: 'line', points: zig, smooth: true }])], ['thin', 'A line for details', own('home', [{ kind: 'line', points: zig, smooth: true, thin: true }])],
      ['mirror', 'Half a leaf is enough', own('living', [{ kind: 'shape', points: [[0, -50], [44, -10], [30, 30], [0, 48]], smooth: true, fill: 'living', mirror: true }])], ['page and ink', 'A window, and an eye', own('home', [{ kind: 'box', at: [0, 0], size: [120, 84], round: 6, fill: 'home' }, { kind: 'box', at: [-26, 0], size: [36, 40], fill: 'page' }, { kind: 'circle', at: [30, 0], r: 9, fill: 'ink' }])]];
    add('Shapes', 'Drawing a part', 470, 'Four kinds, and what can be done to them', 'Shapes', withParts(Object.fromEntries(kinds.map(([n, , p]) => [n.replaceAll(' ', '-'), p])), () => row(kinds.map(([n, use]) => figure(part(n.replaceAll(' ', '-')), `<code>${n}</code> ${use}`)))));
    // Each picture is the part as a board would have it with that value.
    const valued = (id: string, given: Record<string, number>, says: string) => figure(`<svg class="part" viewBox="0 0 170 150" role="img" aria-label="${esc(`${base[id].name}, ${says}`)}">${style.board.part!(id, [85, 75], 1, art(base[id], given))}</svg>`, `<code>${says}</code>`);
    add('Values', 'Drawing a part', 360, 'One part, and any number', 'Values', row([...[0, 90, 210].map(n => valued('minute-hand', { angle: n }, `angle ${n}`)), ...[0, 3, 7, 10].map(n => valued('counters', { count: n }, `count ${n}`))], true));
    const apart = base.bird.shapes.map((s, i) => i === 2 && 'points' in s ? { ...s, points: [[52, -4], [74, -20], [74, 0], [54, 12]] as [number, number][] } : s);
    const busy: Shape[] = [...base.bird.shapes, ...Array.from({ length: 21 }, (_, i): Shape => ({ kind: 'circle', at: [-28 + (i % 7) * 8, -8 + Math.floor(i / 7) * 12], r: 3.5 }))];
    add('DoAndDont', 'Drawing a part', 560, 'The four mistakes that come back most', 'Do and don’t', withParts({ 'small-dog': change('dog', { shapes: base.dog.shapes.map(s => scaled(s, .5, 25)) }), 'apart-bird': change('bird', { shapes: apart }), 'busy-bird': change('bird', { shapes: busy }), 'blue-bird': change('bird', { shapes: base.bird.shapes.map(s => 'fill' in s && s.fill === 'living' ? { ...s, fill: 'travel' } : s) }) }, () => {
      const pair = (good: string, a: string, bad: string, b: string) => `<div class="nk-pair">${figure(good, a, 'yes')}${figure(bad, b, 'no')}</div>`;
      return `<div class="nk-pairs">${pair(part('dog'), 'Use all the room.', `<svg class="part" viewBox="0 0 170 150" aria-hidden="true"><g transform="translate(42 58) scale(.5)">${part('dog')}</g></svg>`, 'Draw it small in the middle of its box. Beside other parts it looks lost.')}${pair(part('bird'), 'Let shapes overlap a little.', part('apart-bird'), 'Leave gaps between the pieces of one thing.')}${pair(part('bird'), 'Four to ten shapes: what makes it a bird.', part('busy-bird'), 'Draw every feather. At the size of a scene they turn into dirt.')}${pair(part('bird'), 'Give it the colour of what it is: a living thing.', part('blue-bird'), 'Choose a colour because it looks nice. Blue already means travel here.')}</div>`;
    }));
    add('ColourRoles', 'Colour', 1475, 'Each colour says what a thing is', 'Colour roles', both(`<div class="nk-roles">${roles.map(r => `<div><span class="nk-chip" style="background:var(--${r.role});color:var(--on-${r.role})">On it</span><span><b style="color:var(--${r.role}-text)">${r.role}</b> <small>${esc(r.from)}</small><br>${esc(r.use)}</span></div>`).join('')}</div>`));
    const names = Object.entries(style.arrows as Record<string, { name: string }>), arrows = `<svg viewBox="0 0 460 330" role="img" aria-label="${names.map(([, a]) => a.name).join(', ')}">${names.map(([k, a], i) => `<text x="16" y="${50 + i * 78}" class="nk-word">${esc(a.name)}</text>${style.arrow(k, [[180, 44 + i * 78], [430, 44 + i * 78]])}`).join('')}</svg>`;
    add('Arrows', 'Scenes', 375, 'Different in line and in head, not in colour', 'Arrows', both(arrows));
    const drawer = connect(raw, {}) as any, still = (o = {}) => stillOf(drawer, scene, { ...o });
    add('WideAndTall', 'Scenes', 348, 'One scene, laid out twice', 'Wide and tall', `<div class="nk-wide">${figure(still(), 'Wide: slides, video, a computer')}${figure(still({ tall: true }), 'Tall: a phone')}</div>`);
    add('WithoutColour', 'Scenes', 390, 'As a photocopy shows it', 'Without colour', `<div class="nk-grey">${figure(still(), 'Names, outlines and arrows still say everything.')}</div>`);
    // The same kits with the other pen. Its colours are its own, so they go around it.
    const other = JSON.parse(dye(text('packs/sketchbook/tokens.json'), kit)).color.tokens as { name: string; value: { light: string } }[], some = ['person', 'server', 'delivery', 'idea', 'database', 'contract'], back = dress(pencil.style as any, { kit, lang: 'en' }), sketched = some.map(id => figure(drawn(pencil.style as any, id, ''), esc(base[id].name))); back();
    add('TwoStyles', 'Scenes', 420, 'One kit, and any pen', 'Two styles', `<div class="nk-two"><section class="nk-paper"><h2>Clean</h2>${row(some.map(id => figure(part(id), esc(base[id].name))))}</section><section class="nk-paper" style="${other.map(c => `--${c.name}:${c.value.light}`).join(';')}"><h2>Sketchbook</h2>${row(sketched)}</section></div>`);
    const sizes = [170, 96, 48];
    add('Sizes', 'Drawing a part', 345, 'Large on a slide, small in a scene on a phone', 'Sizes', `<div class="nk-sizes">${['dog', 'apple', 'book', 'car'].map(id => `<div>${sizes.map(w => `<span style="width:${w}px">${part(id)}</span>`).join('')}</div>`).join('')}</div>`);
    for (const [id, s] of Object.entries(kit.sections!)) { const name = `Parts${id.split('-').map(w => w[0].toUpperCase() + w.slice(1)).join('')}`, inside = Object.entries(base).filter(([, p]) => p.section === id);
      add(name, 'Parts', 55 + Math.ceil(inside.length / 3) * 179, `${inside.length} parts`, s.title, both(row(inside.map(([k, p]) => figure(part(k), `<b style="color:var(--${p.role}-text)">${esc(p.name)}</b><br><code>${k}</code>`)))));
      out[`components/${name}/README.md`] = `# ${s.title}\n\n${s.about}\n\n| Part | Id | Colour | When to use it |\n|---|---|---|---|\n${inside.map(([k, p]) => `| ${p.name} | \`${k}\` | \`${p.role}\` | ${p.use} |`).join('\n')}\n`; }
  } finally { undo(); }
  out['components/Cover/preview.html'] = text('design/cover.html');
  for (const f of globSync('design/components/*.md', { cwd: root })) out[`components/${basename(f, '.md')}/README.md`] = text(f);
  // The page of a design system shows no links between its sections, so there they are only names.
  for (const f of globSync('design/pages/*.md', { cwd: root })) out[basename(f)] = text(f).replace(/\[([^\]]+)\]\([\w-]+\.md\)/g, '**$1**');
  // What agents get from Nabu itself, word by word.
  out['kit-guide.md'] = `# What an agent is told\n\nThis is the guide that Nabu gives with \`nabu style clean -for kit\`, or \`describe_style\` in MCP. It is the short version of this system.\n\n${text('api/guides/kit.md')}`;
  out['components/bundle.css'] = text('design/design.css');

  const t = JSON.parse(dye(text('packs/clean/tokens.json'), kit)), faces = [['latin', 'U+0000-00FF, U+0131, U+0152-0153, U+2000-206F, U+20AC, U+2122'], ['latin-ext', 'U+0100-0130, U+0132-0151, U+0154-02BA, U+1E00-1E9F']];
  t.name = 'Nabu kits and styles'; delete t.motion;
  for (const c of t.color.tokens) if (TOKENS.includes(c.name)) c.usage += ' Every style has it.';
  t.type = { fonts: ['400', '600'].flatMap(weight => faces.map(([f, unicodeRange]) => ({ family: 'Inter', file: `fonts/inter-${weight}-${f}.woff2`, weight, unicodeRange }))), families: t.type.families, groups: [false, true].map(tall => { const z = size(tall); return { name: tall ? 'In a tall scene, 720 across' : 'In a wide scene, 1280 across', family: 'body', styles: ([['say', z.say, z.sayGap / z.say, 'A customer orders, and pays.', 'The sentence of a step.'], ['name', z.name, 1.2, 'Customer', 'Below a part, in its colour.'], ['label', z.label, 1.2, 'order', 'On an arrow. One or two words.']] as const).map(([n, px, line, sample, usage]) => ({ name: tall ? `${n}-tall` : n, fontSize: `${px}px`, lineHeight: +line.toFixed(2), fontWeight: style.letters[n].weight, sample, usage })) }; }) };
  out['tokens.json'] = JSON.stringify(t, null, 1);
  return out;
}

if (import.meta.main) {
  const to = join(process.argv[2] ?? join(root, 'dist/design'), 'project'), all = files(); rmSync(to, { recursive: true, force: true });
  for (const [f, s] of Object.entries(all)) { mkdirSync(dirname(join(to, f)), { recursive: true }); writeFileSync(join(to, f), s); }
  for (const f of JSON.parse(all['tokens.json']).type.fonts) cpSync(join(root, 'packs/clean', f.file), join(to, f.file));
  console.log(`${Object.keys(all).length} files in ${to}`);
}
