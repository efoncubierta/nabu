// One page for each language, with every sentence that Nabu says and where it shows, for a native speaker to read: node tools/languages.ts. They go to dist/languages.
import { mkdirSync, readFileSync, readdirSync, writeFileSync } from 'node:fs';
import { stripTypeScriptTypes } from 'node:module';
import { join } from 'node:path';
import { WORDS } from '../packages/engine/src/player.ts';
import { SLIDE_WORDS } from '../packages/engine/src/slide-words.ts';
import { LANGS, type Lang, type Translation, wordsIn } from '../packages/engine/src/words.ts';
import { kit as clean } from '../packs/clean/src/kit.js';
import { kit as sketchbook } from '../packs/sketchbook/src/kit.js';
import { root } from './lib.ts';

export interface Said { id: string; en: string; is: string; where: string }
export interface Part { title: string; about: string; rows: Said[] }

/** Where each sentence of the player and the slides shows. */
const WHERE: Record<keyof typeof WORDS | keyof typeof SLIDE_WORDS, string> = {
  play: 'Button below a drawing. It starts the animation', pause: 'The same button while it moves', next: 'Button below a drawing, to go to the next step', position: 'Read aloud by a screen reader: the bar that shows how far the animation is',
  step: 'Read aloud: which step it is. {n} and {all} are numbers', steps: 'Read aloud: the name of the row of buttons, one for each step', hint: 'Below a drawing, while nothing in it was chosen', halt: 'Button that stops what goes on by itself', move: 'The same button once it stopped',
  back: 'Button of the slides: the one before', forward: 'Button of the slides: the next one', slide: 'Read aloud, and above the slides: Slide 3', full: 'Button of the slides', notes: 'In the window of the speaker, above what to say', none: 'There, on a slide without notes',
  coming: 'There, above the slide that comes afterwards', last: 'There, after the last slide', clock: 'There, beside the minutes since the talk began', reset: 'There, a button that puts the clock at zero', speaker: 'Button that opens the window of the speaker', theme: 'Button that changes between a light and a dark page',
};
const LANGUAGE: Record<string, string> = { es: 'Spanish', fr: 'French', it: 'Italian', de: 'German', pt: 'Portuguese (as in Portugal)' };

/** The objects of a file of a figure that say its sentences, by language. They are not for anybody else, so they are read and not imported. */
function sentences(file: string, lang: string): Record<string, string>[] {
  const source = stripTypeScriptTypes(readFileSync(file, 'utf8'));
  return ['en', lang].map(l => {
    const out: Record<string, string> = {}, flat = (x: unknown, at: string): void => { if (typeof x === 'string') out[at] = x; else if (x && typeof x === 'object') for (const [k, y] of Object.entries(x)) flat(y, at ? `${at}.${k}` : k); };
    for (const [n, m] of [...source.matchAll(new RegExp(`^  ${l}: \\{`, 'gm'))].entries()) {
      // Up to the brace that closes it, wherever there may be one in a text.
      const from = m.index + m[0].length - 1; let to = source.indexOf('}', from) + 1, made: unknown;
      for (; to; to = source.indexOf('}', to) + 1) try { made = new Function(`return (${source.slice(from, to)})`)(); break; } catch { /* not yet all of it */ }
      flat(made, n ? String(n) : '');
    }
    return out;
  });
}

export function parts(lang: Lang): Part[] {
  const read = (f: string) => JSON.parse(readFileSync(join(root, f), 'utf8')), mine = wordsIn(lang) as Record<string, string>, english = { ...WORDS, ...SLIDE_WORDS } as Record<string, string>;
  const out: Part[] = [{ title: 'On the screen', about: 'Everybody who opens a drawing or some slides sees or hears these. If you only have ten minutes, read these.', rows: Object.entries(WHERE).map(([id, where]) => ({ id, en: english[id]!, is: mine[id]!, where })) }];
  const names = (title: string, id: string, en: { title?: string; about?: string; parts: Record<string, { name: string; use?: string }>; colours?: Record<string, string> }, t: Translation) => out.push({ title, about: 'The names of drawings. The name is below the drawing, and the sentence shows once somebody chooses it.', rows: [
    ...(['title', 'about'] as const).flatMap(k => en[k] && t[k] ? [{ id: `${id}.${k}`, en: en[k]!, is: t[k]!, where: k === 'title' ? 'The name of the set' : 'What it is for' }] : []),
    ...Object.entries(en.parts).flatMap(([p, { name, use }]) => t.parts?.[p] ? [{ id: `${id}.${p}`, en: name, is: t.parts[p].name, where: 'Below the drawing' }, ...(use && t.parts[p].use ? [{ id: `${id}.${p}.use`, en: use, is: t.parts[p].use!, where: 'Once it is chosen' }] : [])] : []),
    ...Object.entries(en.colours ?? {}).flatMap(([c, use]) => t.colours?.[c] ? [{ id: `${id}.colour.${c}`, en: use, is: t.colours[c]!, where: 'What a colour means' }] : []),
  ] });
  for (const [id, { style }] of Object.entries({ clean, sketchbook }) as [string, { style: any }][]) {
    const t = read(`packs/${id}/words.json`)[lang] as Translation; names(`The style ${id}`, id, { parts: Object.fromEntries(Object.entries(style.parts as Record<string, string[]>).map(([p, [name, , use]]) => [p, { name: name!, use }])) }, t);
    out.at(-1)!.rows.push(...Object.entries(style.arrows as Record<string, { name: string }>).flatMap(([a, { name }]) => t.arrows?.[a] ? [{ id: `${id}.arrow.${a}`, en: name, is: t.arrows[a], where: 'What an arrow means, in the list below a drawing' }] : []));
  }
  for (const f of readdirSync(join(root, 'kits')).sort()) { const k = read(`kits/${f}`); names(k.title, k.id, { ...k, colours: Object.fromEntries(Object.entries(k.colours ?? {}).map(([id, c]) => [id, (c as { use: string }).use])) }, k.words?.[lang] ?? {}); }
  for (const set of readdirSync(join(root, 'figures')).sort()) for (const f of readdirSync(join(root, 'figures', set, 'src')).sort()) {
    const [en, is] = sentences(join(root, 'figures', set, 'src', f), lang) as [Record<string, string>, Record<string, string>], rows = Object.entries(en).flatMap(([id, x]) => is[id] ? [{ id: `${f.slice(0, -3)}.${id}`, en: x, is: is[id], where: '' }] : []);
    if (rows.length) out.push({ title: `Figure: ${f.slice(0, -3)}`, about: 'What a drawing says about itself, mostly aloud, for whoever can’t see it. {n} and {k} are numbers.', rows });
  }
  return out;
}

const esc = (s: string) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/"/g, '&quot;');
export function page(lang: Lang): string {
  const all = parts(lang), table = ({ rows }: Part) => `<table><tr><th>English<th>${LANGUAGE[lang]}<th>Where it shows</tr>${rows.map(r => `<tr><td lang="en">${esc(r.en)}<td><textarea lang="${lang}" rows="1" data-id="${esc(r.id)}" aria-label="${esc(r.en)}">${esc(r.is)}</textarea><td>${esc(r.where)}</tr>`).join('')}</table>`;
  return `<!doctype html><html lang="en"><meta charset="utf-8"><meta name="viewport" content="width=device-width"><title>${LANGUAGE[lang]}: what Nabu says</title>
<style>:root{color-scheme:light dark}body{font:17px/1.5 system-ui;margin:0 auto;max-width:1000px;padding:32px 16px 120px}h1{line-height:1.15}table{width:100%;border-collapse:collapse;margin:12px 0 32px}th{text-align:left}td,th{padding:8px 12px 8px 0;border-top:1px solid #8884;vertical-align:top;width:33%}td:last-child{opacity:.7;font-size:15px}textarea{font:inherit;width:100%;box-sizing:border-box;field-sizing:content;resize:vertical;padding:4px 8px;border:1px solid #8886;border-radius:6px;background:none;color:inherit}textarea.new{border:2px solid #d80;background:#d802}summary{font-size:21px;font-weight:600;padding:10px 0;cursor:pointer}footer{position:fixed;inset:auto 0 0;padding:12px 16px;background:Canvas;border-top:1px solid #8884;text-align:center}button{font:inherit;font-weight:600;padding:10px 18px}@media(max-width:640px){tr{display:block;border-top:1px solid #8884;padding:8px 0}td{display:block;width:auto;border:0;padding:3px 0}th{display:none}}</style>
<h1>${LANGUAGE[lang]}: does it sound right?</h1>
<p>Nabu makes drawings, slides and videos that explain ideas. A model wrote these sentences, and nobody who grew up with the language has read them. <strong>Change whatever you would not say</strong>, in its box. Short is better. Keep what is in braces, such as {n}. Then press the button at the foot, and send what it copied to whoever gave you this page. Nothing is sent by itself.</p>
<h2>${all[0]!.title}</h2><p>${all[0]!.about}</p>${table(all[0]!)}
<h2>If you have more time</h2>${all.slice(1).map(p => `<details><summary>${esc(p.title)} (${p.rows.length})</summary><p>${esc(p.about)}</p>${table(p)}</details>`).join('')}
<footer><button type="button">Copy my changes</button> <span role="status"></span></footer>
<script>const all=[...document.querySelectorAll('textarea')],said=document.querySelector('[role=status]'),mine=()=>all.filter(t=>t.value!==t.defaultValue);addEventListener('input',e=>{e.target.classList.toggle('new',e.target.value!==e.target.defaultValue);said.textContent=mine().length+' changed'});document.querySelector('button').onclick=async()=>{const text='${lang}\\n'+(mine().map(t=>t.dataset.id+'\\n  was: '+t.defaultValue+'\\n  now: '+t.value).join('\\n')||'All of it is right.');try{await navigator.clipboard.writeText(text);said.textContent='Copied: '+mine().length+' changes'}catch{prompt('Copy this',text)}}</script></html>
`;
}

if (import.meta.main) {
  const to = join(root, 'dist/languages'); mkdirSync(to, { recursive: true });
  for (const l of LANGS) if (l !== 'en') { writeFileSync(join(to, `${l}.html`), page(l)); const all = parts(l); console.log(`${join(to, `${l}.html`)}  ${all[0]!.rows.length} on the screen, ${all.slice(1).reduce((n, p) => n + p.rows.length, 0)} more`); }
}
