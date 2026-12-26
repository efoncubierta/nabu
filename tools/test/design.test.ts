// The design system is what people and agents learn from. What it shows and says has to be what Nabu has.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { files, kit } from '../../design/build.ts';

const all = files(), has = (f: string) => { assert(all[f], `there is no ${f}`); return all[f]; };

test('every part and every colour of the kit is in it', () => {
  const pages = Object.entries(all).filter(([f]) => /Parts\w+\/(preview\.html|README\.md)$/.test(f)).map(([, s]) => s).join('');
  for (const [id, p] of Object.entries(kit.parts!)) { assert(pages.includes(`<code>${id}</code>`), `${id} is not drawn`); assert(pages.includes(p.use), `${id} is not explained`); }
  for (const role of Object.keys(kit.colours!)) assert(has('components/ColourRoles/preview.html').includes(`var(--${role}-text)`), role);
});
test('every page has words and a picture, and every colour it uses exists', () => {
  const known = new Set(Object.values(JSON.parse(has('tokens.json'))).flatMap((f: any) => f.tokens ?? []).map((t: any) => t.name)); known.add('font-body');
  for (const f of Object.keys(all).filter(f => f.startsWith('components/') && f.endsWith('.md'))) has(f.replace('README.md', 'preview.html'));
  for (const [f, s] of Object.entries(all)) if (/\.(html|css)$/.test(f)) { for (const [, name] of s.matchAll(/var\(--([\w-]+)/g)) assert(known.has(name), `${f} uses ${name}`); assert(s.length < 256 * 1024, `${f} is too big`); if (f.endsWith('.html') && !f.includes('Cover')) has(f.replace('preview.html', 'README.md')); }
});
