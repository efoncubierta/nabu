// Brings the fonts of a pack into its folder, so that nothing drawn with it needs the web. Run it when the fonts in pack.json change.
import { mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { join, resolve } from 'node:path';

const folder = resolve(process.argv[2] ?? '.'), { fonts } = JSON.parse(readFileSync(join(folder, 'pack.json'), 'utf8')), to = join(folder, 'fonts');
const get = async (url: string) => { const r = await fetch(url, { headers: { 'User-Agent': 'Mozilla/5.0 AppleWebKit/537.36 (KHTML, like Gecko) Chrome/140.0.0.0 Safari/537.36' } }); if (!r.ok) throw new Error(`${r.status} from ${url}`); return r; };
let css = await (await get(fonts.sheet)).text(), licences = '';
rmSync(to, { recursive: true, force: true }); mkdirSync(to, { recursive: true });
const names = new Set<string>(), taken = new Map<string, string>();
for (const [block, set = 'all'] of [...css.matchAll(/(?:\/\* ([\w-]+) \*\/\s*)?@font-face \{[^}]*\}/g)].map(m => [m[0], m[1]] as [string, string?])) {
  const family = block.match(/font-family: '([^']+)'/)![1], weight = block.match(/font-weight: ([\d ]+)/)![1].trim().replace(' ', '-'), url = block.match(/url\((https:[^)]+)\)/)![1]; names.add(family);
  if (!taken.has(url)) { const name = `${family.toLowerCase().replaceAll(' ', '-')}-${weight}-${set}.woff2`; writeFileSync(join(to, name), new Uint8Array(await (await get(url)).arrayBuffer())); taken.set(url, name); }
}
for (const [url, name] of taken) css = css.replaceAll(url, name);
for (const name of names) licences += `${name}\n\n${await (await get(`https://raw.githubusercontent.com/google/fonts/main/ofl/${name.toLowerCase().replaceAll(' ', '')}/OFL.txt`)).text()}\n\n`;
writeFileSync(join(to, 'fonts.css'), css); writeFileSync(join(to, 'OFL.txt'), licences);
console.log(`${[...names].join(', ')}: ${taken.size} files in ${to}`);
