import { type Maths, type Num, compile, num, written } from 'nabu/engine/maths.ts';
import type { Lang } from 'nabu/engine/words.ts';

/** What each language writes between its thousands. */
export const GROUP: Record<Lang, string> = { en: ',', es: ' ', fr: ' ', it: '.', de: '.', pt: '.' };
/** A number that can't move: written as it is, or as a sum without values, such as "3 / 4". Nothing if it is neither. */
export const steady = (n: Num): number | undefined => { try { if (typeof n === 'string' && compile(n).uses.length) return undefined; const x = Math.round(num(n, {}) * 1e9) / 1e9; return Number.isFinite(x) ? x : undefined; } catch { return undefined; } };
/** How many decimals a number needs. More than six is a number that never ends, and then it is nothing. */
export const decimals = (n: number): number | undefined => { for (let d = 0; d <= 6; d++) if (Math.abs(n - Number(n.toFixed(d))) < 1e-8) return d; return undefined; };
/** A number as a language writes it. */
export const text = (n: number, lang: Lang, digits = decimals(n) ?? 3): string => written(n, digits, '', lang !== 'en', GROUP[lang]);
/** A number as a fraction of so many parts, for a picture: 3 over 4, and a whole number by itself. */
export const over = (n: number, parts: number): Maths => { const top = Math.round(Math.abs(n) * parts); return top % parts === 0 ? (n < 0 ? '−' : '') + String(top / parts) : n < 0 ? ['−', { over: [String(top), String(parts)] }] : { over: [String(top), String(parts)] }; };
/** The same in words. */
export const overText = (n: number, parts: number): string => { const top = Math.round(Math.abs(n) * parts); return (n < 0 && top ? '−' : '') + (top % parts === 0 ? top / parts : `${top}/${parts}`); };
