// What would hurt in a release: something private goes out, or something goes out without its licence.
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { mkdirSync, mkdtempSync, readFileSync, writeFileSync } from 'node:fs';
import { tmpdir, userInfo } from 'node:os';
import { join } from 'node:path';
import { test } from 'node:test';
import { inText } from '../goes-out.ts';
import { root } from '../lib.ts';
import { kindOf, licences, PLAIN, wrongIn } from '../release.ts';

test('a private folder, a key, an account and an address are found, and what is only an example is not', () => {
  const home = ['', 'Users', 'somebody', 'x'].join('/'), key = `AKIA${'A'.repeat(16)}`, mail = ['somebody', 'mail.com'].join('@');
  for (const t of [home, key, mail, `sk-${'a1'.repeat(20)}`]) assert.equal(inText(`fine\n${t}`, 'f').length, 1, t); assert.match(inText(`fine\n${home}`, 'f')[0]!, /^f:2 has/);
  for (const t of ['/home/nabu/x', 'ann@example.com', 'actions/checkout@v4.io', 'risk-free-and-other-words-that-are-long']) assert.deepEqual(inText(t, 'f'), [], t);
  assert.deepEqual(inText('Of the Other Project', 'f', [['a private name', /other project/i]]), ['f:1 has a private name']);
});
test('every licence is known, or somebody has to look at it', () => {
  assert.equal(kindOf('Permission is hereby granted, free of charge, to any person'), 'MIT'); assert.equal(kindOf('GNU GENERAL PUBLIC LICENSE'), 'GPL'); const u = (kind: string, text = 'x') => ({ path: 'a/b', version: 'v1', kind, text });
  assert.deepEqual(wrongIn([u('MIT')]), []); assert.equal(wrongIn([u('GPL'), u('unknown'), u('MIT', '')]).length, 3); assert.match(licences([u('MIT', 'The text')]), /a\/b v1: MIT[^]*The text/);
});
test('it installs what was published and nothing else, and says what to do next', () => {
  const from = mkdtempSync(join(tmpdir(), 'nabu-release-')), to = join(from, 'bin'), os = process.platform === 'darwin' ? 'darwin' : 'linux', file = `nabu-9.9.9-${os}-${process.arch === 'arm64' ? 'arm64' : 'amd64'}.tar.gz`;
  mkdirSync(join(from, 'nabu')); for (const p of ['nabu', 'nabu-server']) writeFileSync(join(from, 'nabu', p), `#!/bin/sh\necho ${p}\n`); execFileSync('tar', [...PLAIN, '-czf', join(from, file), '-C', from, 'nabu']);
  assert(!execFileSync('tar', ['-tvzf', join(from, file)], { encoding: 'utf8' }).includes(userInfo().username), 'whose computer it was made on');
  const sh = join(from, 'install.sh'); writeFileSync(sh, readFileSync(join(root, 'tools/install.sh'), 'utf8').replaceAll('@VERSION@', '9.9.9').replaceAll('@FROM@', from)); const sum = createHash('sha256').update(readFileSync(join(from, file))).digest('hex');
  const go = () => execFileSync('sh', ['-c', `sh ${sh} 2>&1`], { env: { ...process.env, NABU_TO: to, HOME: from, SHELL: '/bin/zsh' }, encoding: 'utf8' });
  writeFileSync(join(from, 'SHA256SUMS'), `${'0'.repeat(64)}  ${file}\n`); assert.throws(go, (e: any) => /not what was published/.test(e.stdout)); assert.throws(() => readFileSync(join(to, 'nabu')));
  writeFileSync(join(from, 'SHA256SUMS'), `${sum}  ${file}\n`); for (let n = 0; n < 2; n++) { const said = go(); assert.match(said, /nabu new my-talk/); assert.match(said, /\.zshrc/); } assert.equal(execFileSync(join(to, 'nabu-server'), { encoding: 'utf8' }), 'nabu-server\n');
});
