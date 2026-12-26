import type { DialState } from './player.ts';

let uid = 0;
/**
 * Fills a row with a slider for each value on offer, and hides it if there are none.
 * moved gets the new number, or nothing when the viewer lets go with Escape. Call the result with the state after every drawing.
 */
export function sliders(row: HTMLElement, offered: DialState[], moved: (value: string, to?: number) => void): (now: DialState[]) => void {
  const id = `dials${++uid}`; row.hidden = !offered.length;
  row.innerHTML = offered.map((d, i) => `<label for="${id}-${i}"></label><input id="${id}-${i}" type="range" min="${d.from}" max="${d.to}" step="${d.step}"${d.role ? ` style="accent-color:var(--${d.role})"` : ''}><output for="${id}-${i}"></output>`).join('');
  const hands = [...row.querySelectorAll('input')], reads = row.querySelectorAll('output');
  row.querySelectorAll('label').forEach((l, i) => { l.textContent = offered[i].name; });
  hands.forEach((h, i) => { h.oninput = () => moved(offered[i].value, +h.value); h.onkeydown = e => { if (e.key === 'Escape') moved(offered[i].value); }; });
  return now => hands.forEach((h, i) => {
    const d = now[i];
    // The hand that holds it knows best where it is.
    if (!h.matches(':active')) h.value = String(d.at);
    h.disabled = !d.on; h.setAttribute('aria-valuetext', d.text); reads[i].textContent = d.text;
  });
}

/**
 * Dragging sideways on a picture moves the value that asks for it. The width of the picture is the whole slider.
 * A click that ends a drag chooses nothing. who says which kinds of pointer may do it.
 */
export function drags(screen: HTMLElement, state: () => DialState[], moved: (value: string, to: number) => void, who: (pointer: string) => boolean): void {
  let from: { x: number; d: DialState } | undefined, moving = false;
  screen.addEventListener('pointerdown', e => { moving = false; const d = e.button === 0 && who(e.pointerType) ? state().find(x => x.drag && x.on) : undefined; from = d && { x: e.clientX, d }; });
  screen.addEventListener('pointermove', e => {
    if (!from) { screen.style.cursor = who(e.pointerType) && state().some(d => d.drag && d.on) ? 'grab' : ''; return; }
    const { x, d } = from, by = e.clientX - x, size = d.to - d.from; if (!moving && Math.abs(by) < 6) return;
    if (!moving) { moving = true; screen.setPointerCapture(e.pointerId); }
    const raw = d.at - d.from + by / screen.clientWidth * size, at = d.drag === 'round' ? ((raw % size) + size) % size : Math.max(0, Math.min(size, raw));
    moved(d.value, Math.round((d.from + Math.round(at / d.step) * d.step) * 1e6) / 1e6);
  });
  for (const end of ['pointerup', 'pointercancel']) screen.addEventListener(end, () => { from = undefined; });
  screen.addEventListener('click', e => { if (moving) { moving = false; e.stopImmediatePropagation(); } }, true);
}
