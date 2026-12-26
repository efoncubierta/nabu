// One deck in a page: the address remembers the place, P opens the speaker's window, T changes the theme.
(() => {
  const page = document.documentElement, main = document.querySelector('main'), sheets = document.getElementById('sheets'), kit = window[page.dataset.kit], id = page.dataset.deck;
  const query = new URLSearchParams(location.search), other = () => page.dataset.theme === 'dark' ? 'light' : 'dark';
  page.dataset.theme = query.get('theme') ?? (matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light');
  // A page opened from disk has no origin to compare. The messages only turn slides.
  const ours = e => e.data?.deck === id && (e.origin === location.origin || location.protocol === 'file:');

  if (query.has('speaker')) {
    // The slides are in the window that opened this one, or around it.
    const slides = window.opener ?? (parent === window ? null : parent), send = (what, value, to) => slides?.postMessage({ deck: id, ask: what, value, to }, '*');
    const show = kit.speaker(main, id, send); show({ slide: 0, stop: 0 });
    addEventListener('message', e => { if (!ours(e) || !e.data.place) return; page.dataset.theme = e.data.theme; show(e.data.place); });
    addEventListener('keydown', e => { const button = e.target.closest?.('button'), press = e.key === ' ' || e.key === 'Enter'; if ((press && button) || kit.sliding(e)) return; const what = press || ['ArrowRight', 'ArrowDown', 'PageDown'].includes(e.key) ? 'next' : ['ArrowLeft', 'ArrowUp', 'PageUp'].includes(e.key) ? 'back' : ''; if (what) { e.preventDefault(); send(what); } });
    // Asking again and again means either window can be reloaded.
    send('hello'); setInterval(() => send('hello'), 1500);
    document.title = `${document.title} (${kit.words.speaker})`;
    return;
  }

  let desk;
  const tell = () => desk?.postMessage({ deck: id, place: run.place(), theme: page.dataset.theme }, '*');
  const run = kit.slides(main, id, [
    { label: kit.words.speaker, key: 'p', run() { const u = new URL(location.href); u.searchParams.set('speaker', ''); u.hash = ''; desk = window.open(u, `speaker-${id}`, 'width=1100,height=800') ?? desk; } },
    { label: kit.words.theme, key: 't', run() { page.dataset.theme = other(); tell(); } },
  ]);
  const read = () => { const [slide, stop = 1] = location.hash.slice(1).split('.').map(Number); if (slide) run.go({ slide: slide - 1, stop: stop - 1 }); };
  read(); addEventListener('hashchange', read);
  main.addEventListener('step', e => { const { slide, stop } = e.detail; history.replaceState(null, '', `#${slide + 1}${stop ? `.${stop + 1}` : ''}`); tell(); });
  main.addEventListener('turn', tell);
  addEventListener('message', e => { if (!ours(e) || !e.data.ask) return; desk = e.source; if (e.data.ask === 'next') run.next(); else if (e.data.ask === 'back') run.back(); else if (e.data.ask === 'turn') run.turn(String(e.data.value), e.data.to); else tell(); });
  // Keys work wherever the focus is.
  addEventListener('keydown', e => { if (!main.contains(e.target)) run.key(e); });
  addEventListener('beforeprint', () => { sheets.innerHTML = kit.sheets(id).join(''); });
  addEventListener('afterprint', () => { sheets.innerHTML = ''; });
})();
