import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { cp, mkdir, mkdtemp, readFile, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { chromium } from 'playwright';
import { build, repository } from '../fixtures/dependency-canvas.mjs';
import { openReader, startTestReader } from '../fixtures/reader-session.mjs';

const input = process.env.AFTERTASTE_MARKED_PROJECT;
assert.ok(input, 'Set AFTERTASTE_MARKED_PROJECT to the prepared D068 Marked trial project.');
const root = path.join(repository, '.local', 'D072');
await mkdir(root, { recursive: true });
const run = await mkdtemp(path.join(root, 'marked-edge-'));
const project = path.join(run, 'project');
await cp(input, project, { recursive: true });
const commit = 'b4eb83bbb48107720d95162ccecf829ba16be91e';
const expected = [
  { id: 'try-table', file: 'src/Lexer.ts', start: 212, end: 225 },
  { id: 'column-check', file: 'src/Tokenizer.ts', start: 473, end: 499 },
].map(step => ({ ...step, lines: execFileSync('git', ['-C', project, 'show', commit + ':' + step.file], { encoding: 'utf8' })
  .split(/\r?\n/u).slice(step.start - 1, step.end) }));

const reader = await startTestReader(project, 0);
const report = { run, build, commit, checks: [] };
let browser;
try {
  browser = await chromium.launch({ channel: 'msedge' });
  report.browser = browser.version();
  const page = await browser.newPage({ reducedMotion: 'reduce', permissions: ['clipboard-read', 'clipboard-write'] });
  page.setDefaultTimeout(8500);
  const errors = [];
  const writes = [];
  page.on('pageerror', error => errors.push(error.message));
  page.on('request', request => {
    if (request.method() === 'PUT') writes.push(new URL(request.url()).pathname);
  });
  const url = reader.url + '/#aftertaste-loop/marked-gfm-table-width/try-table';
  const graph = page.locator('.loop-canvas:visible');
  const card = id => graph.locator('[data-step="' + id + '"]');
  const panel = id => graph.locator('.loop-node-source[data-source-for="' + id + '"]');
  const leader = id => graph.locator('[data-source-leader="' + id + '"]');
  const toolbar = graph.locator('.loop-node-actions.selection-actions.selection-float');
  const action = toolbar.getByRole('button', { name: '对照源码', exact: true });
  const side = graph.locator('.loop-reader-toggle');
  const viewport = graph.locator('.vue-flow__transformationpane');
  const pane = graph.locator('.graph-area');
  const center = async locator => {
    const box = await locator.boundingBox();
    return { x: box.x + box.width / 2, y: box.y + box.height / 2 };
  };
  async function drag(start, dx, dy) {
    await page.mouse.move(start.x, start.y);
    await page.mouse.down();
    await page.mouse.move(start.x + dx, start.y + dy, { steps: 8 });
    await page.mouse.up();
  }
  async function movePanel(id, x, y) {
    const box = await panel(id).boundingBox();
    await drag({ x: box.x + 22, y: box.y + 13 }, x - box.x, y - box.y);
    await panel(id).evaluate((el, expected) => new Promise((resolve, reject) => {
      const deadline = performance.now() + 1000;
      function check() {
        const box = el.getBoundingClientRect();
        if (Math.abs(box.x - expected.x) < 3 && Math.abs(box.y - expected.y) < 3) resolve();
        else if (performance.now() > deadline) reject(new Error('Source window landed at ' + box.x + ', ' + box.y));
        else requestAnimationFrame(check);
      }
      check();
    }), { x, y });
  }
  async function verifySource(step) {
    const window = panel(step.id);
    await window.waitFor();
    const title = await card(step.id).locator('span').innerText();
    assert.equal(await window.locator('.loop-source-header strong').innerText(), title);
    assert.match(await window.locator('.loop-source-header p').innerText(), new RegExp(step.file + '.*' + step.start + '–' + step.end));
    assert.match(await window.locator('.canvas-hint').innerText(), new RegExp(commit));
    const lines = await window.locator('.source-line').evaluateAll(items => items.map(item =>
      [item.firstElementChild.textContent, item.children[1].textContent]));
    assert.deepEqual(lines.map(([number]) => Number(number)), step.lines.map((_, i) => step.start + i));
    assert.ok(lines.every(([, text], i) => text === step.lines[i]), 'All visible source lines match the fixed Git object');
    await leader(step.id).locator('circle').last().waitFor({ state: 'attached' });
  }
  async function openByClick(step, x) {
    const box = await card(step.id).boundingBox();
    const point = { x: box.x + x, y: box.y + box.height / 2 };
    const hit = await page.evaluate(({ x, y }) => {
      const element = document.elementFromPoint(x, y);
      return element?.closest('[data-step]')?.dataset.step ?? element?.closest('[data-source-for]')?.dataset.sourceFor ?? element?.className;
    }, point);
    assert.equal(hit, step.id, 'Click reaches the intended step: ' + JSON.stringify({ point, box, view: page.viewportSize() }));
    await page.mouse.click(point.x, point.y);
    await toolbar.waitFor();
    const bounds = await toolbar.boundingBox();
    assert.ok(Math.abs(bounds.x - point.x - 8) < 2 && Math.abs(bounds.y - point.y - 8) < 2,
      'Toolbar anchors to actual click: ' + JSON.stringify({ point, bounds }));
    assert.equal(await panel(step.id).count(), 0);
    await action.click();
    assert.equal(await action.getAttribute('aria-expanded'), 'true');
    await verifySource(step);
  }

  for (const width of [1440, 960]) {
    await page.setViewportSize({ width, height: width === 1440 ? 900 : 780 });
    await page.goto('about:blank');
    await openReader(page, url);
    await card('try-table').waitFor();
    if (await side.getAttribute('aria-expanded') === 'true') await side.click();
    const [lexer, tokenizer] = expected;
    await openByClick(lexer, 24);
    await openByClick(tokenizer, 118);
    assert.match(await panel(tokenizer.id).locator('.source-line').nth(496 - tokenizer.start).innerText(), /496.*\.length/u);
    const rect = await pane.boundingBox();
    const height = (await panel(lexer.id).boundingBox()).height;
    const y = Math.round(width === 960 ? rect.y + 44 : rect.y + rect.height - height - 124);
    await movePanel(lexer.id, 55, y);
    await movePanel(tokenizer.id, width === 1440 ? 501 : 485, y);
    const first = await panel(lexer.id).boundingBox(), second = await panel(tokenizer.id).boundingBox();
    assert.ok(first.x + first.width < second.x);
    const canvasBefore = await viewport.getAttribute('style');
    const code = panel(tokenizer.id).locator('.source-line').first().locator(':scope > span').last();
    const line = await code.boundingBox();
    await drag({ x: line.x + 2, y: line.y + line.height / 2 }, Math.min(65, line.width - 3), 0);
    const selected = await page.evaluate(() => window.getSelection().toString());
    assert.ok(selected.trim());
    await page.keyboard.press('Control+c');
    assert.equal(await page.evaluate(() => navigator.clipboard.readText()), selected);
    assert.equal(await viewport.getAttribute('style'), canvasBefore);
    const resize = await center(panel(tokenizer.id).locator('.node-source-resize'));
    assert.ok(await page.evaluate(({ x, y }) => document.elementFromPoint(x, y)?.closest('.node-source-resize') !== null, resize));
    await drag(resize, -46, -36);
    await panel(tokenizer.id).evaluate(el => new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve))));
    const after = await panel(tokenizer.id).boundingBox();
    assert.ok(after.width < second.width && after.height < second.height);
    await page.mouse.click(width - 30, rect.y + 145);
    await toolbar.waitFor({ state: 'detached' });
    await panel(tokenizer.id).locator('.source-line').nth(496 - tokenizer.start).evaluate(line => {
      line.closest('.source-scroll').scrollTop = line.offsetTop - line.closest('.source-scroll').offsetTop - 60;
    });
    await panel(tokenizer.id).locator('.source-keyword').first().waitFor();
    assert.ok(await panel(tokenizer.id).locator('.source-keyword').first().evaluate(token =>
      getComputedStyle(token).color !== getComputedStyle(token.closest('.source-pane')).color));
    await page.screenshot({ path: path.join(run, 'pair-' + width + '.png') });
    if (width === 1440) {
      const crossing = await card(tokenizer.id).boundingBox();
      const movedX = Math.floor(Math.min(width - first.width - 8, crossing.x + crossing.width + 100));
      await movePanel(lexer.id, movedX, Math.round(crossing.y + crossing.height / 2 - 8));
      await page.mouse.move(80, rect.y + 24);
      const line = leader(lexer.id);
      await graph.locator('.source-line-layer:not(.on-top) [data-source-leader="try-table"]').waitFor({ state: 'attached' });
      const sameCurve = await line.locator('path').getAttribute('d');
      assert.match(sameCurve, /^M [\d., -]+ C [\d., -]+$/u);
      const atCrossing = () => line.locator('path').evaluate(path => {
        const card = path.closest('.graph-area').querySelector('[data-step="column-check"]');
        const bounds = card.getBoundingClientRect();
        const matrix = path.getScreenCTM();
        path.style.pointerEvents = 'stroke';
        try {
          for (let length = 0; length < path.getTotalLength(); length += .8) {
            const p = path.getPointAtLength(length).matrixTransform(matrix);
            if (p.x <= bounds.left + 24 || p.x >= bounds.right - 24 ||
                p.y <= bounds.top + 8 || p.y >= bounds.bottom - 8) continue;
            const stack = document.elementsFromPoint(p.x, p.y);
            if (stack.includes(path) && stack.includes(card)) return stack.indexOf(path) < stack.indexOf(card) ? 'line' : 'card';
          }
          return 'no overlap';
        } finally { path.style.removeProperty('pointer-events'); }
      });
      assert.equal(await atCrossing(), 'card');
      await card(lexer.id).hover();
      await graph.locator('.source-line-layer.on-top [data-source-leader="try-table"]').waitFor({ state: 'attached' });
      assert.equal(await line.locator('path').getAttribute('d'), sameCurve);
      assert.equal(await atCrossing(), 'line');
      await movePanel(lexer.id, 55, y);
      report.checks.push('引线使用同一条曲线，普通态经过节点下方，指向所属节点时升到前景');
    }
    await card(tokenizer.id).press('Enter');
    await action.click();
    assert.equal(await panel(tokenizer.id).count(), 0);
    await panel(lexer.id).waitFor();
    assert.equal(writes.length, 0);
    const edge = graph.locator('.inspect-edge[data-edge="file:try-table→file:column-check"]');
    await edge.press('Enter');
    assert.equal(await edge.getAttribute('aria-pressed'), 'true');
    await page.mouse.click(width - 85, rect.y + 115);
    await toolbar.waitFor({ state: 'detached' });
    assert.equal(await side.getAttribute('aria-expanded'), 'false');
    const owned = await panel(lexer.id).boundingBox();
    await card(lexer.id).press('Enter');
    await toolbar.waitFor();
    assert.ok(await action.evaluate(el => el === document.activeElement));
    await page.keyboard.press('Escape');
    await toolbar.waitFor({ state: 'detached' });
    await panel(lexer.id).waitFor();
    assert.equal((await panel(lexer.id).boundingBox()).x, owned.x);

    await graph.getByRole('button', { name: '开始教程' }).click();
    await graph.locator('.tutorial-card').waitFor();
    assert.equal(await graph.locator('.loop-node-source').count(), 0);
    await graph.getByRole('button', { name: '下一步' }).click();
    const source = graph.locator('.tutorial-card').getByRole('button', { name: /对照源码/ });
    await source.click();
    await verifySource(tokenizer);
    assert.equal(await side.getAttribute('aria-expanded'), 'false');
    await graph.getByRole('button', { name: '上一步' }).click();
    await panel(tokenizer.id).waitFor({ state: 'detached' });
    assert.equal(writes.length, 0);
    report.checks.push(width + 'px 双窗归属、选择、调尺寸、键盘浮栏、旁白取源与入步清理');
  }
  await page.goto('about:blank');
  await page.setViewportSize({ width: 1440, height: 900 });
  await openReader(page, url);
  await card('try-table').waitFor();
  if (await side.getAttribute('aria-expanded') === 'true') await side.click();
  const [lexer, tokenizer] = expected;
  await openByClick(lexer, 24);
  await openByClick(tokenizer, 118);
  const area = await pane.boundingBox();
  const scroll = id => panel(id).locator('.source-scroll');
  const focusable = id => panel(id).locator('.loop-source-header button, .source-scroll').evaluateAll(controls =>
    controls.map(control => {
      control.focus({ preventScroll: true });
      const focused = document.activeElement === control;
      if (focused) control.blur();
      return focused;
    }));
  await scroll(lexer.id).evaluate(el => { el.scrollTop = el.scrollHeight; });
  const line496 = panel(tokenizer.id).locator('.source-line').nth(496 - tokenizer.start);
  await line496.evaluate(line => {
    const scroll = line.closest('.source-scroll');
    scroll.scrollTop += line.getBoundingClientRect().top - scroll.getBoundingClientRect().top - 40;
  });
  const windows = await Promise.all(expected.map(({ id }) => panel(id).elementHandle()));
  const readPlacement = async () => {
    const matrix = await viewport.evaluate(el => {
      const { a: zoom, e: x, f: y } = new DOMMatrixReadOnly(getComputedStyle(el).transform);
      return { zoom, x, y };
    });
    const panels = await Promise.all(expected.map(async ({ id }, i) => {
      const box = await panel(id).boundingBox();
      const node = await card(id).boundingBox();
      assert.ok(await panel(id).evaluate((el, original) => el === original, windows[i]), id + ' keeps the same open window');
      const points = await leader(id).locator('circle').evaluateAll(circles => circles.map(circle => {
        const point = new DOMPoint(circle.cx.baseVal.value, circle.cy.baseVal.value).matrixTransform(circle.getScreenCTM());
        return { x: point.x, y: point.y };
      }));
      const glyph = await panel(id).locator('.line-number').first().evaluate(el => {
        const range = document.createRange();
        range.selectNodeContents(el);
        return range.getBoundingClientRect().height;
      });
      return { id, box, node, points, glyph, scroll: await scroll(id).evaluate(el => el.scrollTop),
        offset: { x: (box.x - node.x - node.width / 2) / matrix.zoom, y: (box.y - node.y - node.height) / matrix.zoom } };
    }));
    return { ...matrix, panels };
  };
  const near = (actual, previous, description) => assert.ok(Math.abs(actual - previous) < 2,
    description + ': ' + actual + ' versus ' + previous);
  function verifyLeaders(state) {
    for (const { id, box, node, points } of state.panels) {
      assert.equal(points.length, 2, id + ' has a single leader');
      for (const [point, bounds] of [[points[0], node], [points[1], box]]) {
        const { x, y, width, height } = bounds;
        assert.ok(point.x >= x - 1 && point.x <= x + width + 1 && point.y >= y - 1 && point.y <= y + height + 1);
        near(Math.min(Math.abs(point.x - x), Math.abs(point.x - x - width),
          Math.abs(point.y - y), Math.abs(point.y - y - height)), 0, id + ' leader touches its own border');
      }
    }
  }
  function verifyPosition(state, original) {
    for (const [i, current] of state.panels.entries()) {
      const previous = original.panels[i];
      near(current.offset.x, previous.offset.x, current.id + ' horizontal canvas offset');
      near(current.offset.y, previous.offset.y, current.id + ' vertical canvas offset');
      near(current.box.width / state.zoom, previous.box.width / original.zoom, current.id + ' window width in canvas units');
      near(current.box.height / state.zoom, previous.box.height / original.zoom, current.id + ' window height in canvas units');
      near(current.glyph / state.zoom, previous.glyph / original.zoom, current.id + ' line number text in canvas units');
      assert.equal(current.scroll, previous.scroll, current.id + ' scroll progress');
    }
    verifyLeaders(state);
  }
  function verifyReturn(state, original) {
    near(state.x, original.x, 'Canvas returns to the original x');
    near(state.y, original.y, 'Canvas returns to the original y');
    assert.equal(state.zoom, original.zoom);
    verifyPosition(state, original);
    for (const [i, current] of state.panels.entries()) {
      near(current.box.x, original.panels[i].box.x, current.id + ' window x after return');
      near(current.box.y, original.panels[i].box.y, current.id + ' window y after return');
    }
  }
  async function saveLayout(gesture) {
    const previous = writes.length;
    const saved = page.waitForResponse(response => response.request().method() === 'PUT' && response.ok());
    await gesture();
    await saved;
    assert.equal(writes.length, previous + 1);
    await page.evaluate(() => new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve))));
  }
  const firstPlacement = await readPlacement();
  const second = firstPlacement.panels[1].box;
  const edgeX = area.x + area.width - 185;
  await drag({ x: second.x + 22, y: second.y + 13 }, edgeX - second.x, 0);
  await page.evaluate(() => new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve))));
  assert.equal(writes.length, 0);
  const before = await readPlacement();
  assert.ok(before.panels.every(item => item.scroll > 0));
  const visible496 = () => line496.evaluate(line => {
    const bounds = line.getBoundingClientRect();
    const scroll = line.closest('.source-scroll').getBoundingClientRect();
    return bounds.top >= scroll.top && bounds.bottom <= scroll.bottom;
  });
  assert.ok(await visible496(), 'Tokenizer line 496 is in its scroll viewport');
  await page.screenshot({ path: path.join(run, 'pan-before.png') });
  const left = area.x + 140, right = area.x + area.width - 125;
  const panRight = direction => {
    const x = direction > 0 ? left : right;
    return saveLayout(async () => {
      const y = await page.evaluate(({ x, top }) => {
        for (let y = top + 80; y < top + 350; y += 12) {
          if (document.elementFromPoint(x, y)?.matches('.vue-flow__pane')) return y;
        }
      }, { x, top: area.y });
      assert.ok(y !== undefined, 'Found canvas background to start the pan');
      await drag({ x, y }, direction * (right - left), 0);
    });
  };
  await panRight(1);
  await panRight(1);
  const away = await readPlacement();
  await page.screenshot({ path: path.join(run, 'pan-away.png') });
  const focusAway = await Promise.all(expected.map(({ id }) => focusable(id)));
  await panRight(-1);
  await panRight(-1);
  const returned = await readPlacement();
  await page.screenshot({ path: path.join(run, 'pan-returned.png') });
  const overlap = box => Math.max(0, Math.min(box.x + box.width, area.x + area.width) - Math.max(box.x, area.x)) *
    Math.max(0, Math.min(box.y + box.height, area.y + area.height) - Math.max(box.y, area.y));
  report.pan = { area, firstPlacement, before, away, returned, focusAway, overlapAway: away.panels.map(({ box }) => overlap(box)) };
  assert.equal(away.zoom, before.zoom);
  assert.deepEqual(report.pan.overlapAway, [0, 0], 'Both source windows must completely leave the drawing area');
  near(before.panels[0].box.x, firstPlacement.panels[0].box.x, 'Untouched window x');
  near(before.panels[0].box.y, firstPlacement.panels[0].box.y, 'Untouched window y');
  near(before.panels[1].box.x, edgeX, 'Dragged window x reaches the edge');
  assert.ok(overlap(before.panels[1].box) > 0 && before.panels[1].box.x + before.panels[1].box.width > area.x + area.width);
  assert.equal(await pane.evaluate(el => getComputedStyle(el).overflow), 'clip');
  verifyPosition(away, before);
  verifyReturn(returned, before);
  assert.deepEqual(focusAway, [[false, false], [false, false]], 'Offscreen controls cannot take keyboard focus');
  for (const { id } of expected) {
    assert.deepEqual(await focusable(id), [true, true], id + ' controls are focusable again after returning');
  }
  assert.ok(await visible496());
  report.checks.push('首开窗与拖过右边缘的窗完全离屏时不接收焦点；平移往返保留窗口、尺寸、滚动、第 496 行及引线归属，恢复键盘操作');

  const zoomIn = graph.getByRole('button', { name: '放大画布' });
  const zoomOut = graph.getByRole('button', { name: '缩小画布' });
  await saveLayout(() => zoomIn.click());
  const zoomed = await readPlacement();
  assert.ok(zoomed.zoom > before.zoom);
  verifyPosition(zoomed, before);
  for (const [i, { box, node, glyph }] of zoomed.panels.entries()) {
    const previous = before.panels[i];
    const scale = zoomed.zoom / before.zoom;
    assert.ok(box.width > previous.box.width + 5 && box.height > previous.box.height + 5);
    near(box.width, previous.box.width * scale, 'window screen width while zoomed');
    near(box.height, previous.box.height * scale, 'window screen height while zoomed');
    near(node.width, previous.node.width * scale, 'owner screen width while zoomed');
    near(glyph, previous.glyph * scale, 'line number screen size while zoomed');
  }
  const lexerBox = zoomed.panels[0].box;
  await movePanel(lexer.id, Math.min(lexerBox.x - 45, area.x + area.width - lexerBox.width - 24),
    Math.min(lexerBox.y + 25, area.y + area.height - lexerBox.height - 100));
  const resizeAtZoom = await panel(lexer.id).locator('.node-source-resize').boundingBox();
  await drag({ x: resizeAtZoom.x + resizeAtZoom.width / 2, y: resizeAtZoom.y + resizeAtZoom.height / 2 }, -36, -24);
  const reparked = await readPlacement();
  near(reparked.panels[0].box.width, zoomed.panels[0].box.width - 36, 'resize tracks screen movement at non-1x');
  near(reparked.panels[0].box.height, zoomed.panels[0].box.height - 24, 'resize tracks screen movement at non-1x');
  assert.equal(writes.length, 5, 'Repositioning and resizing source do not write layout');
  await saveLayout(() => zoomOut.click());
  const zoomedOut = await readPlacement();
  verifyPosition(zoomedOut, reparked);
  await saveLayout(() => zoomIn.click());
  verifyReturn(await readPlacement(), reparked);
  await saveLayout(async () => drag(await center(card(lexer.id)), 65, -22));
  const moved = await readPlacement();
  assert.ok(moved.panels[0].node.x > reparked.panels[0].node.x + 20, 'Dragged the owning node');
  assert.ok(moved.panels[0].box.x > reparked.panels[0].box.x + 20, 'Window moved with the node');
  verifyPosition(moved, reparked);
  assert.equal(await toolbar.count(), 0, 'Dragging does not activate the node toolbar');
  const savedLayouts = writes.length;
  assert.equal(savedLayouts, 8);
  await page.reload();
  await card('try-table').waitFor();
  assert.equal(await graph.locator('.loop-node-source, .node-source-leader').count(), 0);
  report.checks.push('非初始缩放下重新摆窗，缩放往返及拖所属节点保留图上偏移和引线；画布手势各保存一次，刷新收起');

  await page.setViewportSize({ width: 960, height: 275 });
  await page.goto('about:blank');
  await openReader(page, url);
  await card('column-check').waitFor();
  if (await side.getAttribute('aria-expanded') === 'true') await side.click();
  await card('column-check').press('Enter');
  assert.equal(await toolbar.count(), 0);
  await card('column-check').locator('..').getByRole('button', { name: /对照源码/ }).press('Enter');
  assert.equal(await side.getAttribute('aria-expanded'), 'true');
  const sidebarSource = page.locator('.loop-source-panel:not(.loop-node-source):visible');
  await sidebarSource.waitFor();
  assert.match(await sidebarSource.locator('.source-line').nth(496 - expected[1].start).innerText(), /496.*\.length/u);
  assert.equal(writes.length, savedLayouts);
  report.checks.push('960 × 275 的短分屏由附注进入右栏，固定源码仍可读');

  const layoutFile = path.join(project, 'docs/aftertaste/loops/marked-gfm-table-width/layout.json');
  const state = JSON.parse(await readFile(layoutFile, 'utf8'));
  const position = state.layout.positions['column-check'];
  state.layout.viewport = { x: 150 - position.x * 2, y: 120 - position.y * 2, zoom: 2 };
  await writeFile(layoutFile, JSON.stringify(state));
  await page.setViewportSize({ width: 800, height: 770 });
  await page.goto('about:blank');
  await openReader(page, url);
  if (await side.getAttribute('aria-expanded') === 'true') await side.click();
  await card('column-check').press('Enter');
  await action.click();
  await sidebarSource.waitFor();
  assert.equal(await panel('column-check').count(), 0);
  assert.equal(writes.length, savedLayouts);
  report.checks.push('2 倍窄画布的默认源码窗放不下时通过阅读栏读原行段');
  assert.deepEqual(errors, []);
} finally {
  await browser?.close();
  await reader.server.close();
  await writeFile(path.join(run, 'result.json'), JSON.stringify(report, null, 2) + '\n');
  console.log(JSON.stringify(report));
}
