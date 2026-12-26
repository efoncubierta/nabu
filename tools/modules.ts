import { readFileSync } from 'node:fs';
import { stripTypeScriptTypes } from 'node:module';
import { dirname, resolve } from 'node:path';
import { own } from './lib.ts';

/**
 * Joins a module and everything it imports into one classic script, so a page opened from disk can use it.
 * Knows only what Nabu uses: named imports, by relative path or from nabu/, and `export` before const, let, function or class.
 * Returns the code, and the variable that holds each module's exports.
 */
export function join(entries: string[]): { code: string; names: Record<string, string> } {
  const names: Record<string, string> = {}, exported: Record<string, string[]> = {}, open = new Set<string>();
  let code = '';
  const add = (file: string): string => {
    if (names[file]) return names[file];
    if (open.has(file)) throw new Error(`${file} imports itself, through other modules`);
    open.add(file);
    const source = readFileSync(file, 'utf8'), given: string[] = [];
    const body = (file.endsWith('.ts') ? stripTypeScriptTypes(source) : source)
      .replace(/^import \{([^}]*)\} from '((?:\.|nabu\/)[^']+)';$/gm, (_, list: string, from: string) => {
        const wanted = list.split(',').map(n => n.trim().replace(/ as /, ': ')).filter(Boolean);
        const path = own(from) ?? resolve(dirname(file), from), module = add(path);
        const missing = wanted.map(n => n.split(':')[0]).filter(n => !exported[path].includes(n));
        if (missing.length) throw new Error(`${from} does not export ${missing.join(', ')}, which ${file} imports`);
        return wanted.length ? `const { ${wanted.join(', ')} } = ${module};` : '';
      })
      .replace(/^export (const|let|function|class) (\w+)/gm, (_, kind: string, name: string) => { given.push(name); return `${kind} ${name}`; })
      .replace(/[ \t]+$/gm, '').replace(/\n{3,}/g, '\n\n').trim();
    const odd = body.match(/^(import|export)\b.*/m);
    if (odd) throw new Error(`${file}: can't join "${odd[0]}"`);
    exported[file] = given;
    names[file] = `m${Object.keys(names).length + 1}`;
    code += `const ${names[file]} = (() => {\n${body}\nreturn { ${given.join(', ')} };\n})();\n`;
    return names[file];
  };
  entries.forEach(add);
  return { code, names };
}
