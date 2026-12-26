// Prepares and measures a trial: node evals/trial.mjs start|report|stop <folder>. See README.md here.
import { spawn, execFileSync } from 'node:child_process';
import { appendFileSync, chmodSync, cpSync, existsSync, mkdirSync, openSync, readFileSync, writeFileSync } from 'node:fs';
import { join, resolve } from 'node:path';

const root = resolve(import.meta.dirname, '..'), [what, where] = process.argv.slice(2), folder = resolve(where ?? '.'), requests = JSON.parse(readFileSync(join(import.meta.dirname, 'requests.json'), 'utf8'));
// One server for each request, so nobody finds the work of another.
const envs = Object.fromEntries(requests.map((r, i) => [r.id, { ...process.env, NABU_URL: `http://127.0.0.1:${4400 + i}`, NABU_TOKEN: 'only-for-this-trial', NABU_DATA: join(folder, 'data', r.id) }])), nabu = (id, ...args) => execFileSync(join(folder, 'bin/nabu'), args, { env: envs[id], encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'] });

if (what === 'start') {
  mkdirSync(join(folder, 'workspace/packs'), { recursive: true });
  // A copy, so building again doesn't change a trial that is going on.
  cpSync(join(root, 'dist/bin'), join(folder, 'bin'), { recursive: true });
  const log = openSync(join(folder, 'server.log'), 'a'), pids = requests.map((r, i) => { const p = spawn(join(folder, 'bin/nabu-server'), ['-listen', `127.0.0.1:${4400 + i}`, '-workspace', join(folder, 'workspace')], { env: envs[r.id], detached: true, stdio: ['ignore', log, log] }); p.unref(); return p.pid; });
  writeFileSync(join(folder, 'pids'), pids.join('\n'));
  await new Promise(r => setTimeout(r, 1500));
  for (const r of requests) {
    const own = join(folder, r.id), env = envs[r.id]; mkdirSync(own, { recursive: true });
    // Everything the agent runs is written down: when, how long, how it ended, and what it was.
    writeFileSync(join(own, 'nabu'), `#!/bin/bash\nexport NABU_URL=${env.NABU_URL} NABU_TOKEN=${env.NABU_TOKEN}\nt=$(perl -MTime::HiRes=time -e 'printf "%.0f", time*1000')\n"${folder}/bin/nabu" "$@"\ncode=$?\nprintf '%s\\t%s\\t%s\\t%s\\n' "$t" "$(( $(perl -MTime::HiRes=time -e 'printf "%.0f", time*1000') - t ))" "$code" "$*" >> "${own}/.log.tsv"\nexit $code\n`); chmodSync(join(own, 'nabu'), 0o755);
    if (r.starts_with) { nabu(r.id, 'project', r.id, '-style', 'sketchbook', '-title', 'Little Science'); const { loadProject } = await import('../tools/project.ts'), p = await loadProject(join(root, r.starts_with)); for (const s of [...Object.values(p.scenes), ...Object.values(p.decks)]) { writeFileSync(join(folder, 'it.json'), JSON.stringify(s)); nabu(r.id, 'save', r.id, join(folder, 'it.json')); } }
  }
  console.log(`ready in ${folder}`);
} else if (what === 'report') {
  const rows = requests.map(r => {
    const file = join(folder, r.id, '.log.tsv'), log = existsSync(file) ? readFileSync(file, 'utf8').trim().split('\n').map(l => l.split('\t')) : [], uses = c => log.filter(l => l[3].split(' ')[0] === c).length;
    let left = '-', made = '-'; try { const p = JSON.parse(nabu(r.id, 'project', r.id, '-json')); made = (p.documents ?? []).length; left = (p.documents ?? []).reduce((n, d) => n + d.problems, 0); } catch { /* it made none */ }
    return { request: r.id, commands: log.length, refused: log.filter(l => l[2] === '2' || l[2] === '3').length, checks: uses('check'), saves: uses('save') + uses('patch'), looks: uses('render'), minutes: log.length ? Math.round((log.at(-1)[0] - log[0][0]) / 6000) / 10 : 0, documents: made, 'problems left': left };
  });
  console.table(rows); appendFileSync(join(folder, 'report.jsonl'), JSON.stringify(rows) + '\n');
} else if (what === 'stop') for (const p of readFileSync(join(folder, 'pids'), 'utf8').split('\n')) try { process.kill(+p); } catch { /* it had stopped */ }
else throw new Error('start, report or stop');
