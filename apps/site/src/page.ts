import type { Piece, Project } from '../../../tools/project.ts';

const esc = (s: string) => s.replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]!);
const code = (s: string) => esc(s).replace(/`([^`]+)`/g, '<code>$1</code>');
const id = (s: string) => s.toLowerCase().replace(/[^a-z0-9]+/g, '-');

const head = (p: Project) => `<link rel="stylesheet" href="${esc(p.pack.fonts.sheet)}">\n<link rel="stylesheet" href="tokens.css"><link rel="stylesheet" href="kit.css">`;

/** One scene filling the window, for the exporter. */
export const stage = (p: Project): string => `<!doctype html>
<html lang="${p.lang}" data-kit="${p.pack.namespace}">
<head>
<meta charset="utf-8"><title>Stage</title>
${head(p)}
<style>html, body { margin: 0; overflow: hidden; } #stage { background: var(--bg); } #stage svg { display: block; width: 100%; height: auto; }</style>
</head>
<body><div id="stage"></div><script>window.fonts = ${JSON.stringify(p.pack.fonts)};</script><script src="kit.js"></script><script src="stage.js"></script></body>
</html>
`;

/** One deck in one file: styles and scripts are inside. Only the fonts come from the web. */
export const talk = (p: Project, deck: { id: string; title: string }, own: { css: string; kit: string; run: string }): string => `<!doctype html>
<html lang="${p.lang}" data-kit="${p.pack.namespace}" data-deck="${esc(deck.id)}">
<head>
<meta charset="utf-8"><meta name="viewport" content="width=device-width"><meta name="robots" content="noindex">
<title>${esc(deck.title)}</title>
<link rel="icon" href="data:,">
<link rel="stylesheet" href="${esc(p.pack.fonts.sheet)}">
<style>${own.css}</style>
</head>
<body><main></main><div id="sheets"></div><script>${own.kit}</script><script>${own.run}</script></body>
</html>
`;

/** The catalogue: every token and every piece of the kit, drawn live. */
export function page(p: Project, pieces: Piece[]): string {
  const { colours, constants, families } = p.pack.tokens, name = p.title === p.pack.title ? p.title : `${p.title}, drawn with ${p.pack.title}`;
  const family = (name: string) => constants.filter(t => t.name.startsWith(name));
  const talks = Object.values(p.decks);
  const groups = [...new Set(pieces.map(p => p.group))];
  const nav = [['Tokens', ['Colour', 'Type', 'Spacing and lines', 'Motion']], ...groups.map(g => [g, pieces.filter(p => p.group === g).map(p => p.name)]), ...(talks.length ? [['Decks', talks.map(d => d.title)]] : [])] as [string, string[]][];

  const colour = `<div class="colours">${colours.map(c => `<button type="button" data-copy="var(--${c.name})"><i style="background:var(--${c.name})"></i><b>${c.name}</b><span class="hex" data-light="${c.value.light}" data-dark="${c.value.dark}"></span><span>${esc(c.usage ?? '')}</span></button>`).join('')}</div>`;
  const type = `<dl class="type">${Object.entries(families).map(([k, v]) => `<div><dt><code>--font-${k}</code> ${esc(v.split(',')[0].replaceAll('"', ''))}</dt><dd class="${k}">${esc(p.pack.samples[k] ?? p.title)}</dd></div>`).join('')}</dl>`;
  const sizes = `<ul class="sizes">${[...family('space'), ...family('line-')].map(t => `<li><code>${t.name}</code><span>${t.value}</span><i style="${t.name.startsWith('line') ? 'width:160px;height' : 'height:16px;width'}:var(--${t.name})"></i></li>`).join('')}</ul>`;
  const motion = `<ul class="motion">${family('motion').filter(t => t.value.endsWith('ms')).map(t => `<li><code>${t.name}</code><span>${t.value}</span><div class="lane"><i style="transition-duration:var(--${t.name})"></i></div><p>${esc(t.usage ?? '')}</p></li>`).join('')}</ul><button type="button" class="run">Move them</button><p class="hint">All of them use <code>motion-ease</code>: ${constants.find(t => t.name === 'motion-ease')!.value}</p>`;

  const space = p.pack.namespace;
  const piece = (p: Piece) => `<article id="${id(p.name)}"><header><h3>${p.name}</h3><p>${code(p.about)}</p><button type="button" data-copy="${space}.${p.name}(el)">Copy the call</button></header><div data-piece="${p.name}"></div></article>`;
  const token = (title: string, body: string) => `<article id="${id(title)}"><header><h3>${esc(title)}</h3></header>${body}</article>`;

  return `<!doctype html>
<html lang="${p.lang}" data-theme="light" data-kit="${space}">
<head>
<meta charset="utf-8"><meta name="viewport" content="width=device-width"><meta name="robots" content="noindex">
<title>${esc(name)}</title>
<link rel="icon" href="data:,">
${head(p)}<link rel="stylesheet" href="site.css">
</head>
<body>
<a class="skip" href="#main">Skip to the parts</a>
<aside>
<h1>${esc(p.title)} <span>parts catalogue</span></h1>
<button type="button" class="theme" aria-pressed="false">Dark theme</button>
<nav aria-label="Parts">${nav.map(([g, items]) => `<h2>${g}</h2><ul>${items.map(n => `<li><a href="#${id(n)}">${n}</a></li>`).join('')}</ul>`).join('')}</nav>
</aside>
<main id="main">
<section><h2>Tokens</h2>${token('Colour', colour)}${token('Type', type)}${token('Spacing and lines', sizes)}${token('Motion', motion)}</section>
${groups.map(g => `<section><h2>${g}</h2>${pieces.filter(p => p.group === g).map(piece).join('')}</section>`).join('\n')}
${talks.length ? `<section><h2>Decks</h2>${talks.map(d => token(d.title, `<p class="open"><a href="slides/${esc(d.id)}.html">Open the slides</a> ${d.slides.length} slides, in one file you can send.</p>`)).join('')}</section>` : ''}
</main>
<p class="said" role="status"></p>
<script src="kit.js"></script><script src="site.js"></script>
</body>
</html>
`;
}
