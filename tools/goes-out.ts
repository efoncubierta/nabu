// What nobody else should read, and what is too large, in what goes out: every file in git, and every commit there ever was, because a public repository shows them all.
// Names that can't be written here, such as those of private projects, go in a file outside: NABU_PRIVATE=<file>, one in each line.
import { execFileSync } from 'node:child_process';
import { readFileSync, statSync } from 'node:fs';
import { join } from 'node:path';
import { root } from './lib.ts';

const git = (...args: string[]) => execFileSync('git', args, { cwd: root, encoding: 'utf8', maxBuffer: 1 << 30 });
/** A file that weighs more is not something that somebody wrote. */
export const LARGE = 400_000;
const PATTERNS: [string, RegExp][] = [
  ['a folder of somebody', /\/(?:Users|home)\/(?!nabu\b|ann\b|you\b|me\b)[a-z][\w.-]*\//], ['an account of AWS', /\b\d{12}\.dkr\.ecr\b|arn:aws:[a-z0-9-]+:[a-z0-9-]*:\d{12}/], ['a key', /-----BEGIN [A-Z ]*PRIVATE KEY|\bAKIA[A-Z0-9]{16}\b|\bgh[pousr]_\w{30,}|\bsk-[\w-]{30,}/],
  ['an address of mail', /\b[\w.+-]+@(?!example\.|v\d|\d|anthropic\.com|users\.noreply)[\w-]+\.(?:com|es|org|net|io)\b/],
];
const secret = (): [string, RegExp][] => { const f = process.env.NABU_PRIVATE; return !f ? [] : readFileSync(f, 'utf8').split('\n').map(l => l.trim()).filter(Boolean).map(w => ['a private name', new RegExp(w.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'i')]); };

/** What is in a text that should not be, without repeating it. */
export const inText = (text: string, where: string, more: [string, RegExp][] = []): string[] => [...PATTERNS, ...more].flatMap(([what, r]) => { const m = r.exec(text); return m ? [`${where}:${text.slice(0, m.index).split('\n').length} has ${what}`] : []; });

export function findings(): string[] {
  const more = secret(), out: string[] = [];
  for (const f of git('ls-files', '-z').split('\0').filter(Boolean)) { const at = join(root, f), size = statSync(at).size; if (size > LARGE) out.push(`${f} weighs ${Math.round(size / 1000)} KB`); const b = readFileSync(at); if (!b.includes(0)) out.push(...inText(b.toString(), f, more)); }
  // What was taken away is still there for whoever looks.
  const now = new Set(git('ls-files', '-s').split('\n').map(l => l.split(' ')[1])), names = new Map(git('rev-list', '--objects', 'HEAD').split('\n').map(l => [l.slice(0, 40), l.slice(41)] as const));
  for (const line of execFileSync('git', ['cat-file', '--batch-check=%(objectname) %(objecttype) %(objectsize)'], { cwd: root, encoding: 'utf8', input: [...names.keys()].filter(Boolean).join('\n'), maxBuffer: 1 << 28 }).split('\n')) {
    const [id, type, size] = line.split(' '); if (type !== 'blob' || now.has(id)) continue; const where = `${names.get(id!)} (${id!.slice(0, 8)}, in an older commit)`;
    if (+size! > LARGE) out.push(`${where} weighs ${Math.round(+size! / 1000)} KB`);
  }
  const older = git('log', '-p', '--no-color', '--format=%nCOMMIT %h%n%B', 'HEAD'); let commit = ''; const seen = new Set<string>();
  for (const part of older.split(/^COMMIT /m)) { commit = part.slice(0, 7); for (const l of part.split('\n')) if (!l.startsWith('-')) for (const w of inText(l, `commit ${commit}`, more)) if (!seen.has(w)) { seen.add(w); out.push(w.replace(/:1 has/, ' has')); } }
  return out;
}
if (import.meta.main) { const all = findings(); console.log(all.length ? all.join('\n') : 'Nothing that should not go out.'); if (all.length) process.exitCode = 1; }
