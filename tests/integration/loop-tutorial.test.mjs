import assert from 'node:assert/strict';
import { test } from 'node:test';
import { spawnSync } from 'node:child_process';
import path from 'node:path';
import { unlink, writeFile } from 'node:fs/promises';
import { createTutorialProject, sample, stockTutorial } from '../fixtures/loop-tutorial.mjs';
import { startTestReader, readerFetch } from '../fixtures/reader-session.mjs';
import { loopId } from '../fixtures/loop-source-ranges.mjs';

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
