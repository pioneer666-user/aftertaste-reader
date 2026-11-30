import assert from 'node:assert/strict';
import path from 'node:path';
import { readFile, writeFile } from 'node:fs/promises';
import { chromium } from 'playwright';
import { createAnswerTutorial } from '../fixtures/loop-tutorial-trades.mjs';
import { createTutorialProject } from '../fixtures/loop-tutorial.mjs';
import { cards } from '../fixtures/loop-cards.mjs';
import { openReader, startTestReader } from '../fixtures/reader-session.mjs';
import { chooseLoop } from './loop-controls.mjs';

const files = await createAnswerTutorial('edge');
const results = [], errors = [], writes = [];
const readLayout = file => readFile(file, 'utf8').catch(error => {
  if (error.code === 'ENOENT') return null;
  throw error;
});
const answerLayout = path.join(files.loops, 'answer/layout.json');
const before = await readLayout(answerLayout);
const practice = path.join(files.loops, 'practice/current/');
const sample = JSON.parse(await readFile(path.join(files.loops, 'answer/current/tutorial.json')));
const deck = structuredClone(cards);
deck.trades.push({ id: 'issue-two', node: 'receive', input: null, outputs: ['receipt'] },
  { id: 'elsewhere', node: 'receive', input: { card: 'raw', use: 'consume' }, outputs: ['guide'] });
await writeFile(path.join(practice, 'cards.json'), JSON.stringify(deck));
await writeFile(path.join(practice, 'tutorial.json'), JSON.stringify(sample));

let reader = await startTestReader(files.project, 0), browser;
try {
  browser = await chromium.launch({ channel: 'msedge' });
  const page = await browser.newPage({ viewport: { width: 1440, height: 900 } });
  page.setDefaultTimeout(6000);
  page.on('pageerror', error => errors.push(error.message));
  page.on('request', req => { if (req.method() === 'PUT') writes.push(new URL(req.url()).pathname); });
  await page.addInitScript(() => {
    window.trades = 0;
    window.deals = 0;
    window.beats = [];
    new MutationObserver(changes => {
      for (const change of changes) {
        const layer = change.target;
        const phase = layer.dataset.demoPhase;
        if (phase) window.beats.push({ phase, hand: [...layer.querySelectorAll('.hung')].map(el => el.dataset.token).sort() });
      }
    }).observe(document, { subtree: true, attributes: true, attributeFilter: ['data-demo-phase'] });
    const set = AudioParam.prototype.setValueAtTime;
    AudioParam.prototype.setValueAtTime = function (value, at) {
      if (value === 523.25) window.trades++;
      if (value === 190) window.deals++;
      return set.call(this, value, at);
    };
  });
  const graph = page.locator('.loop-canvas:visible');
  const nav = graph.locator('.tutorial-controls'), next = nav.locator('.tutorial-primary');
  const button = name => nav.getByRole('button', { name, exact: true });
  const start = () => button('开始教程').click();
  const exit = () => button('退出教程').click();
  const count = i => nav.getByText(String(i).padStart(2, '0') + ' / 04', { exact: true }).waitFor();
  const phase = name => page.waitForFunction(name => [...document.querySelectorAll('.cards-layer')].some(el =>
    el.offsetWidth && el.dataset.demoPhase === name), name, { polling: 'raf' });
  const popup = graph.locator('.card-dialog'), confirm = () => popup.locator('.accept').click();
  const cancel = () => popup.getByRole('button', { name: '取消' }).click();
  const token = id => graph.locator('[data-token="' + id + '"]');
  const node = id => graph.locator('[data-step="' + id + '"]');
  const deal = () => graph.locator('.card-dispenser').click();
  const held = () => graph.locator('.hung').evaluateAll(els => els.map(el => el.dataset.token).sort());
  const hand = async (...ids) => assert.deepEqual(await held(), ids.sort());
  const sounds = () => page.evaluate(() => [window.deals, window.trades]);
  const nextStep = async i => { await next.click(); await count(i); };
  const quiet = () => page.waitForTimeout(1050);
  async function drag(id, target, release = true) {
    await token(id).click({ trial: true });
    const center = async el => { const b = await el.boundingBox(); return [b.x + b.width / 2, b.y + b.height / 2]; };
    await page.mouse.move(...await center(token(id)));
    await page.mouse.down();
    await page.mouse.move(...await center(node(target)), { steps: 12 });
    if (release) { await page.mouse.up(); await popup.waitFor(); }
  }
  await openReader(page, reader.url + '#aftertaste-loop/answer/receive');
  for (const mode of ['manual', 'next', 'relay']) {
    const initial = await sounds();
    await start(); await count(1); await hand('guide');
    if (mode !== 'next') {
      await deal();
      if (mode === 'manual') await token('raw').click();
    }
    await nextStep(2); await hand('guide','raw');
    if (mode !== 'next') {
      await page.waitForTimeout(390);
      await drag('raw', 'normalize');
      assert.equal(await popup.locator('.trade-stack').last().locator('.trade-face').count(), 2);
      if (mode === 'relay') {
        await page.screenshot({ path: path.join(files.run, 'split.png') });
        await popup.locator('.accept').focus();
        const found = new Set();
        for (let i = 0; i < 100 && found.size < 3; i++) {
          await page.keyboard.press('Tab');
          const label = await nav.evaluate(el => el.contains(document.activeElement) && document.activeElement.textContent);
          if (label) found.add(label);
        }
        assert.deepEqual([...found].sort(), ['上一步','下一步','退出'].sort());
      }
      if (mode === 'manual') await confirm();
    } else {
      await page.evaluate(() => { window.beats = []; });
      await next.click(); await count(3);
      const beats = await page.evaluate(() => window.beats);
      assert.deepEqual(beats.map(b => b.phase), ['input','compare','confirm','result']);
      assert.deepEqual(beats.at(-1).hand, ['guide','record','removed']);
    }
    if (mode !== 'next') await next.click();
    await count(3); await hand('guide','record','removed'); await popup.waitFor();
    if (mode !== 'next') {
      await cancel(); await page.waitForTimeout(400);
      await drag('record','publish'); await confirm(); await hand('guide','record','removed','receipt');
    }
    await nextStep(4); await hand('guide','record','removed','receipt');
    assert.equal(await next.innerText(), '演示并完成');
    if (mode === 'manual') {
      await page.waitForTimeout(400);
      await drag('removed','audit');
      assert.match(await popup.innerText(), /audit 数组/);
      await confirm(); assert.equal(await next.innerText(), '完成');
    }
    await next.click();
    if (mode === 'relay') { await phase('input'); await next.click(); }
    await button('开始教程').waitFor(); await hand('guide','record','receipt');
    const final = await sounds();
    assert.deepEqual(final.map((n,i) => n - initial[i]), [1,3]);
    results.push({ mode, issues: 1, confirmations: 3, finalHand: await held() });
  }

  // Stop on either side of the one synchronous confirmation. Leave queued actions time to fire.
  for (const after of [false,true]) for (const back of [false,true]) {
    await start(); await nextStep(2); await next.click(); await phase(after ? 'result' : 'compare');
    if (back) {
      await button('上一步').press('Enter');
      await quiet(); await count(1); await hand('guide');
      await nextStep(2); await hand('guide','raw'); await exit();
    } else {
      await button('退出教程').press('Enter'); await quiet();
      await button('开始教程').waitFor();
      if (after) { await hand('guide','record','removed'); assert.equal(await popup.count(), 0); }
      else { await hand('guide','raw'); await confirm(); await hand('guide','record','removed'); }
    }
  }
  results.push('确认前后分别退出或回退，旧回调到期后复查，退出前的普通窗口仍可确认');

  await start(); await nextStep(2); await next.click();
  await page.waitForFunction(() => {
    const result = document.querySelector('.cards-layer[data-demo-phase="result"]');
    const active = id => result?.querySelector('[data-token="' + id + '"]')?.getAnimations()[0]?.effect?.getComputedTiming().progress;
    const first = active('record');
    return first != null && first > 0 && active('removed') === 0;
  }, undefined, { polling: 'raf' });
  await button('退出教程').press('Enter'); await page.waitForTimeout(2200);
  await button('开始教程').waitFor(); await hand('guide','record','removed');
  results.push('第一张所得在飞、第二张尚在延迟内退出，两张实有所得留绳，延迟切步取消');

  await page.setViewportSize({ width: 960, height: 780 });
  await start(); await nextStep(2); await nextStep(3); await popup.waitFor();
  const pin = await token('record').evaluate(el => el.style.left);
  await confirm();
  await token('receipt').evaluate(el => Promise.all(el.getAnimations().map(animation => animation.finished)));
  assert.equal(await token('record').evaluate(el => el.style.left), pin);
  for (const id of ['record','receipt']) {
    assert.ok(await token(id).evaluate(el => {
      const range = document.createRange();
      range.selectNodeContents(el.querySelector('.token-title b'));
      const box = range.getBoundingClientRect();
      return [.1, .5, .9].every(at => el.contains(document.elementFromPoint(box.x + at * box.width, box.y + box.height / 2)));
    }), id + ' title remains readable');
  }
  await exit(); await page.setViewportSize({ width: 1440, height: 900 });
  results.push('960 × 780 出示后原挂点不动，成绩与回执标题左中右均可命中本卡');

  // Hold a real pointer capture while navigating with the keyboard.
  await start(); await nextStep(2); await page.waitForTimeout(400);
  await drag('raw','normalize',false);
  await button('上一步').press('Enter'); await page.mouse.up(); await quiet();
  await count(1); await hand('guide'); assert.equal(await popup.count(), 0);
  await nextStep(2); await next.click(); await phase('compare');
  await chooseLoop(page,'practice'); await quiet(); await start(); await count(1); await hand('guide');
  await deal(); await token('raw').click();
  const splitIssue = await sounds();
  await nextStep(2); await hand('guide','raw','receipt');
  assert.deepEqual(await sounds(), splitIssue);
  await exit(); await start(); await deal(); await exit(); await token('receipt').click();
  await hand('guide','receipt');
  results.push('拖着卡后退再松开、代演中换图、同节点发两卡只补拾剩余、退出保留地面卡');

  // Consume the requested input elsewhere. An interrupted demonstration owns no replacement input.
  await start(); await nextStep(2); await page.waitForTimeout(400);
  await drag('raw','receive'); await confirm(); await hand('guide','receipt');
  await next.click(); await phase('compare'); await exit(); await quiet(); await hand('guide','receipt');
  assert.equal(await popup.count(), 0);
  await start(); await nextStep(2); await page.waitForTimeout(400);
  const baseline = await sounds();
  await drag('raw','receive'); await confirm(); await nextStep(3);
  await hand('guide','record','removed','receipt');
  await confirm();
  await next.dblclick(); await count(4); await quiet();
  assert.equal((await sounds())[1] - baseline[1], 3);
  await hand('guide','record','removed','receipt');
  await exit();
  results.push('另笔消耗后临时代演，确认前退出；所得原已在手，出示后双击只前进一步');

  await writeFile(path.join(practice, 'tutorial.json'), JSON.stringify({ ...sample, steps: [sample.steps[0]] }));
  await page.goto('about:blank');
  await openReader(page, reader.url + '#aftertaste-loop/practice/receive');
  for (const fast of [false, true]) {
    const prior = await sounds();
    await start(); await nav.getByText('01 / 01', { exact: true }).waitFor();
    await deal(); await token('raw').click();
    await drag('raw','receive'); await confirm(); await hand('guide');
    assert.deepEqual(await graph.locator('.ground').evaluateAll(els => els.map(el => el.dataset.token)), ['receipt']);
    await next.click();
    if (fast) await button('跳过动画').click();
    await button('开始教程').waitFor();
    await hand('guide','receipt'); assert.equal(await graph.locator('.ground').count(), 0);
    assert.deepEqual((await sounds()).map((n,i) => n - prior[i]), [1,1]);
  }
  results.push('同批先拾 raw 并消费，普通接演和快进都只拾地上的 receipt，总共发一次、确认一次');
  await page.reload(); await graph.locator('.cards-toggle').click(); await hand('guide');
  assert.deepEqual(writes, []); assert.equal(await readLayout(answerLayout), before);
  // Edge can retain a speculative connection to the old origin while the page is open.
  await page.goto('about:blank');
  const closing = reader.server.close();
  reader.server.server.closeAllConnections();
  await closing;
  console.log('答卷与中断检查通过', files.run);

  const stock = await createTutorialProject('stock', true);
  reader = await startTestReader(stock.project, 0);
  await openReader(page, reader.url + '#aftertaste-loop/stock-checkout/start');
  await start();
  await node('start').click();
  const relations = graph.locator('.loop-relations');
  await relations.waitFor();
  const controlsBox = await nav.boundingBox(), relationsBox = await relations.boundingBox();
  assert.ok(controlsBox.y + controlsBox.height + 8 <= relationsBox.y);
  assert.equal(await nav.locator('.tutorial-step-title').innerText(), await graph.locator('.tutorial-voice-title').innerText());
  assert.equal(await graph.locator('.cards-rope').evaluate(el => getComputedStyle(el).top), '4px');
  await next.click();
  await graph.locator('[data-tutorial-step="predict"]').waitFor();
  await page.waitForTimeout(390);
  const prediction = await graph.locator('.tutorial-card').elementHandle();
  await next.click();
  await graph.locator('[data-step="reject"]').waitFor();
  assert.ok(await prediction.evaluate(el => el.isConnected && el.dataset.tutorialStep === 'predict'));
  assert.equal(await nav.locator('.tutorial-step-title').innerText(), await graph.locator('.tutorial-voice-title').innerText());
  await button('上一步').press('Enter'); await quiet();
  assert.ok(await prediction.evaluate(el => el.isConnected && el.dataset.tutorialStep === 'predict'));
  assert.equal(await node('reject').count(), 0);
  await exit();
  results.push('同焦点揭晓中回预测，原浮卡外框保留，过期答案和拒绝分支未再出现');
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await openReader(page, reader.url + '#aftertaste-loop/stock-checkout/start');
  await start(); await next.click(); await next.click(); await next.click();
  await hand('request-three'); await next.click(); await phase('result');
  await hand('rejected-receipt'); await nav.getByText('05 / 06').waitFor(); await hand('request-two');
  await button('上一步').click(); await hand('request-three');
  await next.click(); await next.click(); await nav.getByText('05 / 06').waitFor();
  await next.click(); await next.click(); await button('开始教程').waitFor();
  await hand('reserved-receipt');
  results.push('减少动态下拒绝回执落稳、下一轮换手、回退重试和末步快进');
  const variant = JSON.parse(await readFile(stock.tutorial, 'utf8'));
  const lesson = { ...variant.steps[3], focus: { legend: 'show-reject' }, open_switches: ['show-reject'] };
  await writeFile(stock.tutorial, JSON.stringify({ ...variant, steps: [lesson] }));
  await page.reload(); await start();
  await graph.getByRole('button', { name: '抓手工具', exact: true }).click();
  const pane = await graph.locator('.graph-area').boundingBox();
  for (let i = 0; i < 3; i++) {
    await page.mouse.move(pane.x + 90, pane.y + pane.height - 100); await page.mouse.down();
    await page.mouse.move(pane.x + pane.width - 90, pane.y + pane.height - 100, { steps: 4 }); await page.mouse.up();
  }
  const target = await node('reject').boundingBox();
  assert.ok(!target || target.x >= pane.x + pane.width || target.x + target.width <= pane.x);
  await next.click(); await phase('compare');
  assert.match(await popup.innerText(), /拒绝回执/);
  await button('开始教程').waitFor(); await hand('rejected-receipt');
  results.push('图例焦点，平移交易节点至屏外后仍可看对照并完成');
  assert.deepEqual(writes, []); assert.deepEqual(errors, []);
  await writeFile(path.join(files.run, 'result.json'), JSON.stringify({ browser: browser.version(), results, writes, errors, stock: stock.run }, null, 2));
  console.log(files.run, results);
} finally {
  await browser?.close();
  if (reader.server.server.listening) await reader.server.close();
}
