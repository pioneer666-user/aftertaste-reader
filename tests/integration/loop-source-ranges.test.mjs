import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { access, mkdir, mkdtemp, readFile, readdir, rename, writeFile } from 'node:fs/promises';
import path from 'node:path';
import test from 'node:test';
import { cli, repository } from '../fixtures/dependency-canvas.mjs';
import { addStockExplanation, advanceSource, checkout, checkoutLines, command, createSourceProject, documentPath, fixedArgs,
  git, input, loopId, mixedInput, pureBody, ruleBody, stock, stockLines, writeLoop } from '../fixtures/loop-source-ranges.mjs';

const root = path.join(repository, '.local', 'D064');
await mkdir(root, { recursive: true });
const readArgs = (source, id = loopId) => ['read-loop', '--project', source.projectRoot, '--id', id];
const readLoop = (...args) => JSON.parse(command(...readArgs(...args))).result;
const runCLI = (args, input) => spawnSync(process.execPath, [cli, ...args], { input, encoding: 'utf8', windowsHide: true });

test('直接从两个固定文件创建及读回，单行和最后一行可引用', async () => {
  const run = await mkdtemp(path.join(root, 'create-'));
  const source = await createSourceProject(path.join(run, 'project'));
  const data = path.join(source.projectRoot, 'docs', 'aftertaste');
  await assert.rejects(access(data), { code: 'ENOENT' });
  const created = await writeLoop(source, run);
  const raw = await readFile(path.join(source.projectRoot, created.path), 'utf8');
  assert.notEqual(await advanceSource(source), source.commit);
  const result = readLoop(source);
  assert.deepEqual(result.loop, JSON.parse(raw));
  assert.equal(result.sourceCheck, 'completed');
  assert.deepEqual(result.loop.nodes, input.nodes);
  assert.deepEqual(result.sources.map(source => source.lines), [
    checkoutLines.slice(2, 4), [stockLines[1]], [checkoutLines[3]], checkoutLines.slice(4),
  ]);
  for (const line of [checkoutLines[4], stockLines[1]]) assert.ok(!raw.includes(line));
  const reading = command(...readArgs(source), '--format', 'markdown');
  assert.match(reading, new RegExp(source.commit));
  assert.match(reading, /stock\.mjs.*第 2–2 行/u);
  assert.match(reading, /库存规则核对请求数量 → 拒绝并保留原库存/u);
  assert.doesNotMatch(reading, /保存的原块讲解|纯讲解/u);
  await assert.rejects(access(path.join(data, 'current')), { code: 'ENOENT' });
  await assert.rejects(access(path.join(data, 'dependency-graph.json')), { code: 'ENOENT' });
});

test('缺失源码只影响真实的直接引用，已保存讲解仍可读', async () => {
  const run = await mkdtemp(path.join(root, 'unavailable-'));
  const source = await createSourceProject(path.join(run, 'project'));
  const created = await writeLoop(source, run);
  const old = await readFile(path.join(source.projectRoot, created.path), 'utf8');
  const blob = git(source.projectRoot, 'rev-parse', `${source.commit}:${stock}`).trim();
  const object = path.join(source.projectRoot, '.git', 'objects', blob.slice(0, 2), blob.slice(2));
  const backup = path.join(run, 'stock-object');
  await rename(object, backup);
  try {
    const result = readLoop(source);
    assert.equal(result.sourceCheck, 'unavailable');
    assert.equal(result.mechanicallyValid, false);
    assert.deepEqual(result.loop, JSON.parse(old));
    const missed = result.sources.filter(entry => entry.status === 'unavailable');
    assert.deepEqual(missed.map(entry => entry.node_id), ['decision']);
    const { context } = missed[0].error;
    assert.deepEqual([context.nodeId, context.commit, context.path, context.start, context.end], ['decision', source.commit, stock, 2, 2]);
    assert.ok(!('documentPath' in context) && !('blockId' in context));
    assert.ok(!JSON.stringify(missed).includes(stockLines[1]));
    assert.match(command(...readArgs(source), '--format', 'markdown'), /固定源码不可用[\s\S]*步骤 `decision`/u);
    const revision = runCLI(['revise-step', '--project', source.projectRoot, '--id', loopId, '--step', 'reserve',
      '--field', 'explanation', '--commit', source.commit, '--expected', createHash('sha256').update(old).digest('hex')], '更新成功分支说明。');
    assert.equal(revision.status, 1, revision.stderr);
    const rejected = JSON.parse(revision.stderr).error;
    assert.equal(rejected.code, 'REVISION_INVALID');
    assert.equal(rejected.context.reason, missed[0].error.code);
    assert.deepEqual([
      rejected.context['--step'], rejected.context.nodeId, rejected.context.commit,
      rejected.context.path, rejected.context.start, rejected.context.end,
    ], ['reserve', 'decision', source.commit, stock, 2, 2]);
    assert.ok(!('documentPath' in rejected.context) && !('blockId' in rejected.context));
    assert.ok(!revision.stderr.includes(stockLines[1]));
    assert.equal(await readFile(path.join(source.projectRoot, created.path), 'utf8'), old);
  } finally {
    await rename(backup, object);
  }
  assert.equal(readLoop(source).sourceCheck, 'completed');
});

test('混合来源独立保存原块，直接步骤可单步修订', async () => {
  const run = await mkdtemp(path.join(root, 'mixed-'));
  const source = await createSourceProject(path.join(run, 'project'));
  await addStockExplanation(source);
  const mixed = mixedInput();
  const reject = mixed.nodes.find(node => node.id === 'reject');
  mixed.nodes.push({ ...reject, id: 'reject-again', title: '同一句也决定了调用的返回值', explanation: '可从同一行核对返回值。' });
  mixed.edges.push({ from: 'reject', to: 'reject-again', reason: '回看这一行返回了什么。' });
  mixed.reading_order.push('reject-again');
  mixed.legends = [{ type: 'switch', id: 'outcomes', question: '两种结果怎样发生？', nodes: ['reject', 'reserve'], edges: [] }];
  const created = await writeLoop(source, run, mixed);
  const before = readLoop(source);
  assert.deepEqual(before.sources.map(entry => entry.status), ['available', 'available', 'available', 'available', 'not-applicable', 'available']);
  assert.deepEqual(before.sources[1].lines, stockLines);
  assert.equal(before.loop.nodes[1].block_explanation.trim(), ruleBody);
  assert.equal(before.loop.nodes[4].block_explanation.trim(), pureBody);
  assert.ok(!('lines' in before.loop.nodes[4]));
  assert.ok(!('block_explanation' in before.loop.nodes[2]));
  const markdown = command(...readArgs(source), '--format', 'markdown');
  assert.match(markdown, /保存的原块讲解/u);
  assert.ok(markdown.includes(ruleBody) && markdown.includes(pureBody));
  const raw = await readFile(path.join(source.projectRoot, created.path));
  const revised = runCLI(['revise-step', '--project', source.projectRoot, '--id', loopId, '--step', 'reject',
    '--field', 'explanation', '--commit', source.commit, '--expected', createHash('sha256').update(raw).digest('hex')], '拒绝发生在扣减之前。');
  assert.equal(revised.status, 0, revised.stderr);
  assert.equal(JSON.parse(revised.stdout).result.step_id, 'reject');
  const after = readLoop(source);
  assert.equal(after.loop.nodes[2].explanation, '拒绝发生在扣减之前。');
  before.loop.nodes[2].explanation = after.loop.nodes[2].explanation;
  assert.deepEqual(after, before);
});

test('无效行段和块指出失败引用，修正前保留已发布成果', async () => {
  const run = await mkdtemp(path.join(root, 'invalid-'));
  const source = await createSourceProject(path.join(run, 'project'));
  const old = await writeLoop(source, run);
  const oldPath = path.join(source.projectRoot, old.path);
  const oldRaw = await readFile(oldPath);
  await writeFile(path.join(source.projectRoot, 'empty.mjs'), '');
  git(source.projectRoot, 'add', '--', 'empty.mjs');
  git(source.projectRoot, 'commit', '-m', 'include an empty file');
  const { source: current } = JSON.parse(command('pin', '--project', source.projectRoot));
  const retry = 'retry';
  const draft = path.join(run, 'invalid.json');
  const loops = path.dirname(path.dirname(path.dirname(oldPath)));
  async function fail(value, code, context, status = 2) {
    await writeFile(draft, JSON.stringify(value));
    const result = runCLI(['create-loop', ...fixedArgs(current), '--id', retry, '--input', draft]);
    assert.equal(result.status, status, result.stderr);
    const { error } = JSON.parse(result.stderr);
    assert.equal(error.code, code);
    assert.equal(error.context.inputPath, draft);
    for (const [key, value] of Object.entries(context)) assert.equal(error.context[key], value, key);
    assert.ok(!result.stderr.includes(stockLines[1]));
    assert.deepEqual(await readdir(loops), [loopId]);
    assert.deepEqual(await readFile(oldPath), oldRaw);
  }
  const second = '$.nodes[1]';
  for (const [patch, field, reason] of [
    [{ lines: undefined }, second, 'SOURCE_CHOICE'],
    [{ block_id: 'stock001' }, second, 'SOURCE_CHOICE'],
    [{ path: '../stock.mjs' }, second + '.path', 'PATH'],
    [{ lines: { start: 0, end: 2 } }, second + '.lines', 'RANGE'],
    [{ lines: { start: 2, end: 9007199254740992 } }, second + '.lines', 'RANGE'],
    [{ block_explanation: 'snapshot' }, second, 'FIELDS'],
  ]) {
    const value = structuredClone(input);
    Object.assign(value.nodes[1], patch);
    await fail(value, 'LOOP_INPUT_INVALID', { field, reason });
  }
  for (const [file, code, reason, lineCount] of [
    ['absent.mjs', 'FILE_NOT_FOUND', undefined, undefined],
    ['empty.mjs', 'INVALID_ARGUMENT', 'SOURCE_BOUNDS', 0],
    [stock, 'INVALID_ARGUMENT', 'SOURCE_BOUNDS', 3],
  ]) {
    const value = structuredClone(input);
    Object.assign(value.nodes[1], { path: file, lines: { start: 4, end: 4 } });
    await fail(value, code, { nodeId: 'decision', path: file, commit: current.commit, start: 4, end: 4,
      ...(reason && { reason, lineCount }) }, reason ? 2 : 1);
  }
  await addStockExplanation(source);
  await fail(mixedInput(), 'LOOP_BLOCK_INVALID', { nodeId: 'decision', documentPath: 'docs/aftertaste/current/stock.mjs.md',
    blockId: 'stock001', reason: 'VERSION_MISMATCH', actualCommit: source.commit }, 1);
  await addStockExplanation(current);
  const invalid = mixedInput();
  invalid.nodes[1].block_id = 'missing1';
  await fail(invalid, 'LOOP_BLOCK_INVALID', { nodeId: 'decision', reason: 'BLOCK_NOT_FOUND', blockId: 'missing1' }, 1);
  const withLibrary = { ...input, legends: [{ id: 'unavailable', paths: [checkout] }] };
  const missingGraph = runCLI(['query-legends', ...fixedArgs(current)]);
  await fail(withLibrary, JSON.parse(missingGraph.stderr).error.code, {}, missingGraph.status);
  const created = await writeLoop(current, run, input, retry);
  assert.equal(created.id, retry);
  assert.equal(readLoop(current, retry).mechanicallyValid, true);
  assert.deepEqual(await readFile(oldPath), oldRaw);
  assert.ok((await readFile(documentPath(current), 'utf8')).startsWith(`<!-- aftertaste:document commit=${current.commit} -->`));
});
