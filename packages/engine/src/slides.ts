import { type Bit, type Change, between } from './change.ts';
import type { Show } from './deck.ts';
import { drags, keyed, sliders } from './dials.ts';
import { heard, mover, repaint } from './loops.ts';
import { type DialState, type Thing, type Viewer, redraw } from './player.ts';

export const SLIDE_WORDS = { back: 'Back', forward: 'Next', slide: 'Slide', full: 'Full screen', notes: 'Notes', none: 'No notes here.', coming: 'Next', last: 'That was the last one.', clock: 'Time', reset: 'Restart the clock', speaker: 'Speaker view', theme: 'Light or dark', halt: 'Stop the movement', move: 'Start the movement' };
export type SlideWords = typeof SLIDE_WORDS;

/** Where a talk is. Both count from 0. values are the ones somebody has moved there, if any. */
export interface Place { slide: number; stop: number; values?: Record<string, number> }
export interface Action { label: string; key: string; run(): void }
export interface Run {
  /** Where it is now. */
  place(): Place;
  /** Goes somewhere and shows it finished. Anything out of range becomes the nearest place. */
  go(place: Place): void;
  /** One stop on, with its animation, or one stop back. */
  next(): void; back(): void;
  /** Moves a value that this stop offers. Without a number, the scene's own values come back. */
  turn(value: string, to?: number): void;
  /** Lets the values that go on by themselves do so, also for whoever asked for less motion, and stops them. */
  run(): void; halt(): void; running(): boolean;
  /** Handles a key press, and says whether it knew the key. */
  key(e: KeyboardEvent): boolean;
}

const near = (n: number, end: number) => Math.max(0, Math.min(end, Math.trunc(n) || 0));
export const nearest = (show: Show, p: Place): Place => { const slide = near(p.slide, show.slides.length - 1); return { slide, stop: near(p.stop, show.slides[slide].stops.length - 1) }; };
/** The stop after a place, or before it. Nothing at the ends. */
export function beside(show: Show, { slide, stop }: Place, by: 1 | -1): Place | undefined {
  if (show.slides[slide].stops[stop + by] !== undefined) return { slide, stop: stop + by };
  const other = show.slides[slide + by]; return other && { slide: slide + by, stop: by > 0 ? 0 : other.stops.length - 1 };
}
/** The finished picture of a stop. */
export const still = (show: Show, { slide, stop, values }: Place, tall = false): string => { const s = show.slides[slide]; return s.film.frame(s.film.beats[s.stops[stop]].rest, tall, values && { values, plain: true }); };
/** The sliders of a slide: all of its scene's, if any of its stops can use one. The row stays the same from stop to stop. */
export function offer(show: Show, slide: number): DialState[] {
  const { film, stops } = show.slides[slide], at = stops.map(n => film.dials?.(film.beats[n].rest) ?? []);
  return at.some(ds => ds.some(d => d.on)) ? at[0] : [];
}
/** After a drag the keys go back to the slides, or the next press would move the slider instead. */
const release = (row: HTMLElement) => row.addEventListener('pointerup', () => { ((row.getRootNode() as Document | ShadowRoot).activeElement as HTMLElement | null)?.blur(); });
/** The keys that a slider keeps for itself. A clicker sends others. */
export const sliding = (e: KeyboardEvent): boolean => !!(e.target as Element).closest?.('.dials input, [data-dial]') && ['ArrowRight', 'ArrowLeft', 'ArrowUp', 'ArrowDown', 'Home', 'End', 'Escape'].includes(e.key);
/** Every stop as a picture, for printing. Each has names of its own for what it paints with: the ones of the slide on the screen are hidden while it prints, and a browser paints nothing with something hidden. */
export const sheets = (show: Show): string[] => show.slides.flatMap((s, slide) => s.stops.map((_, stop) => still(show, { slide, stop }).replace(/(<[^>]* id="|url\(#)([^")]+)/g, (_all, before, id) => `${before}${id}-sheet-${slide + 1}-${stop + 1}`)));

/**
 * Plays a deck inside an element: keys, clicks, swipes, and a bar of buttons.
 * It reports with three events that bubble from el, `choose`, `step` and `turn`. The address bar, windows and themes are up to the page.
 */
export function slides(el: HTMLElement, show: Show, words: SlideWords = SLIDE_WORDS, actions: Action[] = []): Run {
  el.classList.add('deck');
  el.innerHTML = '<div class="screen"></div><div class="over"><p class="about" hidden></p></div><div class="dials" hidden></div><p class="off" aria-live="polite"></p><div class="bar"><button type="button"></button><button type="button"></button><select></select><button type="button" class="move" aria-keyshortcuts="m" hidden></button><span class="rest"></span></div>';
  const get = <E extends HTMLElement>(q: string) => el.querySelector(q) as E, calm = matchMedia('(prefers-reduced-motion: reduce)');
  const screen = get('.screen'), about = get('.about'), row = get('.dials'), live = get('.off'), list = get<HTMLSelectElement>('select'), rest = get('.rest'), [before, after] = el.querySelectorAll<HTMLButtonElement>('.bar button'), moves = get<HTMLButtonElement>('.move');
  before.textContent = words.back; after.textContent = words.forward; list.setAttribute('aria-label', words.slide);
  show.slides.forEach((s, i) => list.add(new Option(`${i + 1} / ${show.slides.length}  ${s.name}`, String(i))));
  const full = () => { const page = document; if (page.fullscreenElement) page.exitFullscreen(); else el.requestFullscreen?.().catch(() => {}); };
  const all = [...(typeof el.requestFullscreen === 'function' ? [{ label: words.full, key: 'f', run: full }] : []), ...actions];
  for (const a of all) { const b = document.createElement('button'); b.type = 'button'; b.textContent = a.label; b.title = `${a.label} (${a.key.toUpperCase()})`; b.setAttribute('aria-keyshortcuts', a.key); b.onclick = a.run; rest.append(b); }

  let at: Place = { slide: 0, stop: 0 }, t = 0, on = false, last = 0, tall = false, chosen: Thing | undefined, turn = 0, values: Place['values'], turned: ReturnType<typeof sliders> | undefined, rowOf = -1, quiet: ReturnType<typeof setTimeout>;
  /** One slide taking the place of another: the two pictures, and how far it has come. */
  let swap: { from: string; to: string; how: Change; back: boolean; time: number; at: number; parts?: { from: Bit[]; to: Bit[] } } | undefined;
  const now = () => { const s = show.slides[at.slide]; return { film: s.film, beat: s.film.beats[s.stops[at.stop]] }; };
  const page = () => el.getRootNode() as Document | ShadowRoot;
  const idOf = (n: Element | null | undefined) => n && screen.contains(n) ? n.closest<SVGElement>('[data-id]')?.dataset.id : undefined;
  const markOf = (n: Element | null | undefined) => { const g = n && screen.contains(n) ? n.closest<SVGElement>('[data-id],[data-dial]') : null; return g && (g.dataset.id !== undefined ? `id:${g.dataset.id}` : `dial:${g.dataset.dial}:${g.dataset.grip ?? 0}`); };
  const tell = (name: string, detail: object) => el.dispatchEvent(new CustomEvent(name, { bubbles: true, composed: true, detail }));

  const look = (): Viewer => ({ values, ...goes?.look() }), plain = (): Viewer | undefined => values || goes?.look().ran !== undefined ? { ...look(), plain: true } : undefined;
  const draw = () => {
    if (swap) { redraw(screen, between(swap.from, swap.to, swap.how, swap.at / swap.time, swap.back, swap.parts)); return; }
    const { film } = now(), held = on ? undefined : markOf(page().activeElement);
    redraw(screen, film.frame(t, tall, on || !(film.thing || film.runs || values) ? undefined : { chosen: chosen?.id, ...look() }));
    if (film.dials) turned?.(film.dials(t, look(), tall));
    if (held) [...screen.querySelectorAll<SVGElement>('[tabindex]')].find(n => markOf(n) === held)?.focus({ preventScroll: true });
    goes?.after();
  };
  const choose = (id: string | undefined) => {
    const was = chosen?.id; chosen = id === undefined ? undefined : now().film.thing?.(id, t);
    about.hidden = !chosen; about.textContent = chosen ? `: ${chosen.about}` : '';
    if (chosen) { const b = document.createElement('b'); b.textContent = chosen.name; about.prepend(b); live.textContent = about.textContent; goes?.hold(); }
    if (chosen?.id !== was) tell('choose', { id: null, ...chosen, ...at });
  };
  const arrive = (p: Place, move: boolean, back = false) => {
    const { film: was } = now(), { change } = show.slides[back ? at.slide : p.slide], turns = p.slide !== at.slide && change && !calm.matches && (back ? change.how === 'push' : move), from = turns ? was.frame(t, tall, plain()) : '', left = turns && !values ? was.bits?.(t, tall, plain()) : undefined; goes?.anew();
    at = { slide: p.slide, stop: p.stop }; values = undefined; choose(undefined);
    if (rowOf !== at.slide) { rowOf = at.slide; const all = offer(show, at.slide); turned = sliders(row, all, run.turn); if (!all.length) turned = undefined; }
    const { beat } = now(), mine = ++turn;
    on = move && !calm.matches && !(turns && (change.how === 'carry' || change.how === 'zoom')); t = on ? beat.from : beat.rest; const parts = left && now().film.bits?.(t, tall); swap = turns ? { from, to: now().film.frame(t, tall), how: change.how, back, time: change.time, at: 0, ...(left && parts ? { parts: { from: left, to: parts } } : {}) } : undefined; draw();
    live.textContent = (beat.say ?? []).join(' '); list.value = String(at.slide); before.disabled = !beside(show, at, -1); after.disabled = !beside(show, at, 1);
    tell('step', { ...at, name: beat.name });
    const tick = (time: number) => { if (mine !== turn || !(on || swap)) return; if (!el.isConnected) { on = false; swap = undefined; return; }
      if (swap) { swap.at += Math.max(0, Math.min(.1, (time - last) / 1000)); last = time; if (swap.at >= swap.time) swap = undefined; draw(); if (on || swap) requestAnimationFrame(tick); return; }
      t = Math.min(now().beat.rest, t + Math.max(0, Math.min(.1, (time - last) / 1000))); last = time; if (t >= now().beat.rest) on = false; draw(); if (on) requestAnimationFrame(tick); };
    if (on || swap) { last = performance.now(); requestAnimationFrame(tick); }
  };
  /** A press while slides change finishes that, and nothing more. */
  const move = (by: 1 | -1) => { if (swap) { settle(); return; } const p = beside(show, at, by); if (p) arrive(p, by > 0, by < 0); };
  /** Finishes the step, so that a click lands on what will stay there. */
  const settle = () => { if (!on && !swap) return; on = false; swap = undefined; t = now().beat.rest; draw(); };
  release(row);
  const run: Run = {
    run: () => goes.start(), halt: () => goes.halt(), running: () => goes.on(),
    place: () => ({ ...at, ...(values ? { values } : {}) }), go: p => { const q = nearest(show, p); if (q.slide !== at.slide || q.stop !== at.stop) arrive(q, false); }, next: () => move(1), back: () => move(-1),
    turn(value, to) {
      settle(); const { film } = now(); if (to !== undefined && !(Number.isFinite(to) && film.dials?.(t).some(d => d.on && d.value === value))) return;
      if (to === undefined && !values) return;
      if (to === undefined || film.runs?.(t, look()).some(r => r.value === value)) goes?.hold(to === undefined);
      values = to === undefined ? undefined : { ...values, [value]: to }; choose(undefined); draw(); tell('turn', { value, to: to ?? null, ...at });
    },
    key(e) {
      if (e.ctrlKey || e.metaKey || e.altKey) return false;
      const from = e.target as Element, id = idOf(from), press = e.key === ' ' || e.key === 'Enter', handle = from.closest?.<SVGElement>('[data-dial]');
      if (handle) {
        const { film } = now(), d = film.dials?.(t, look(), tall).find(x => x.value === handle.dataset.dial && x.on), to = d && keyed(d, e.key);
        if (d && to !== undefined) { run.turn(d.value, to); e.preventDefault(); return true; }
        if (d && e.key === 'Escape' && values) { run.turn(d.value); e.preventDefault(); return true; }
      }
      if (sliding(e)) return false;
      if (press && id !== undefined) { choose(id === chosen?.id ? undefined : id); draw(); }
      else if (from.closest?.('select, textarea, input:not(.dials input)') || (press && from.closest?.('button, a, [data-dial]'))) return false;
      else if (press || ['ArrowRight', 'ArrowDown', 'PageDown'].includes(e.key)) move(1);
      else if (['ArrowLeft', 'ArrowUp', 'PageUp', 'Backspace'].includes(e.key)) move(-1);
      else if (e.key === 'Home') run.go({ slide: 0, stop: 0 });
      else if (e.key === 'End') run.go({ slide: Infinity, stop: 0 });
      else if (e.key === 'Escape' && chosen) { choose(undefined); draw(); }
      else if (e.key.toLowerCase() === 'm' && !moves.hidden && !moves.disabled) moves.click();
      else { const a = all.find(x => x.key === e.key.toLowerCase()); if (!a) return false; a.run(); }
      e.preventDefault(); return true;
    },
  };
  before.onclick = run.back; after.onclick = run.next;
  list.onchange = () => { run.go({ slide: +list.value, stop: 0 }); };
  el.addEventListener('keydown', e => { if (run.key(e)) e.stopPropagation(); });
  // A part explains itself. Anywhere else, a click moves on. A swipe goes either way.
  let down: { x: number; y: number } | undefined, swiped = false;
  screen.onpointerdown = e => { down = (e.target as Element).closest?.('[data-dial]') ? undefined : { x: e.clientX, y: e.clientY }; swiped = false; };
  screen.onpointerup = e => { if (down && e.pointerType !== 'mouse' && Math.abs(e.clientX - down.x) > 50 && Math.abs(e.clientX - down.x) > 2 * Math.abs(e.clientY - down.y)) { swiped = true; move(e.clientX < down.x ? 1 : -1); } down = undefined; };
  screen.onclick = e => {
    if (swiped) { swiped = false; return; }
    const busy = !!swap; settle(); if (busy) return; const at = page().elementFromPoint(e.clientX, e.clientY); if (at?.closest('[data-dial]')) return; const id = idOf(at);
    if (id !== undefined) { choose(id === chosen?.id ? undefined : id); draw(); } else if (chosen) { choose(undefined); draw(); } else move(1);
  };
  // A finger turns slides, so only a mouse turns what is on them.
  drags(screen, () => { const { film } = now(); return film.dials?.(t, look(), tall) ?? []; }, run.turn, type => type === 'mouse');
  // In full screen, the bar and the pointer leave when nobody moves.
  const wake = () => { el.classList.remove('idle'); clearTimeout(quiet); quiet = setTimeout(() => el.classList.add('idle'), 2500); };
  el.addEventListener('pointermove', wake); wake();
  new ResizeObserver(([e]) => { const n = e.contentRect.width < e.contentRect.height; if (n !== tall) { tall = n; swap = undefined; draw(); } }).observe(screen);
  const goes = mover(screen, moves, words, { film: () => now().film, time: () => t, ready: () => !on && !swap, values: () => values, free: names => { values = values && Object.fromEntries(Object.entries(values).filter(([k]) => !names.includes(k))); if (values && !Object.keys(values).length) values = undefined; choose(undefined); }, show: () => draw(), tell: text => heard(live, text), next: () => { const { film } = now(); repaint(screen, film.bits!(t, tall, { chosen: chosen?.id, ...look() }).map(b => b.art)); if (film.dials) turned?.(film.dials(t, look(), tall), true); } });
  arrive(at, false);
  return run;
}

/** The speaker's side: this stop, the next one, notes and a clock. ask is called with what the speaker wants. For a turn, that is a value and its new number, or none to put it back. */
export function speaker(el: HTMLElement, show: Show, ask: (what: 'next' | 'back' | 'turn', value?: string, to?: number) => void, words: SlideWords = SLIDE_WORDS): (place: Place) => void {
  el.classList.add('speaker');
  el.innerHTML = '<div class="now"></div><section class="then"><h2></h2><div></div></section><div class="dials" hidden></div><section class="notes" aria-live="polite"><h2></h2><p></p></section><div class="bar"><button type="button"></button><button type="button"></button><span class="count"></span><span class="rest"><span class="clock"></span><button type="button"></button></span></div>';
  const get = (q: string) => el.querySelector(q) as HTMLElement, [before, after, reset] = el.querySelectorAll<HTMLButtonElement>('button');
  get('.then h2').textContent = words.coming; get('.notes h2').textContent = words.notes; before.textContent = words.back; after.textContent = words.forward; reset.textContent = words.reset;
  before.onclick = () => ask('back'); after.onclick = () => ask('next');
  const row = get('.dials'); let rowOf = -1, turned: ReturnType<typeof sliders> | undefined; release(row);
  let start = Date.now(); const clock = get('.clock'), time = () => { const s = Math.floor((Date.now() - start) / 1000); clock.textContent = `${words.clock} ${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`; };
  reset.onclick = () => { start = Date.now(); time(); }; time(); setInterval(time, 500);
  return p => {
    const place = { ...nearest(show, p), values: p.values }, next = beside(show, place, 1), s = show.slides[place.slide];
    get('.now').innerHTML = still(show, place); if (next) get('.then div').innerHTML = still(show, next); else get('.then div').textContent = words.last;
    if (rowOf !== place.slide) { rowOf = place.slide; const all = offer(show, place.slide); turned = sliders(row, all, (value, to) => ask('turn', value, to)); if (!all.length) turned = undefined; }
    turned?.(s.film.dials!(s.film.beats[s.stops[place.stop]].rest, { values: place.values }));
    get('.notes p').textContent = s.notes[place.stop] || words.none; get('.count').textContent = `${place.slide + 1} / ${show.slides.length}`;
  };
}
