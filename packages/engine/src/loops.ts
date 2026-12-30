import type { Film, RunState, Viewer } from './player.ts';

/** A value of a board that goes on by itself, such as the hour of a day that goes round. */
export interface Loop {
  /** Where it goes from, and to where. The value that the board has in a step is where it starts, so that has to be between them. */ from: number; to: number;
  /** How long it takes from one to the other. */ seconds: number;
  /** True goes back the way it came, and there and back again. Left out, it starts again from the beginning, so both ends have to look the same, as in a full turn. */ back?: true;
  /** True starts again from the beginning although it looks different there: the picture jumps, once each time round. */ jump?: true;
  /** For how many seconds it stays at each end, so that it can be looked at. */ wait?: number;
  /** What it stops on when a viewer stops it, such as 1 for things that are given out one by one. Left out, the step of its slider, or wherever it is. */ step?: number;
  /** The steps it goes on in, counting from 1. Left out, every step where something that it moves is on screen. */ steps?: number[];
  /** Takes the place of the step's caption while it goes on, so it has to be true all the way round. Left out, the one of the step stays, and has to be true all the way round too. */ say?: string[];
}

/** Where a value is after going on for some seconds, from where it began. The same seconds, the same place. */
export function loopAt({ from, to, seconds, back, wait = 0 }: Loop, began: number, ran: number): number {
  if (!(ran > 0)) return began;
  const size = to - from, t = ((began - from) / size * seconds + ran) % roundOf({ from, to, seconds, back, wait });
  if (t < seconds) return from + size * t / seconds; if (t < seconds + wait) return to;
  return back && t < 2 * seconds + wait ? to - size * (t - seconds - wait) / seconds : from;
}
/** How long it takes until it is again where it was, going the same way. */
export const roundOf = ({ seconds, back, wait = 0 }: Loop): number => back ? 2 * (seconds + wait) : seconds + 2 * wait;
/** The nearest place where it can stop. */
export const stopAt = ({ from, to }: Loop, step: number | undefined, at: number, first = from): number => step ? Math.max(from, Math.min(to, Math.round((first + Math.round((at - first) / step) * step) * 1e6) / 1e6)) : at;

/** Numbers that say where something is may differ by this many pixels, and nobody sees it. What is said in words may not differ at all. */
const NEAR = 3;
/** Whether two pictures look different: other things in them, other words, or the same things somewhere else. */
export function parted(a: string, b: string): boolean {
  const cut = (s: string) => s.split(/(<[^>]*>)/), [x, y] = [cut(a), cut(b)]; if (x.length !== y.length) return true;
  const number = /-?\d+(?:\.\d+)?/g, off = (p: string, q: string) => {
    if (p.replace(number, '#') !== q.replace(number, '#')) return true;
    const m = [...p.matchAll(number)], n = q.match(number) ?? [];
    return m.some((z, k) => {
      const d = Math.abs(Number(z[0]) - Number(n[k])), before = p.slice(0, z.index);
      return /rotate\($/.test(before) ? Math.min(d % 360, 360 - d % 360) > 2 : d > (/scale\([^)]*$/.test(before) ? .03 : /opacity="$/.test(before) ? .1 : NEAR);
    });
  };
  return x.some((p, k) => p !== y[k] && (!p.startsWith('<') || off(p, y[k])));
}
/** How often a moment is looked at, for each second: more than any flash that matters, and never in time with one. */
const LOOKS = 37;
/**
 * What would flash or shake more than three times in a second, if anything: it comes and goes, its colour does, or it leaps there and back.
 * at says how things are after some seconds, as numbers for each of which a tenth is a change to see, and once is how long it takes to go round.
 */
export function tremble(once: number, at: (seconds: number) => Map<string, number>): string | undefined {
  // A long way round is looked at here and there, a second and a bit at a time.
  const long = once > 20, starts = long ? Array.from({ length: 20 }, (_, k) => once * k / 20) : [0], size = long ? 1.2 : Math.max(once + 1, 2);
  for (const start of starts) {
    /** For each thing and each way it can change: where it turned last, which way it goes, and when it turned. */
    const ways = new Map<string, { least: number; most: number; up?: boolean; turned: number[] }>();
    for (let k = 0; k <= size * LOOKS; k++) {
      const sec = k / LOOKS;
      for (const [key, n] of at(start + sec)) {
        const w = ways.get(key); if (!w) { ways.set(key, { least: n, most: n, turned: [] }); continue; }
        w.least = Math.min(w.least, n); w.most = Math.max(w.most, n);
        const up = n - w.least >= .1 && w.up !== true ? true : w.most - n >= .1 && w.up !== false ? false : undefined; if (up === undefined) continue;
        w.up = up; w.least = w.most = n; w.turned.push(sec); const t = w.turned; if (t.length > 6 && sec - t[t.length - 7] <= 1) return key.slice(0, key.lastIndexOf(' '));
      }
    }
  }
  return undefined;
}

/** Whatever moves by itself on a page stops when the page gets this event, whichever program put it there. A page can send it too. */
export const HALT = 'nabu:halt';
/** How much of the time between two pictures may go into drawing one. The rest is for the page, and for whoever is touching it. */
const SHARE = 1 / 3;

/** What a player gives, for its values to go on by themselves. */
export interface Stage {
  /** What it shows, and where in it. */ film(): Film; time(): number;
  /** Whether nothing else is moving there: no step on its way, no slide leaving. */ ready(): boolean;
  /** The values that the viewer moved, and a way to let go of some, because they go on from there. */ values(): Viewer['values']; free(names: string[]): void;
  /** Draws it again: whole, or as the next moment of what goes on, which nobody but the eye may notice. */ show(): void; next(): void;
  /** Says something to a screen reader, once. */ tell(text: string): void;
}
/** Values that go on by themselves, in one player. */
export interface Mover {
  /** What a picture has to know of it. */ look(): { ran?: number; began?: Record<string, number> };
  /** Whether it is going on now. */ on(): boolean;
  /** After every whole drawing: starts it if it is time, and says so on the button. */ after(): void;
  /** Another step or another slide: everything starts from the values there. */ anew(): void;
  /** The viewer asks for it, also whoever wants less motion, and stops it. */ start(): void; halt(): void;
  /** The viewer is doing something else here, such as choosing. It stays where it is, until the button or another step. True puts the values of the step back. */ hold(back?: boolean): void;
  /** A film that was playing ends, or stops halfway, and its values go on from there, or stay. */ take(now: RunState[], stay?: boolean): void;
}

/**
 * Lets the values of a film that go on by themselves do so, and stops them. button is the one that stops them and lets them go on, and is hidden where nothing does.
 * It goes on only while somebody can see it, and starts by itself for nobody who asked for less motion.
 */
export function mover(screen: HTMLElement, button: HTMLButtonElement, words: { halt: string; move: string }, stage: Stage): Mover {
  const less = matchMedia('(prefers-reduced-motion: reduce)');
  /** asked: the viewer stopped it, for as long as they like. held: they are looking at something in this step. */
  let stopped: 'asked' | 'held' | undefined = less.matches ? 'asked' : undefined, look: ReturnType<Mover['look']> = {}, going = false, seen = false, pressed = false, turn = 0, told = false;
  const viewer = (): Viewer => ({ values: stage.values(), ...look }), runs = (): RunState[] => stage.film().runs?.(stage.time(), viewer()) ?? [], here = () => stage.ready() ? runs().filter(r => r.on) : [];
  /** Where each of them is now, or where it stops. */
  const places = (stop: boolean) => Object.fromEntries(here().map(r => [r.value, stop ? r.stop : r.at]));
  const go = () => {
    const mine = ++turn; let last = performance.now(), drawn = last, gap = 0; going = true;
    // A message comes after the page has been laid out and painted, so it knows what a picture really cost.
    const { port1, port2 } = new MessageChannel(); let began = 0; port1.onmessage = () => { const cost = performance.now() - began; gap = gap ? gap * .8 + cost / SHARE * .2 : cost / SHARE; };
    const tick = (now: number) => {
      if (mine !== turn || !going) { port1.close(); return; }
      if (!screen.isConnected || !seen || document.hidden) { going = false; port1.close(); return; }
      requestAnimationFrame(tick); if (!pressed) look = { ...look, ran: look.ran! + Math.max(0, Math.min(.1, (now - last) / 1000)) }; last = now;
      if (pressed || now - drawn < gap - 1) return;
      drawn = now; began = performance.now(); stage.next(); port2.postMessage(0);
    };
    requestAnimationFrame(tick);
  };
  const says = () => { const all = stage.film().runs, some = here().length > 0; button.hidden = !all; button.disabled = !some; const text = going ? words.halt : words.move; if (button.textContent !== text) button.textContent = text; };
  const after = () => {
    const all = here();
    if (all.length && !stopped && seen && !document.hidden) { if (!going) { if (look.ran === undefined) look = { ran: 0, began: places(false) }; go(); const say = all.find(r => r.say)?.say; if (say && !told) { told = true; stage.tell(say.join(' ')); } } } else going = false;
    says();
  };
  /** Stops it where it is, or on the step next to that. */
  const stop = (why: 'asked' | 'held') => { stopped = stopped === 'asked' ? stopped : why; if (look.ran !== undefined && look.ran > 0) look = { ran: 0, began: { ...look.began, ...places(true) } }; const was = going; going = false; turn++; return was; };
  const start = () => {
    const names = here().map(r => r.value); if (!names.length || going) return;
    // What the viewer moved goes on from there.
    look = { ran: 0, began: places(false) }; stage.free(names); stopped = undefined; stage.show();
  };
  const halt = () => { if (stop('asked')) stage.show(); else says(); };
  button.onclick = () => { if (going) document.dispatchEvent(new Event(HALT)); else start(); };
  const listen = (on: 'addEventListener' | 'removeEventListener') => { document[on](HALT, all); document[on]('visibilitychange', wake); };
  // A player that left its page is forgotten.
  const all = () => { if (screen.isConnected) halt(); else listen('removeEventListener'); }, wake = () => { if (screen.isConnected) after(); else listen('removeEventListener'); };
  listen('addEventListener');
  new IntersectionObserver(e => { seen = e.at(-1)!.isIntersecting; after(); }).observe(screen);
  less.addEventListener('change', () => { if (less.matches) halt(); });
  // Nothing slips away from under a finger: what is pressed waits until it is let go.
  const release = () => { for (const end of ['pointerup', 'pointercancel']) removeEventListener(end, release, true); setTimeout(() => { pressed = false; }); };
  screen.addEventListener('pointerdown', () => { pressed = true; for (const end of ['pointerup', 'pointercancel']) addEventListener(end, release, true); }, true);
  return {
    look: () => look, on: () => going, after, start, halt,
    anew() { going = false; told = false; turn++; look = {}; if (less.matches) stopped = 'asked'; else if (stopped === 'held') stopped = undefined; },
    hold(back) { stop('held'); if (back) look = {}; }, take(now, stay) { const all = now.filter(r => r.on); if (all.length) look = { ran: 0, began: Object.fromEntries(all.map(r => [r.value, stay ? r.stop : r.at])) }; if (stay) stopped ??= 'held'; },
  };
}

/** Puts something new after what a live region says, so that only this is read, and what was there isn't cut off. */
export const heard = (live: HTMLElement, text: string): void => { const it = document.createElement('span'); it.textContent = ` ${text}`; live.append(it); };

const NAMES = ['data-id', 'data-dial', 'data-grip'], nameOf = (n: Node) => n instanceof Element ? n.tagName + NAMES.map(k => `|${n.getAttribute(k) ?? ''}`).join('') : n.nodeName;
/** Makes the children of old, from one up to another, into those of next. */
function children(old: Node, first: ChildNode | null, end: ChildNode | null, next: Node): void {
  let a = first; const later = (name: string) => { for (let n = a?.nextSibling ?? null; n && n !== end; n = n.nextSibling) if (nameOf(n) === name) return true; return false; };
  const drop = () => { const gone = a!; a = gone.nextSibling; gone.remove(); };
  for (let b = next.firstChild; b;) {
    const then = b.nextSibling, name = nameOf(b);
    // Nothing is moved, because what moves loses the keyboard. What is gone goes, and what is new comes in between.
    if (a !== end && nameOf(a!) !== name && later(name)) while (nameOf(a!) !== name) drop();
    if (a !== end && nameOf(a!) === name) { if (a instanceof Element) patch(a, b as Element); else if (a!.nodeValue !== b.nodeValue) a!.nodeValue = b.nodeValue; a = a!.nextSibling; } else old.insertBefore(b, a);
    b = then;
  }
  while (a !== end) drop();
}
/** What a picture says of itself stays as it was while it moves: whoever hears it would be told sixty times a second. */
function patch(old: Element, next: Element): void {
  for (const { name, value } of [...next.attributes]) if (!name.startsWith('aria-') && old.getAttribute(name) !== value) old.setAttribute(name, value);
  for (const { name } of [...old.attributes]) if (!name.startsWith('aria-') && !next.hasAttribute(name)) old.removeAttribute(name);
  children(old, old.firstChild, null, next);
}
/** For each picture on a screen, the pieces it was drawn from, and the first thing of each one, if it has any. */
const pieces = new WeakMap<Element, { art: string[]; first: (ChildNode | null)[] }>();
/**
 * Makes the picture on the screen into its next moment, and touches only what changed. What has the keyboard keeps it, and a press that began goes on.
 * all is what the picture is made of, from back to front.
 */
export function repaint(screen: Element, all: string[]): void {
  const svg = screen.firstElementChild; if (!svg) return;
  const read = (art: string) => { const t = document.createElement('template'); t.innerHTML = `<svg>${art}</svg>`; return t.content.firstChild!; };
  const was = pieces.get(svg);
  if (was && was.art.length === all.length) {
    let end: ChildNode | null = null;
    for (let k = all.length - 1; k >= 0; k--) {
      if (all[k] !== was.art[k]) {
        const before = was.first[k] ? was.first[k]!.previousSibling : end ? end.previousSibling : svg.lastChild;
        children(svg, was.first[k] ?? end, end, read(all[k])); was.art[k] = all[k];
        const now = before ? before.nextSibling : svg.firstChild; was.first[k] = now === end ? null : now;
      }
      end = was.first[k] ?? end;
    }
    return;
  }
  // The first time, or with other pieces, all of it.
  const counts = all.map(art => art ? read(art).childNodes.length : 0); children(svg, svg.firstChild, null, read(all.join('')));
  let n = svg.firstChild; pieces.set(svg, { art: [...all], first: counts.map(c => { const first = c ? n : null; for (let k = 0; k < c; k++) n = n!.nextSibling; return first; }) });
}
