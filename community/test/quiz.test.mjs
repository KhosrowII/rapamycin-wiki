import assert from 'node:assert/strict';
import { test } from 'node:test';
import { readFileSync } from 'node:fs';
import { handleMenu } from '../src/menu.mjs';
import { newRound, advance, missed, pick, validate } from '../src/quiz.mjs';

const read = file => JSON.parse(readFileSync(new URL(file, import.meta.url), 'utf8'));
const cards = read('../src/evidence.json');
const config = read('../devvit.json');

test('No external fetch permission, automatic posting, or open menu', () => {
  assert.equal(config.permissions.http.enable, false);
  assert.equal(config.menu.items.length, 1);
  assert.equal(config.menu.items[0].forUserType, 'moderator');
  assert.equal(config.triggers, undefined);
  assert.equal(config.scheduler, undefined);
});

test('The bundled quiz validates. Duplicates, bad sources and answer errors fail', () => {
  validate(cards);
  const q = cards[0];
  assert.throws(() => validate([q,q]));
  assert.throws(() => validate([{...q, correct: 3}]));
  assert.throws(() => validate([{...q, human: {...q.human, sources: []}}]));
  assert.throws(() => validate([{...q, answers:['A','B','A']}]));
});

test('A question requires a single answer, retrying includes only missed items', () => {
  const round = newRound(cards);
  advance(round);
  assert.equal(round.index, 0);
  cards.forEach((q,i) => {
    pick(round,i===0 ? (q.correct+1)%3 : q.correct);
    pick(round,q.correct);
    advance(round);
  });
  assert.equal(round.index,cards.length);
  assert.deepEqual(missed(round),[cards[0]]);
  const second = newRound(missed(round));
  pick(second,cards[0].correct);
  advance(second);
  assert.deepEqual(missed(second),[]);
});

test('Only the internal POST menu route invokes post creation in its community', async () => {
  const submitted = [];
  const post = { id:'t3_test' };
  const context = { subredditName:'example', submit: async options => { submitted.push(options); return post; } };
  const route = config.menu.items[0].endpoint;
  assert.equal((await handleMenu('GET',route,context)).status,404);
  assert.equal((await handleMenu('POST','/api/create-quiz',context)).status,404);
  assert.equal((await handleMenu('POST',route,{...context,subredditName:null})).status,400);
  assert.equal(submitted.length,0);
  const result = await handleMenu('POST',route,context);
  assert.equal(result.body.navigateTo,post);
  assert.equal(submitted.length,1);
  assert.equal(submitted[0].subredditName,'example');
  assert.equal(submitted[0].runAs,'APP');
  assert.equal(submitted[0].entry,'default');
});

test('An upstream failure returns a bounded message without leaking details', async () => {
  const route = config.menu.items[0].endpoint;
  const result = await handleMenu('POST',route,{subredditName:'example',submit:async()=>{ throw new Error('private'); }});
  assert.doesNotMatch(result.body.showToast,/private/);
  assert.match(result.body.showToast,/confirm/);
});
