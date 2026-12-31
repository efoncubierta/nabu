// What every pack and every project must hold to, whatever it looks like.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { decks as decksOf } from '../../packages/engine/src/deck.ts';
import { TOKENS } from '../../packages/engine/src/style.ts';
import { contrast } from '../../packages/engine/src/tokens.ts';
import { catalogue } from '../bundle.ts';
import { open } from '../open.ts';
import { loadProjects } from '../project.ts';
import { site } from '../site.ts';

for (const project of await loadProjects([])) {
  const { pack, scenes, decks } = project, { colours, constants, families, roles, themes, colour, css } = pack.tokens, { script, kit } = open(project);
  const names = [...colours, ...constants].map(t => t.name).concat(Object.keys(families).map(f => `font-${f}`)), check = (what: string, fn: () => void) => test(`${project.title}: ${what}`, fn);
  const sample = (kind: string) => kit.style.arrow(kind, [[0, 0], [200, 0]]);

  for (const theme of themes) {
    check(`text passes WCAG AA in the ${theme} theme`, () => {
      const pairs: [string, string][] = [];
      for (const ground of ['bg', 'raised']) for (const text of ['ink', 'muted', ...roles.map(r => `${r}-text`)]) pairs.push([text, ground]);
      for (const c of colours) if (c.name.startsWith('on-')) pairs.push([c.name, c.name.slice(3)]);
      for (const [text, ground] of pairs) { const ratio = contrast(colour(text, theme), colour(ground, theme)); assert.ok(ratio >= 4.5, `${text} on ${ground} is ${ratio.toFixed(2)}:1`); }
    });
    check(`every fill is separated from the page in the ${theme} theme`, () => {
      // Pale fills rely on the outline, so one of the two must reach 3:1.
      for (const c of colours.filter(c => c.name.startsWith('on-'))) {
        const fill = c.name.slice(3), best = Math.max(...[fill, 'outline'].map(n => contrast(colour(n, theme), colour('bg', theme))));
        assert.ok(best >= 3, `${fill} is ${best.toFixed(2)}:1`);
      }
    });
  }

  check('the tokens are complete, unique, explained, and all in the CSS', () => {
    assert.deepEqual(TOKENS.filter(t => !names.includes(t)), []);
    assert.equal(new Set(names).size, names.length);
    for (const t of [...colours, ...constants]) assert.ok(t.usage, `${t.name} has no usage note`);
    for (const c of colours) for (const theme of themes) { assert.match(c.value[theme], /^#[0-9a-f]{6}$/, `${c.name} in ${theme}`); assert.ok(css().includes(`--${c.name}: ${c.value[theme]};`)); }
  });

  check('motion in the kit matches the motion tokens', () => {
    for (const [name, seconds] of Object.entries(kit.style.motion)) assert.equal(constants.find(t => t.name === `motion-${name}`)?.value, `${Math.round((seconds as number) * 1000)}ms`, name);
  });

  check('every part draws in every view, whole or halfway, and has a size and a role', () => {
    for (const [name, view] of Object.entries<any>(kit.style.views)) {
      const seen = new Set<string>(), kinds = Object.keys(kit.style.parts);
      for (const kind of kinds) {
        for (const rise of [.02, .5, 1]) assert.doesNotMatch(view.part({ x: 0, y: 0, s: 1 }, [100, 100], kind, { here: rise, rise, face: 0 }), /NaN|undefined|Infinity/, `${kind} in ${name}`);
        seen.add(view.part({ x: 0, y: 0, s: 1 }, [100, 100], kind, { here: 1, rise: 1, face: 0 }));
        for (const face of [0, 1]) assert.ok(view.foot(kind, face).slice(0, 3).every(Number.isFinite), `${kind} has no size in ${name}`);
        assert.ok(roles.includes(kit.style.parts[kind][1]), `${kind} has an unknown role`);
      }
      assert.equal(seen.size, kinds.length, `two parts look the same in ${name}`);
    }
  });

  check('the arrow types differ without colour', () => {
    const kinds = Object.keys(kit.style.arrows);
    assert.equal(new Set(kinds.map(k => sample(k).replace(/var\(--[\w-]+\)/g, ''))).size, kinds.length);
  });

  check('the catalogue and the kit agree', () => {
    const header = JSON.parse(script.match(/@ds-bundle: (\{.*?\}) \*\//)![1]).components.map((c: { name: string }) => c.name);
    assert.deepEqual(header, catalogue(project).map(p => p.name));
    for (const name of header) assert.equal(typeof kit[name], 'function', name);
  });

  check('drawings only use tokens that exist', () => {
    const drawn = script + pack.css + Object.keys(kit.style.arrows).map(sample).join('') + Object.values<any>(kit.films).map(f => f.frame(f.end, false)).join('');
    assert.deepEqual([...new Set([...drawn.matchAll(/var\(--([a-z][\w-]*)\)/g)].map(m => m[1]))].filter(n => !names.includes(n) && !(n.startsWith('line_') && roles.includes(n.slice(5)))), []);
  });

  check('the script can be inlined in a page', () => assert.doesNotMatch(script, /<\/script|<!--/i));

  for (const [id, scene] of Object.entries(scenes)) {
    check(`${id}: every step has a name, and everything drawn can be chosen and explained`, () => {
      const film = kit.films[id], ids = new Set<string>();
      for (const beat of film.beats) {
        assert.ok(beat.name, `the step "${beat.say.join(' ')}" has no name`);
        for (const tall of [false, true]) {
          const plain = film.frame(beat.rest, tall), live = film.frame(beat.rest, tall, {}), found = [...live.matchAll(/<g data-id="([^"]+)" role="button" tabindex="0"[^>]*aria-label="([^"]+)"/g)];
          assert.doesNotMatch(plain, /data-id|tabindex|pointer-events/, 'a plain picture carries nothing for a viewer');
          assert.match(live, /^<svg [^>]*role="group"/);
          assert.ok(found.length); assert.equal(new Set(found.map(m => m[1])).size, found.length, 'an id is used twice');
          for (const [, raw] of found) {
            const it = raw.replace(/&lt;/g, '<').replace(/&quot;/g, '"').replace(/&amp;/g, '&'), thing = film.thing(it, beat.rest);
            assert.ok(thing?.name && thing.about, `${it} has nothing to say`); ids.add(it);
            const lit = film.frame(beat.rest, tall, { chosen: it });
            assert.equal(lit, film.frame(beat.rest, tall, { chosen: it }));
            assert.equal(lit.split('aria-pressed="true"').length, 2, `${it} is not marked`);
          }
        }
      }
      // A board can keep axes that it only uses for a place, and never shows.
      const drawn = 'items' in scene ? scene.items.filter(x => film.beats.some((b: any) => film.thing(x.id, b.rest))) : [...scene.nodes, ...(scene.groups ?? [])], arrows = 'items' in scene ? 0 : (scene.edges ?? []).length;
      for (const x of drawn) assert.ok(ids.has(x.id), `${x.id} can never be chosen`);
      // A figure is chosen by its pieces, which are nowhere in the file.
      const figures = 'items' in scene ? scene.items.filter(x => x.kind === 'figure') : [], pieces = [...ids].filter(id => figures.some(f => id.startsWith(`${f.id}.`)));
      for (const f of figures) assert.ok(pieces.some(id => id.startsWith(`${f.id}.`)), `no piece of ${f.id} can be chosen`);
      assert.equal(ids.size, drawn.length + arrows + pieces.length);
    });
    check(`${id}: nothing overlaps, hides or leaves the frame, in any step, wide or tall`, () => assert.deepEqual(kit.checkScene(scene), []));
    check(`${id}: drawing depends only on the time, and never breaks`, () => {
      const film = kit.films[id], all = () => { const out: string[] = []; for (let t = 0; t <= film.end; t += .21) for (const tall of [false, true]) out.push(film.frame(t, tall)); return out; };
      const frames = all();
      for (const f of frames) assert.doesNotMatch(f, /NaN|undefined|Infinity/);
      assert.deepEqual(all(), frames);
    });
  }

  check('every slide layout draws every part, wide and tall', () => {
    for (const [name, look] of Object.entries<any>(kit.style.slides)) if (!['code', 'compare'].includes(name)) for (const part of [undefined, ...Object.keys(kit.style.parts)]) for (const tall of [false, true]) assert.doesNotMatch(JSON.stringify(look({ part, count: 2, tall, sign: 'Me' })), /NaN|undefined|Infinity|null/, `${name} with ${part}`);
  });

  check('code and comparisons fit, whatever the parts, wide and tall', () => {
    const kinds = Object.keys(kit.style.parts), code = Array.from({ length: 8 }, (_, i) => `  step ${i + 1}`).join('\n');
    const slides = [{ layout: 'code', title: 'Eight steps', code }, { layout: 'code', title: 'Eight steps', code, marks: [{ lines: 1, say: 'The first' }, { lines: [7, 8], say: 'The last two of them' }] },
      ...kinds.map((k, i) => ({ layout: 'compare', title: 'This or that', sides: [{ name: 'This', text: 'One', parts: [k], verdict: 'yes' }, { name: 'That', text: 'Three', parts: [k, kinds[(i + 1) % kinds.length], k], verdict: 'no' }] }))];
    const deck = { id: 'test', title: 'Test', slides }, films = decksOf(kit.style, {}); assert.deepEqual(films.checkDeck(deck as any), []);
    for (const s of films.show(deck as any).slides) for (const b of s.film.beats) for (const tall of [false, true]) for (const t of [b.from + .1, b.rest]) assert.doesNotMatch(s.film.frame(t, tall), /NaN|undefined|Infinity/);
  });

  for (const [id, deck] of Object.entries(decks)) {
    check(`${id}: the words fit, and every scene, part and note is there`, () => assert.deepEqual(kit.checkDeck(deck), []));
    check(`${id}: every stop is its own picture, wide and tall`, () => {
      const show = kit.show(id), sheets = kit.sheets(id);
      assert.equal(sheets.length, show.slides.reduce((n: number, s: any) => n + s.stops.length, 0)); assert.equal(new Set(sheets).size, sheets.length);
      for (const s of show.slides) for (const i of s.stops) for (const tall of [false, true]) assert.doesNotMatch(s.film.frame(s.film.beats[i].rest, tall), /NaN|undefined|Infinity/);
    });
    check(`${id}: its file holds only what it uses`, () => {
      const file = site(project)[`slides/${id}.html`], used = new Set(deck.slides.flatMap(s => 'scene' in s ? [s.scene] : []));
      for (const s of Object.values(scenes)) assert.equal(file.includes(s.alt ? JSON.stringify(s.alt) : `"id":${JSON.stringify(s.id)}`), used.has(s.id), s.id);
      assert.doesNotMatch(file.replace(/<script>[\s\S]*?<\/script>/g, ''), /<script src|href="(?!https:|data:)/);
    });
  }
}
