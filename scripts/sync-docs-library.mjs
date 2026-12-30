import { cp, mkdir, stat } from 'node:fs/promises';
import { resolve } from 'node:path';

const source = resolve('docs');
const destination = resolve('dist/docs');

const sourceStat = await stat(source).catch(() => null);
if (!sourceStat?.isDirectory()) {
  throw new Error('Documentation source directory not found: docs/');
}

await mkdir(resolve('dist'), { recursive: true });
await cp(source, destination, { recursive: true, force: true });

const required = ['index.html', 'library-manifest.json'];
for (const name of required) {
  const file = resolve(destination, name);
  const info = await stat(file).catch(() => null);
  if (!info?.isFile()) throw new Error(`Documentation library output missing: dist/docs/${name}`);
}

console.log('Documentation library published to dist/docs/ (source files and category folders included).');
