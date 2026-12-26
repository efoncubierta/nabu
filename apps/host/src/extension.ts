/** What stands between Nabu and the code of an extension, inside the closed page where it runs. The bytes of files are base64 in the messages. */
interface File { path: string; data: string | Uint8Array }
type Message = Record<string, any>;
interface Code { check?(q: Message): unknown; make?(q: Message): unknown }

function bytes(text: string): Uint8Array {
  const all = atob(text), out = new Uint8Array(all.length); for (let i = 0; i < all.length; i++) out[i] = all.charCodeAt(i);
  return out;
}
function base64(data: string | Uint8Array): string {
  const all = typeof data === 'string' ? new TextEncoder().encode(data) : data, parts: string[] = [];
  for (let i = 0; i < all.length; i += 32768) parts.push(String.fromCharCode(...all.subarray(i, i + 32768)));
  return btoa(parts.join(''));
}

/** A style arrives as a script, and the extension gets it ready to draw. The page keeps the ones it has seen. */
const styles = new Map<string, Promise<{ kit: unknown }>>();
async function ready({ style, ...q }: Message): Promise<Message> {
  if (!style) return q;
  let it = styles.get(style.script);
  if (!it) { if (styles.size > 4) styles.clear(); styles.set(style.script, it = import(`data:text/javascript;charset=utf-8,${encodeURIComponent(style.script)}`)); }
  return { ...q, style: { name: style.name, kit: (await it).kit } };
}

export const inside = (code: Code) => ({
  async check(q: Message) {
    const all = await code.check!(await ready(q)) as any[];
    if (!Array.isArray(all)) throw new Error('check has to give a list of problems, and an empty one if there are none');
    return all.map(({ code, path, message }) => { if (![code, path, message].every(x => typeof x === 'string') || !message) throw new Error('every problem has a code, a path and a message, which are texts'); return { code, path, message }; });
  },
  async make(q: Message, most: number) {
    const material = q.material?.map((f: { path: string; data: string }) => ({ path: f.path, data: bytes(f.data) }));
    const all = await code.make!({ ...await ready(q), material }) as File[]; let size = 0;
    if (!Array.isArray(all) || !all.length) throw new Error('make has to give a list of files');
    return all.map(({ path, data }) => {
      if (typeof path !== 'string' || typeof data !== 'string' && !(data instanceof Uint8Array)) throw new Error('every file has a path and data, which is a text or a Uint8Array');
      if ((size += data.length) > most) throw new Error(`its files are more than ${most >> 20} MB`);
      return { path, data: base64(data) };
    });
  },
});
