// Makes every piece of a release in dist/release, and publishes nothing: node tools/release.ts. -try leaves out that everything has to be committed.
// docs/runbooks/release.md says what comes before and after.
import { execFileSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { chmodSync, cpSync, existsSync, mkdirSync, readFileSync, readdirSync, rmSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { root } from './lib.ts';
import { findings } from './goes-out.ts';

export const TARGETS = ['darwin/arm64', 'darwin/amd64', 'linux/arm64', 'linux/amd64'];
/** Nobody's name, and nothing that only a Mac understands, in the file: it goes out too. */
export const PLAIN = process.platform === 'darwin' ? ['--no-xattrs', '--no-mac-metadata', '--uid', '0', '--gid', '0', '--uname', '', '--gname', ''] : ['--no-xattrs', '--owner=0', '--group=0', '--numeric-owner'];
const run = (program: string, args: string[], more: object = {}) => execFileSync(program, args, { cwd: root, encoding: 'utf8', maxBuffer: 1 << 28, ...more });

/** What each module that goes into the programs is, with its licence as it is written there. */
export interface Used { path: string; version: string; kind: string; text: string }
/** The licences that anybody can give on with a program, as long as their text goes along. */
const FINE = ['MIT', 'BSD', 'Apache-2.0', 'ISC', 'MPL-2.0', 'public domain'];
export const kindOf = (text: string): string => { const t = text.replace(/\s+/g, ' '); return /Apache License,? Version 2\.0/i.test(t) || /Apache License Version 2\.0/i.test(t) ? 'Apache-2.0' : /Mozilla Public License/i.test(t) ? 'MPL-2.0' : /GNU (LESSER |AFFERO )?GENERAL PUBLIC/i.test(t) ? 'GPL' : /Permission is hereby granted, free of charge/i.test(t) ? 'MIT' : /Permission to use, copy, modify, and\/or distribute/i.test(t) ? 'ISC' : /Redistribution and use in source and binary forms/i.test(t) ? 'BSD' : /public domain/i.test(t) ? 'public domain' : 'unknown'; };

export function used(): Used[] {
  const all = new Map<string, Used>();
  for (const target of TARGETS) {
    const [GOOS, GOARCH] = target.split('/');
    for (const line of run('go', ['list', '-deps', '-f', '{{with .Module}}{{if not .Main}}{{.Path}}\t{{.Version}}\t{{.Dir}}{{end}}{{end}}', './cmd/nabu', './cmd/nabu-server'], { env: { ...process.env, GOOS, GOARCH, CGO_ENABLED: '0' } }).split('\n')) {
      const [path, version, dir] = line.split('\t'); if (!path || all.has(path)) continue;
      const files = readdirSync(dir!).filter(f => /^(licen[cs]e|copying|notice)/i.test(f) && !/\.go$/.test(f)).sort(), texts = files.map(f => readFileSync(join(dir!, f), 'utf8').trim());
      all.set(path, { path, version: version!, kind: kindOf(texts.join('\n')), text: texts.join('\n\n') });
    }
  }
  const goes = run('go', ['env', 'GOROOT']).trim(), go = [goes, join(goes, '..')].map(d => join(d, 'LICENSE')).find(f => existsSync(f)), text = go ? readFileSync(go, 'utf8').trim() : ''; // Homebrew puts it one folder above all.set('go', { path: 'The Go standard library', version: run('go', ['env', 'GOVERSION']).trim(), kind: kindOf(text), text });
  return [...all.values()].sort((a, b) => a.path.localeCompare(b.path));
}

/** The list and then the texts, each one once with everything that uses it. */
export function licences(all: Used[]): string {
  const texts = new Map<string, string[]>(); for (const u of all) texts.set(u.text, [...(texts.get(u.text) ?? []), u.path]);
  return `What other people wrote and is in the programs of Nabu. Nabu itself is under LICENSE, and its typefaces are in NOTICE.\n\n${all.map(u => `${u.path} ${u.version}: ${u.kind}`).join('\n')}\n\n${[...texts].map(([text, who]) => `${'='.repeat(78)}\n${who.join('\n')}\n${'='.repeat(78)}\n\n${text}\n`).join('\n')}`;
}
export const wrongIn = (all: Used[]): string[] => all.filter(u => !FINE.includes(u.kind) || !u.text).map(u => `${u.path} has a licence to look at: ${u.kind}`);

if (import.meta.main) {
  const trying = process.argv.includes('-try'), { version, repository = 'https://github.com/efoncubierta/nabu' } = JSON.parse(readFileSync(join(root, 'package.json'), 'utf8')) as { version: string; repository?: string }, out = join(root, 'dist/release'), wrong: string[] = [];
  const say = (s: string) => console.log(s), changes = readFileSync(join(root, 'CHANGELOG.md'), 'utf8'), top = /^## (\S+)/m.exec(changes)?.[1];
  if (top !== version) wrong.push(`CHANGELOG.md begins with ${top}, and package.json says ${version}`);
  for (const [f, r] of [['packages/player/package.json', /"version": "(.+?)"/], ['deploy/helm/nabu/Chart.yaml', /^version: (.+)$/m]] as const) { const is = r.exec(readFileSync(join(root, f), 'utf8'))?.[1]; if (is !== version) wrong.push(`${f} says ${is}, and package.json ${version}`); }
  if (run('git', ['status', '--porcelain']).trim()) wrong.push('there are changes that are not committed');
  say('Looking at what goes out'); wrong.push(...findings());
  const all = used(); wrong.push(...wrongIn(all));
  if (wrong.length) { say(wrong.map(w => `  ${w}`).join('\n')); if (!trying) { say('\nNothing was made.'); process.exit(1); } say('  (it goes on, because this is a try)'); }

  rmSync(out, { recursive: true, force: true }); mkdirSync(out, { recursive: true }); const from = `${repository}/releases/download/v${version}`;
  for (const target of TARGETS) {
    const [GOOS, GOARCH] = target.split('/'), at = join(out, 'work/nabu'), file = `nabu-${version}-${GOOS}-${GOARCH}.tar.gz`; rmSync(at, { recursive: true, force: true }); mkdirSync(at, { recursive: true });
    run('go', ['build', '-trimpath', `-ldflags=-s -w -X main.version=${version}`, '-o', `${at}/`, './cmd/nabu', './cmd/nabu-server'], { env: { ...process.env, GOOS, GOARCH, CGO_ENABLED: '0' }, stdio: 'inherit' });
    for (const f of ['LICENSE', 'NOTICE', 'README.md', 'CHANGELOG.md']) cpSync(join(root, f), join(at, f)); writeFileSync(join(at, 'LICENCES.txt'), licences(all));
    for (const p of ['clean', 'sketchbook']) cpSync(join(root, 'packs', p, 'fonts/OFL.txt'), join(at, `OFL-${p}.txt`));
    run('tar', [...PLAIN, '-czf', join(out, file), '-C', join(out, 'work'), 'nabu'], { env: { ...process.env, COPYFILE_DISABLE: '1' } }); say(`  ${file}  ${(readFileSync(join(out, file)).length / 1e6).toFixed(1)} MB`);
  }
  rmSync(join(out, 'work'), { recursive: true });
  writeFileSync(join(out, 'install.sh'), readFileSync(join(root, 'tools/install.sh'), 'utf8').replaceAll('@VERSION@', version).replaceAll('@FROM@', from)); chmodSync(join(out, 'install.sh'), 0o755);
  writeFileSync(join(out, 'notes.md'), changes.split(/^## /m)[1]!.replace(/^.*\n+/, ''));
  writeFileSync(join(out, 'SHA256SUMS'), readdirSync(out).filter(f => f.endsWith('.gz') || f === 'install.sh').map(f => `${createHash('sha256').update(readFileSync(join(out, f))).digest('hex')}  ${f}\n`).join(''));
  say(`\nAll of it is in ${out}. Nothing was published.\nTo try it as somebody would: NABU_FROM=${out} sh ${out}/install.sh\nWhat comes next is in docs/runbooks/release.md.`);
}
