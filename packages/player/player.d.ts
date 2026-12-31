/** The version of the files this player reads. */
export declare const FORMAT: number;

export interface Picture { light: string; dark: string }
export interface About {
  format: number; name: string; title: string; lang: string;
  scenes: Record<string, { file: string; /** Left out in older ones. */ kind?: 'scene' | 'board'; alt: string; steps: number; picture: Picture }>;
  decks: Record<string, { file: string; title: string; slides: number }>;
}
/** What a page can do with a scene. Steps count from 1. */
export interface Control { step(): number; steps(): number; go(step: number): void; play(): void; pause(): void; /** Lets the values that go on by themselves do so, also for whoever asked for less motion, and stops them. */ run(): void; halt(): void; running(): boolean; choose(id?: string): void; turn(value: string, to?: number): void; /** Every value that a viewer can move, as it is now. */ values(): Record<string, number> }
/** Where a talk is. Both count from 0. */
export interface Place { slide: number; stop: number; values?: Record<string, number> }
export interface Run { place(): Place; go(place: Place): void; next(): void; back(): void; turn(value: string, to?: number): void; run(): void; halt(): void; running(): boolean }
export interface Material { about: About; url: string; css: string; scene(el: HTMLElement, id: string): Promise<Control>; slides(el: HTMLElement, id: string): Promise<Run> }
/** Reads a material once, however often it is asked for. src is its folder. */
export declare function load(src: string): Promise<Material>;

export interface ChooseDetail { /** null when nothing is chosen any more. */ id: string | null; what?: 'part' | 'arrow' | 'group'; name?: string; about?: string; step?: number; stepName?: string; slide?: number; stop?: number }
export interface StepDetail { step?: number; name?: string; slide?: number; stop?: number }
export interface TurnDetail { value: string; to?: number | null; step?: number; stepName?: string; slide?: number; stop?: number }

export declare class NabuScene extends HTMLElement { readonly step: number; readonly steps: number; readonly values: Record<string, number>; go(step: number): void; play(): void; pause(): void; readonly running: boolean; run(): void; halt(): void; choose(id?: string): void; turn(value: string, to?: number): void }
export declare class NabuSlides extends HTMLElement { readonly place: Place | undefined; go(slide: number, stop?: number): void; next(): void; back(): void; readonly running: boolean; run(): void; halt(): void }

declare global {
  interface HTMLElementTagNameMap { 'nabu-scene': NabuScene; 'nabu-slides': NabuSlides }
  interface HTMLElementEventMap { choose: CustomEvent<ChooseDetail>; step: CustomEvent<StepDetail>; turn: CustomEvent<TurnDetail>; ready: CustomEvent<null>; failed: CustomEvent<{ message: string }> }
}
