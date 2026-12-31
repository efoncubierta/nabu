import { T, clamp, dPath, f1, svg, upTo, v } from 'nabu/engine/draw.ts';
import { mount } from 'nabu/engine/player.ts';
import { PARTS, arrow, draw, half, line, own, placed } from './art.js';
import { BOLD_WIDTHS, WIDTHS } from './widths.js';

// Seconds. The same values as the motion tokens; a test keeps them equal.
const MOTION = { fall: .45, grow: .6, change: 1.6, beat: 4.5 };
const panel = (x, y, w, h, fill = 'raised', stroke = 'line') => `<rect x="${f1(x)}" y="${f1(y)}" width="${f1(w)}" height="${f1(h)}" rx="12" fill="${v(fill)}" stroke="${v(stroke)}" stroke-width="${v('line-edge')}"/>`;
const disc = ([x, y], r, role, w = 'line-main', paint = 1) => `<circle cx="${f1(x)}" cy="${f1(y)}" r="${f1(r)}" fill="${v(role)}"${paint < 1 ? ` fill-opacity="${Math.round(paint * 100) / 100}"` : ''} stroke="${v('outline')}" stroke-width="${v(w)}"/>`;

/** The page. There is one view, and up is up. */
const flat = {
  solid: false, cell: [300, 220], zoom: 1.5, foot: kind => [half(kind), 52, 0],
  project: (cam, p) => [cam.x + p[0] * cam.s, cam.y + (p[1] - (p[2] ?? 0)) * cam.s],
  part: (cam, at, kind, { here, rise, face, motion }) => `<g transform="translate(${f1(at[0])} ${f1(at[1])})${face ? ' scale(-1 1)' : ''}">${draw(kind, 0, 0, cam.s, clamp(here * rise), motion, face ? -1 : 1)}</g>`,
  cargo: (cam, at, spot, role) => disc(at, 10, role),
  backgrounds: ['squares', 'dots'],
  ground(kind, cam, W, H) {
    const u = 40; let out = '';
    if (kind === 'dots') { for (let x = u / 2; x < W; x += u) for (let y = u / 2; y < H; y += u) out += `M${x} ${y}h.1`; return `<path d="${out}" stroke="${v('line')}" stroke-width="3.5" stroke-linecap="round"/>`; }
    for (let x = u / 2; x < W; x += u) out += `M${x} 0V${H}`; for (let y = u / 2; y < H; y += u) out += `M0 ${y}H${W}`;
    return `<path d="${out}" stroke="${v('line')}" stroke-width="1" opacity="0.7"/>`;
  }
};

const chevron = (a, b, long, wide, colour, w) => {
  const d = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1, u = [(b[0] - a[0]) / d, (b[1] - a[1]) / d], at = (k, s) => [b[0] - u[0] * k - u[1] * s, b[1] - u[1] * k + u[0] * s];
  return line([at(long, wide), b, at(long, -wide)], w, colour);
};
// A coloured line has a dark one under it, and a shade of its colour that shows by itself.
const lined = (points, role, w) => line(points, w + 4, 'outline') + line(points, w, `line_${role}`);
// Two lines that differ in light and not only in colour, so they are told apart on any ground, on paper, and by whoever sees colours in another way.
const toned = (points, role, w, tone) => { const core = tone === 'light' ? `color-mix(in srgb,${v(role)} 30%,#ffffff)` : `color-mix(in srgb,${v(role)} 25%,#1a1030)`, d = dPath(points); return [[w + 6, tone === 'light' ? '#1a1f2b' : '#ffffff'], [w, core]].map(([wide, c]) => `<path d="${d}" fill="none" stroke="${c}" stroke-width="${wide}" stroke-linecap="round" stroke-linejoin="round"/>`).join(''); };
const board = {
  axis: (a, b) => line([a, b], 'line-edge') + chevron(a, b, 11, 6, 'ink', 'line-edge'),
  tick: ([x, y], upright) => line(upright ? [[x, y - 5], [x, y + 5]] : [[x - 5, y], [x + 5, y]], 'line-edge'),
  rule: (points, main) => line(points, main ? 1.75 : 1, main ? 'muted' : 'line'),
  curve: (points, role, thick, thin, tone) => tone ? toned(points, role, thick ? 12 : 7, tone) : thin ? line(points, 3, 'outline') : lined(points, role, thick ? 12 : 4),
  vector: (a, b, role) => { const d = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1, u = [(b[0] - a[0]) / d, (b[1] - a[1]) / d], at = (k, s) => [b[0] - u[0] * k - u[1] * s, b[1] - u[1] * k + u[0] * s]; return lined([a, at(16, 0)], role, 4) + `<path d="${dPath([b, at(21, 12), at(21, -12)], null, true)}" fill="${v(`line_${role}`)}" stroke="${v('outline')}" stroke-width="2" stroke-linejoin="round"/>`; },
  dot: (at, role, r = 9, paint = 1) => disc(at, r, role, 'line-main', paint),
  part: placed,
  plane: c => `<path d="${dPath(c, null, true)}" fill="${v('raised')}" stroke="${v('muted')}" stroke-width="${v('line-edge')}" stroke-linejoin="round"/>`,
  // The lighter, the nearer to the page.
  surface: (cells, role) => cells.map(({ at, light, high }) => { const c = `color-mix(in srgb,color-mix(in srgb,${v(role)} ${Math.round(30 + 70 * clamp(high))}%,${v('raised')}),${v('outline')} ${Math.round(38 * (1 - clamp(light)))}%)`; return `<path d="${dPath(at, null, true)}" fill="${c}" stroke="${c}" stroke-width="1"/>`; }).join(''),
  face: (c, light, role, clear, smooth) => `<path d="${dPath(c, null, true)}" fill="color-mix(in srgb,${v(role)} ${Math.round(100 - 45 * (1 - clamp(light)))}%,#20242e)"${clear ? ' fill-opacity="0.22"' : ''} stroke="${smooth ? clear ? 'none' : `color-mix(in srgb,${v(role)} ${Math.round(100 - 45 * (1 - clamp(light)))}%,#20242e)` : v('outline')}" stroke-width="${smooth ? 1 : v('line-edge')}" stroke-linejoin="round"/>`,
  globe(what, points, role, [x, y], r, lit) {
    // Without a light of its own, it is darker at the far side from the lamp, as solids are.
    const ring = (cx, cy, q) => `M${f1(cx - q)} ${f1(cy)}a${f1(q)} ${f1(q)} 0 1 0 ${f1(2 * q)} 0a${f1(q)} ${f1(q)} 0 1 0 ${f1(-2 * q)} 0z`;
    if (what !== 'ball') return `<path d="${dPath(points, null, true)}" fill="${what === 'night' ? '#141824' : v(role)}"${what === 'night' ? ' opacity="0.62"' : ''}/>`;
    return `<path d="${ring(x, y, r)}" fill="${v(role)}"/>${lit ? [.95, .85, .72].map(k => `<path d="${ring(x, y, r)}${ring(x - (1 - k) * r * .65, y - (1 - k) * r * .65, r * k)}" fill="#20242e" fill-rule="evenodd" opacity="0.13"/>`).join('') : ''}<path d="${ring(x, y, r)}" fill="none" stroke="${v('outline')}" stroke-width="${v('line-edge')}"/>`;
  },
  ball: ([x, y], r, role) => disc([x, y], r, role, 'line-edge') + `<circle cx="${f1(x - r * .3)}" cy="${f1(y - r * .3)}" r="${f1(r * .22)}" fill="${v('bg')}"/>`,
  bar: (x, y, w, h, role) => `<rect x="${f1(x)}" y="${f1(y)}" width="${f1(w)}" height="${f1(h)}" fill="${v(role)}" stroke="${v('outline')}" stroke-width="${v('line-edge')}" stroke-linejoin="round"/>`,
  area: (top, bottom, role, dark) => `<path d="${dPath([...top, ...[...bottom].reverse()], null, true)}" fill="${dark ? `color-mix(in srgb,${v(role)} 25%,#20242e)` : v(role)}" opacity="${dark ? .85 : .6}"/>`,
  stroke: (points, px, colour) => line(points, Math.max(1.5, px * .05), colour)
};

// Slides. Big words on white, and a drawing on a quiet panel.
const BOLD = { font: 'body', weight: 600, width: .6, widths: BOLD_WIDTHS }, PLAIN = { font: 'body', weight: 400, width: .57, widths: WIDTHS };
const block = (x, y, size, room, floor, letters = PLAIN) => ({ at: [x, y], size, gap: Math.round(size * (letters === BOLD ? 1.15 : 1.4)), room, floor, letters });
const back = o => o.sign ? T(o.tall ? 40 : 64, o.tall ? 924 : 676, o.sign, { s: 20, c: 'muted' }) : '';
const stage = (o, x, y, w, h, s) => o.part ? panel(x, y, w, h) + draw(o.part, x + w / 2, y + h / 2, s) : '';
const plain = o => o.tall ? { art: stage(o, 40, 500, 640, 360, 2.6) + back(o), title: block(40, 120, 56, 640, 320, BOLD), text: { ...block(40, 370, 30, 640, 470), colour: 'muted' } }
  : { art: stage(o, 792, 64, 424, 592, 2.7) + back(o), title: block(64, 170, 68, o.part ? 680 : 1152, 400, BOLD), text: { ...block(64, 460, 32, o.part ? 640 : 900, 610), colour: 'muted' } };
const head = (o, size) => block(o.tall ? 40 : 64, o.tall ? 110 : 116, o.tall ? 46 : size, o.tall ? 640 : 1152, o.tall ? 180 : 130, BOLD);
const mark = ([x, y], n) => `<circle cx="${f1(x - 44)}" cy="${f1(y - 11)}" r="21" fill="${v('main')}"/>` + T(x - 44, y - 3, String(n), { s: 22, w: 600, a: 'middle', c: 'on-main' });
const verdict = (x, y, ok) => `<circle cx="${x}" cy="${y}" r="21" fill="${v(ok ? 'done' : 'choice')}"/>` + (ok ? line([[x - 9, y], [x - 2, y + 7], [x + 9, y - 7]], 3.5, 'on-done') : line([[x - 7, y - 7], [x + 7, y + 7]], 3.5, 'on-choice') + line([[x + 7, y - 7], [x - 7, y + 7]], 3.5, 'on-choice'));
const slides = {
  code: o => {
    const px = o.tall ? 22 : 25, gap = o.tall ? 40 : 46, x = o.tall ? 40 : 64, y = o.tall ? 210 : 172, w = o.tall ? 640 : o.aside ? 740 : 1152, h = o.lines * gap + 48;
    const band = (top, bottom) => `<rect x="${x + 10}" y="${f1(top + 3)}" width="${w - 20}" height="${f1(bottom - top - 6)}" rx="6" fill="${v('choice')}"/>` + (o.tall ? '' : line([[x + w + 8, (top + bottom) / 2], [x + w + 42, (top + bottom) / 2]], 'line-edge'));
    return { art: back(o) + panel(x, y, w, h), title: head(o, 54), text: { ...block(x + 28, y + 24 + gap / 2 + px * .35, px, w - 56, o.tall ? 690 : 620, { font: 'code', weight: 400, width: .6 }), gap }, band, marked: 'on-choice',
      note: o.tall ? block(40, y + h + 62, 30, 640, 880) : block(864, 0, 28, 352, 630), beside: !o.tall };
  },
  compare: o => {
    const at = i => o.tall ? [40, 206 + i * 346, 640, 326] : [64 + i * 588, 176, 564, 330];
    return { art: back(o), title: head(o, 54), sides: o.sides.map(({ parts, verdict: said }, i) => {
      const [x, y, w, h] = at(i), left = x + (said ? 84 : 28), n = parts.length;
      return { art: panel(x, y, w, h) + (said ? verdict(x + 47, y + 49, said === 'yes') : '') + parts.map((p, j) => draw(p, x + w / 2 + (j - (n - 1) / 2) * w * .86 / Math.max(n, 2.4), o.tall ? y + 152 : y + 200, (o.tall ? [1.25, 1.1, 1] : [1.9, 1.35, 1.1])[n - 1])).join(''), name: block(left, y + 60, 30, x + w - 24 - left, y + 60, BOLD),
        place: { x, y, w, h }, text: o.tall ? block(x + 28, y + 262, 27, w - 56, y + 306) : { ...block(x, y + h + 54, 28, w, 640), colour: 'muted' } };
    }) };
  },
  title: plain, statement: plain, close: plain,
  section: o => { const l = plain(o); return { ...l, art: T(l.title.at[0], o.tall ? 56 : 92, String(o.count).padStart(2, '0'), { s: 24, w: 600, c: 'main-text' }) + l.art }; },
  points: o => o.tall ? { art: stage(o, 40, 720, 640, 160, 1.2) + back(o), title: head(o, 54), text: block(106, 270, 30, 570, 690), mark }
    : { art: stage(o, 848, 184, 368, 440, 2.3) + back(o), title: head(o, 54), text: block(130, 240, 31, 670, 620), mark }
};

/** @type {import('nabu/engine/style.ts').Style} */
const style = {
  parts: PARTS, own, arrow, motion: MOTION, views: { flat }, board, slides, roles: ['hot', 'glow'], nature: { warm: 'choice', cool: 'main', hot: 'hot', glow: 'glow', land: 'done' },
  arrows: { flows: { name: 'goes to', room: 16 }, answers: { name: 'answers', room: 16 }, needs: { name: 'needs', room: 16 }, becomes: { name: 'becomes', room: 20 } },
  boundary: (c, depth = 0) => { const xs = c.map(p => p[0]), ys = c.map(p => p[1]), x = Math.min(...xs), y = Math.min(...ys); return panel(x, y, Math.max(...xs) - x, Math.max(...ys) - y, depth % 2 ? 'bg' : 'raised', 'muted'); },
  // The same as the parts do. What is wide opens a little less, so that it doesn't rush.
  arrive(art, { x, y, w, h }, here, motion) {
    if (here >= 1) return art;
    if (motion === 'draw') return upTo(art, x - 6 + (w + 12) * here);
    const away = 1 - here, cx = f1(x + w / 2), cy = f1(y + h / 2), size = Math.round((motion === 'grow' ? 1 - (w > 200 ? .5 : .9) * away : 1) * 1000) / 1000;
    const moved = motion === 'slide' ? ` transform="translate(${f1(-90 * away)} 0)"` : motion === 'grow' ? ` transform="translate(${cx} ${cy}) scale(${size}) translate(${-cx} ${-cy})"` : '';
    return `<g${moved} opacity="${Math.round((motion === 'grow' ? Math.min(1, here * 2) : here) * 100) / 100}">${art}</g>`;
  },
  leader: (from, to) => line([from, to], 'line-edge', 'muted') + `<circle cx="${f1(to[0])}" cy="${f1(to[1])}" r="4" fill="${v('muted')}"/>`,
  letters: { name: BOLD, label: PLAIN, say: BOLD, note: PLAIN, maths: { ...PLAIN, italic: false } }
};

const PIECES = {
  Parts(el) { el.innerHTML = `<div class="parts">${Object.entries(PARTS).map(([k, [name, role, use]]) => `<figure>${svg(180, 130, name, draw(k, 90, 65))}<figcaption><b style="color:${v(role + '-text')}">${name}</b> ${use}</figcaption></figure>`).join('')}</div>`; },
  Arrows(el) { el.innerHTML = svg(960, 360, 'The four arrow types', Object.entries(style.arrows).map(([k, a], i) => T(48, 72 + i * 80, a.name, { s: 24 }) + arrow(k, [[240, 62 + i * 80], [900, 62 + i * 80]])).join('')); }
};

export const kit = { style, films: {}, parts: PARTS, arrow, draw, motion: MOTION, piece(n, draw) { kit[n] = (el, o) => mount(el, o && o.mode, 'clean-pair', 'clean', draw); } };
for (const n of Object.keys(PIECES)) kit.piece(n, PIECES[n]);
