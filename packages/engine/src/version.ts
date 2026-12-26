/**
 * The version of the format that every scene, board, deck and kit is written in, as `nabu` at its top.
 * An old document is brought up to date when it is read, so the rest of the engine only knows the newest format.
 */
type Doc = Record<string, any>;
export type Kind = 'scene' | 'board' | 'deck' | 'kit';
/** One version to the next: for each kind that changed, a function that gives a new document and leaves the old one as it was. */
export type Upgrade = Partial<Record<Kind, (doc: Doc) => Doc>>;

/** The first one goes from format 1 to 2. Never change one that has been released: add another. See docs/runbooks/change-the-format.md. */
export const UPGRADES: Upgrade[] = [];
/** The one that is written now. */
export const FORMAT = 1 + UPGRADES.length;

/** A scene has nodes, a board has items, a deck has slides, and a kit has a base. */
export const kindOf = (d: unknown): Kind => { const has = (k: string) => !!d && typeof d === 'object' && k in d; return has('base') ? 'kit' : has('items') ? 'board' : has('slides') ? 'deck' : 'scene'; };

/** What a document says about its file, and then the rest, which is what is drawn. */
export function bare<A extends object>(doc: A): { head: Doc; rest: A } { const { $schema, nabu, ...rest } = doc as Doc; return { head: { ...$schema === undefined ? {} : { $schema }, ...nabu === undefined ? {} : { nabu } }, rest: rest as A }; }

/** A document in the newest format, with its number. Without one it is of the first format. Those of an extension say their kind, and have a format of their own. */
export function current<A extends object>(doc: A, upgrades = UPGRADES): A {
  const now = 1 + upgrades.length, { nabu: from = 1, kind } = doc as Doc;
  if (kind !== undefined || (doc as Doc).nabu === now || !Number.isInteger(from) || from < 1) return doc; // a number that is none is for the check to tell
  if (from > now) throw new Error(`it is written in format ${from}, and this Nabu reads up to ${now}. It needs a newer Nabu`);
  let { head, rest } = bare(doc as Doc); for (const up of upgrades.slice(from - 1)) rest = (up[kindOf(rest)] ?? (d => d))(rest);
  return { ...head.$schema === undefined ? {} : { $schema: head.$schema }, nabu: now, ...rest } as unknown as A;
}
