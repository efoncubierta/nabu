import type { DialState } from './player.ts';

/** Where a value is on its slider, in whole steps from the start: at is 0 at the start, and all at the end. */
export const stepsOf = (d: { from: number; to: number; step: number }, value: number): { at: number; all: number } => { const all = Math.round((d.to - d.from) / d.step); return { at: Math.max(0, Math.min(all, Math.round((value - d.from) / d.step))), all }; };

let uid = 0;
/**
 * Fills a row with a slider for each value on offer, or a switch for each that is one, and hides it if there are none.
 * A quiet one counts in steps, so that not even its own number tells the value. moved gets the new number, or nothing when the viewer lets go with Escape. Call the result with the state after every drawing, and with true while the values move by themselves: then only the eye is told.
 */
export function sliders(row: HTMLElement, offered: DialState[], moved: (value: string, to?: number) => void): (now: DialState[], going?: boolean) => void {
  const id = `dials${++uid}`; row.hidden = !offered.length;
  const style = (d: DialState) => d.role ? ` style="${d.kind === 'switch' ? '--dial' : 'accent-color'}:var(--${d.role})"` : '';
  row.innerHTML = offered.map((d, i) => `<label for="${id}-${i}"></label>${d.kind === 'switch' ? `<button id="${id}-${i}" type="button" role="switch" aria-checked="false"${style(d)}></button>` : `<input id="${id}-${i}" type="range" ${d.quiet === undefined ? `min="${d.from}" max="${d.to}" step="${d.step}"` : `min="0" max="${stepsOf(d, d.at).all}" step="1"`}${style(d)}>`}<output for="${id}-${i}"></output>`).join('');
  const hands = [...row.querySelectorAll<HTMLInputElement | HTMLButtonElement>('input, button')], reads = row.querySelectorAll('output'); let nowIs = offered;
  row.querySelectorAll('label').forEach((l, i) => { l.textContent = offered[i].name; });
  const put = (h: HTMLInputElement, d: DialState) => { h.value = String(d.quiet === undefined ? d.at : stepsOf(d, d.at).at); };
  hands.forEach((h, i) => {
    // A switch turns over with a tap, Space or Enter, which a button does by itself.
    if (h instanceof HTMLInputElement) h.oninput = () => { const d = offered[i]; moved(d.value, d.quiet === undefined ? +h.value : Math.min(d.to, round6(d.from + +h.value * d.step))); }; else h.onclick = () => moved(offered[i].value, nowIs[i].at >= .5 ? 0 : 1);
    // While its value goes on by itself, the one with the keyboard stays where it is, or it would be read out again and again. So it catches up before a key moves it.
    h.onkeydown = e => { if (e.key === 'Escape') { moved(offered[i].value); return; } if (h instanceof HTMLInputElement) put(h, nowIs[i]); };
  });
  return (now, going) => { nowIs = now; hands.forEach((h, i) => {
    const d = now[i], has = () => (row.getRootNode() as Document | ShadowRoot).activeElement === h, mute = reads[i].hasAttribute('aria-live'); if (going && !mute) reads[i].setAttribute('aria-live', 'off'); else if (!going && mute) reads[i].removeAttribute('aria-live');
    // The hand that holds it knows best where it is.
    if (h instanceof HTMLInputElement) { if (!h.matches(':active') && !(going && has())) put(h, d); if (!going) h.setAttribute('aria-valuetext', d.quiet ?? d.text); } else h.setAttribute('aria-checked', String(d.at >= .5));
    if (h.disabled === d.on) h.disabled = !d.on; if (reads[i].textContent !== d.text) reads[i].textContent = d.text;
  }); };
}

/** The other state of a switch. */
const over = (d: DialState) => d.at >= .5 ? 0 : 1;
const round6 = (n: number) => Math.round(n * 1e6) / 1e6;

/** With more steps than this, only some of them are looked at first. */
const ALL = 1500;
/** After how many steps a handle is back at its start and goes the same way again. Nothing if it never does. */
const turnOf = (places: [number, number][]): number | undefined => { const last = places.length - 1; for (let p = 2; p <= last; p++) if (places.every(([x, y], k) => k + p > last || Math.abs(x - places[k + p][0]) + Math.abs(y - places[k + p][1]) < .01)) return p; return undefined; };
/** Where a handle is at each step, if there are not too many. While it is held only its own value moves, so they stay. */
const placesOf = ({ handle, from, to, step }: DialState): [number, number][] | undefined => { const last = Math.round((to - from) / step); return handle && last <= ALL ? Array.from({ length: last + 1 }, (_, k) => handle.where(round6(from + k * step))) : undefined; };

/**
 * Where a viewer has taken hold of a handle: the value, in steps, whose place is nearest to the pointer.
 * Dots on a line and hands round a face are the same to it. A full turn starts again at its first step.
 * A hand that goes round more than once is in the same place many times. Then it goes the short way from where it is, on past the top or back, and stops at the ends of the slider.
 */
export function nearest(d: DialState, at: [number, number], places = placesOf(d)): number {
  const { handle, from, step } = d; if (!handle) return d.at;
  const last = Math.round((d.to - from) / step), end = d.drag === 'round' ? last - 1 : last, value = (k: number) => round6(from + k * step);
  if (places) {
    const turn = turnOf(places) ?? (d.drag === 'round' ? last : undefined);
    if (turn) {
      const now = stepsOf(d, d.at).at, wrap = (k: number, n: number) => (k % n + n) % n; let best = now, near = Infinity;
      for (let i = 0; i <= turn; i++) { const k = now + (i % 2 ? 1 : -1) * Math.ceil(i / 2), [x, y] = places[wrap(k, turn)], g = (x - at[0]) ** 2 + (y - at[1]) ** 2; if (g < near - 1e-6) { near = g; best = k; } }
      return value(d.drag === 'round' ? wrap(best, last) : Math.max(0, Math.min(last, best)));
    }
  }
  const gap = (k: number) => { const [x, y] = handle.where(value(k)); return (x - at[0]) ** 2 + (y - at[1]) ** 2; };
  const jump = Math.max(1, Math.ceil(end / 96)); let best = 0, near = Infinity;
  const look = (a: number, b: number, by: number) => { for (let k = Math.max(0, a); k <= Math.min(end, b); k += by) { const g = gap(k); if (g < near) { near = g; best = k; } } };
  look(0, end, jump); if (jump > 1) { const c = best; look(c - jump, c + jump, 1); }
  return value(best);
}

/** What a key does to a value that has the keyboard: one step with the arrows, the ends with Home and End. Enter and Space turn a switch over. Nothing for any other key. */
export function keyed(d: DialState, key: string): number | undefined {
  if (d.kind === 'switch' && (key === 'Enter' || key === ' ')) return over(d);
  const by = key === 'ArrowRight' || key === 'ArrowUp' ? 1 : key === 'ArrowLeft' || key === 'ArrowDown' ? -1 : 0, size = d.to - d.from;
  if (key === 'Home') return d.from; if (key === 'End') return d.to; if (!by) return undefined;
  // From between two steps, where a value that went on by itself can be, it goes to the next one.
  const k = (d.at - d.from) / d.step, raw = d.from + (by > 0 ? Math.floor(k + 1e-6) + 1 : Math.ceil(k - 1e-6) - 1) * d.step;
  return round6(d.drag === 'round' && size > 0 ? d.from + ((raw - d.from) % size + size) % size : Math.max(d.from, Math.min(d.to, raw)));
}

/**
 * Dragging sideways on a picture moves the value that asks for it. The width of the picture is the whole slider.
 * Taking hold of a handle drawn in the picture moves it to where the pointer is, with any kind of pointer.
 * A switch in the picture is turned over by a click or a tap. A click that ends a drag chooses nothing. who says which kinds of pointer may drag sideways.
 */
export function drags(screen: HTMLElement, state: () => DialState[], moved: (value: string, to: number) => void, who: (pointer: string) => boolean): void {
  let from: { x: number; d: DialState } | undefined, held: DialState | undefined, grip = 0, places: ReturnType<typeof placesOf>, moving = false;
  const hand = (n: EventTarget | null) => (n as Element | null)?.closest?.<SVGElement>('[data-dial]')?.dataset;
  const turns = (name: string | undefined) => name === undefined ? undefined : state().find(x => x.value === name && x.on && x.kind === 'switch');
  // A finger on a handle is not a scroll.
  screen.addEventListener('touchstart', e => { const it = hand(e.target); if (it && !turns(it.dial)) e.preventDefault(); }, { passive: false });
  screen.addEventListener('pointerdown', e => {
    moving = false; held = undefined; from = undefined; if (e.button !== 0) return;
    const it = hand(e.target); if (turns(it?.dial)) return; grip = +(it?.grip ?? 0); places = undefined; held = it && state().find(x => x.value === it.dial && x.on && x.handle);
    if (held) { screen.setPointerCapture(e.pointerId); return; }
    const d = who(e.pointerType) ? state().find(x => x.drag && x.on) : undefined; from = d && { x: e.clientX, d };
  });
  screen.addEventListener('pointermove', e => {
    if (held) {
      // The picture is drawn again after every move, so ask where its page is each time.
      const svg = screen.querySelector('svg'), m = svg?.getScreenCTM(); if (!m) return;
      const p = new DOMPoint(e.clientX, e.clientY).matrixTransform(m.inverse()), d = state().find(x => x.value === held!.value && x.on); if (!d) return;
      const mine = grip ? { ...d, handle: d.more?.[grip - 1] } : d; places ??= placesOf(mine);
      moving = true; moved(d.value, nearest(mine, [p.x, p.y], places)); return;
    }
    if (!from) { screen.style.cursor = who(e.pointerType) && state().some(d => d.drag && d.on) ? 'grab' : ''; return; }
    const { x, d } = from, by = e.clientX - x, size = d.to - d.from; if (!moving && Math.abs(by) < 6) return;
    if (!moving) { moving = true; screen.setPointerCapture(e.pointerId); }
    const raw = d.at - d.from + by / screen.clientWidth * size, at = d.drag === 'round' ? ((raw % size) + size) % size : Math.max(0, Math.min(size, raw));
    moved(d.value, round6(d.from + Math.round(at / d.step) * d.step));
  });
  for (const end of ['pointerup', 'pointercancel']) screen.addEventListener(end, () => { from = undefined; held = undefined; });
  screen.addEventListener('click', e => { const d = !moving && turns(hand(e.target)?.dial); if (!moving && !d) return; moving = false; e.stopImmediatePropagation(); if (d) moved(d.value, over(d)); }, true);
}
