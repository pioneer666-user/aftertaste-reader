import assert from 'node:assert/strict';
import { test } from 'node:test';
import { spawnSync } from 'node:child_process';
import path from 'node:path';
import { readFile, readdir, stat, unlink, writeFile } from 'node:fs/promises';
import { createTutorialProject, sample, stockTutorial } from '../fixtures/loop-tutorial.mjs';
import { startTestReader, readerFetch } from '../fixtures/reader-session.mjs';
import { loopId } from '../fixtures/loop-source-ranges.mjs';
import { cli } from '../fixtures/dependency-canvas.mjs';

test('教程 CLI 首次制作、原稿读回与安全修订共用正式画布校验', async () => {
  const files = await createTutorialProject('cli');
  const draft = path.join(files.run, 'draft.json');
  const current = path.dirname(files.tutorial);
  const graph = path.join(current, 'loop.json');
  const deck = await readFile(files.deck);
  const layout = '个人布局原件';
  await writeFile(files.layout, layout);
  await unlink(files.tutorial);
  await unlink(files.deck);

  const args = ['--project', files.project, '--id', loopId];
  const run = (command, ...options) => spawnSync(process.execPath, [cli, command, ...args, ...options], {
    encoding: 'utf8', windowsHide: true,
  });
  const read = () => run('read-loop-tutorial');
  const write = async value => {
    await writeFile(draft, JSON.stringify(value));
    return run('write-loop-tutorial', '--input', draft);
  };
  const result = response => {
    assert.equal(response.status, 0, response.stderr);
    return JSON.parse(response.stdout).result;
  };
  assert.deepEqual(result(read()), {
    id: loopId, source_commit: files.commit, path: `docs/aftertaste/loops/${loopId}/current/tutorial.json`, tutorial: null,
  });
  assert.deepEqual(await readdir(current), ['loop.json']);
  assert.deepEqual(result(await write(stockTutorial)).tutorial, stockTutorial);
  assert.deepEqual(result(read()).tutorial, stockTutorial);
  await writeFile(files.deck, '{');
  assert.deepEqual(result(read()).tutorial, stockTutorial);
  await writeFile(files.deck, deck);

  const first = await sample('tutorial.json');
  assert.deepEqual(result(await write(first)).tutorial, first);
  const previous = await readFile(files.tutorial);
  for (const [field, reason, change] of [
    ['$.steps[0].focus.node', /missing/, data => { data.steps[0].focus.node = 'missing'; }],
    ['$.steps[1].highlight[0]', /decision → start/, data => { data.steps[1].highlight = [{ from: 'decision', to: 'start' }]; }],
    ['$.steps[2].highlight[0].to', /reject/, data => { data.steps[2].open_switches = []; }],
    ['$.steps[3].trade.id', /request-three/, data => { data.steps[3].hand = ['request-two']; }],
  ]) {
    const bad = structuredClone(first);
    change(bad);
    const failed = await write(bad);
    assert.equal(failed.status, 2, failed.stderr);
    const { code, context } = JSON.parse(failed.stderr).error;
    assert.equal(code, 'LOOP_TUTORIAL_INVALID');
    assert.equal(context.path, draft);
    assert.equal(context.field, field);
    assert.match(context.reason, reason);
    assert.deepEqual(await readFile(files.tutorial), previous);
  }
  const revised = structuredClone(first);
  revised.steps[0].text = '本轮先确定请求数量。';
  const lock = files.tutorial + '.revision.lock';
  await writeFile(lock, 'other writer');
  assert.equal(JSON.parse((await write(revised)).stderr).error.code, 'REVISION_BUSY');
  assert.deepEqual(await readFile(files.tutorial), previous);
  assert.equal(await readFile(lock, 'utf8'), 'other writer');
  await unlink(lock);

  const reader = await startTestReader(files.project, 0);
  const get = async () => (await readerFetch(reader.url + '/api/loops/' + loopId)).json();
  try {
    assert.equal((await get()).tutorial.steps[0].text, first.steps[0].text);
    const graphBefore = await readFile(graph);
    assert.deepEqual(result(await write(revised)).tutorial, revised);
    const modified = (await stat(files.tutorial)).mtimeMs;
    assert.deepEqual(result(read()).tutorial, revised);
    assert.equal((await stat(files.tutorial)).mtimeMs, modified);
    const reopened = await get();
    assert.equal(reopened.tutorial.steps[0].text, revised.steps[0].text);
    assert.deepEqual(reopened.tutorial.steps.at(-1).hand, ['request-two']);
    assert.deepEqual(await readFile(graph), graphBefore);
    assert.deepEqual(await readFile(files.deck), deck);
    assert.equal(await readFile(files.layout, 'utf8'), layout);
    assert.deepEqual((await readdir(current)).sort(), ['cards.json', 'loop.json', 'tutorial.json']);
    await writeFile(files.tutorial, 'null');
    const invalid = read();
    assert.equal(invalid.status, 1, invalid.stderr);
    assert.equal(JSON.parse(invalid.stderr).error.context.field, '$');
    assert.equal((await get()).tutorial, undefined);
  } finally { await reader.server.close(); }
});

test('正式 GET 区分可播放、缺失、用卡及定位诊断，重新读取可恢复', async () => {
  const files = await createTutorialProject('http');
  const reader = await startTestReader(files.project, 0);
  const get = async () => (await readerFetch(reader.url + '/api/loops/' + loopId)).json();
  const set = value => writeFile(files.tutorial, JSON.stringify(value));
  try {
    const first = await get();
    assert.equal(first.tutorial.status, 'ready');
    assert.equal(first.tutorial.usesCards, false);
    assert.equal(first.result.sources[0].status, 'available');
    const version = first.graphVersion;
    await unlink(files.tutorial);
    assert.equal((await get()).tutorial, undefined);
    const withHand = structuredClone(stockTutorial);
    withHand.steps.at(-1).hand = [];
    for (const value of [withHand, await sample('tutorial.json')]) {
      await set(value);
      const reading = await get();
      assert.equal(reading.tutorial.status, 'ready');
      assert.equal(reading.tutorial.usesCards, true);
      assert.deepEqual(reading.tutorial.steps.at(-1).hand, value === withHand ? [] : ['request-two']);
      assert.ok(reading.result.cards);
      assert.equal(reading.tutorialProblem, undefined);
    }
    for (const [raw, field] of [
      ['{', '$'], [Buffer.from([0xff]), '$'], ['null', '$'],
      [JSON.stringify({ ...stockTutorial, steps: [stockTutorial.steps[0], stockTutorial.steps[0]] }), '$.steps[1].id'],
      [JSON.stringify({ ...stockTutorial, steps: [{ ...stockTutorial.steps[0], focus: { legend: 'missing' } }] }), '$.steps[0].focus.legend'],
      [JSON.stringify({ ...stockTutorial, steps: [{ ...stockTutorial.steps[0], focus: { node: 'reject' } }] }), '$.steps[0].focus.node'],
      [JSON.stringify({ ...stockTutorial, steps: [{ ...stockTutorial.steps[0], highlight: [{ from: 'decision', to: 'start' }] }] }), '$.steps[0].highlight[0]'],
    ]) {
      await writeFile(files.tutorial, raw);
      const reading = await get();
      assert.equal(reading.tutorial, undefined);
      assert.equal(reading.tutorialProblem.context.field, field);
      assert.match(reading.tutorialProblem.context.path, /current\/tutorial\.json$/);
      assert.ok(reading.result.cards && reading.result.sources.length);
      assert.equal(reading.graphVersion, version);
    }
    const invalidText = Buffer.from(JSON.stringify(stockTutorial).replace(stockTutorial.steps[0].text, 'byte-marker'));
    invalidText[invalidText.indexOf('byte-marker')] = 0xff;
    await writeFile(files.tutorial, invalidText);
    assert.equal((await get()).tutorialProblem.context.reason, 'UTF8');
    const design = spawnSync(process.execPath, ['scripts/check-tutorial-design.mjs', files.tutorial,
      path.join(files.directory, 'current/loop.json')], { encoding: 'utf8', windowsHide: true });
    assert.equal(design.status, 1);
    assert.ok(design.stderr.includes(files.tutorial));
    const badCard = structuredClone(withHand);
    badCard.steps.at(-1).hand = ['absent'];
    await set(badCard);
    assert.match((await get()).tutorialProblem.context.reason, /absent/);
    await writeFile(files.deck, '{');
    const broken = await get();
    assert.ok(broken.cardsProblem && broken.tutorialProblem && broken.result.sources.length);
    await unlink(files.deck);
    await set(withHand);
    assert.match((await get()).tutorialProblem.context.field, /hand$/);
    await set(stockTutorial);
    assert.equal((await get()).tutorial.status, 'ready');
  } finally { await reader.server.close(); }
});
