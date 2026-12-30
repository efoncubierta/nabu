import { wide } from './boxes.ts';
import type { P } from './draw.ts';
import type { Block, Place, Style } from './style.ts';

/** The layouts that no style has to draw: they are made of what every style says already, its letters, its titles, its boxes and its lines. A style that wants its own puts it in more. */
export interface NumberLook { art: string; number: Block; text: Block }
export interface QuoteLook { art: string; title: Block; by: Block; /** The line beside the words, from top to bottom. */ line(top: number, bottom: number): string }
export interface CardLook { art: string; place: Place; name: Block; text: Block }
export interface More {
  number?(o: { tall: boolean; sign?: string }): NumberLook;
  quote?(o: { tall: boolean; sign?: string }): QuoteLook;
  cards?(o: { cards: (string | undefined)[]; tall: boolean; sign?: string; /** How high a box has to be for its words. Without it, as high as there is room for. */ high?: number }): { art: string; title: Block; cards: CardLook[] };
}

/** How a style draws one part among words: as on a board, or else as in a flat scene. Some styles have neither. */
export function lone(style: Style): ((kind: string, at: P, s: number) => string) | undefined {
  const { board } = style, flat = Object.values(style.views).find(v => !v.solid);
  return board.part ? (kind, at, s) => board.part!(kind, at, s) : flat && ((kind, at, s) => flat.part({ x: 0, y: 0, s }, at, kind, { here: 1, rise: 1, face: 1 }));
}

/** Quiet numbers from the design system would do, but they are the engine's: the same words fit in every style that has its own letters. */
export function layouts(style: Style): Required<More> {
  const base = (tall: boolean, sign?: string) => style.slides.points({ count: 1, tall, sign, plain: true });
  /** The role that a style names first is the one it is known by. */
  const role = () => Object.values(style.parts)[0]?.[1], accent = () => role() ? `${role()}-text` : undefined;
  const drawn = lone(style);
  return {
    number: o => {
      const { art, title, text } = base(o.tall, o.sign), x = title.at[0], room = title.room;
      return { art, number: { at: [x, o.tall ? 460 : 400], size: o.tall ? 230 : 300, gap: 0, room, floor: 470, letters: title.letters, colour: accent() }, text: { ...text, at: [x, o.tall ? 560 : 490], size: o.tall ? 38 : 42, gap: o.tall ? 50 : 54, room: o.tall ? room : 1000, floor: o.tall ? 860 : 620, colour: undefined } };
    },
    quote: o => {
      const { art, title, text } = base(o.tall, o.sign), x = title.at[0] + 40, room = o.tall ? 600 : 1040, r = role();
      return { art, title: { at: [x, o.tall ? 130 : 110], size: o.tall ? 46 : 54, gap: o.tall ? 60 : 70, room, floor: o.tall ? 760 : 530, letters: title.letters }, by: { ...text, at: [x, 0], size: 30, gap: 40, room, floor: o.tall ? 880 : 640, colour: 'muted' }, line: (top, bottom) => r ? style.board.curve([[x - 34, top], [x - 34, bottom]], r, true) : '' };
    },
    cards: o => {
      const { art, title, text } = base(o.tall, o.sign), n = o.cards.length, x0 = title.at[0], some = o.cards.some(Boolean), gap = o.tall ? 20 : 24;
      return { art, title, cards: o.cards.map((part, i): CardLook => {
        const w = o.tall ? title.room : (1280 - 2 * x0 - (n - 1) * gap) / n, most = o.tall ? (690 - (n - 1) * gap) / n : some ? 450 : 380, h = Math.min(most, Math.max(o.high ?? most, o.tall && some ? 130 : 0)), x = o.tall ? x0 : x0 + i * (w + gap), y = o.tall ? 200 + i * (h + gap) : 406 - h / 2, s = o.tall ? .95 : Math.min(1.7, (w - 40) / 150);
        const box: P[] = [[x, y], [x + w, y], [x + w, y + h], [x, y + h]], left = o.tall && some ? x + 176 : x + 26, top = o.tall ? y + 50 : some ? y + 250 : y + 62, size = o.tall ? 30 : n === 4 ? 28 : 32, note = o.tall ? 25 : n === 4 ? 24 : 27, room = x + w - 22 - left;
        return { art: style.boundary(box, 0) + (part && drawn ? drawn(part, o.tall ? [x + 92, y + h / 2] : [x + w / 2, y + 116], s) : ''), place: { x, y, w, h }, name: { at: [left, top], size, gap: size * 1.2, room, floor: y + h - 24, letters: title.letters }, text: { ...text, at: [left, top], size: note, gap: note * 1.32, room, floor: y + h - 22 } };
      }) };
    },
    ...style.more,
  };
}

/** The size at which a line has its room, never above the one it asks for. */
export const fitted = (row: string, b: Block): Block => ({ ...b, size: Math.min(b.size, Math.floor(b.room / wide(row, 1, b.letters))) });

/** A number on its way to what is written: here goes from 0 to 1. Its sign, its unit and its separators stay as they were written. What has no number, or more than one, does not count. */
export function counted(written: string, here: number): string {
  const all = written.match(/\d+(?:[.,\s'’]\d+)*/g); if (here >= 1 || all?.length !== 1) return written;
  const it = all[0]!, digits = it.replace(/\D/g, ''), last = it.match(/([.,])(\d+)$/); if (digits.length > 12) return written;
  // Three figures after a mark are thousands, unless there is nothing but a zero before it.
  const least = last && (last[2]!.length !== 3 || it.startsWith('0')) ? last[2]!.length + 1 : 1, now = [...String(Math.round(Number(digits) * Math.max(0, here))).padStart(least, '0')];
  let out = ''; for (let i = it.length - 1; i >= 0 && now.length; i--) out = (/\d/.test(it[i]!) ? now.pop()! : it[i]!) + out;
  return written.replace(it, out);
}
