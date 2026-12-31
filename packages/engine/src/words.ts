import { WORDS, type Words } from './player.ts';
import { SLIDE_WORDS, type SlideWords } from './slide-words.ts';
import type { Style } from './style.ts';

/** The languages Nabu speaks. A project can be in any other one, with words of its own. */
export const LANGS = ['en', 'es', 'fr', 'it', 'de', 'pt'] as const;
export type Lang = typeof LANGS[number];

const SAID: Record<Exclude<Lang, 'en'>, Words & SlideWords> = {
  es: { halt: 'Detener el movimiento', move: 'Poner en movimiento', play: 'Reproducir', pause: 'Pausa', next: 'Siguiente paso', position: 'Posición en la animación', step: 'Paso {n} de {all}', steps: 'Pasos', hint: 'Elige algo del dibujo para leer sobre ello.', back: 'Atrás', forward: 'Siguiente', slide: 'Diapositiva', full: 'Pantalla completa', notes: 'Notas', none: 'Aquí no hay notas.', coming: 'Después', last: 'Esa era la última.', clock: 'Tiempo', reset: 'Reiniciar el reloj', speaker: 'Vista del orador', theme: 'Claro u oscuro' },
  fr: { halt: 'Arrêter le mouvement', move: 'Lancer le mouvement', play: 'Lecture', pause: 'Pause', next: 'Étape suivante', position: 'Position dans l’animation', step: 'Étape {n} sur {all}', steps: 'Étapes', hint: 'Choisissez quelque chose dans l’image pour en savoir plus.', back: 'Retour', forward: 'Suivant', slide: 'Diapositive', full: 'Plein écran', notes: 'Notes', none: 'Pas de notes ici.', coming: 'Ensuite', last: 'C’était la dernière.', clock: 'Temps', reset: 'Remettre le chronomètre à zéro', speaker: 'Vue de l’orateur', theme: 'Clair ou sombre' },
  it: { halt: 'Ferma il movimento', move: 'Avvia il movimento', play: 'Riproduci', pause: 'Pausa', next: 'Passo successivo', position: 'Posizione nell’animazione', step: 'Passo {n} di {all}', steps: 'Passi', hint: 'Scegli qualcosa nel disegno per saperne di più.', back: 'Indietro', forward: 'Avanti', slide: 'Diapositiva', full: 'Schermo intero', notes: 'Note', none: 'Qui non ci sono note.', coming: 'Dopo', last: 'Era l’ultima.', clock: 'Tempo', reset: 'Azzera il cronometro', speaker: 'Vista del relatore', theme: 'Chiaro o scuro' },
  de: { halt: 'Bewegung anhalten', move: 'Bewegung starten', play: 'Abspielen', pause: 'Pause', next: 'Nächster Schritt', position: 'Position in der Animation', step: 'Schritt {n} von {all}', steps: 'Schritte', hint: 'Wähle etwas im Bild, um mehr zu lesen.', back: 'Zurück', forward: 'Weiter', slide: 'Folie', full: 'Vollbild', notes: 'Notizen', none: 'Hier gibt es keine Notizen.', coming: 'Danach', last: 'Das war die letzte Folie.', clock: 'Zeit', reset: 'Uhr zurücksetzen', speaker: 'Referentenansicht', theme: 'Hell oder dunkel' },
  pt: { halt: 'Parar o movimento', move: 'Iniciar o movimento', play: 'Reproduzir', pause: 'Pausa', next: 'Passo seguinte', position: 'Posição na animação', step: 'Passo {n} de {all}', steps: 'Passos', hint: 'Escolha algo no desenho para ler sobre isso.', back: 'Voltar', forward: 'Seguinte', slide: 'Diapositivo', full: 'Ecrã inteiro', notes: 'Notas', none: 'Aqui não há notas.', coming: 'Depois', last: 'Esse era o último.', clock: 'Tempo', reset: 'Reiniciar o relógio', speaker: 'Vista do orador', theme: 'Claro ou escuro' },
};
/** es-MX is es here. */
export const langOf = (lang = 'en'): string => lang.toLowerCase().split('-')[0];
/** What the player and the slides say, in a language. One that Nabu doesn't speak gets English. */
export const wordsIn = (lang?: string): Words & SlideWords => ({ ...WORDS, ...SLIDE_WORDS, ...(SAID as Record<string, Words & SlideWords>)[langOf(lang)] });

const comma = (lang: string): boolean => { try { return (1.5).toLocaleString(lang).includes(','); } catch { return false; } };

/** The words of a style or a kit in one more language. What is left out stays as it is. */
export interface Translation {
  title?: string; about?: string;
  /** By id, also of the parts that come from the style. A viewer reads both: the name below the part, and its use after choosing it. */
  parts?: Record<string, { name: string; use?: string }>;
  arrows?: Record<string, string>;
  /** The sections of a kit, by id. */
  sections?: Record<string, { title: string; about: string }>;
  /** What each colour means, by role. */
  colours?: Record<string, string>;
  /** When to use each background, by id. */
  backgrounds?: Record<string, string>;
}
/** Puts a style in a language: the names of its parts and arrows, and the comma or point in numbers. The result undoes it. */
export function speak(style: Style, lang = 'en', words: Record<string, Translation> = {}): () => void {
  const was = { parts: style.parts, arrows: style.arrows, letters: style.letters, lang: style.lang }, t = words[lang] ?? words[langOf(lang)];
  const has = <A>(all: Record<string, A> | undefined, id: string): A | undefined => all && Object.hasOwn(all, id) ? all[id] : undefined;
  style.lang = lang;
  if (comma(lang)) style.letters = { ...style.letters, maths: { ...style.letters.maths, comma: true } };
  if (t) {
    style.parts = Object.fromEntries(Object.entries(style.parts).map(([id, [name, role, use]]) => { const p = has(t.parts, id); return [id, [p?.name ?? name, role, p?.use ?? use]]; }));
    style.arrows = Object.fromEntries(Object.entries(style.arrows).map(([id, a]) => [id, { ...a, name: has(t.arrows, id) ?? a.name }]));
  }
  return () => { Object.assign(style, was); };
}
