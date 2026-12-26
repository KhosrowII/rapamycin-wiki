import { build, context } from 'esbuild';
import { copyFile, mkdir, readFile } from 'node:fs/promises';
import { watch } from 'node:fs';
import { validate } from '../src/quiz.mjs';

const watching = process.argv.includes('--watch');
const data = JSON.parse(await readFile('src/evidence.json', 'utf8'));
validate(data);
const shared = { bundle: true, logLevel: 'info', legalComments: 'external' };
const jobs = [
  {
    ...shared, entryPoints: ['src/client.mjs'], platform: 'browser', format: 'iife',
    target: 'es2020', outfile: 'dist/client/quiz.js'
  },
  {
    ...shared, entryPoints: ['src/server.mjs'], platform: 'node', format: 'cjs',
    target: 'node22', outfile: 'dist/server/index.js', minify: true
  }
];
await mkdir('dist/client', { recursive: true });
const copy = () => copyFile('src/index.html', 'dist/client/index.html');
await copy();
if (watching) {
  watch('src/index.html', () => copy().catch(console.error));
  for (const job of jobs) await (await context(job)).watch();
} else {
  for (const job of jobs) await build(job);
}
