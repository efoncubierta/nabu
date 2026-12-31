export type Theme = 'light' | 'dark';
const parts = (hex: string) => [1, 3, 5].map(i => parseInt(hex.slice(i, i + 2), 16));
/** A colour on the way from one to another. */
export const mix = (a: string, b: string, k: number): string => { const [x, y] = [parts(a), parts(b)]; return '#' + x.map((n, i) => Math.round(n + (y[i] - n) * k).toString(16).padStart(2, '0')).join(''); };
/** What a line needs to show on the page, as WCAG 1.4.11 says. */
const SHOWS = 3;
type Token = { name: string; value: string; usage?: string };
type ColourToken = { name: string; value: Record<Theme, string>; usage?: string };

/** Reads a pack's tokens.json. The names are the pack's own, apart from the ones the engine needs. */
export function tokens(source: string) {
  const data = JSON.parse(source);
  const themes: Theme[] = data.color.themes.map((t: { id: Theme }) => t.id), colours: ColourToken[] = data.color.tokens, families: Record<string, string> = data.type.families;
  /** Every token that is the same in both themes. */
  const constants: Token[] = ['spacing', 'radius', 'stroke', 'motion'].flatMap(f => data[f].tokens);
  /** Colours with a meaning: each has a fill, the text that goes on it, and a version for text. */
  const roles = colours.filter(c => c.name.endsWith('-text')).map(c => c.name.slice(0, -5));
  const colour = (name: string, theme: Theme): string => {
    const token = colours.find(c => c.name === name);
    if (!token) throw new Error(`No colour token called ${name}`);
    return token.value[theme];
  };
  /** A role for lines: its own colour, or as little as it takes of the way to its colour for words, until it shows on the page. */
  const line = (role: string, theme: Theme): string => { const [fill, text] = [colour(role, theme), colour(`${role}-text`, theme)]; for (let k = 0; k < 1; k += .05) { const x = mix(fill, text, k); if (['bg', 'raised'].every(g => contrast(x, colour(g, theme)) >= SHOWS)) return x; } return text; };
  /** The tokens as CSS custom properties. The first theme is also the default. */
  const css = (): string => {
    const block = (t: Theme, i: number) => `${i ? '' : ':root, '}[data-theme="${t}"] {\n${colours.map(c => `  --${c.name}: ${c.value[t]};`).join('\n')}\n${roles.map(r => `  --line_${r}: ${line(r, t)};`).join('\n')}\n}`;
    const rest = [...constants.map(t => `  --${t.name}: ${t.value};`), ...Object.entries(families).map(([k, v]) => `  --font-${k}: ${v};`)];
    return `/* Generated from tokens.json. Do not edit. */\n${themes.map(block).join('\n')}\n:root {\n${rest.join('\n')}\n}\n`;
  };
  return { source, themes, colours, families, constants, roles, colour, line, css };
}

export function luminance(hex: string): number {
  const [r, g, b] = [1, 3, 5].map(i => parseInt(hex.slice(i, i + 2), 16) / 255).map(c => (c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4));
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}
/** WCAG contrast ratio between two hex colours. */
export function contrast(a: string, b: string): number {
  const [x, y] = [luminance(a), luminance(b)];
  return (Math.max(x, y) + 0.05) / (Math.min(x, y) + 0.05);
}
