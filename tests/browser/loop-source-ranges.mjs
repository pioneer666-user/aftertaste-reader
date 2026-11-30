import assert from 'node:assert/strict';
import { access, cp, mkdir, mkdtemp, readFile, rename, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { chromium } from 'playwright';
import { build, repository } from '../fixtures/dependency-canvas.mjs';
import { addStockExplanation, advanceSource, checkoutLines, command, createSourceProject, git, loopId, mixedInput, pureBody,
  readerTarget, ruleBody, stock, stockLines, writeLoop } from '../fixtures/loop-source-ranges.mjs';
import { openReader, startTestReader } from '../fixtures/reader-session.mjs';
import { chooseLoop } from './loop-controls.mjs';

const root = path.join(repository, '.local', process.env.AFTERTASTE_TEST_TASK ?? 'D064');
await mkdir(root, { recursive: true });
const run = await mkdtemp(path.join(root, 'browser-'));
const project = path.join(run, 'project');
let commit;
if (process.env.AFTERTASTE_TRIAL_PROJECT) {
  await cp(process.env.AFTERTASTE_TRIAL_PROJECT, project, { recursive: true });
  const raw = await readFile(path.join(project, `docs/aftertaste/loops/${loopId}/current/loop.json`), 'utf8');
  commit = JSON.parse(raw).source_commit;
} else {
  const source = await createSourceProject(project);
  commit = source.commit;
  await writeLoop(source, run);
  await advanceSource(source);
}
assert.notEqual(git(project, 'rev-parse', 'HEAD').trim(), commit);
assert.match(await readFile(path.join(project, stock), 'utf8'), /WORKTREE_ONLY/);
for (const name of ['current', 'dependency-graph.json']) {
  await assert.rejects(access(path.join(project, 'docs/aftertaste', name)), { code: 'ENOENT' });
}

const mixedProject = path.join(run, 'mixed');
await createSourceProject(mixedProject);
const longPath = 'inventory'.repeat(13) + '.mjs';
await writeFile(path.join(mixedProject, longPath), checkoutLines.join('\n'));
const syntaxFixtures = {
  py: 'def greet():\n    return "hello"',
  java: 'class Greeting {\n  public String greet() { return "hello"; }\n}',
  c: 'int greet(void) {\n  return 1;\n}',
  go: 'package greeting\nfunc greet() string { return "hello" }',
  rb: 'def greet\n  return "hello"\nend',
  rs: 'fn greet() -> &\'static str { "hello" }',
  ts: 'export function greet(): string { return "hello"; }',
};
const syntaxFiles = Object.entries(syntaxFixtures).map(([ext, text]) => ({ id: 'source-' + ext, path: 'greeting.' + ext, text }));
for (const file of syntaxFiles) await writeFile(path.join(mixedProject, file.path), file.text);
git(mixedProject, 'add', '--', longPath, ...syntaxFiles.map(file => file.path));
git(mixedProject, 'commit', '-m', 'add long-name and multilingual source fixtures');
const { source: mixedSource } = JSON.parse(command('pin', '--project', mixedProject));
await addStockExplanation(mixedSource);
const draft = mixedInput();
draft.nodes.find(step => step.id === 'reserve').path = longPath;
await writeLoop(mixedSource, run, draft);
await writeLoop(mixedSource, run, {
  format: 'aftertaste-loop-input/v1', title: '各语言的函数声明', goal: '对照各语言声明函数与返回值的语法。',
  explanation: '各节点指向一份独立的语言示例，顺着路线逐个对读声明和返回值。',
  entry: syntaxFiles[0].id, reading_order: syntaxFiles.map(file => file.id),
  nodes: syntaxFiles.map(file => ({
    id: file.id, path: file.path, lines: { start: 1, end: file.text.split('\n').length },
    title: file.path, explanation: '查看这一份固定文件中的声明语法。',
  })),
  edges: syntaxFiles.slice(1).map((file, index) => ({ from: syntaxFiles[index].id, to: file.id, reason: '对照下一种写法。' })),
}, 'syntax-colors');
const cardDraft = path.join(run, 'direct-cards.json');
await writeFile(cardDraft, JSON.stringify({
  format: 'aftertaste-loop-cards/v1',
  cards: [{ id: 'refusal', name: '库存未变化', category: '结果', color: 'red', body: '被拒绝后仍有 2 件。' }],
  initial_cards: [],
  trades: [{ id: 'reject-result', node: 'reject', input: null, outputs: ['refusal'] }],
}));
command('write-loop-cards', '--project', mixedProject, '--id', loopId, '--input', cardDraft);

const browser = await chromium.launch({ channel: 'msedge' });
const report = { run, build, browser: browser.version(), commit, checks: [], errors: [] };
const view = { width: 1440, height: 900 };
let reader;
try {
  reader = await startTestReader(project, 0);
  const context = await browser.newContext({ viewport: view, permissions: ['clipboard-read', 'clipboard-write'] });
  let page = await context.newPage();
  const listen = () => {
    page.setDefaultTimeout(8000);
    page.on('pageerror', error => report.errors.push(error.message));
  };
  listen();
  const step = id => page.locator(`[data-reading-step="${id}"]`);
  const card = id => page.locator('[data-step="' + id + '"]');
  const sourceWindow = id => page.locator('.loop-node-source[data-source-for="' + id + '"]');
  const openWindow = async id => {
    await card(id).press('Enter');
    await page.locator('.loop-node-actions button').press('Enter');
    const window = sourceWindow(id);
    await window.waitFor();
    return window;
  };
  const openSource = async id => {
    const trigger = step(id).locator('.loop-source-trigger');
    if (await trigger.getAttribute('aria-pressed') !== 'true') await trigger.click();
    const panel = page.locator('.loop-source-panel:not(.loop-node-source):visible');
    await panel.waitFor();
    return panel;
  };
  await openReader(page, reader.url + readerTarget);
  await step('start').locator('.loop-step-heading').waitFor();
  assert.match(await step('start').locator('.loop-step-explanation').innerText(), /还没有被修改/u);
  await step('start').locator('[data-choice="decision"]').click();
  const panel = await openSource('decision');
  assert.equal(await panel.locator('.source-line').innerText(), '2' + stockLines[1] + '\n');
  assert.match(await panel.innerText(), new RegExp(commit));
  assert.equal(await step('decision').locator('.loop-original').count(), 0);
  await panel.locator('.source-scroll').evaluate(el => { el.scrollLeft = el.scrollWidth; });
  await page.screenshot({ path: path.join(run, 'decision.png') });
  await page.keyboard.press('Escape');
  await step('decision').locator('[data-choice="reject"]').click();
  assert.match(await step('reject').locator('.loop-step-explanation').innerText(), /没有机会执行/u);
  await step('reject').getByRole('button', { name: '复制步骤定位' }).click();
  await step('reject').getByText('已复制', { exact: true }).waitFor();
  const paste = page.locator('#qa-paste');
  await page.evaluate(() => {
    const input = document.createElement('textarea');
    input.id = 'qa-paste';
    input.style.position = 'fixed';
    document.body.append(input);
    input.focus({ preventScroll: true });
  });
  await page.keyboard.press('Control+v');
  const match = /```json\r?\n([\s\S]+)\r?\n```/u.exec(await paste.inputValue());
  assert.ok(match, '复制的步骤定位含 JSON');
  assert.deepEqual(JSON.parse(match[1]), {
    format: 'aftertaste-loop-step/v1', loop_id: loopId, step_id: 'reject', source_commit: commit,
  });
  report.checks.push('从交付位置入图，读取固定源码和拒绝分支，复制直接步定位');

  await page.close();
  page = await context.newPage();
  listen();
  await openReader(page, reader.url);
  await page.getByRole('button', { name: '闭环阅读', exact: true }).click();
  await chooseLoop(page, loopId);
  await page.locator('[data-step="start"]').click();
  const toggle = page.locator('.loop-reader-toggle');
  if (await toggle.getAttribute('aria-expanded') !== 'true') await toggle.click();
  await step('start').locator('.loop-step-explanation').waitFor({ state: 'visible' });
  await step('start').locator('[data-choice="decision"]').click();
  assert.match(await (await openSource('decision')).innerText(), /requested <= available/u);
  report.checks.push('关页从目录重开，HEAD 及工作区前进后仍读原行');
  await page.setViewportSize({ width: 740, height: 780 });
  await page.locator('.loop-source-inline:visible').waitFor();
  assert.match(await step('decision').locator('.loop-source-inline').innerText(), new RegExp(commit));
  report.checks.push('窄窗在步骤内打开同一固定源码');
  await context.close();
  await reader.server.close();
  reader = undefined;

  reader = await startTestReader(mixedProject, 0);
  page = await browser.newPage({ viewport: view });
  listen();
  await openReader(page, reader.url + readerTarget);
  assert.equal(await step('start').locator('.loop-original').count(), 0);
  await step('start').locator('[data-choice="decision"]').click();
  const original = step('decision').locator('.loop-original');
  await original.locator('summary').waitFor();
  assert.equal(await original.getAttribute('open'), null);
  await original.locator('summary').click();
  assert.equal((await original.locator('.markdown').innerText()).trim(), ruleBody);
  assert.equal(await (await openSource('decision')).locator('.source-line').count(), 3);
  await page.keyboard.press('Escape');
  await step('decision').locator('[data-choice="choice"]').click();
  await step('choice').locator('.loop-original summary').click();
  assert.match(await step('choice').locator('.loop-original').innerText(), new RegExp(pureBody));
  assert.equal(await step('choice').locator('.loop-source-trigger').count(), 0);
  await page.locator('.loop-reader-toggle').click();
  const first = await openWindow('start');
  const second = await openWindow('reject');
  assert.match(await first.locator('.loop-source-header').innerText(), /checkout\.mjs.*3–4/us);
  assert.match(await second.locator('.loop-source-header').innerText(), /checkout\.mjs.*4–4/us);
  assert.equal(await first.locator('.source-line').count(), 2);
  assert.equal(await second.locator('.source-line').count(), 1);
  await card('choice').press('Enter');
  assert.equal(await page.locator('.loop-node-actions').count(), 0);
  await first.getByRole('button', { name: '关闭源码' }).press('Enter');
  await second.getByRole('button', { name: '关闭源码' }).press('Enter');
  const longSource = await openWindow('reserve');
  assert.equal(await longSource.locator('.loop-source-header code').innerText(), longPath);
  const closeLong = longSource.getByRole('button', { name: '关闭源码' });
  assert.ok(await closeLong.evaluate(button => {
    const { x, y, width, height } = button.getBoundingClientRect();
    return button.contains(document.elementFromPoint(x + width / 2, y + height / 2));
  }));
  await closeLong.click();
  assert.equal(await longSource.count(), 0);
  report.checks.push('同文件两个步骤独立，纯讲解无操作，长路径源码窗可关闭');
  await page.getByRole('button', { name: '闭环卡片', exact: true }).click();
  await page.getByRole('button', { name: '出卡 · 拒绝并保留原库存', exact: true }).click();
  await page.getByRole('button', { name: '取卡 · 库存未变化', exact: true }).waitFor();
  report.checks.push('混合图三类步骤切换，直接步按 ID 出卡');
  const blob = git(mixedProject, 'rev-parse', `${mixedSource.commit}:checkout.mjs`).trim();
  const object = path.join(mixedProject, '.git/objects', blob.slice(0, 2), blob.slice(2));
  const backup = path.join(run, 'checkout-object');
  await rename(object, backup);
  try {
    await page.close();
    page = await browser.newPage({ viewport: view });
    listen();
    await openReader(page, reader.url + readerTarget);
    await step('start').locator('.loop-step-explanation').waitFor();
    const missing = await openSource('start');
    const canvasSource = await openWindow('start');
    for (const evidence of [missing, canvasSource]) {
      const alert = evidence.getByRole('alert');
      await alert.waitFor();
      assert.match(await alert.innerText(), /OBJECT_UNAVAILABLE|GIT_READ_FAILED/u);
      assert.match(await evidence.innerText(), /checkout\.mjs[\s\S]*3–4/u);
      assert.match(await evidence.innerText(), new RegExp(mixedSource.commit));
    }
    assert.match(await step('start').locator('.loop-step-explanation').innerText(), /还没有被修改/u);
    report.checks.push('固定 blob 缺失仍读步骤讲解，源码面板显示实际位置与错误');
  } finally {
    await rename(backup, object);
  }
  await page.goto('about:blank');
  await openReader(page, reader.url + '#aftertaste-loop/syntax-colors/source-py');
  await card('source-py').waitFor();
  await page.locator('.loop-reader-toggle').click();
  for (const file of syntaxFiles) {
    const evidence = await openWindow(file.id);
    const token = evidence.locator('.source-keyword').first();
    await token.waitFor();
    assert.ok(await token.evaluate(el => getComputedStyle(el).color !== getComputedStyle(el.closest('.source-pane')).color),
      file.path + ' displays themed syntax ink');
    await evidence.getByRole('button', { name: '关闭源码' }).press('Enter');
  }
  report.checks.push('Python、Java、C、Go、Ruby、Rust、TypeScript 的源码窗实测有主题语法颜色');
  assert.deepEqual(report.errors, []);
} finally {
  await browser.close();
  await reader?.server.close();
  await writeFile(path.join(run, 'result.json'), JSON.stringify(report, null, 2) + '\n');
  console.log(JSON.stringify(report));
}
