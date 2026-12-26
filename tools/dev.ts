import { createServer } from 'node:http';
import { extname } from 'node:path';
import { loadProjects } from './project.ts';
import { site } from './site.ts';

// One catalogue for each project, at /<project>/. --watch restarts the server after an edit.
const port = Number(process.env.PORT ?? 4321), projects = await loadProjects();
const types: Record<string, string> = { '.html': 'text/html', '.css': 'text/css', '.js': 'text/javascript' };
const files: Record<string, string> = {};
for (const p of projects) for (const [name, text] of Object.entries(site(p))) files[`/${p.name}/${name}`] = text;
files['/index.html'] = `<!doctype html><html lang="en"><meta charset="utf-8"><meta name="viewport" content="width=device-width"><title>Nabu</title><style>body{font:20px/1.6 system-ui;margin:48px}a{color:inherit}</style><h1>Nabu</h1><ul>${projects.map(p => `<li><a href="/${p.name}/">${p.title}</a>, drawn with ${p.pack.title}</li>`).join('')}</ul></html>`;

createServer((request, response) => {
  const path = new URL(request.url ?? '/', 'http://localhost').pathname.replace(/\/$/, '/index.html');
  if (projects.some(p => path === `/${p.name}`)) return response.writeHead(302, { Location: `${path}/` }).end();
  if (!Object.hasOwn(files, path)) return response.writeHead(404).end('Not found');
  response.writeHead(200, { 'Content-Type': `${types[extname(path)]}; charset=utf-8`, 'Cache-Control': 'no-store' }).end(files[path]);
}).listen(port, '127.0.0.1', () => projects.forEach(p => console.log(`${p.title}: http://localhost:${port}/${p.name}/`)));
