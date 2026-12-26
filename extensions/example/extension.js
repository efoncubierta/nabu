// The code of the example. Nabu runs it in a closed page: no network and no files. It can import its own files, and what a program may use of Nabu.
import { esc } from 'nabu';
import css from './word-list.css';

/** What is wrong with a document: one of our own kind, whose format Nabu has checked already, or one of the kinds in "checks". */
export function check({ kind, content, documents, options }) {
  if (kind === 'glossary') return content.words.flatMap((w, i) => [
    ...(w.means.toLowerCase().includes(w.word.toLowerCase()) ? [{ code: 'circle', path: `/words/${i}/means`, message: `explains ${w.word} with the word itself` }] : []),
    ...(w.scene && !documents[w.scene] ? [{ code: 'missing', path: `/words/${i}/scene`, message: `there is no scene called ${w.scene}` }] : []),
  ]);
  const most = options.most ?? 7, parts = (content.nodes ?? []).length;
  return parts > most ? [{ code: 'too-many', path: '/nodes', message: `${parts} parts are a lot for one scene. Here it is ${most} at most` }] : [];
}

/** The files of an export. The first document is the one that was asked for. */
export function make({ export: name, documents: [d], material }) {
  if (name === 'captions') return [{ path: `${d.id}.txt`, data: d.content.steps.map((s, i) => `${i + 1}. ${[s.say].flat().join(' ')}\n`).join('') }];
  const { scenes } = JSON.parse(new TextDecoder().decode(material.find(f => f.path === 'material.json').data)), title = esc(d.content.title);
  const picture = id => scenes[id] ? `<img src="${esc(scenes[id].picture.light)}" alt="${esc(scenes[id].alt)}">` : '';
  const page = `<!doctype html><meta charset="utf-8"><title>${title}</title><style>${css}</style><h1>${title}</h1><dl>${d.content.words.map(w => `<dt>${esc(w.word)}</dt><dd>${esc(w.means)}${picture(w.scene)}</dd>`).join('')}</dl>`;
  return [{ path: 'index.html', data: page }, ...material.filter(f => f.path.startsWith('pictures/'))];
}
