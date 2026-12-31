// One scene filling the window, moved only by seek(seconds). The exporter waits for `ready`,
// then calls `seek` for each video frame, or `still` for a picture.
(() => {
  const query = new URLSearchParams(location.search), stage = document.getElementById('stage'), kit = window[document.documentElement.dataset.kit];
  const id = query.get('scene');
  let film = kit.films[id], scene = kit.scenes[id];
  document.documentElement.dataset.theme = query.get('theme') === 'dark' ? 'dark' : 'light';
  const text = 'Aa 0%', { fonts } = window;

  // What goes on by itself does so by the time of the film, so the same second is always the same picture.
  window.seek = t => { stage.innerHTML = film.frame(t, innerHeight > innerWidth, film.runs && { plain: true, ran: 'film' }); };
  window.ready = (async () => {
    if (id && !film) throw new Error(`No scene called ${id}. There is: ${Object.keys(kit.films).join(', ')}`);
    // A missing font must stop the export, not change the drawing.
    for (const font of fonts.check) {
      if (!(await document.fonts.load(font, text)).length) throw new Error(`Font not available: ${font}`);
    }
    if (film) window.seek(0);
    await document.fonts.ready;
  })();
  window.ready.catch(() => {}); // reported by whoever awaits it

  window.steps = film ? film.beats.length : 0;

  /** Puts a scene on the stage that is not part of the project. made is its film, if it is to look otherwise than on a page. */
  window.put = (given, made) => { scene = given; film = made ?? kit.sceneFilm(given); window.steps = film.beats.length; };

  /** Shows one step (from 1; 0 is the last) or moment, and returns its size and alt text. */
  window.still = async ({ step = 0, at = -1, tall = false, caption = false }) => {
    if (step > window.steps) throw new Error(`${scene?.id ?? id} has ${window.steps} steps, not ${step}`);
    const n = step || window.steps, t = at >= 0 ? at : film.beats[n - 1].rest;
    stage.innerHTML = scene ? kit.sceneFrame(scene, t, { tall, caption, trim: !caption }) : film.frame(t, tall);
    const drawing = stage.querySelector('svg');
    await Promise.all([...drawing.querySelectorAll('text')].map(e => document.fonts.load(`${e.getAttribute('font-weight')} 20px ${getComputedStyle(e).fontFamily}`, e.textContent)));
    const { width, height } = drawing.viewBox.baseVal;
    return { width, height, alt: drawing.getAttribute('aria-label') };
  };

  const parts = hex => (hex.length === 4 ? hex.slice(1).replace(/./g, '$&$&') : hex.slice(1)).match(/../g).map(n => parseInt(n, 16));

  /** Works out mixed colours, from the inside out. */
  const unmix = s => { for (let old; old !== s;) { old = s; s = s.replace(/color-mix\(in srgb,\s*(#[0-9a-f]{3,6}) (\d+)%,\s*(#[0-9a-f]{3,6})\)/g, (_, a, k, b) => { const [x, y] = [a, b].map(parts); return '#' + x.map((n, i) => Math.round((n * k + y[i] * (100 - k)) / 100).toString(16).padStart(2, '0')).join(''); }); } return s; };

  /** The drawing on the stage as a file that needs nothing else: colours filled in, fonts inside. */
  window.svgFile = async () => {
    const drawing = stage.querySelector('svg'), style = getComputedStyle(document.documentElement), { width, height } = drawing.viewBox.baseVal;
    const fill = s => s.replace(/var\(--([\w-]+)\)/g, (_, n) => { const value = style.getPropertyValue(`--${n}`).trim(); if (!value) throw new Error(`No token called ${n}`); return value.replaceAll('"', "'"); })
      .replace(/color-mix\(.*?\)(?=[;"'])/g, unmix)
      .replace(/calc\(([\d.]+)px \/ ([\d.]+)\)/g, (_, a, b) => `${Math.round(a / b * 100) / 100}px`);
    const used = new Map();
    for (const e of drawing.querySelectorAll('text')) {
      const family = getComputedStyle(e).fontFamily.split(',')[0].replaceAll('"', ''), key = `${family}:${e.getAttribute('font-weight')}`;
      used.set(key, new Set([...(used.get(key) ?? []), ...e.textContent]));
    }
    // Google Fonts returns a font with only the letters asked for. Its licence allows embedding.
    let faces = '';
    // A pack with its own fonts needs nobody. Only the files that have the letters go in.
    const own = (fonts.faces ?? '').match(/@font-face \{[^}]*\}/g), has = (block, letters) => { const ranges = block.match(/unicode-range: ([^;]+)/)?.[1].split(',').map(r => r.trim().slice(2).split('-').map(n => parseInt(n, 16))); return !ranges || [...letters].some(c => ranges.some(([a, b = a]) => c.codePointAt(0) >= a && c.codePointAt(0) <= b)); };
    for (const [key, letters] of used) {
      const [family, weight] = key.split(':');
      if (own) {
        const mine = own.filter(b => { const [low, high = low] = b.match(/font-weight: ([\d ]+)/)[1].trim().split(' ').map(Number); return b.includes(`'${family}'`) && +weight >= low && +weight <= high && has(b, letters); });
        if (!mine.length) throw new Error(`No font file for ${key}`);
        faces += mine.join(''); continue;
      }
      const wght = fonts.oneWeight.includes(family) ? '' : `:wght@${weight}`;
      const css = await get(`https://fonts.googleapis.com/css2?family=${encodeURIComponent(family)}${wght}&text=${encodeURIComponent([...letters].sort().join(''))}`, 'text');
      const url = css.match(/url\((https:[^)]+)\)/)?.[1];
      if (!url) throw new Error(`No font file for ${key}`);
      const bytes = new Uint8Array(await get(url, 'arrayBuffer'));
      faces += `@font-face{font-family:'${family}';font-weight:${weight};src:url(data:font/woff2;base64,${btoa(String.fromCharCode(...bytes))}) format('woff2')}`;
    }
    const copy = drawing.cloneNode(true);
    copy.setAttribute('width', width); copy.setAttribute('height', height);
    const xml = fill(new XMLSerializer().serializeToString(copy)).replace(/>/, `><title>${copy.getAttribute('aria-label').replace(/&/g, '&amp;').replace(/</g, '&lt;')}</title><style>${faces}</style>`);
    if (/var\(|color-mix|calc\(/.test(xml)) throw new Error('Something in the drawing still depends on the page');
    return xml;
  };
  const get = async (url, as) => { const r = await fetch(url); if (!r.ok) throw new Error(`${r.status} from ${new URL(url).host}`); return r[as](); };
})();
