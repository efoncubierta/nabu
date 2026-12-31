import type { Figure } from './figures/figure.ts';
import type { More } from './layouts.ts';
import type { P } from './draw.ts';
import type { OwnPart } from './kits.ts';
import type { Patch } from './space.ts';

/**
 * What a style pack gives the engine. The engine decides what is on screen, where and when.
 * The style decides what it looks like, and the engine knows no style by name.
 */
export type Camera = { x: number; y: number; s: number };
export type Letters = { /** Font token, without font-. */ font: string; weight: number; /** Average letter width for each pixel of size. The checker measures text with it. */ width: number; /** Width of each character, if it has been measured. */ widths?: Record<string, number> };

/** The letters of equations. Their widths are measured once, because a drawing can't ask the page. */
export interface MathLetters extends Letters { /** Width of each character, for each pixel of size. */ widths: Record<string, number>; /** True if the font has slanted letters for x, y and other names. */ italic: boolean; /** Decimals after a comma, as in most of Europe. A language sets it. */ comma?: boolean }

/** How a style draws maths. Every point is on the page. */
export interface Board {
  axis(from: P, to: P): string;
  tick(at: P, upright: boolean): string;
  /** One line of a grid. main is one of the two through the origin. */
  rule(points: P[], main: boolean): string;
  /** thick is for a line that asks for it, and thin for one that is a single dark, narrow line without its colour. A style without them draws them all alike. */
  curve(points: P[], role: string, thick?: boolean, thin?: boolean, /** Light with a dark edge, or dark with a light one, the same in both themes. Without it in a style, the line has its colour. */ tone?: 'light' | 'dark'): string;
  vector(from: P, to: P, role: string): string;
  /** A point. With r, a thing to count of that radius, and paint is how much of its colour it has, from 0 to 1: without any, only its edge. */ dot(at: P, role: string, r?: number, paint?: number): string;
  /** A part, as wide as s times its room, with its middle at a point of the page. The pen stays as thick as for the rest of the board. art is there for a part that is data, as its values make it now. Without this, a style can't put parts on a board. */
  part?(kind: string, at: P, s: number, art?: Art): string;
  /** One bar of a chart: its top left corner and its size. */
  bar(x: number, y: number, w: number, h: number, role: string): string;
  /** The ground between two lines, which have the same number of points, one above the other. dark is for a shadow. */
  area(top: P[], bottom: P[], role: string, dark?: boolean): string;
  /** The floor of a space, or anything flat in it. */
  plane(corners: P[]): string;
  /** A curved surface in a space, as cells in the order they have to be drawn. */
  surface(cells: Patch[], role: string): string;
  /** One flat side of a solid in a space, and how much light falls on it, from 0 to 1. clear is for glass, and smooth for a piece of a curved side, which has no line round it. Without this, a style can't draw solids. */
  face?(corners: P[], light: number, role: string, clear: boolean, smooth?: boolean): string;
  /** A round ball in a space, such as the Earth: 'ball' is the ball itself, lit if nothing else says where the light comes from, 'shape' a flat colour on it, such as land, and 'night' the shadow over its dark half. at and r are of the whole ball. Without this, a style can't draw balls. */
  globe?(what: 'ball' | 'shape' | 'night', points: P[], role: string, at: P, r: number, lit?: boolean): string;
  /** A point in a space. The nearer it is, the larger r. */
  ball(at: P, r: number, role: string): string;
  /** Fraction bars, brackets and roots, at a size of text. */
  stroke(points: P[], px: number, colour: string): string;
}

/** How something appears, and leaves the same way back: fade where it is, slide in from the side, grow from small, or be drawn line by line. */
export type Motion = 'fade' | 'slide' | 'grow' | 'draw';

/** Where something is on the page: its left top corner and its size. */
export interface Place { x: number; y: number; w: number; h: number }

export interface View {
  /** True if parts stand on a floor and can hide what is behind them. False if the page is the floor. */
  solid: boolean;
  /** Default distance between cells. */
  cell: [column: number, row: number];
  /** The largest scale a small scene is drawn at. */
  zoom: number;
  /** From the floor (x, y, height) to the page. */
  project(cam: Camera, p: number[]): P;
  /** Half width, half depth and height of a part, after any turn. The fourth is how far it reaches forward, if that is not half its depth. */
  foot(kind: string, face: number): [number, number, number, number?];
  /** A part at a point on the page. here goes from 0 to 1 as it arrives, rise as it changes into another part. face is 1 or -1 if the scene turned it. motion is how, if a step asks for one: each style does the four in its own way, and has one of its own for when nobody asks. All end in the same picture. */
  part(cam: Camera, at: P, kind: string, pose: { here: number; rise: number; face: number; motion?: Motion }): string;
  /** The thing that travels along an arrow. at is on the page, spot on the floor. */
  cargo(cam: Camera, at: P, spot: P, role: string): string;
  /** Backgrounds a scene may ask for, besides plain. */
  backgrounds: string[];
  ground(background: string, cam: Camera, W: number, H: number): string;
}

/** A block of words: where its first line starts, and how much fits. */
export interface Block { at: P; size: number; /** From one line to the next. */ gap: number; /** Widest line. */ room: number; /** Lowest baseline. */ floor: number; letters: Letters; colour?: string }
/** One slide layout. The engine puts the words in; the style decides where, and draws the rest. */
export interface Look { /** Everything that isn't words, drawn behind them. */ art: string; title: Block; /** The text, or the first point. */ text: Block; /** The mark beside a point. at is the start of its first line. */ mark?(at: P, n: number): string }
/** count says how many slides with this layout there have been, for numbered sections. 1280 by 720, or 720 by 960 if tall. */
export type DrawLook = (o: { part?: string; count: number; tall: boolean; sign?: string; /** Leave out what is drawn under the title: it can have more than one line. */ plain?: boolean }) => Look;
/** Code, with room beside it or below it for what is said about some lines. text is the code. */
export interface CodeLook extends Look {
  /** Drawn behind the lines that are being talked about, from top to bottom, with the line that leads to the words. */
  band(top: number, bottom: number): string;
  /** Colour of the letters on the band. */ marked: string;
  /** Where the words go. If beside is true, they move up or down to their lines. */ note: Block; beside: boolean;
}
/** lines is how many there are. aside is true if something will be said about them. */
export type DrawCode = (o: { lines: number; aside: boolean; tall: boolean; sign?: string }) => CodeLook;
export interface Side { name: Block; text: Block; /** The box, its parts and its verdict. */ art: string; /** Where the art is. Without it, a motion goes by the words. */ place?: Place }
export type DrawCompare = (o: { sides: { parts: string[]; verdict?: 'yes' | 'no' }[]; tall: boolean; sign?: string }) => { art: string; title: Block; sides: Side[] };

/** A part that is data, ready to be drawn: see kits.ts. */
export interface Art {
  /** From back to front, inside x -74 to 74 and y -52 to 50. fill is a colour token. */
  strokes: { points: P[]; closed: boolean; fill?: string; thin: boolean; /** Its points lie on a curve, so where it is drawn very large there can be more of them: see `close` in kits.ts. */ round?: true; /** The role of what it lies on. Its line, and ink, take the colour called on- and that role. */ on?: string; /** Which line of the part it is, whatever its values are. A pen that shakes goes by it, so that nothing jumps when there is one counter more. */ n: number }[];
  /** For a solid view, in any order: the middle of its floor, how high it starts, and its size. With r it is a cylinder. */
  blocks?: { at: P; up: number; w: number; d: number; h: number; r?: number; role: string }[];
  /** How far it reaches to the side, and where it starts and ends. */
  half: number; top: number; bottom: number;
}

/** Colour roles by what they are for, for a figure that shows it. Something with two colours, such as the hands of a clock, has first and second. */
export interface Nature {
  /** What a figure is drawn with. Left out, the colour of the first part of the style. */ first?: string;
  /** What goes with it. Left out, warm or cool: the one that first is not. */ second?: string;
  /** Light and fire. */ warm?: string;
  /** Water and a clear sky. */ cool?: string;
  /** What is hot enough to be red, such as the liquid of a thermometer, which children know so. Left out, warm. */ hot?: string;
  /** What gives light itself, such as the Sun or a lamp: a yellow that nobody takes for anything else. Left out, warm. */ glow?: string;
  /** The land of a globe. Left out, second or first: the one that isn't its sea. */ land?: string;
  /** The sea of a globe. Left out, cool. */ sea?: string;
}
export interface Style {
  /** Every part: its name, its colour role and when to use it. A role needs the tokens role, on-role and role-text. */
  parts: Record<string, [name: string, role: string, use: string]>;
  /** Takes parts that are data, and from then on draws them as if they were its own, in every view and on slides. The result makes it forget them. Without this, a style can't be the base of a kit. */
  own?(parts: Record<string, Art>): () => void;
  /** The parts that came from kits, as they were written. dress puts them here, so that a board can work them out for its own values. */
  data?: Record<string, OwnPart>;
  /** The figures of the sets that a project asked for. dress puts them here. */
  figures?: Record<string, Figure>;
  /** Figures in sets that nobody asked for, each with the name of its set, to say which one is missing. */
  elsewhere?: Record<string, string>;
  /** The language it is in: see words.ts. */
  lang?: string;
  /** Colour roles besides the ones that parts have. */
  roles?: string[];
  /** Which of its colours are for what in a figure that has no other. */
  nature?: Nature;
  /** 'fit' if the frame of a drawing hugs what is drawn. See hug.ts. */
  frame?: 'fit';
  /** For a style where up is up: how far down each part belongs, from the sky to under the ground. Parts without a place are put so. */
  levels?: Record<string, number>;
  /** Every arrow type, in legend order: its name there, and the distance from its line to its label. goes is for what only makes sense one way, like rain. */
  arrows: Record<string, { name: string; room: number; goes?: 'up' | 'down' }>;
  arrow(kind: string, points: P[]): string;
  /** The box around a group. Four corners on the page. */
  /** depth counts the boundaries around this one, so that a box in a box can look different. */
  boundary(corners: P[], depth?: number): string;
  /** The line from the words of a note to the part. */
  leader(from: P, to: P): string;
  /** Brings in what is not a part, such as a curve, an equation or words on a slide. art is all of it, finished, and place is where it is. here goes from 0 to 1, and at 1 the art comes back as it was. Without this, a motion changes nothing on boards and slides. */
  arrive?(art: string, place: Place, here: number, motion: Motion): string;
  /** The first view is the default. */
  views: Record<string, View>;
  /** Seconds. The same values as the motion tokens. */
  motion: { fall: number; grow: number; change: number; beat: number };
  letters: { name: Letters; label: Letters; say: Letters; note: Letters; maths: MathLetters };
  board: Board;
  /** The same layouts in every style, so a deck can change style. */
  slides: Record<'title' | 'section' | 'statement' | 'points' | 'close', DrawLook> & { code: DrawCode; compare: DrawCompare };
  /** Its own look for the layouts that the engine makes by itself. */
  more?: More;
}

/** Tokens the engine draws with, so every pack must define them. */
export const TOKENS = ['bg', 'raised', 'ink', 'muted', 'line', 'outline', 'line-edge', 'line-main', 'font-body', 'motion-fall', 'motion-grow', 'motion-change', 'motion-beat', 'motion-ease'];
