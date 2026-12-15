import { cp, mkdir, rm, stat } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const repo = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const dist = path.resolve(repo, process.argv[2] ?? 'dist');
const output = path.resolve(repo, process.argv[3] ?? 'public-dist/elemental-merge-td');

if (output === repo || !output.startsWith(repo + path.sep)) {
  throw new Error(`Refusing to replace output outside the repository: ${output}`);
}
if (!(await stat(dist).catch(() => null))?.isDirectory()) {
  throw new Error(`Build directory not found: ${dist} (run npm run build first)`);
}

await rm(output, { recursive: true, force: true });
await mkdir(path.dirname(output), { recursive: true });
await cp(dist, output, { recursive: true });
console.log(`Prepared Worker assets: ${path.relative(repo, dist)} -> ${path.relative(repo, output)}`);
