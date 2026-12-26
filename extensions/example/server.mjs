// The service of the example. It needs Node and nothing else: node server.mjs [port]
import { createServer } from 'node:http';

const escaped = s => String(s).replace(/[&<>"]/g, c => `&#${c.charCodeAt()};`), secret = process.env.HOUSE_RULES_SECRET;

const answers = {
  // Before saving, content can change, or be refused. After a check, problems can be added.
  '/hook': ({ when, on, content, options }) => {
    if (when === 'before' && on === 'save') {
      if (/lorem ipsum/i.test(JSON.stringify(content))) return { refuse: 'Lorem ipsum is not for keeping. Write the real words first' };
      return content.alt ? { content: { ...content, alt: content.alt.trim() } } : {};
    }
    const most = options.most ?? 7, parts = (content.nodes ?? []).length;
    return parts > most ? { problems: [{ code: 'too-many', path: '/nodes', message: `${parts} parts are a lot for one scene. Here it is ${most} at most` }] } : {};
  },
  // What is wrong with a document of our own kind. Nabu has checked its format already, with kinds/glossary.json.
  '/check': ({ content, documents }) => ({
    problems: content.words.flatMap((w, i) => [
      ...(w.means?.toLowerCase().includes(w.word?.toLowerCase()) ? [{ code: 'circle', path: `/words/${i}/means`, message: `explains ${w.word} with the word itself` }] : []),
      ...(w.scene && !documents[w.scene] ? [{ code: 'missing', path: `/words/${i}/scene`, message: `there is no scene called ${w.scene}` }] : []),
    ]),
  }),
  '/export': ({ export: name, documents, material }) => {
    const [d] = documents, text = s => Buffer.from(s).toString('base64');
    if (name === 'captions') return { files: [{ path: `${d.id}.txt`, data: text(d.content.steps.map((s, i) => `${i + 1}. ${[s.say].flat().join(' ')}`).join('\n') + '\n') }] };
    const about = JSON.parse(Buffer.from(material.find(f => f.path === 'material.json').data, 'base64')), picture = id => about.scenes[id] ? `<img src="${escaped(about.scenes[id].picture.light)}" alt="${escaped(about.scenes[id].alt)}" width="480">` : '';
    const page = `<!doctype html><meta charset="utf-8"><title>${escaped(d.content.title)}</title><h1>${escaped(d.content.title)}</h1><dl>${d.content.words.map(w => `<dt>${escaped(w.word)}</dt><dd>${escaped(w.means)}${picture(w.scene)}</dd>`).join('')}</dl>`;
    return { files: [{ path: 'index.html', data: text(page) }, ...material.filter(f => f.path.startsWith('pictures/'))] };
  },
};

const server = createServer(async (q, r) => {
  const send = (status, body) => { r.writeHead(status, { 'content-type': 'application/json' }); r.end(JSON.stringify(body)); };
  if (secret && q.headers.authorization !== `Bearer ${secret}`) return send(401, { error: 'the secret is missing or wrong' });
  if (q.method !== 'POST' || !Object.hasOwn(answers, q.url)) return send(404, { error: 'no such request' });
  const parts = []; for await (const p of q) parts.push(p);
  try { send(200, answers[q.url](JSON.parse(Buffer.concat(parts)))); } catch (e) { send(500, { error: e.message }); }
});
server.listen(process.argv[2] ?? 4400, '127.0.0.1', () => console.log(`house-rules answers at http://127.0.0.1:${server.address().port}`));
