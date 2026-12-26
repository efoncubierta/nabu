// Writes the scenes and decks of a project as JSON, to save them in a server: nabu save <project> dist/<project>/json/*.json
import { rmSync } from 'node:fs';
import { join } from 'node:path';
import { workspace, writeAll } from './lib.ts';
import { FORMAT } from '../packages/engine/src/version.ts';
import { loadProjects } from './project.ts';

for (const p of await loadProjects()) {
  // Decks go last, because they show the scenes.
  const files = Object.fromEntries([...Object.values(p.scenes).map(s => ['scene', s] as const), ...Object.values(p.decks).map(d => ['talk', d] as const)].map(([kind, it]) => [`${kind}-${it.id.replaceAll('/', '-')}.json`, `${JSON.stringify({ nabu: FORMAT, ...it }, null, 2)}\n`]));
  rmSync(join(workspace, 'dist', p.name, 'json'), { recursive: true, force: true });
  writeAll(`dist/${p.name}/json`, files); console.log(`${p.title}: ${Object.keys(files).length} files in dist/${p.name}/json`);
}
