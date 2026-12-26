(() => {
  const page = document.documentElement, toggle = document.querySelector('.theme'), said = document.querySelector('.said');
  let timer;

  function draw(theme) {
    page.dataset.theme = theme;
    toggle.setAttribute('aria-pressed', theme === 'dark');
    for (const el of document.querySelectorAll('.hex')) el.textContent = el.dataset[theme];
    // The kit replaces the class of the element it draws in, so find them by data attribute.
    for (const el of document.querySelectorAll('[data-piece]')) window[page.dataset.kit][el.dataset.piece](el, { mode: theme });
    // One theme at a time, so the side-by-side layout is not needed.
    for (const el of document.querySelectorAll('[data-piece].side')) el.classList.remove('side');
  }

  toggle.onclick = () => draw(page.dataset.theme === 'dark' ? 'light' : 'dark');
  document.querySelector('.run').onclick = () => document.querySelector('.motion').classList.toggle('go');
  document.addEventListener('click', async e => {
    const button = e.target.closest('[data-copy]');
    if (!button) return;
    let text = 'Copied ' + button.dataset.copy;
    try { await navigator.clipboard.writeText(button.dataset.copy); } catch { text = 'Could not copy. Type ' + button.dataset.copy; }
    said.textContent = text;
    clearTimeout(timer);
    timer = setTimeout(() => { said.textContent = ''; }, 2500);
  });
  draw(matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light');
  if (location.hash) document.querySelector(location.hash)?.scrollIntoView();
})();
