import assert from 'node:assert/strict';
import path from 'node:path';
import { readFile, writeFile } from 'node:fs/promises';
import { chromium } from 'playwright';
import { createTutorialProject, sample, stockTutorial } from '../fixtures/loop-tutorial.mjs';
import { loopId, readerTarget } from '../fixtures/loop-source-ranges.mjs';
import { fetchReaderRoute, openReader, startTestReader } from '../fixtures/reader-session.mjs';
import { chooseLoop } from './loop-controls.mjs';

const files = await createTutorialProject('edge');
const reader = await startTestReader(files.project, 0);
let browser, release;
const requests = [], errors = [], checks = [];
try {
  browser = await chromium.launch({ channel: 'msedge' });
  const page = await browser.newPage({ viewport: { width: 1440, height: 900 } });
  page.setDefaultTimeout(7000);
  page.on('pageerror', error => errors.push(error.message));
  const graph = page.locator('#loop-canvas-' + loopId + '-reading');
  const button = name => graph.getByRole('button', { name, exact: true });
  const view = () => graph.locator('.vue-flow__transformationpane').evaluate(el => el.style.transform);
  const snap = () => graph.evaluate(el => ({
    step: el.querySelector('.tutorial-card')?.innerText,
    count: el.querySelector('.tutorial-controls span')?.textContent,
    branches: [...el.querySelectorAll('[data-legend]')].map(n => n.getAttribute('aria-expanded')),
    edges: [...el.querySelectorAll('[data-route-edge]')].map(n => n.getAttribute('data-edge')),
    history: [...el.querySelectorAll('[data-tutorial-history]')].map(n => n.getAttribute('data-edge')),
    nodes: [...el.querySelectorAll('[data-step]')].map(n => n.dataset.step),
  }));
  const settle = () => page.waitForTimeout(390);
  const disk = () => readFile(files.layout, 'utf8');
  const saved = () => graph.locator('[data-testid="layout-status"][data-state="canvasSaved"]').waitFor({ state: 'attached' });
  const next = () => button('下一步').click();
  const back = () => button('上一步').click();
  const start = () => button('开始教程').click();
  const exit = () => button('退出教程').click();
  const zoom = () => button('放大画布').click();
  const preview = graph.locator('.loop-step-preview');
  const card = id => graph.locator('[data-step="' + id + '"]');
  const shown = id => preview.and(graph.locator('[data-preview-for="' + id + '"]')).waitFor();
  const noPreview = () => preview.waitFor({ state: 'hidden' });
  const callout = graph.locator('.tutorial-card');
  const offset = id => graph.evaluate((el, id) => {
    const viewport = el.querySelector('.vue-flow__transformationpane');
    const zoom = new DOMMatrixReadOnly(getComputedStyle(viewport).transform).a;
    const node = el.querySelector('[data-step="' + id + '"]').getBoundingClientRect();
    const box = el.querySelector('.tutorial-card').getBoundingClientRect();
    return { x: (box.x - node.x) / zoom, y: (box.y - node.y) / zoom, zoom, width: box.width };
  }, id);
  const dragTitle = async (dx, dy) => {
    const title = await callout.locator('h2').boundingBox();
    const x = title.x + title.width / 2, y = title.y + title.height / 2;
    await page.mouse.move(x, y); await page.mouse.down();
    await page.mouse.move(x + dx, y + dy, { steps: 10 }); await page.mouse.up();
  };
  const near = (actual, expected) => assert.ok(Math.abs(actual - expected) < 3, actual + ' vs ' + expected);
  const sameOffset = (a, b) => { near(a.x, b.x); near(a.y, b.y); };
  let delay = '', held;
  await page.route('**/api/loops/*/layout', async route => {
    const body = route.request().postDataJSON();
    requests.push(body);
    const mode = delay;
    delay = '';
    if (!mode) { await route.continue(); return; }
    const response = mode === 'success' ? await fetchReaderRoute(route) : undefined;
    const wait = new Promise(resolve => { release = resolve; });
    held();
    await wait;
    if (response) await route.fulfill({ response });
    else await route.fulfill({ status: 503, json: { ok: false, error: { code: 'LAYOUT_WRITE_FAILED', context: {} } } });
  });
  await openReader(page, reader.url + readerTarget);
  await button('开始教程').waitFor();
  await zoom();
  await saved();
  const baseline = await disk();
  assert.equal(requests.length, 1);
  await graph.locator('.example-trigger').click();
  await graph.locator('.example-choice').first().click();
  assert.equal(await graph.locator('[data-step="reject"]').count(), 1);
  await graph.locator('.cards-toggle').click();
  await start();
  await graph.locator('[data-tutorial-step="enter"]').waitFor();
  await graph.locator('.tutorial-leader circle').waitFor();
  assert.equal(await preview.count(), 0);
  await next();
  await settle();
  // Wait for the real camera transform to stop before comparing a same-focus step.
  await graph.locator('.vue-flow__transformationpane').evaluate(el => new Promise(resolve => {
    let previous = el.style.transform, lastChange = performance.now();
    function check(now) {
      if (el.style.transform !== previous) { previous = el.style.transform; lastChange = now; }
      if (now - lastChange >= 120) resolve();
      else requestAnimationFrame(check);
    }
    requestAnimationFrame(check);
  }));
  const prediction = await snap(), predictionViewport = await view();
  assert.equal(prediction.count.trim(), '02 / 06');
  assert.ok(!prediction.nodes.includes('reject') && !prediction.nodes.includes('reserve'));
  const startOffset = await offset('decision');
  const tutorialLine = graph.locator('.tutorial-leader path');
  const beforeDrag = await tutorialLine.getAttribute('d');
  const shift = startOffset.x > 0 ? -450 : 550;
  await dragTitle(shift, 30);
  const parked = await offset('decision');
  near(parked.x, startOffset.x + shift / startOffset.zoom);
  near(parked.y, startOffset.y + 30 / startOffset.zoom);
  assert.notEqual(await tutorialLine.getAttribute('d'), beforeDrag);
  assert.equal(await view(), predictionViewport);
  assert.equal(requests.length, 1);
  await next();
  await settle();
  assert.equal(await view(), predictionViewport);
  sameOffset(await offset('decision'), parked);
  await next();
  await graph.locator('[data-tutorial-step="reject"]').waitFor();
  await shown('reject');
  const gap = await callout.evaluate(el => {
    const graph = el.closest('.graph-area');
    const paper = graph.querySelector('[data-preview-for="reject"] .preview-paper').getBoundingClientRect();
    const rect = el.getBoundingClientRect();
    const zoom = new DOMMatrixReadOnly(getComputedStyle(graph.querySelector('.vue-flow__transformationpane')).transform).a;
    const fade = Math.abs(parseFloat(getComputedStyle(el, '::before').left)) * zoom;
    return Math.max(rect.left - fade - paper.right, paper.left - rect.right - fade) / zoom;
  });
  near(gap, 14);
  assert.equal(await graph.locator('[data-route-edge]').count(), 1);
  await graph.locator('.tutorial-card').getByRole('button', { name: '对照源码' }).click();
  const source = graph.locator('.loop-node-source:visible');
  assert.match(await source.innerText(), new RegExp(files.commit));
  assert.equal(await source.getAttribute('data-source-for'), 'reject');
  await page.keyboard.press('Escape');
  // Trade by hand during a card-free lesson. Navigating must preserve the actual result.
  await settle();
  const token = await graph.locator('[data-token="request-three"]').boundingBox();
  const target = await graph.locator('[data-step="reject"]').boundingBox();
  await page.mouse.move(token.x + token.width / 2, token.y + token.height / 2);
  await page.mouse.down();
  await page.mouse.move(target.x + target.width / 2, target.y + target.height / 2, { steps: 12 });
  await page.mouse.up();
  await graph.locator('.trade-arrow').click();
  await graph.locator('[data-token="rejected-receipt"]').waitFor();
  await next();
  await graph.locator('[data-tutorial-step="compare"]').waitFor();
  await settle();
  sameOffset(await offset('decision'), parked);
  await next();
  await settle();
  await shown('decision');
  const reserveCallout = graph.locator('[data-tutorial-step="reserved"]');
  assert.equal(await reserveCallout.locator('details').count(), 0);
  const compareSource = reserveCallout.getByRole('button', { name: '对照源码 · 库存规则核对请求数量' });
  const beforeHover = await view();
  await card('reserve').hover();
  await shown('reserve');
  await compareSource.waitFor();
  assert.equal(await view(), beforeHover);
  await graph.locator('.tutorial-count').hover();
  await shown('decision');
  await page.keyboard.press('Tab');
  await card('decision').focus();
  assert.ok(await card('decision').evaluate(el => el.matches(':focus-visible')));
  await card('reserve').hover();
  await shown('reserve');
  assert.ok(await card('decision').evaluate(el => document.activeElement === el));
  await page.keyboard.press('Escape');
  await noPreview();
  await settle();
  assert.equal(await preview.count(), 0);
  await graph.locator('.tutorial-count').hover();
  await card('reserve').hover();
  await shown('reserve');
  await back(); await next();
  await shown('decision');
  assert.equal(await graph.locator('[data-route-edge]').count(), 2);
  assert.equal(await graph.locator('[data-tutorial-history]').count(), 1);
  await page.screenshot({ path: path.join(files.run, 'compare.png') });
  await compareSource.click();
  await source.waitFor();
  assert.equal(await source.getAttribute('data-source-for'), 'decision');
  assert.match(await source.locator('.loop-source-header').innerText(), /stock\.mjs/u);
  const reserveOffset = await offset('reserve');
  assert.ok(await reserveCallout.evaluate(el => {
    const layer = el.closest('.tutorial-callout-layer');
    const area = el.closest('.graph-area');
    const above = target => Number(getComputedStyle(layer).zIndex) > Number(getComputedStyle(target).zIndex);
    return above(area.querySelector('.node-source-layer')) && above(area.querySelector('.vue-flow'));
  }));
  const { x: wheelX, y: wheelY } = await graph.locator('.vue-flow__pane').evaluate(el => {
    const rect = el.getBoundingClientRect();
    for (let y = rect.top + 100; y < rect.bottom - 150; y += 40) {
      for (let x = rect.left + 140; x < rect.right - 100; x += 60) {
        if (document.elementFromPoint(x, y) === el) return { x, y };
      }
    }
    throw new Error('No empty canvas for wheel zoom');
  });
  await page.mouse.move(wheelX, wheelY); await page.mouse.wheel(0, 500);
  await settle();
  const half = await offset('reserve');
  assert.ok(half.zoom <= reserveOffset.zoom * 0.55);
  near(half.width, reserveOffset.width * half.zoom / reserveOffset.zoom);
  sameOffset(half, reserveOffset);
  assert.equal(await button('上一步').isEnabled(), true);
  assert.equal(requests.length, 1);
  for (let i = 0; i < 4; i++) await back();
  await settle();
  assert.deepEqual(await snap(), prediction);
  assert.equal(await source.count(), 0);
  assert.equal(await preview.count(), 0);
  assert.equal(await graph.locator('.canvas-inspector').isVisible(), false);
  await exit();
  await settle();
  assert.equal(await graph.locator('[data-step="reject"]').count(), 0);
  assert.equal(await graph.locator('.cards-toggle').getAttribute('aria-pressed'), 'true');
  assert.equal(await graph.locator('[data-token="rejected-receipt"]').count(), 1);
  assert.equal(await graph.locator('[data-token="request-three"]').count(), 0);
  assert.equal(requests.length, 1);
  assert.equal(await disk(), baseline);
  checks.push('同焦点、图例、跨节点预览、具名示例、固定源码及往返零写入');

  async function heldPointerNavigation(target, action, drag) {
    const rect = await target.boundingBox();
    const x = rect.x + rect.width / 3, y = rect.y + rect.height / 2;
    await page.mouse.move(x, y);
    await page.mouse.down();
    if (drag) await page.mouse.move(x + 56, y + 25, { steps: 4 });
    await button(action).focus();
    await page.keyboard.press('Enter');
    const stopped = await view();
    await page.mouse.up();
    return stopped;
  }
  await start();
  for (let i = 0; i < 3; i++) await next();
  await settle();
  const mapExit = await heldPointerNavigation(graph.locator('.dependency-minimap'), '退出教程', false);
  await settle();
  assert.equal(await view(), mapExit);
  assert.equal(requests.length, 1);
  assert.equal(await disk(), baseline);
  await start();
  for (let i = 0; i < 3; i++) await next();
  await settle();
  await heldPointerNavigation(graph.locator('[data-step="reject"]'), '上一步', true);
  await settle();
  assert.equal(await graph.locator('[data-step="reject"]').count(), 0);
  await exit();
  assert.equal(await button('缩小画布').isEnabled(), true);
  assert.equal(await button('刷新图和布局').isEnabled(), true);
  assert.equal(requests.length, 1);
  assert.equal(await disk(), baseline);
  checks.push('按住小地图退出后松手、拖着即将隐藏的节点回退、预测步收起旧答案与源码');

  for (const mode of ['success', 'failure']) {
    const before = requests.length, oldDisk = await disk();
    const intercepted = new Promise(resolve => { held = resolve; });
    delay = mode;
    await zoom();
    await intercepted;
    const original = requests.at(-1);
    await start();
    for (let i = 0; i < 3; i++) await next();
    await settle();
    const node = graph.locator('[data-step="reject"]');
    const point = await node.boundingBox();
    await page.mouse.move(point.x + 30, point.y + 25);
    await page.mouse.down();
    await page.mouse.move(point.x + 91, point.y + 49, { steps: 6 });
    await page.mouse.up();
    await exit();
    const scene = await view();
    release();
    if (mode === 'success') await saved();
    else {
      await button('重试保存').waitFor();
      assert.equal(await disk(), oldDisk);
      assert.equal(requests.length, before + 1);
      await button('重试保存').click();
      await saved();
      assert.deepEqual(requests.at(-1), original);
    }
    await settle();
    assert.equal(await view(), scene);
    const late = JSON.parse(await disk());
    assert.equal(late.revision, original.revision);
    assert.deepEqual(late.layout.viewport, original.layout.viewport);
    assert.equal(requests.length, before + (mode === 'success' ? 1 : 2));
    await button('缩小画布').click();
    await saved();
    const after = requests.at(-1), state = JSON.parse(await disk());
    assert.equal(requests.length, before + (mode === 'success' ? 2 : 3));
    assert.equal(after.expectedRevision, original.revision);
    assert.equal(after.revision, state.revision);
    assert.deepEqual(after.layout.expanded, ['legend:show-reject']);
    assert.notDeepEqual(Object.fromEntries(after.layout.positions).reject, Object.fromEntries(original.layout.positions).reject);
    assert.deepEqual(Object.keys(after.layout).sort(), ['expanded','groups','positions','viewport']);
    assert.deepEqual(state.layout.viewport, after.layout.viewport);
    await page.reload();
    await button('开始教程').waitFor();
    assert.equal(await graph.locator('[data-legend="show-reject"]').getAttribute('aria-expanded'), 'true');
    checks.push('迟到保存 ' + mode + '、原请求体、拖后首存及重开');
  }
  const checkpoint = requests.length;
  await start();
  await next();
  await back();
  await next();
  const beforeWheel = await view();
  await page.mouse.move(410, 400);
  await page.mouse.wheel(0, -180);
  await page.waitForTimeout(70);
  const wheelView = await view();
  await settle();
  assert.equal(await view(), wheelView);
  assert.notEqual(wheelView, beforeWheel);
  await page.mouse.move(340, 360);
  await page.mouse.down();
  await page.mouse.move(410, 400, { steps: 4 });
  await page.mouse.up();
  const panned = await view();
  assert.notEqual(panned, wheelView);
  await settle();
  assert.equal(await view(), panned);
  await next();
  await next();
  await exit();
  const stopped = await view();
  await settle();
  assert.equal(await view(), stopped);
  await start();
  await next();
  await chooseLoop(page, 'free-stock');
  await page.locator('#loop-canvas-free-stock-reading [data-step="start"]').waitFor();
  await chooseLoop(page, loopId);
  await button('开始教程').waitFor();
  assert.equal(await graph.locator('.tutorial-card').count(), 0);
  await start();
  for (let i = 0; i < 5; i++) await next();
  await button('完成').click();
  assert.equal(await graph.locator('[data-legend="show-reserve"]').getAttribute('aria-expanded'), 'true');
  assert.equal(requests.length, checkpoint);
  checks.push('滚轮中断、快速折返与退出、换图、重开及末步完成');

  const predictionStep = stockTutorial.steps[1];
  const revealStep = { ...stockTutorial.steps[3], focus: predictionStep.focus };
  await writeFile(files.tutorial, JSON.stringify({ ...stockTutorial, steps: [predictionStep, revealStep] }));
  await button('刷新图和布局').click();
  await start();
  const oldCallout = graph.locator('[data-tutorial-step="predict"]');
  await oldCallout.getByRole('button', { name: '对照源码', exact: true }).click();
  assert.equal(await source.getAttribute('data-source-for'), 'decision');
  const duringReveal = await button('下一步').evaluate(async control => {
    const canvas = control.closest('.loop-canvas');
    control.click();
    await Promise.resolve();
    const old = canvas.querySelector('[data-tutorial-step="predict"]');
    return { hasOldCopy: !!old, hasOldSource: !!old?.querySelector('button'), sourceCount: canvas.querySelectorAll('.loop-node-source').length };
  });
  assert.deepEqual(duringReveal, { hasOldCopy: true, hasOldSource: false, sourceCount: 0 });
  await graph.locator('[data-tutorial-step="reject"]').getByRole('button', { name: /对照源码/ }).click();
  assert.equal(await source.getAttribute('data-source-for'), 'reject');
  await exit();
  checks.push('同焦点揭晓保留旁白旧文，旧源码入口与证据立即收起');

  await writeFile(files.tutorial, JSON.stringify(await sample('tutorial.json')));
  await page.reload();
  await start();
  await graph.locator('[data-token="request-three"]').waitFor();
  await button('退出教程').click();
  await writeFile(files.tutorial, '{');
  await button('刷新图和布局').click();
  await graph.locator('[role="alert"]').filter({ hasText: 'tutorial.json' }).waitFor();
  await writeFile(files.tutorial, JSON.stringify({ ...stockTutorial, steps: [stockTutorial.steps[0]] }));
  await button('刷新图和布局').click();
  await start();
  assert.equal(await button('上一步').isDisabled(), true);
  await button('完成').click();
  assert.equal(requests.length, checkpoint);
  checks.push('合法用卡稿可播放、坏 JSON 修正重读、单步边界');
  const isolated = await disk();
  await chooseLoop(page, 'free-stock');
  const ordinary = page.locator('#loop-canvas-free-stock-reading');
  await ordinary.getByRole('button', { name: '放大画布' }).click();
  await ordinary.locator('[data-state="canvasSaved"]').waitFor({ state: 'attached' });
  const freeFile = path.join(files.directory, '../free-stock/layout.json');
  const free = JSON.parse(await readFile(freeFile, 'utf8'));
  assert.equal(free.graph, 'loop:free-stock');
  const data = path.join(files.project, 'docs/aftertaste');
  await writeFile(path.join(data, 'dependency-graph.json'), JSON.stringify({
    format: 'aftertaste-dependency-graph/v1', source_commit: files.commit,
    nodes: ['stock.mjs','checkout.mjs'].map(path => ({ path, analysis: 'reviewed' })),
    edges: [{ dependency: 'stock.mjs', dependent: 'checkout.mjs', reason: '下单调用库存判断' }],
  }));
  await page.getByRole('button', { name: '文件依赖图', exact: true }).click();
  const dependency = page.locator('#canvas-reading');
  await dependency.getByRole('button', { name: '放大画布' }).click();
  await dependency.locator('[data-state="canvasSaved"]').waitFor({ state: 'attached' });
  const depLayout = JSON.parse(await readFile(path.join(data, 'dependency-layout.json'), 'utf8'));
  assert.equal(depLayout.graph, 'dependency');
  assert.equal(await disk(), isolated);
  assert.equal(JSON.parse(await readFile(freeFile, 'utf8')).revision, free.revision);
  checks.push('普通闭环和文件依赖图的普通编辑分别保存，教程所在图的磁盘字节一致');
  assert.deepEqual(errors, []);
  await writeFile(path.join(files.run, 'result.json'), JSON.stringify({ browser: browser.version(), checks, requests, errors }, null, 2));
  console.log(files.run, checks);
} finally {
  release?.();
  await browser?.close();
  await reader.server.close();
}
