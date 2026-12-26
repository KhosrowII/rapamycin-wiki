import { readFile, writeFile } from 'node:fs/promises';
import { resolve } from 'node:path';
import { validate } from '../src/quiz.mjs';

const input = resolve(process.argv[2] || '../lifespan/data/evidence.json');
const output = new URL('../src/evidence.json', import.meta.url);
const raw = JSON.parse((await readFile(input, 'utf8')).replace(/^\uFEFF/, ''));
validate(raw);
// Keep just the public study summaries and their questions.
const cards = raw.map(({ id, name, question, answers, correct, explanation, human, mouse }) => ({
  id, name, question, answers, correct, explanation, human, mouse
}));
await writeFile(output, JSON.stringify(cards, null, 2) + '\n');
console.log('Imported ' + cards.length + ' interventions from ' + input);
