import { bundle } from './bundle.ts';
import type { Project } from './project.ts';

/** The kit of a project, loaded from its finished script the way a page loads it. */
export function open(p: Project): { script: string; kit: any } {
  const script = bundle(p), page: Record<string, any> = {};
  new Function('window', script)(page);
  return { script, kit: page[p.pack.namespace] };
}
