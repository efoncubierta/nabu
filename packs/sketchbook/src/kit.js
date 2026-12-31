import { T, clamp, dPath, f1, svg, upTo, v } from 'nabu/engine/draw.ts';
import { mount } from 'nabu/engine/player.ts';
import { PARTS, arrow, hand, own, ownPart, placed, sketch } from './art.js';
import { WIDTHS } from './widths.js';

// Seconds. The same values as the motion tokens; a test keeps them equal.
const MOTION = { fall: .8, grow: .8, change: 2.2, beat: 6.5 };
// Half width of each part. All stand about 52 above and below their centre.
const WIDTH = { sun: 52, cloud: 60, rain: 62, mountain: 66, river: 50, sea: 74, soil: 60, tree: 46, child: 36 };
const pen = (pts, seed, w) => `<path d="${dPath(hand(pts, seed))}" fill="none" stroke="${v('ink')}" stroke-width="${v(w)}" stroke-linecap="round"/>`;

/** Paper. There is one view, and no floor: up is up. */
const paper = {
  solid: false, cell: [300, 230], zoom: 1.5, foot: kind => [ownPart(kind)?.half ?? WIDTH[kind], 52, 0],
  project: (cam, p) => [cam.x + p[0] * cam.s, cam.y + (p[1] - (p[2] ?? 0)) * cam.s],
  // Parts are drawn, and rubbed out in reverse. With another motion they are cut out: pushed in by hand, a little crooked, or standing up from the paper.
  part(cam, at, kind, { here, rise, face, motion = 'draw' }) {
    const k = clamp(here * rise), away = 1 - k, one = sketch(kind, 0, 0, cam.s, motion === 'draw' ? k : 1), [x, y] = [f1(at[0]), f1(at[1])], n = q => Math.round(q * 1000) / 1000, foot = f1(52 * cam.s);
    const moved = !away ? '' : motion === 'slide' ? ` translate(${f1(-110 * cam.s * away)} ${f1(10 * cam.s * away)}) rotate(${f1(-9 * away)})` : motion === 'grow' ? ` translate(0 ${foot}) scale(${n(.6 + .4 * k)} ${n(.05 + .95 * k)}) translate(0 ${-foot})` : '';
    const seen = motion === 'draw' ? 1 : motion === 'grow' ? Math.min(1, k * 4) : k;
    return `<g transform="translate(${x} ${y})${moved}${face ? ' scale(-1 1)' : ''}"${seen < 1 ? ` opacity="${n(seen)}"` : ''}>${one}</g>`;
  },
  // Warmth travels as a small sun. Everything else that travels here is water.
  cargo: (cam, at, spot, role) => `<path d="${role === 'heat' ? `M${f1(at[0] - 13)} ${f1(at[1])}a13 13 0 0 1 26 0a13 13 0 0 1 -26 0Z` : `M${f1(at[0])} ${f1(at[1] - 20)}c5 9 13 15 13 23a13 13 0 0 1 -26 0c0 -8 8 -14 13 -23Z`}" fill="${v(role === 'heat' ? 'heat' : 'water')}" stroke="${v('outline')}" stroke-width="${v('line-main')}" stroke-linejoin="round"/>`,
  backgrounds: ['squares'],
  ground(kind, cam, W, H) {
    const u = 40; let out = '';
    for (let x = u / 2; x < W; x += u) out += `M${x} 0V${H}`; for (let y = u / 2; y < H; y += u) out += `M0 ${y}H${W}`;
    return `<path d="${out}" stroke="${v('line')}" stroke-width="1.5" opacity="0.6"/>`;
  }
};

const crayon = (pts, seed, colour, w, size) => `<path d="${dPath(hand(pts, seed, size))}" fill="none" stroke="${v(colour)}" stroke-width="${w}" stroke-linecap="round" stroke-linejoin="round"/>`;
// Two lines that differ in light and not only in colour, so they are told apart on any ground, on paper, and by whoever sees colours in another way.
const toned = (pts, role, w, tone) => { const d = dPath(hand(pts, 'curve')); return [[w + 6, tone === 'light' ? '#1a1f2b' : '#ffffff'], [w, tone === 'light' ? `color-mix(in srgb,${v(role)} 30%,#ffffff)` : `color-mix(in srgb,${v(role)} 25%,#1a1030)`]].map(([wide, c]) => `<path d="${d}" fill="none" stroke="${c}" stroke-width="${wide}" stroke-linecap="round" stroke-linejoin="round"/>`).join(''); };
const chevron = (a, b, long, wide, colour, w) => {
  const d = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1, u = [(b[0] - a[0]) / d, (b[1] - a[1]) / d], at = (k, s) => [b[0] - u[0] * k - u[1] * s, b[1] - u[1] * k + u[0] * s];
  return `<path d="${dPath([at(long, wide), b, at(long, -wide)])}" fill="none" stroke="${v(colour)}" stroke-width="${w}" stroke-linecap="round" stroke-linejoin="round"/>`;
};
// Crayon with a pencil line down the middle, so a pale colour still shows.
const board = {
  axis: (a, b) => crayon([a, b], 'axis', 'ink', v('line-main')) + chevron(a, b, 13, 8, 'ink', v('line-main')),
  tick: ([x, y], upright) => crayon(upright ? [[x, y - 6], [x + 1, y + 7]] : [[x - 7, y], [x + 6, y + 1]], 'tick', 'ink', v('line-main')),
  rule: (points, main) => crayon(points, 'rule', main ? 'muted' : 'line', v('line-edge'), .8),
  curve: (points, role, thick, thin, tone) => tone ? toned(points, role, thick ? 14 : 8, tone) : (thin ? '' : crayon(points, 'curve', `line_${role}`, thick ? 24 : 11)) + crayon(points, 'curve', 'outline', v(thin ? 'line-main' : 'line-edge')),
  vector: (a, b, role) => crayon([a, b], 'vector', `line_${role}`, 12) + crayon([a, b], 'vector', 'outline', v('line-main')) + chevron(a, b, 20, 13, 'outline', v('line-main')),
  dot: ([x, y], role, r = 11, paint = 1) => { const o = Array.from({ length: 25 }, (_, i) => [x + r * Math.cos(i * Math.PI / 12), y + r * Math.sin(i * Math.PI / 12)]); return `<circle cx="${f1(x + 1.5)}" cy="${f1(y + 1)}" r="${f1(r)}" fill="${v(role)}"${paint < 1 ? ` fill-opacity="${Math.round(paint * 100) / 100}"` : ''}/>` + crayon(o, 'dot', 'outline', v('line-main'), 1); },
  part: placed,
  plane: c => `<path d="${dPath(c, null, true)}" fill="${v('raised')}"/>` + crayon([...c, c[0]], 'plane', 'ink', v('line-edge'), .8),
  // Coloured in, with pencil where the light doesn't reach.
  surface: (cells, role) => cells.map(({ at, light, high }) => { const c = `color-mix(in srgb,${v(role)} ${Math.round(18 + 60 * clamp(high))}%,${v('raised')})`, mid = (a, b) => [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2]; return `<path d="${dPath(at, null, true)}" fill="${c}" stroke="${c}" stroke-width="1.2"/>` + (light < .62 ? `<path d="${dPath([mid(at[0], at[1]), mid(at[2], at[3])])}${light < .45 ? dPath([at[0], at[3]]) : ''}" fill="none" stroke="${v('outline')}" stroke-width="1.1" opacity="0.45"/>` : ''); }).join(''),
  face: (c, light, role, clear, smooth) => `<path d="${dPath(c, null, true)}" fill="color-mix(in srgb,${v(role)} ${Math.round(100 - 45 * (1 - clamp(light)))}%,#20242e)"${clear ? ' fill-opacity="0.22"' : ''}/>` + (smooth ? '' : crayon([...c, c[0]], 'face', 'outline', v('line-edge'), .8)),
  globe(what, points, role, [x, y], r, lit) {
    const round = (k, from, to) => Array.from({ length: 41 }, (_, i) => { const a = from + (to - from) * i / 40; return [x + r * k * Math.cos(a), y + r * k * Math.sin(a)]; });
    return what === 'ball' ? `<circle cx="${f1(x)}" cy="${f1(y)}" r="${f1(r)}" fill="${v(role)}"/>` + (lit ? crayon(round(.86, -.3, 1.8), 'shade', 'outline', f1(r * .08), .35) : '') + crayon(round(1, 0, 2 * Math.PI), 'globe', 'outline', v('line-main'), 1) : `<path d="${dPath(points, null, true)}" fill="${what === 'night' ? '#141824' : v(role)}"${what === 'night' ? ' opacity="0.6"' : ''}/>`;
  },
  ball([x, y], r, role) {
    const round = (k, from, to) => Array.from({ length: 25 }, (_, i) => { const a = from + (to - from) * i / 24; return [x + k * r * Math.cos(a), y + k * r * Math.sin(a)]; });
    return `<circle cx="${f1(x + 1.5)}" cy="${f1(y + 1)}" r="${f1(r)}" fill="${v(role)}"/>` + crayon(round(1, 0, 2 * Math.PI), 'ball', 'outline', v('line-main'), 1) + crayon(round(.55, 3.3, 4.6), 'shine', 'raised', f1(r * .2), .4);
  },
  bar(x, y, w, h, role) {
    // Coloured in from side to side, and it misses the edges a little.
    let out = ''; for (let k = y + 7; k < y + h; k += 12) out += crayon([[x + 5, k], [x + w - 4, k + 2]], 'bar', role, 11, .8);
    return out + crayon([[x, y + h], [x, y], [x + w, y], [x + w, y + h]], 'edge', 'outline', v('line-main'), 1);
  },
  area(top, bottom, role, dark) {
    const x0 = top[0][0], x1 = top.at(-1)[0], room = x1 - x0; if (room < 4) return ''; // Too thin for a crayon.
    // Up and down strokes that keep inside. A crayon is 10 wide, so each one starts and ends where all of its width does.
    const w = Math.min(10, room - 2), n = Math.max(1, Math.round((room - w) / 13) + 1); let out = '';
    for (let k = 0; k < n; k++) {
      const x = n === 1 ? (x0 + x1) / 2 : x0 + w / 2 + (room - w) * k / (n - 1), under = p => Math.abs(p[0] - x) <= w * .12 + room / top.length, from = Math.max(...top.filter(under).map(p => p[1])) + w * .4, to = Math.min(...bottom.filter(under).map(p => p[1])) - w * .35;
      if (to > from - 1) out += crayon([[x, from], [x, to]], 'area' + k, role, f1(w), Math.min(.8, w / 12));
    }
    // A shadow is dark on a blackboard too, where the outline is chalk, and nothing of what it falls on shows between the strokes.
    const under = dark ? `<path d="${dPath([...top, ...[...bottom].reverse()], null, true)}" fill="color-mix(in srgb,${v(role)} 8%,#141d2c)" opacity=".8"/>` : '';
    return `<g opacity="${dark ? .85 : .55}">${under}${dark ? out.replaceAll(`stroke="${v(role)}"`, `stroke="color-mix(in srgb,${v(role)} 15%,#141d2c)"`) : out}</g>`;
  },
  stroke: (points, px, colour) => crayon(points, 'stroke', colour, f1(Math.max(2, px * .06)), .7)
};

// Slides. A title with a crayon line under it, and one big drawing.
const TITLE = { font: 'body', weight: 700, width: .6 }, TEXT = { font: 'body', weight: 400, width: .51 };
const block = (x, y, size, room, floor, letters = TEXT) => ({ at: [x, y], size, gap: size * 1.3, room, floor, letters });
const picture = (kind, x, y, s) => kind ? sketch(kind, x, y, s) : '';
const under = (x, y, w) => crayon([[x, y], [x + w, y]], 'under', 'ink', 6, 2);
const back = o => paper.ground('squares', null, o.tall ? 720 : 1280, o.tall ? 960 : 720) + (o.sign ? T(o.tall ? 40 : 64, o.tall ? 924 : 676, o.sign, { s: 24, c: 'muted' }) : '');
const ring = ([x, y], n) => crayon(Array.from({ length: 25 }, (_, i) => [x - 48 + 25 * Math.cos(i * Math.PI / 12), y - 12 + 25 * Math.sin(i * Math.PI / 12)]), 'ring' + n, 'ink', v('line-main'), 1.4) + T(x - 48, y - 2, String(n), { s: 28, w: 700, a: 'middle' });
const plain = o => o.tall ? { art: back(o) + picture(o.part, 360, 690, 3), title: block(40, 130, 62, 640, 380, TITLE), text: block(40, 450, 34, 640, 545) }
  : { art: back(o) + picture(o.part, 970, 440, 3.6), title: block(64, 150, 80, 1152, 260, TITLE), text: block(64, 400, 36, 600, 600) };
const box = (x, y, w, h, seed) => `<path d="${dPath(hand([[x, y], [x + w, y], [x + w, y + h], [x, y + h], [x, y]], seed, 1.6), null, true)}" fill="${v('raised')}" stroke="${v('ink')}" stroke-width="${v('line-main')}" stroke-linejoin="round"/>`;
const verdict = (x, y, ok) => ok ? crayon([[x - 20, y], [x - 6, y + 17], [x + 22, y - 20]], 'yes', 'ink', 8) : crayon([[x - 17, y - 17], [x + 17, y + 17]], 'no', 'ink', 8) + crayon([[x + 17, y - 17], [x - 17, y + 17]], 'on', 'ink', 8);
const slides = {
  // The family has no code font, and children don't need one: the steps of a recipe do well in the same letters.
  code: o => {
    const px = o.tall ? 26 : 30, gap = o.tall ? 42 : 48, x = o.tall ? 40 : 64, y = o.tall ? 210 : 176, w = o.tall ? 640 : o.aside ? 740 : 1152, h = o.lines * gap + 48;
    const band = (top, bottom) => crayon([[x + 10, (top + bottom) / 2], [x + w - 10, (top + bottom) / 2]], 'band', 'heat', f1(bottom - top - 6), .6).replace('stroke-linecap="round"', 'stroke-linecap="butt"') + (o.tall ? '' : crayon([[x + w + 6, (top + bottom) / 2], [x + w + 44, (top + bottom) / 2]], 'lead', 'ink', v('line-main')));
    return { art: back(o) + box(x, y, w, h, 'code'), title: block(x, o.tall ? 110 : 130, o.tall ? 52 : 64, o.tall ? 640 : 1152, o.tall ? 180 : 130, TITLE), text: { ...block(x + 28, y + 24 + gap / 2 + px * .35, px, w - 56, o.tall ? 690 : 620), gap }, band, marked: 'on-heat',
      note: o.tall ? block(40, y + h + 62, 34, 640, 880) : block(864, 0, 32, 352, 630), beside: !o.tall };
  },
  compare: o => {
    const at = i => o.tall ? [40, 206 + i * 346, 640, 326] : [64 + i * 588, 176, 564, 330];
    return { art: back(o), title: block(o.tall ? 40 : 64, o.tall ? 110 : 130, o.tall ? 52 : 64, o.tall ? 640 : 1152, o.tall ? 180 : 130, TITLE), sides: o.sides.map(({ parts, verdict: said }, i) => {
      const [x, y, w, h] = at(i), left = x + (said ? 96 : 28), n = parts.length;
      return { art: box(x, y, w, h, 'side' + i) + (said ? verdict(x + 52, y + 50, said === 'yes') : '') + parts.map((p, j) => sketch(p, x + w / 2 + (j - (n - 1) / 2) * w * .86 / Math.max(n, 2.4), o.tall ? y + 152 : y + 200, (o.tall ? [1.25, 1.2, 1.1] : [1.9, 1.5, 1.2])[n - 1])).join(''), name: block(left, y + 61, 34, x + w - 24 - left, y + 61, TITLE),
        place: { x, y, w, h }, text: o.tall ? block(x + 28, y + 258, 31, w - 56, y + 304) : block(x, y + h + 54, 33, w, 640) };
    }) };
  },
  title: plain, statement: plain, close: plain,
  section: o => { const l = plain(o); return { ...l, art: l.art + under(o.tall ? 40 : 64, o.tall ? 40 : 52, 200) }; },
  points: o => o.tall ? { art: back(o) + picture(o.part, 560, 800, 1.6), title: block(40, 110, 52, 640, 180, TITLE), text: block(110, 290, 34, 560, 690), mark: ring }
    : { art: back(o) + (o.plain ? '' : under(64, 160, 420)) + picture(o.part, 1040, 420, 3.2), title: block(64, 130, 64, 1152, 130, TITLE), text: block(142, 260, 36, 660, 620), mark: ring }
};

/** @type {import('nabu/engine/style.ts').Style} */
const style = {
  parts: PARTS, own, arrow, motion: MOTION, views: { paper }, board, slides, roles: ['hot'], nature: { warm: 'heat', cool: 'water', hot: 'hot', land: 'life' },
  levels: { sun: 0, cloud: 0, rain: 0, mountain: 1, tree: 1, child: 1, river: 1, sea: 1, soil: 2 },
  arrows: { warms: { name: 'warms', room: 22 }, rises: { name: 'floats up', room: 20, goes: 'up' }, falls: { name: 'falls', room: 18, goes: 'down' }, flows: { name: 'flows', room: 20 } },
  boundary: (c, depth = 0) => `<path d="${dPath(hand([...c, c[0]], 'boundary', 2), null, true)}" fill="${v(depth % 2 ? 'bg' : 'raised')}" stroke="${v('ink')}" stroke-width="${v('line-edge')}" stroke-dasharray="14 9" stroke-linecap="round"/>`,
  // Cut out, like the parts: pushed in by hand, or standing up from the paper. What is wide turns less.
  arrive(art, { x, y, w, h }, here, motion) {
    if (here >= 1) return art;
    if (motion === 'draw') return upTo(art, x - 8 + (w + 16) * here);
    const away = 1 - here, n = q => Math.round(q * 1000) / 1000, cx = f1(x + w / 2), cy = f1(y + h / 2), foot = f1(y + h);
    const moved = motion === 'slide' ? ` transform="translate(${f1(-110 * away)} ${f1(10 * away)}) rotate(${n(-9 * Math.min(1, 140 / Math.max(1, w)) * away)} ${cx} ${cy})"` : motion === 'grow' ? ` transform="translate(${cx} ${foot}) scale(${n(1 - .4 * Math.min(1, 200 / Math.max(1, w)) * away)} ${n(.05 + .95 * here)}) translate(${-cx} ${-foot})"` : '';
    return `<g${moved} opacity="${Math.round((motion === 'grow' ? Math.min(1, here * 4) : here) * 100) / 100}">${art}</g>`;
  },
  leader(from, to) { return pen([from, [(from[0] + to[0]) / 2, (from[1] + to[1]) / 2 - 12], to], 'leader', 'line-edge') + `<circle cx="${f1(to[0])}" cy="${f1(to[1])}" r="5" fill="${v('bg')}" stroke="${v('ink')}" stroke-width="${v('line-edge')}"/>`; },
  letters: { name: { font: 'body', weight: 700, width: .6 }, label: { font: 'body', weight: 400, width: .56 }, say: { font: 'body', weight: 700, width: .6 }, note: { font: 'body', weight: 400, width: .56 }, maths: { font: 'body', weight: 400, width: .56, widths: WIDTHS, italic: false } }
};

const PIECES = {
  Parts(el) { el.innerHTML = `<div class="parts">${Object.entries(PARTS).map(([k, [name, role, use]]) => `<figure>${svg(180, 130, name, sketch(k, 90, 65))}<figcaption><b style="color:${v(role + '-text')}">${name}</b> ${use}</figcaption></figure>`).join('')}</div>`; },
  Arrows(el) { el.innerHTML = svg(960, 360, 'The four arrow types', Object.entries(style.arrows).map(([k, a], i) => T(48, 72 + i * 80, a.name, { s: 28 }) + arrow(k, [[240, 62 + i * 80], [900, 62 + i * 80]])).join('')); }
};

export const kit = { style, films: {}, parts: PARTS, arrow, sketch, motion: MOTION, piece(n, draw) { kit[n] = (el, o) => mount(el, o && o.mode, 'sketch-pair', 'sketch', draw); } };
for (const n of Object.keys(PIECES)) kit.piece(n, PIECES[n]);
