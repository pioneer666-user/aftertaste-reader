import { test } from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { mkdir, mkdtemp, readFile, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { cli, repository } from '../fixtures/dependency-canvas.mjs';
import { buildCardsProject, cards } from '../fixtures/loop-cards.mjs';

test('author, revise and read cards against pinned steps; failed batches preserve the published deck', async () => {
  const base = path.join(repository, '.local/D060');
  await mkdir(base, { recursive: true });
  const { projectRoot, draft } = await buildCardsProject(await mkdtemp(path.join(base, 'cli-')));
  const args = ['--project', projectRoot, '--id', 'answer'];
  const file = path.join(projectRoot, 'docs/aftertaste/loops/answer/current/cards.json');
  const previous = await readFile(file);
  const run = (...args) => spawnSync(process.execPath, [cli, ...args], { encoding: 'utf8', windowsHide: true });
  for (const [field, change] of [
    ['$.trades[0].node', data => { data.trades[0].node = 'missing'; }],
    ['$.trades[1].outputs[1]', data => { data.trades[1].outputs[1] = 'unknown'; }],
    ['$.initial_cards[1]', data => { data.initial_cards.push('guide'); }],
    ['$.cards[1].id', data => { data.cards[1].id = 'guide'; }],
    ['$.trades[1].id', data => { data.trades[1].id = 'issue'; }],
    ['$.trades[4].input.card', data => { data.trades.push({ ...data.trades[1], id: 'ambiguous' }); }],
    ['$.trades[3].destination', data => { delete data.trades[3].destination; }],
  ]) {
    const data = structuredClone(cards);
    change(data);
    await writeFile(draft, JSON.stringify(data));
    const result = run('write-loop-cards', ...args, '--input', draft);
    assert.equal(result.status, 2, result.stderr);
    assert.equal(JSON.parse(result.stderr).error.context.field, field);
    assert.deepEqual(await readFile(file), previous);
  }
  await writeFile(draft, JSON.stringify(cards));
  await writeFile(file + '.revision.lock', 'other writer');
  const busy = run('write-loop-cards', ...args, '--input', draft);
  assert.equal(JSON.parse(busy.stderr).error.code, 'REVISION_BUSY');
  assert.deepEqual(await readFile(file), previous);
  assert.deepEqual(JSON.parse(run('read-loop-cards', ...args).stdout).result.cards, cards);
  await writeFile(file, '{');
  assert.equal(JSON.parse(run('read-loop-cards', ...args).stderr).error.code, 'LOOP_CARDS_INVALID');
  assert.equal(JSON.parse(run('read-loop', ...args).stdout).result.mechanicallyValid, true);
});
