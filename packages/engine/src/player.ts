import { drags, keyed, sliders } from './dials.ts';
import { heard, mover, repaint } from './loops.ts';
import type { Bit } from './change.ts';
import type { Place } from './style.ts';

/** What the viewer is doing. A frame depends on it as it does on the time: same viewer, same picture. */
export interface Viewer { /** The id of the chosen thing. */ chosen?: string; /** Values the viewer has moved, by name. */ values?: Record<string, number>; /** Shows what the viewer sees, with nothing to choose. */ plain?: boolean;
  /** For how many seconds the values that go on by themselves have done so. Left out, they are what the step says, as in a picture. 'film' is for a video: they go by the time of the film, from when each step has settled. */ ran?: number | 'film'; /** Where each of them was then. Left out, what the step says. */ began?: Record<string, number> }
/** A value that goes on by itself: whether it does in this step, where it is, and where it would stop. */
export interface RunState { value: string; on: boolean; at: number; stop: number; /** What is said while it goes on, if it isn't the caption of the step. */ say?: string[] }
/** A value the viewer can move, as it is at a moment. on is false while there is nothing on screen to move. A switch is 0 or 1, and has no text. */
export interface DialState { value: string; name: string; /** A slider, unless it says it is a switch. */ kind?: 'switch'; role?: string; from: number; to: number; step: number; /** Dragging the picture sideways moves it too. */ drag?: true | 'round'; at: number; text: string; /** Said in place of the number, for a slider that keeps it to itself. Its text is empty. */ quiet?: string; on: boolean;
  /** A point of the picture that the viewer can take hold of and move: where it is, and where it would be at another value, in the units of the picture. */
  handle?: Handle; /** Other points that move with it, such as the other hand of a clock. */ more?: Handle[] }
export interface Handle { at: [number, number]; where(to: number): [number, number] }
export interface Thing { id: string; what: 'part' | 'arrow' | 'group'; name: string; about: string }

/** Something that can be played: a pure function of time, with steps. rest is when a step has settled. */
export interface Film {
  end: number;
  beats: { from: number; rest: number; name?: string; say?: string[] }[];
  /** Without a viewer it is a plain picture. With one, it carries an id on everything that can be chosen. */
  frame(seconds: number, tall: boolean, viewer?: Viewer): string;
  /** What an id means at a moment. A film without it has nothing to choose. */
  thing?(id: string, seconds: number): Thing | undefined;
  /** What it says at a moment to whoever can't see it, and every figure by itself. Only a board with figures has it: the text of any other is always the same. */
  heard?(seconds: number): { alt: string; figures: Record<string, string> };
  /** All that is in the picture, from back to front. Together it is the picture. A change from one slide to the next moves what both have. */
  bits?(seconds: number, tall: boolean, viewer?: Viewer): Bit[];
  /** The drawing without its words, for whoever has another place for them. extent is the room that the drawing takes in some steps, counting from 1, and wherever a viewer can move it. sayings has every text those steps can say. */
  bare?: { bits(seconds: number, tall: boolean, viewer?: Viewer): Bit[]; frame(seconds: number, tall: boolean, viewer?: Viewer): string; words(seconds: number, viewer?: Viewer): string[]; sayings(from: number, to: number): string[][]; extent(tall: boolean, from: number, to: number): Place; /** The values a viewer can move, with their handles where this drawing has them. */ dials?: Film['dials'];
    /** What of this is another in a video, where nobody moves anything: its extent has the ways that things take between two steps, and what stands at the edge of a page comes nearer. */ played?: Partial<Omit<NonNullable<Film['bare']>, 'played'>> };
  /** The same in a frame that is always as high, as a slide is, if this one hugs its drawing. The drawing is as large, in the middle of what is left. */
  slide?: Film;
  /** The values a viewer can move, always the same ones in the same order. A film without it has none. */
  dials?(seconds: number, viewer?: Viewer, tall?: boolean): DialState[];
  /** The values that go on by themselves. A film without it has none. */
  runs?(seconds: number, viewer?: Viewer): RunState[];
}

/** Some steps of a film, as a film. */
export function clip(film: Film, from = 1, to = film.beats.length): Film {
  if (from === 1 && to === film.beats.length) return film;
  const start = film.beats[from - 1].from, beats = film.beats.slice(from - 1, to).map(b => ({ ...b, from: b.from - start, rest: b.rest - start })), end = to === film.beats.length ? film.end - start : beats.at(-1)!.rest;
  return { end, beats, frame: (t, tall, viewer) => film.frame(t + start, tall, viewer), ...(film.thing ? { thing: (id: string, t: number) => film.thing!(id, t + start) } : {}), ...(film.dials ? { dials: (t: number, viewer?: any, tall?: boolean) => film.dials!(t + start, viewer, tall) } : {}), ...(film.runs ? { runs: (t: number, viewer?: Viewer) => film.runs!(t + start, viewer), bits: (t: number, tall: boolean, viewer?: Viewer) => film.bits!(t + start, tall, viewer) } : {}) };
}

export const WORDS = { play: 'Play', pause: 'Pause', next: 'Next step', position: 'Position in the animation', step: 'Step {n} of {all}', steps: 'Steps', hint: 'Choose something in the picture to read about it.', halt: 'Stop the movement', move: 'Start the movement' };
export type Words = typeof WORDS;

/** What a page can do with a player. Steps count from 1. */
export interface Control {
  step(): number; steps(): number;
  /** Shows a step, finished. Anything out of range becomes the nearest one. */
  go(step: number): void;
  play(): void; pause(): void;
  /** Lets the values that go on by themselves do so, also for whoever asked for less motion, and stops them. */
  run(): void; halt(): void; running(): boolean;
  /** Chooses a part by its id, as a click would, or nothing. */
  choose(id?: string): void;
  /** Moves a value, or gives the scene its own back. It works before the viewer has moved anything, so a page can start from another value. */
  turn(value: string, to?: number): void;
  /** Every value that this scene lets a viewer move, as it is now, whoever moved it. */
  values(): Record<string, number>;
}

let uid = 0;
/** Puts a picture on the screen. A photograph that is there already stays: read again sixty times a second, it would flicker. */
export function redraw(screen: Element, art: string): void {
  const kept = new Map([...screen.querySelectorAll('image')].map(i => [i.getAttribute('href'), i])); screen.innerHTML = art;
  for (const i of kept.size ? screen.querySelectorAll('image') : []) { const old = kept.get(i.getAttribute('href')); if (old) { kept.delete(i.getAttribute('href')); for (const n of ['x', 'y', 'width', 'height']) old.setAttribute(n, i.getAttribute(n)!); i.replaceWith(old); } }
}

/**
 * Play, step and scrub any film, choose what is in it, and move the values it offers.
 * It reports with three events that bubble from el, `choose`, `step` and `turn`, and keeps no record: what they mean is up to the page.
 */
export function player(el: HTMLElement, film: Film, words: Words = WORDS): Control {
  const END = film.end, BEATS = film.beats, beatAt = (t: number) => { let b = 0; BEATS.forEach((q, i) => { if (t >= q.from) b = i; }); return b; };
  const id = 'player' + (++uid), still = matchMedia('(prefers-reduced-motion: reduce)'), named = BEATS.length > 1 && BEATS.every(b => b.name);
  const offered = film.dials?.(BEATS[0].rest) ?? [];
  el.innerHTML = `<div class="film"></div>${offered.length ? `<div class="dials"></div>` : ''}${film.thing ? '<p class="about" aria-live="polite"></p>' : ''}<div class="reel"><button type="button" class="play">${words.play}</button><button type="button" class="next">${words.next}</button>${film.runs ? '<button type="button" class="move"></button>' : ''}<label for="${id}" class="off">${words.position}</label><input id="${id}" type="range" min="0" max="${END}" step="0.05"><span class="clock"></span><p class="off" aria-live="polite"></p></div>${named ? `<div class="steps" role="group" aria-label="${words.steps}">${BEATS.map(() => '<button type="button"></button>').join('')}</div>` : ''}`;
  const get = <E extends HTMLElement>(q: string) => el.querySelector(q) as E;
  const screen = get('.film'), about = get('.about'), play = get<HTMLButtonElement>('.play'), next = get<HTMLButtonElement>('.next'), bar = get<HTMLInputElement>('.reel input'), clock = get('.clock'), live = get('.reel [aria-live]'), jumps = [...el.querySelectorAll<HTMLButtonElement>('.steps button')];
  jumps.forEach((b, i) => { b.textContent = BEATS[i].name!; });
  let t = BEATS[0].rest, on = false, last = 0, tall = false, said = 0, fresh = true, chosen: string | undefined, values: Viewer['values'], goes: ReturnType<typeof mover> | undefined;
  const tell = (name: string, detail: object) => el.dispatchEvent(new CustomEvent(name, { bubbles: true, composed: true, detail }));
  const page = () => el.getRootNode() as Document | ShadowRoot;
  const idOf = (n: Element | null | undefined) => n && screen.contains(n) ? n.closest<SVGElement>('[data-id]')?.dataset.id : undefined;
  /** What the keyboard is on in the picture: a part, or the handle of a slider. */
  const markOf = (n: Element | null | undefined) => { const g = n && screen.contains(n) ? n.closest<SVGElement>('[data-id],[data-dial]') : null; return g && (g.dataset.id !== undefined ? `id:${g.dataset.id}` : `dial:${g.dataset.dial}:${g.dataset.grip ?? 0}`); };

  const look = () => goes?.look() ?? {}, viewer = (): Viewer => ({ values, ...look() });
  const show = () => {
    // Drawing replaces everything on screen, so give the keyboard its place back.
    const held = on ? undefined : markOf(page().activeElement);
    redraw(screen, film.frame(t, tall, on ? film.runs && { plain: true, ran: 'film' } : film.thing || film.runs || values ? { chosen, ...viewer() } : undefined)); screen.classList.toggle('playing', on);
    if (held) [...screen.querySelectorAll<SVGElement>('[tabindex]')].find(n => markOf(n) === held)?.focus({ preventScroll: true });
    bar.value = String(t); clock.textContent = Math.floor(t) + ' / ' + Math.round(END) + ' s';
    if (film.dials) turned?.(film.dials(t, on ? { ran: 'film' } : viewer(), tall), on);
    const b = beatAt(t); bar.setAttribute('aria-valuetext', words.step.replace('{n}', String(b + 1)).replace('{all}', String(BEATS.length)));
    jumps.forEach((j, i) => i === b ? j.setAttribute('aria-current', 'step') : j.removeAttribute('aria-current'));
    if (b !== said) { said = b; live.textContent = (BEATS[b].say || []).join(' '); tell('step', { step: b + 1, name: BEATS[b].name }); }
    goes?.after();
  };
  const choose = (want: string | undefined) => {
    const was = chosen, it = want === undefined ? undefined : film.thing?.(want, t), b = beatAt(t);
    chosen = it?.id;
    if (about) { about.classList.toggle('hint', !it); about.textContent = it ? `: ${it.about}` : words.hint; if (it) { const name = document.createElement('b'); name.textContent = it.name; about.prepend(name); } }
    if (chosen !== undefined) goes?.hold();
    if (chosen !== was) tell('choose', { id: null, ...it, step: b + 1, stepName: BEATS[b].name });
  };
  const stop = () => { on = false; play.textContent = words.play; };
  // The step finishes first, so that nothing else moves while the viewer does.
  const move = (value: string, to?: number) => {
    const b = beatAt(t); if (on) goes?.anew(); stop(); fresh = false; t = BEATS[b].rest;
    // What goes on by itself waits for the hand that takes hold of it, and goes on from where that leaves it.
    if (to === undefined || film.runs?.(t, viewer()).some(r => r.value === value)) goes?.hold(to === undefined);
    values = to === undefined ? undefined : { ...values, [value]: to }; choose(undefined); show();
    if (to !== undefined) tell('turn', { value, to, step: b + 1, stepName: BEATS[b].name });
  };
  const turned = offered.length ? sliders(get('.dials'), offered, move) : undefined;
  if (offered.some(d => d.drag || d.handle)) { screen.style.touchAction = 'pan-y'; drags(screen, () => film.dials!(t, viewer(), tall), move, () => true); }
  // Whoever has the handle of a slider can move it with the arrows, Home and End, and put it back with Escape.
  screen.addEventListener('keydown', e => {
    const g = (e.target as Element).closest<SVGElement>('[data-dial]'), d = g && film.dials!(t, viewer(), tall).find(x => x.value === g.dataset.dial && x.on);
    if (!d) return; const to = keyed(d, e.key);
    if (to !== undefined) { e.preventDefault(); e.stopPropagation(); move(d.value, to); } else if (e.key === 'Escape' && values) { e.preventDefault(); e.stopPropagation(); move(d.value); }
  });
  // Another moment, another picture: whatever was chosen may be gone, and the values are the scene's again.
  const go = (to: number) => { stop(); goes?.anew(); values = undefined; fresh = false; t = to; choose(undefined); show(); };
  const tick = (now: number) => { if (!on) return; if (!el.isConnected) return stop(); t = Math.min(END, t + Math.min(.1, (now - last) / 1000)); last = now; if (t >= END) { goes?.take(film.runs!(t, { ran: 'film' })); stop(); } show(); if (on) requestAnimationFrame(tick); };
  const start = () => { if (on || still.matches) return; if (fresh || t >= BEATS.at(-1)!.rest) t = 0; fresh = false; goes?.anew(); on = true; values = undefined; choose(undefined); play.textContent = words.pause; last = performance.now(); requestAnimationFrame(tick); };
  const pause = () => { if (on) { goes?.take(film.runs!(t, { ran: 'film' }), true); stop(); show(); } };
  play.onclick = () => { if (on) pause(); else start(); };
  next.onclick = () => go((BEATS.find(q => q.rest > t + .01) || BEATS[0]).rest);
  jumps.forEach((b, i) => { b.onclick = () => go(BEATS[i].rest); });
  bar.oninput = () => go(+bar.value);
  if (film.thing) {
    const pick = (it: string | undefined) => { choose(it === chosen ? undefined : it); show(); };
    // While it plays, the drawing changes under the pointer. Stop first, then look at what is there.
    screen.onclick = e => { pause(); fresh = false; const at = page().elementFromPoint(e.clientX, e.clientY); if (!at?.closest('[data-dial]')) pick(idOf(at)); };
    screen.onkeydown = e => { const it = idOf(e.target as Element); if (it !== undefined && (e.key === 'Enter' || e.key === ' ')) { e.preventDefault(); pick(it); } else if (e.key === 'Escape' && chosen !== undefined) pick(undefined); };
  }
  const calm = () => { play.hidden = still.matches; if (still.matches) pause(); };
  still.addEventListener('change', calm); calm();
  new ResizeObserver(e => { const n = e[0].contentRect.width < 600; if (n !== tall) { tall = n; show(); } }).observe(el);
  goes = film.runs && mover(screen, get<HTMLButtonElement>('.move'), words, { film: () => film, time: () => t, ready: () => !on, values: () => values, free: names => { values = values && Object.fromEntries(Object.entries(values).filter(([k]) => !names.includes(k))); if (values && !Object.keys(values).length) values = undefined; choose(undefined); }, show, tell: text => heard(live, text), next: () => { repaint(screen, film.bits!(t, tall, { chosen, ...viewer() }).map(b => b.art)); if (film.dials) turned?.(film.dials(t, viewer(), tall), true); } });
  choose(undefined); show();
  return {
    step: () => beatAt(t) + 1, steps: () => BEATS.length, play: start, pause, run: () => goes?.start(), halt: () => goes?.halt(), running: () => !!goes?.on(),
    go: n => go(BEATS[Math.max(1, Math.min(BEATS.length, Math.trunc(n) || 1)) - 1].rest),
    choose: id => { pause(); choose(id); show(); },
    turn: (value, to) => { if (to === undefined || (Number.isFinite(to) && film.dials?.(BEATS[beatAt(t)].rest).some(d => d.on && d.value === value))) move(value, to); },
    values: () => Object.fromEntries((film.dials?.(t, viewer(), tall) ?? []).map(d => [d.value, d.at])),
  };
}

/** Draws something once for each theme, or for the one asked for. */
export function mount(el: HTMLElement, mode: string | undefined, outside: string, inside: string, draw: (section: HTMLElement) => void): void {
  el.innerHTML = ''; el.className = outside;
  for (const m of mode ? [mode] : ['light', 'dark']) {
    const s = document.createElement('section');
    s.className = inside; s.dataset.theme = m; s.setAttribute('aria-label', m);
    el.appendChild(s); draw(s);
  }
}
