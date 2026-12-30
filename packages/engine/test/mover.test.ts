// What a page does with a value that goes on by itself: when it starts, who stops it, how often it draws, and what a drawing leaves alone.
// There is no browser here, so the few things of one that this needs are made below, with a clock that only the test moves.
import assert from 'node:assert/strict';
import { beforeEach, test } from 'node:test';
import { HALT, type Stage, mover, repaint } from '../src/loops.ts';

/** A node with just enough of the DOM, which counts what is written on it. */
class Node1 {
  parent?: Node1; childNodes: Node1[] = []; map = new Map<string, string>(); nodeValue: string | null = null; touched = 0; nodeName: string;
  constructor(name: string) { this.nodeName = name; }
  get tagName() { return this.nodeName; } get firstChild() { return this.childNodes[0] ?? null; } get lastChild() { return this.childNodes.at(-1) ?? null; } get firstElementChild() { return this.childNodes.find(n => n instanceof Element1) ?? null; }
  get nextSibling(): Node1 | null { const all = this.parent?.childNodes ?? []; return all[all.indexOf(this) + 1] ?? null; } get previousSibling(): Node1 | null { const all = this.parent?.childNodes ?? []; return all[all.indexOf(this) - 1] ?? null; }
  remove() { if (this.parent) this.parent.childNodes = this.parent.childNodes.filter(n => n !== this); this.parent = undefined; }
  insertBefore(n: Node1, at: Node1 | null) { n.remove(); this.childNodes.splice(at ? this.childNodes.indexOf(at) : this.childNodes.length, 0, n); n.parent = this; }
  get attributes() { return [...this.map].map(([name, value]) => ({ name, value })); } getAttribute(k: string) { return this.map.get(k) ?? null; } hasAttribute(k: string) { return this.map.has(k); } setAttribute(k: string, v: string) { this.touched++; this.map.set(k, v); } removeAttribute(k: string) { this.touched++; this.map.delete(k); }
  get text(): string { return this.nodeValue ?? `<${this.nodeName}${this.attributes.map(a => ` ${a.name}="${a.value}"`).join('')}>${this.childNodes.map(n => n.text).join('')}</${this.nodeName}>`; }
}
class Element1 extends Node1 { content = this; set innerHTML(art: string) { this.childNodes = []; let at: Node1 = this; for (const m of art.matchAll(/<\/(\w+)>|<(\w+)((?: [\w-]+="[^"]*")*)(\/?)>|([^<]+)/g)) { if (m[1]) { at = at.parent!; continue; } const n = m[2] ? new Element1(m[2]) : new Node1('#text'); if (m[5]) n.nodeValue = m[5]; for (const a of (m[3] ?? '').matchAll(/([\w-]+)="([^"]*)"/g)) n.map.set(a[1], a[2]); n.parent = at; at.childNodes.push(n); if (m[2] && !m[4]) at = n; } } }

let now = 0, frames: ((t: number) => void)[] = [], less = false, sights: ((e: object[]) => void)[] = []; const real = performance.now.bind(performance);
const page = Object.assign(new EventTarget(), { hidden: false, createElement: (n: string) => new Element1(n) });
Object.assign(globalThis, { Element: Element1, document: page, matchMedia: () => Object.assign(new EventTarget(), { get matches() { return less; } }), requestAnimationFrame: (f: (t: number) => void) => frames.push(f), addEventListener() {}, removeEventListener() {}, MessageChannel: class { port1 = { onmessage() {}, close() {} }; port2 = { postMessage: () => { setTimeout(() => this.port1.onmessage()); } }; }, IntersectionObserver: class { constructor(f: (e: object[]) => void) { sights.push(f); } observe() {} } });
beforeEach(() => { now = 0; frames = []; less = false; sights = []; page.hidden = false; performance.now = () => now; });
test.after(() => { performance.now = real; });
/** Some frames of a screen, one each 16 ms or so. The turn of a message comes in between, as in a browser. */
const pass = async (n: number) => { for (let i = 0; i < n; i++) { now += 1000 / 60; const all = frames; frames = []; const at = now; all.forEach(f => f(at)); await new Promise(r => setTimeout(r)); await new Promise(r => setTimeout(r)); } };
const one = (more: Partial<Stage> = {}) => {
  let say: string[] | undefined; const told: string[] = []; let drawn = 0, whole = 0, values: Record<string, number> | undefined, at = 0; const button = { hidden: true, disabled: false, textContent: '', onclick: undefined as any }, screen: any = Object.assign(new EventTarget(), { isConnected: true });
  const film: any = { runs: (_: number, v: any) => [{ value: 'x', on: true, at: v.values?.x ?? (v.began?.x ?? 2) + (v.ran ?? 0), stop: Math.round((v.began?.x ?? 2) + (v.ran ?? 0)), say }] };
  const m = mover(screen, button as any, { halt: 'Stop', move: 'Start' }, { film: () => film, time: () => at, ready: () => true, values: () => values, free: () => { values = undefined; }, show: () => { whole++; m.after(); }, next: () => { drawn++; }, tell: (text: string) => { told.push(text); }, ...more });
  const sight = sights.at(-1)!; m.after(); return { m, button, screen, told, says(text: string) { say = [text]; }, see: (is = true) => sight([{ isIntersecting: is }]), get drawn() { return drawn; }, get whole() { return whole; }, set values(v: any) { values = v; } };
};

test('it starts once somebody can see it, and stops while nobody can', async () => {
  const a = one(); assert.equal(a.m.on(), false); assert.equal(a.button.textContent, 'Start'); a.see(); assert.equal(a.m.on(), true); assert.equal(a.button.textContent, 'Stop'); assert.equal(a.button.hidden, false);
  await pass(60); assert.ok(a.drawn > 50, `${a.drawn} pictures`); assert.ok(Math.abs(a.m.look().ran! - 1) < .1);
  a.see(false); const { drawn } = a, { ran } = a.m.look(); await pass(10); assert.equal(a.drawn, drawn); a.see(); await pass(2); assert.ok(a.m.look().ran! - ran! < .05, 'it goes on from where it was');
  page.hidden = true; page.dispatchEvent(new Event('visibilitychange')); assert.equal(a.m.on(), false); page.hidden = false; page.dispatchEvent(new Event('visibilitychange')); assert.equal(a.m.on(), true);
  a.screen.isConnected = false; await pass(3); assert.equal(a.m.on(), false); assert.equal(frames.length, 0, 'nothing is left behind');
});

test('nothing starts for whoever asked for less motion, unless they press the button, and then only there', async () => {
  less = true; const a = one(); a.see(); assert.equal(a.m.on(), false); assert.equal(a.button.textContent, 'Start'); assert.deepEqual(a.m.look(), {}, 'they see the picture of the step');
  a.button.onclick(); assert.equal(a.m.on(), true); a.m.anew(); a.m.after(); assert.equal(a.m.on(), false);
});

test('one button stops all that moves on the page, and starts only its own', async () => {
  const a = one(), b = one(); a.see(); b.see(); await pass(30); a.button.onclick(); assert.deepEqual([a.m.on(), b.m.on()], [false, false]); assert.equal(a.m.look().began!.x, 2 + Math.round(.5), 'it stops on a step'); assert.equal(a.whole, 1);
  b.m.anew(); b.m.after(); assert.equal(b.m.on(), false, 'it stays so in the next step'); a.button.onclick(); assert.deepEqual([a.m.on(), b.m.on()], [true, false]);
  page.dispatchEvent(new Event(HALT)); assert.equal(a.m.on(), false, 'the page can do it too');
});

test('it waits for whoever chooses something or moves it, until the next step or the button', async () => {
  const a = one(); a.see(); await pass(5); a.m.hold(); a.m.after(); assert.equal(a.m.on(), false); a.m.anew(); a.m.after(); assert.equal(a.m.on(), true);
  a.m.hold(); a.values = { x: 9 }; a.m.start(); assert.equal(a.m.look().began!.x, 9, 'it goes on from where they left it'); assert.equal(a.m.on(), true);
  a.m.halt(); a.m.hold(); a.m.anew(); a.m.after(); assert.equal(a.m.on(), false, 'what was asked for is stronger'); a.m.start(); a.m.hold(true); assert.deepEqual(a.m.look(), {});
});

test('while something is pressed nothing slips away', async () => {
  const a = one(); a.see(); await pass(5); a.screen.dispatchEvent(new Event('pointerdown')); const { ran } = a.m.look(), { drawn } = a; await pass(20); assert.equal(a.m.look().ran, ran); assert.equal(a.drawn, drawn); assert.equal(a.m.on(), true);
});

test('what it says is heard once in a step, when it starts, and not each time round', async () => {
  const a = one(); a.says('Round it goes.'); a.m.after(); assert.deepEqual(a.told, []); a.see(); assert.deepEqual(a.told, ['Round it goes.']); await pass(60); a.see(false); a.see(); a.m.halt(); a.m.start(); assert.equal(a.told.length, 1);
  a.m.anew(); a.m.after(); assert.equal(a.told.length, 2, 'another step says it again');
  less = true; const b = one(); b.says('Round.'); b.see(); assert.deepEqual(b.told, []); b.button.onclick(); assert.deepEqual(b.told, ['Round.']);
});

test('a slow computer gets fewer pictures, at the same pace', async () => {
  const drawn: number[] = [], a = one({ next: () => { drawn.push(now); now += 20; } }); a.see(); await pass(150); const gaps = drawn.slice(5).map((t, i, l) => i ? t - l[i - 1] : 60); assert.ok(Math.min(...gaps) >= 56, `20 ms of work each ${Math.min(...gaps)}`);
  assert.ok(Math.abs(a.m.look().ran! - now / 1000) < .15, 'the value keeps time');
});

test('the next moment touches only what changed, and keeps what has the keyboard', () => {
  const screen: any = new Element1('div'), bits = (x: number, more = '') => ['<rect width="9"/>', `<g data-id="a" tabindex="0" aria-label="at ${x}"><path d="M${x}"/></g>`, more, '<g data-id="b" aria-label="b"><text>same</text></g>', `<text>${x}</text>`];
  const draw = (all: string[]) => `<svg aria-label="All">${all.join('')}</svg>`; screen.innerHTML = draw(bits(1)); const [rect, a, b, text] = screen.firstChild.childNodes;
  repaint(screen, bits(2)); repaint(screen, bits(3)); const same = (all: any[]) => all.forEach((n, i) => assert.equal(n, [rect, a, b, text][i])); same(screen.firstChild.childNodes);
  assert.equal(a.childNodes[0].getAttribute('d'), 'M3'); assert.equal(text.childNodes[0].nodeValue, '3'); assert.equal(a.getAttribute('aria-label'), 'at 1', 'nobody is told on each picture'); assert.equal(rect.touched + b.touched, 0);
  repaint(screen, bits(3, '<circle r="1"/><circle r="2"/>')); assert.equal(screen.firstChild.childNodes.length, 6); assert.equal(screen.firstChild.childNodes[2].getAttribute('r'), '1'); assert.equal(screen.firstChild.childNodes[4], b);
  repaint(screen, bits(4, '')); same(screen.firstChild.childNodes); assert.equal(screen.firstChild.childNodes.length, 4); repaint(screen, bits(5, '<circle r="3"/>')); assert.equal(screen.firstChild.childNodes[2].getAttribute('r'), '3');
  repaint(screen, bits(6).slice(0, 4)); assert.equal(screen.firstChild.childNodes.length, 3, 'and with other pieces it draws all of it');
});
