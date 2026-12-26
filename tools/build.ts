import { writeAll } from './lib.ts';
import { loadProjects } from './project.ts';
import { site } from './site.ts';

for (const p of await loadProjects()) {
  const files = site(p);
  writeAll(`dist/${p.name}/site`, files);
  console.log(`${p.title}: catalogue written to dist/${p.name}/site (${Object.keys(files).length} files)`);
}
