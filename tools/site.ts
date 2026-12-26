import { page, stage, talk } from '../apps/site/src/page.ts';
import { bundle, catalogue } from './bundle.ts';
import { read } from './lib.ts';
import type { Project } from './project.ts';

/** A deck as one file that can be sent to someone. It holds that deck and the scenes it uses, and nothing else of the project. */
const file = (p: Project, id: string): string => {
  const deck = p.decks[id], used = new Set(deck.slides.flatMap(s => 'scene' in s ? [s.scene] : []));
  const small = { ...p, decks: { [id]: deck }, scenes: Object.fromEntries(Object.entries(p.scenes).filter(([k]) => used.has(k))) };
  return talk(small, deck, { css: p.pack.tokens.css() + p.pack.css + read('apps/site/src/talk.css'), kit: bundle(small), run: read('apps/site/src/talk.js') });
};

/** Every file of a project's catalogue site, by name. */
export const site = (p: Project): Record<string, string> => ({
  'index.html': page(p, catalogue(p)),
  'tokens.css': p.pack.tokens.css(),
  'kit.css': p.pack.css,
  'kit.js': bundle(p),
  'site.css': read('apps/site/src/site.css'),
  'site.js': read('apps/site/src/site.js'),
  'stage.html': stage(p),
  'stage.js': read('apps/site/src/stage.js'),
  ...Object.fromEntries(Object.keys(p.decks).map(id => [`slides/${id}.html`, file(p, id)])),
});
