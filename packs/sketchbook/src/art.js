import { dPath, dist, even, f1, normal, v } from 'nabu/engine/draw.ts';
import { close } from 'nabu/engine/kits.ts';

/* ---------- the hand ---------- */
// A shaky line, always shaky in the same way: the shake depends on the seed and the distance along the line, never on chance.
const seedOf = s => { let h = 7; for (const c of String(s)) h = (h * 31 + c.charCodeAt(0)) % 9973; return h; };
const shake = (s, seed, size) => size * (Math.sin(s / 11 + seed) * .55 + Math.sin(s / 4.7 + seed * 2.3) * .3 + Math.sin(s / 27 + seed * .7) * .6);
// Points every few pixels from the start, so a line that is still growing keeps the shape it has.
function steps(pts, step) {
  const out = [pts[0]]; let need = step;
  for (let i = 1; i < pts.length; i++) {
    const a = pts[i - 1], b = pts[i], d = dist(a, b); let at = need;
    while (at <= d) { out.push([a[0] + (b[0] - a[0]) * at / d, a[1] + (b[1] - a[1]) * at / d]); at += step; }
    need = at - d;
  }
  return out;
}
export const hand = (pts, seed, size = 1.3, step = 3) => { const p = steps(pts, step); return p.map((q, i) => { const n = normal(p, i), k = shake(i * step, seedOf(seed), size); return [q[0] + n[0] * k, q[1] + n[1] * k]; }); };

const oval = (x, y, rx, ry = rx, from = 0, to = 2 * Math.PI) => Array.from({ length: 41 }, (_, i) => { const a = from + (to - from) * i / 40; return [x + rx * Math.cos(a), y + ry * Math.sin(a)]; });
// The outline of some circles together, seen from (x, y), with a flat bottom.
const puffs = (x, y, circles, bottom) => Array.from({ length: 121 }, (_, i) => {
  const a = Math.PI * i / 60, c = Math.cos(a), s = Math.sin(a); let far = 0;
  for (const [cx, cy, r] of circles) { const px = cx - x, py = cy - y, b = px * c + py * s, q = b * b - px * px - py * py + r * r; if (q >= 0) far = Math.max(far, b + Math.sqrt(q)); }
  if (s > 0) far = Math.min(far, (bottom - y) / s);
  return [x + c * far, y + s * far];
});
const smooth = p => p.slice(0, -1).flatMap((b, i) => {
  const a = p[i - 1] || b, c = p[i + 1], d = p[i + 2] || c;
  return Array.from({ length: 10 }, (_, k) => { const t = k / 10; return [0, 1].map(j => .5 * (2 * b[j] + (c[j] - a[j]) * t + (2 * a[j] - 5 * b[j] + 4 * c[j] - d[j]) * t * t + (3 * b[j] - a[j] - 3 * c[j] + d[j]) * t * t * t)); });
}).concat([p[p.length - 1]]);

// Slanted crayon strokes inside a shape.
function crayon(p) {
  const r = p.map(([x, y]) => [x + y * .6, y - x * .6]), low = Math.min(...r.map(q => q[1])), high = Math.max(...r.map(q => q[1]));
  let out = '';
  for (let y = low + 5; y < high; y += 11) {
    const xs = [];
    r.forEach((a, i) => { const b = r[(i + 1) % r.length]; if ((a[1] <= y) !== (b[1] <= y)) xs.push(a[0] + (b[0] - a[0]) * (y - a[1]) / (b[1] - a[1])); });
    xs.sort((a, b) => a - b);
    for (let i = 0; i + 1 < xs.length; i += 2) if (xs[i + 1] - xs[i] > 14) { const back = x => [(x - .6 * y) / 1.36, (y + .6 * x) / 1.36]; out += dPath([back(xs[i] + 5), back(xs[i + 1] - 5)]); }
  }
  return out;
}

/** A pencil that has drawn a share of its lines, from 0 to 1. Colour comes in once the outline is halfway. */
function pencil(name, share, to = p => p, fine = w => v(w)) {
  let n = 0;
  const part = share < 1 ? ` pathLength="1" stroke-dasharray="${Math.round(share * 1000) / 1000} 2"` : '', tint = Math.round(Math.max(0, Math.min(1, share * 2 - 1)) * 100) / 100;
  const stroke = (d, w, on) => `<path d="${d}" fill="none" stroke="${v(on ? `on-${on}` : 'outline')}" stroke-width="${fine(w)}" stroke-linecap="round" stroke-linejoin="round"${part}/>`;
  return {
    /** The next line is this one of the part, so it shakes as it always does. */
    next(k) { n = k; },
    line: (pts, w = 'line-main', on) => stroke(dPath(hand(pts.map(to), name + n++)), w, on),
    // The colour never quite meets the outline.
    shape(points, role, on) {
      const pts = points.map(to);
      if (role === 'ink') return `<path d="${dPath(pts, null, true)}" fill="${v(on ? `on-${on}` : 'ink')}" opacity="${tint}"/>`; // an eye, or another small dot
      const all = [...pts, pts[0]], fill = hand(all, name + 'fill' + n, 1.6).map(q => [q[0] + 2.5, q[1] + 2]);
      return `<g opacity="${tint}"><path d="${dPath(fill, null, true)}" fill="${v(role)}"/>${role === 'bg' ? '' : `<path d="${crayon(fill)}" fill="none" stroke="color-mix(in srgb, ${v(role)} 80%, ${v('ink')})" stroke-width="${fine('line-edge')}" stroke-linecap="round"/>`}</g>` + stroke(dPath(hand(all, name + n++)), 'line-main', on);
    }
  };
}

/* ---------- the parts: about 120 by 100, around 0, 0 ---------- */
const CLOUD = [[0, 10, 34], [-36, 8, 20], [-13, -13, 25], [18, -9, 23], [39, 10, 18]];
const DRAW = {
  sun: d => Array.from({ length: 10 }, (_, i) => { const a = i * Math.PI / 5 + .2, r = i % 2 ? 44 : 50; return d.line([[35 * Math.cos(a), 35 * Math.sin(a)], [r * Math.cos(a), r * Math.sin(a)]]); }).join('') + d.shape(oval(0, 0, 26), 'heat'),
  cloud: d => d.shape(puffs(0, 8, CLOUD, 27), 'air') + d.line(oval(-10, -8, 14, 13, 3.4, 4.9), 'line-edge'),
  rain: d => [[-34, 26], [-12, 32], [12, 26], [34, 32]].map(([x, y]) => d.line([[x, y], [x - 6, y + 17]])).join('') + d.shape(puffs(0, -11, CLOUD.map(([x, y, r]) => [x * 1.05, y - 19, r]), 10), 'water'),
  mountain: d => d.shape([[-64, 48], [-20, -46], [6, -4], [24, -26], [64, 48]], 'land') + d.shape([[-20, -46], [-35, -15], [-25, -21], [-17, -9], [-9, -19], [0, -14]], 'air'),
  river: d => d.shape([...smooth([[2, -48], [-16, -30], [14, -8], [-20, 16], [-46, 48]]), ...smooth([[34, 48], [26, 20], [44, -8], [6, -30], [12, -48]])], 'water') + d.line(smooth([[14, -14], [22, -6], [16, 6]]), 'line-edge') + d.line(smooth([[0, 20], [-8, 30], [-12, 40]]), 'line-edge'),
  sea: d => {
    const wave = (y, from, to) => smooth(Array.from({ length: Math.round((to - from) / 12) + 1 }, (_, i) => [from + i * 12, y + (i % 2 ? 6 : -3)]));
    return d.line([[8, 0], [8, -46]]) + d.shape([[12, -44], [36, -12], [12, -10]], 'air') + d.shape([[-20, -4], [42, -4], [30, 16], [-8, 16]], 'land') + d.shape([...wave(6, -72, 72), [72, 48], [-72, 48]], 'water') + d.line(wave(24, -50, -14), 'line-edge') + d.line(wave(32, 14, 50), 'line-edge');
  },
  soil: d => d.shape([[-58, -16], [58, -16], [58, 48], [-58, 48]], 'land') + [-46, -28, -10, 10, 28, 46].map((x, i) => d.line([[x, -17], [x + (i % 2 ? 5 : -4), -34 - i % 3 * 5]])).join('') + d.shape(oval(-26, 10, 9, 6), 'air') + d.shape(oval(22, 28, 12, 8), 'air') + d.shape(oval(32, 2, 7, 5), 'air'),
  tree: d => d.shape([[-8, 48], [-6, 4], [8, 4], [10, 48]], 'land') + d.shape(puffs(0, -16, [[-22, -8, 20], [0, -28, 22], [22, -10, 20], [0, -4, 20]], 12), 'life'),
  child: d => d.line([[-7, 26], [-8, 48], [-15, 48]]) + d.line([[8, 26], [9, 48], [16, 48]]) + d.line([[-10, -4], [-32, -20]]) + d.line([[10, -4], [30, 8]]) + d.shape([[-9, -12], [10, -12], [21, 28], [-20, 28]], 'life') + d.shape(oval(0, -31, 17), 'air') + d.line(oval(0, -31, 8, 7, .5, 2.6), 'line-edge')
};
/** Name, colour role, use. */
export const PARTS = {
  sun: ['Sun', 'heat', 'Warms things. Most stories about weather start here.'],
  cloud: ['Cloud', 'air', 'Tiny drops of water, too light to fall.'],
  rain: ['Rain cloud', 'water', 'A cloud whose drops got too heavy.'],
  mountain: ['Mountain', 'land', 'High ground, with snow on top.'],
  river: ['River', 'water', 'Water on its way down.'],
  sea: ['Sea', 'water', 'Where most of the water is.'],
  soil: ['Soil', 'land', 'The ground, and what is in it.'],
  tree: ['Tree', 'life', 'Any plant that drinks.'],
  child: ['Child', 'life', 'You.']
};
/** Parts that are data. The same pencil draws them. */
let OWN = {};
export const own = parts => { const was = OWN; OWN = parts; return () => { OWN = was; }; };
export const ownPart = kind => Object.hasOwn(OWN, kind) ? OWN[kind] : undefined;
const trace = (d, { strokes }, s = 1) => strokes.map(q => { const { closed, fill, thin, on, n } = q, points = close(q, s); d.next(n); return fill ? d.shape(points, fill, on) : d.line(closed ? [...points, points[0]] : points, thin ? 'line-edge' : 'line-main', on); }).join('');
/** One part, centred on x, y. share is how much of it has been drawn. */
export const sketch = (kind, x, y, scale = 1, share = 1) => `<g transform="translate(${f1(x)} ${f1(y)}) scale(${Math.round(scale * 1000) / 1000})">${ownPart(kind) ? trace(pencil(kind, share), ownPart(kind)) : DRAW[kind](pencil(kind, share))}</g>`;
/** A part on a board, s times as large. The drawing grows and the pencil doesn't, so its lines are like the ones around it. In a very small one they would hide the drawing, so there they are a small share of it. */
export const placed = (kind, [x, y], s, art = ownPart(kind)) => { const d = pencil(kind, 1, p => [x + p[0] * s, y + p[1] * s], w => s < .6 ? Math.max(.25, Math.round((w === 'line-edge' ? 2.6 : 4) * s * 100) / 100) : v(w)); return art ? trace(d, art, s) : DRAW[kind](d); };

/* ---------- arrows: the type is in the line and in the head ---------- */
export function arrow(kind, pts) {
  const whole = even(pts, 2), cut = Math.min(whole.length - 2, Math.round(17 / (whole.L / (whole.length - 1)))), tip = whole[whole.length - 1], neck = whole[whole.length - 1 - cut];
  const u = [(tip[0] - neck[0]) / (dist(tip, neck) || 1), (tip[1] - neck[1]) / (dist(tip, neck) || 1)], at = (b, s) => [tip[0] - u[0] * b - u[1] * s, tip[1] - u[1] * b + u[0] * s];
  const ln = (p, w, c = 'ink', more = '') => `<path d="${dPath(p)}" fill="none" stroke="${v(c)}" stroke-width="${w}" stroke-linecap="round" stroke-linejoin="round"${more}/>`;
  const head = (p, fill) => `<path d="${dPath(p, null, true)}" fill="${v(fill)}" stroke="${v('ink')}" stroke-width="${v('line-main')}" stroke-linejoin="round"/>`;
  const p = hand(whole.slice(0, whole.length - cut), kind, .9), main = v('line-main');
  if (kind === 'warms') return ln(p.map((q, i) => { const n = normal(p, i), k = 6 * Math.sin(i * 3 / 5) * Math.min(1, i / 4, (p.length - 1 - i) / 4); return [q[0] + n[0] * k, q[1] + n[1] * k]; }), main) + ln([at(15, 12), at(0, 0), at(15, -12)], main);
  if (kind === 'rises') return p.filter((_, i) => i % 5 === 1).map((q, i) => `<circle cx="${f1(q[0])}" cy="${f1(q[1])}" r="${[3, 4.5, 3.5][i % 3]}" fill="${v('bg')}" stroke="${v('ink')}" stroke-width="${v('line-edge')}"/>`).join('') + ln([at(12, 11), at(0, 0), at(12, -11)], main) + ln([at(22, 11), at(10, 0), at(22, -11)], main);
  if (kind === 'falls') return ln(p, main, 'ink', ' stroke-dasharray="11 10"') + head([at(0, 0), at(19, 11), at(19, -11)], 'ink');
  return ln(p, 11) + ln(p, 5.5, 'raised') + head([at(0, 0), at(21, 14), at(21, -14)], 'raised');
}
