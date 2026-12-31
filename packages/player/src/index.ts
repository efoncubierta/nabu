import type { Control } from '../../engine/src/player.ts';
import type { Run } from '../../engine/src/slides.ts';
import playerCss from '../../engine/src/player.css';
import slidesCss from '../../engine/src/slides.css';
import { type Material, material } from './material.ts';

/**
 * Shows materials in any web page. A material is a folder of plain files, on any host.
 * There are two elements, nabu-scene and nabu-slides, and `load` for everything else.
 */

export { type About, FORMAT, type Material, type Picture } from './material.ts';

/** For a drawing in a text: its steps by name, its sliders and what somebody chose, and no more than that. One of a single step is only a picture that answers. */
const FEW = `:host([controls=few]) :is(.reel, .dials, .about) { border-top: 1px solid var(--line); } :host([controls=few]) .about.hint { display: none; } :host([controls=few]) .about { min-height: 0; }
:host([controls=few]) .reel :is(.play, input, .clock) { display: none; } :host([controls=few]) :is([data-steps="1"], [data-named]) .reel .next { display: none; } :host([controls=few]) :is([data-steps="1"], [data-named]) .reel:not(:has(.move:not([hidden]))) { display: none; }
:host([controls=few]) .steps { padding-top: 14px; border-top: 1px solid var(--line); } :host([controls=few]) :is(.reel, .steps) button { border: 1px solid var(--muted); border-radius: 8px; } :host([controls=few]) .dials input { accent-color: var(--ink); }`;

const loaded = new Map<string, Promise<Material>>();
/** Reads a material once, however often it is asked for. src is its folder. */
export function load(src: string): Promise<Material> {
  const url = new URL(src.replace(/\/?(material\.json)?$/, '/'), document.baseURI).href;
  let it = loaded.get(url);
  if (!it) { it = material(url, [playerCss, slidesCss]); loaded.set(url, it); it.catch(() => loaded.delete(url)); } // a failure may be the network, so it can be tried again
  return it;
}

// On a server there are no elements. Importing this there does nothing.
const Base = (globalThis.HTMLElement ?? class {}) as typeof HTMLElement;

/** What the elements share: they load, follow the theme, and leave their content in place until there is something better. */
abstract class Shown<A> extends Base {
  static observedAttributes = ['src', 'theme', 'scene', 'deck'];
  protected control?: A;
  #turn = 0; #dark = globalThis.matchMedia?.('(prefers-color-scheme: dark)'); #box?: HTMLElement; #theme = () => { if (this.#box) this.#box.dataset.theme = ['light', 'dark'].includes(this.getAttribute('theme') ?? '') ? this.getAttribute('theme')! : this.#dark!.matches ? 'dark' : 'light'; };
  protected abstract what: 'scene' | 'deck';
  protected abstract make(m: Material, el: HTMLElement, id: string): Promise<A>;
  protected begin(_: A): void {}

  connectedCallback() { if (!this.shadowRoot) this.attachShadow({ mode: 'open' }).innerHTML = '<slot></slot>'; this.#dark!.addEventListener('change', this.#theme); this.#show(); }
  disconnectedCallback() { this.#turn++; this.#dark!.removeEventListener('change', this.#theme); }
  attributeChangedCallback(name: string, was: string | null, now: string | null) { if (!this.isConnected || was === now) return; if (name === 'theme') this.#theme(); else if (name === 'src' || name === this.what) this.#show(); }

  async #show() {
    const mine = ++this.#turn, src = this.getAttribute('src'), id = this.getAttribute(this.what) ?? ''; if (!src || !this.shadowRoot) return;
    this.control = undefined;
    try {
      const m = await load(src), root = this.shadowRoot; if (mine !== this.#turn) return;
      const sheet = document.createElement('style'), box = document.createElement('section'); box.className = `nabu ${this.what}`; box.lang = m.about.lang;
      // The colours of a style are for a whole page. Here they stay inside, so the page can still style the element with its own.
      sheet.textContent = `:host { display: block; } :host([hidden]) { display: none; } .nabu { background: var(--bg); color: var(--ink); font: 17px/1.5 var(--font-body); } :host(nabu-slides) { position: relative; aspect-ratio: 3 / 2; } .nabu.deck { position: absolute; inset: 0; height: auto; } @media (max-width: 600px) { :host(nabu-slides) { aspect-ratio: 3 / 5; } } .nabu[hidden] { display: none; }\n${m.css.replaceAll(':root', '.nabu')}\n${FEW}`;
      // It is drawn out of sight first, so a failure leaves the page as it was.
      box.hidden = true; const [slot] = root.querySelectorAll('slot'), old = this.#box; this.#box = box; this.#theme(); root.append(sheet, box);
      try { const control = await this.make(m, box, id), all = (control as { steps?(): number }).steps?.(); if (all) box.dataset.steps = String(all); if (box.querySelector('.steps')) box.dataset.named = ''; if (mine !== this.#turn) { sheet.remove(); box.remove(); return; } this.control = control; } catch (e) { sheet.remove(); box.remove(); this.#box = old; throw e; }
      root.replaceChildren(sheet, box); box.hidden = false; slot?.remove(); this.begin(this.control);
      this.dispatchEvent(new CustomEvent('ready'));
    } catch (e) {
      if (mine !== this.#turn) return;
      console.error(`nabu: ${(e as Error).message}`); this.dispatchEvent(new CustomEvent('failed', { detail: { message: (e as Error).message } }));
    }
  }
}

/** <nabu-scene src="/materials/water" scene="water/the-water-cycle">. It starts at `step`, if there is one. With controls="few" it has no more under it than a drawing in a text needs. */
export class NabuScene extends Shown<Control> {
  protected what = 'scene' as const;
  protected make(m: Material, el: HTMLElement, id: string) { return m.scene(el, id); }
  protected begin(c: Control) { const n = Number(this.getAttribute('step')); if (n) c.go(n); }
  get step(): number { return this.control?.step() ?? 0; }
  get steps(): number { return this.control?.steps() ?? 0; }
  go(step: number) { this.control?.go(step); }
  play() { this.control?.play(); }
  pause() { this.control?.pause(); }
  /** Lets the values that go on by themselves do so, and stops them. */
  run() { this.control?.run(); }
  halt() { this.control?.halt(); }
  get running(): boolean { return this.control?.running() ?? false; }
  choose(id?: string) { this.control?.choose(id); }
  turn(value: string, to?: number) { this.control?.turn(value, to); }
  /** Every value that a viewer can move, as it is now. */
  get values(): Record<string, number> { return this.control?.values() ?? {}; }
}

/** <nabu-slides src="/materials/water" deck="where-rain-comes-from">. It takes a height that fits its width, unless the page gives it one. */
export class NabuSlides extends Shown<Run> {
  protected what = 'deck' as const;
  protected make(m: Material, el: HTMLElement, id: string) { return m.slides(el, id); }
  /** Where it is. Both count from 0. */
  get place() { return this.control?.place(); }
  go(slide: number, stop = 0) { this.control?.go({ slide, stop }); }
  next() { this.control?.next(); }
  back() { this.control?.back(); }
  /** Lets the values that go on by themselves do so, and stops them. */
  run() { this.control?.run(); }
  halt() { this.control?.halt(); }
  get running(): boolean { return this.control?.running() ?? false; }
}

for (const [name, element] of Object.entries({ 'nabu-scene': NabuScene, 'nabu-slides': NabuSlides })) if (globalThis.customElements && !customElements.get(name)) customElements.define(name, element);
