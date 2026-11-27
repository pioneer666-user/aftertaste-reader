import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { cp, mkdir, mkdtemp, readdir, readFile, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { chromium, firefox } from 'playwright';
import { repository } from '../fixtures/dependency-canvas.mjs';
import { buildCardsProject, cards } from '../fixtures/loop-cards.mjs';
import { startTestReader, openReader } from '../fixtures/reader-session.mjs';
import { chooseLoop } from './loop-controls.mjs';

const base = path.join(repository, '.local/D063');
await mkdir(base, { recursive: true });
const run = await mkdtemp(path.join(base, 'browser-'));
const project = path.join(run, 'project');
if (process.env.AFTERTASTE_TRIAL_PROJECT) await cp(process.env.AFTERTASTE_TRIAL_PROJECT, project, { recursive: true });
else await buildCardsProject(run);
const practiceFile = path.join(project, 'docs/aftertaste/loops/practice/current/cards.json');
const practice = JSON.parse(await readFile(practiceFile, 'utf8'));
practice.cards.find(card => card.id === 'raw').preview = '原始分数来自表单文本';
practice.cards.find(card => card.id === 'record').body = '```json\n{"q_score":95}\n```';
practice.cards.find(card => card.id === 'removed').body = '    if ready:\n        print(1)\n    print(2)';
practice.trades.push({ id: 'return-answer', node: 'receive', input: { card: 'raw', use: 'consume' }, outputs: [], destination: '答卷退回接收处。' });
await writeFile(practiceFile, JSON.stringify(practice));
async function snapshot() {
  const root = path.join(project, 'docs/aftertaste'), hashes = {};
  for (const name of (await readdir(root, { recursive: true, withFileTypes: true })).filter(item => item.isFile())) {
    const file = path.join(name.parentPath, name.name);
    hashes[path.relative(root, file)] = createHash('sha256').update(await readFile(file)).digest('hex');
  }
  return hashes;
}
const initial = await snapshot(), reader = await startTestReader(project, 0);
const engine = process.env.AFTERTASTE_BROWSER ?? 'msedge';
let browser, page;
try {
  browser = engine === 'firefox' ? await firefox.launch() : await chromium.launch({ channel: engine });
  console.log(engine, browser.version(), run);
  page = await browser.newPage({ viewport: { width: 1440, height: 900 } });
  await page.addInitScript(() => {
    window.cardTones = [];
    const start = OscillatorNode.prototype.start;
    OscillatorNode.prototype.start = function (...args) {
      window.cardTones.push(this.type);
      return start.apply(this, args);
    };
  });
  await page.emulateMedia({ reducedMotion: 'no-preference' });
  page.setDefaultTimeout(5500);
  const writes = [], errors = [];
  page.on('request', request => { if (['PUT','POST','PATCH','DELETE'].includes(request.method()) && request.url().includes('/api/')) writes.push(request.url()); });
  page.on('pageerror', error => errors.push(error.message));
  const graph = page.locator('.loop-canvas:visible'), step = id => graph.locator('[data-step="' + id + '"]');
  const card = id => graph.locator('[data-token="' + id + '"]'), toggle = graph.locator('.cards-toggle');
  const dispenser = graph.getByRole('button', { name: '出卡 · 收到答卷', exact: true });
  const popup = graph.locator('.card-dialog'), dialogText = () => popup.innerText();
  const held = () => graph.locator('.hung').evaluateAll(els => els.map(el => el.dataset.token).sort());
  const box = async item => { const b = await item.boundingBox(); assert.ok(b); return b; };
  const center = async item => { const b = await box(item); return { x: b.x + b.width / 2, y: b.y + b.height / 2 }; };
  async function beginDrag(id) {
    await card(id).click({ trial: true });
    const start = await center(card(id));
    await page.mouse.move(start.x, start.y); await page.mouse.down();
    await page.mouse.move(start.x + 12, start.y + 8, { steps: 3 });
  }
  const hoveredNodes = () => graph.locator('.loop-node.trade-hover').evaluateAll(els => els.map(el => el.dataset.step));
  const feedback = graph.locator('.trade-eligible, .trade-hover, .card-match, .card-ghost');
  async function drag(id, end, expectedMatch, onRope = false) {
    await beginDrag(id);
    if (expectedMatch) await graph.locator('[data-match="' + expectedMatch + '"]').waitFor();
    await page.mouse.move(end.x, end.y, { steps: 10 });
    if (onRope) {
      const marker = await center(graph.locator('.hang-target'));
      assert.ok(Math.abs(marker.x - end.x) < 8);
    }
    const beforeRelease = onRope && await graph.locator('.cord').getAttribute('d');
    const highlighted = await hoveredNodes();
    await page.mouse.up();
    assert.equal(await feedback.count(), 0);
    if (highlighted.length) assert.equal(await popup.locator('h2').innerText(), await step(highlighted[0]).locator('span').innerText());
    else assert.equal(await popup.count(), 0);
    if (onRope && !await page.evaluate(() => matchMedia('(prefers-reduced-motion: reduce)').matches)) {
      await page.waitForFunction(before => [...document.querySelectorAll('.cord')].some(el =>
        el.getBoundingClientRect().width && el.getAttribute('d') !== before), beforeRelease);
    }
    await page.waitForTimeout(1350);
    if (onRope) {
      const line = await graph.locator('.cord').getAttribute('d'), count = (await held()).length;
      assert.ok(Math.abs(Number(line.split(' ')[3]) - (14 + 2 * (34 + count * 4.2))) < .05);
    }
  }
  const give = async (id, node) => { await drag(id, await center(step(node)), node); await popup.waitFor(); };
  const close = () => popup.getByRole('button', { name: '取消', exact: true }).click();
  const accept = () => popup.locator('footer').getByRole('button', { name: '确认交换', exact: true }).click();
  const arrow = popup.locator('.trade-arrow');
  async function checkCenters() {
    const stacks = popup.locator('.trade-stack');
    const left = await center(stacks.first()), right = await center(stacks.last()), middle = await center(arrow);
    assert.ok(Math.abs(left.y - right.y) <= 1 && Math.abs(left.y - middle.y) <= 1);
    assert.ok(left.x < middle.x && middle.x < right.x);
  }
  const collapse = async () => {
    const panel = graph.locator('.loop-reader-toggle');
    if (await panel.getAttribute('aria-expanded') === 'true') await panel.click();
  };
  await openReader(page, reader.url + '#aftertaste-loop/answer/receive');
  await step('receive').waitFor(); await collapse();
  const naturalSize = item => item.evaluate(el => [el.offsetWidth, el.offsetHeight]);
  assert.deepEqual(await naturalSize(step('receive')), [228,72]);
  assert.deepEqual(await naturalSize(step('normalize')), [228,67]);
  const textSpacing = item => item.evaluate(el => {
    const css = getComputedStyle(el);
    return [css.paddingTop, css.paddingBottom, css.rowGap];
  });
  assert.deepEqual(await textSpacing(step('normalize')), ['11px','12px','4px']);
  assert.equal(await toggle.getAttribute('aria-pressed'), 'false');
  assert.equal(await dispenser.count(), 0);
  await toggle.click();
  assert.deepEqual(await held(), ['guide']);
  await step('receive').click();
  assert.equal(await graph.locator('.ground').count(), 0);
  await graph.locator('.loop-reader-toggle').click();
  assert.match(await graph.locator('.loop-step-explanation').innerText(), /字符串分数/);
  await graph.locator('.loop-source-trigger').click();
  assert.match(await page.locator('.loop-source-panel:visible').innerText(), /trace-7/);
  await collapse(); await step('normalize').click();
  // Seek the actual rendered flight so this check is independent of the machine's frame rate.
  const launch = await dispenser.evaluate(async button => {
    button.click();
    await new Promise(requestAnimationFrame);
    const paper = button.closest('.loop-canvas').querySelector('.ground[data-token=raw]');
    const [flight] = paper.getAnimations();
    const { delay, duration } = flight.effect.getTiming();
    flight.pause();
    function sample(time) {
      flight.currentTime = time;
      const box = paper.getBoundingClientRect();
      return { y: box.y + box.height / 2, width: box.width, visibility: getComputedStyle(paper).visibility };
    }
    const waiting = sample(0), start = sample(delay + 1), middle = sample(delay + duration / 2);
    const unavailable = paper.inert && getComputedStyle(paper, '::before').animationName === 'none';
    flight.finish();
    await new Promise(resolve => flight.addEventListener('finish', resolve, { once: true }));
    const box = paper.getBoundingClientRect();
    return { delay, duration, waiting, start, middle, unavailable, landed: !paper.inert, endY: box.y + box.height / 2 };
  });
  assert.equal(launch.delay, 145);
  assert.equal(launch.duration, 440);
  assert.equal(launch.waiting.visibility, 'hidden');
  assert.ok(launch.unavailable && launch.landed);
  assert.ok(launch.start.width < launch.middle.width * .7);
  assert.ok(launch.middle.y < launch.start.y * .125 + launch.endY * .875 - 50);
  const ripples = item => item.evaluate(el => ['::before','::after'].map(pseudo => {
    const css = getComputedStyle(el, pseudo);
    return [css.animationName, css.animationDelay];
  }));
  assert.deepEqual(await ripples(card('raw')), [['ground-ripple','0s'],['ground-ripple','0.65s']]);
  await page.screenshot({ path: path.join(run, 'ground-ripple.png') });
  await dispenser.click();
  assert.equal(await dispenser.innerText(), '再出卡');
  const sound = graph.getByRole('button', {name:'卡片音效'});
  assert.ok(await page.evaluate(() => window.cardTones.length >= 2));
  await sound.click();
  const silent = await page.evaluate(() => window.cardTones.length);
  await dispenser.click();
  assert.equal(await page.evaluate(() => window.cardTones.length), silent);
  await sound.click();
  assert.equal(await step('normalize').getAttribute('aria-pressed'), 'true');
  await graph.locator('.ground[data-token=raw]').waitFor();
  await toggle.click(); assert.equal(await card('raw').isVisible(), false); await toggle.click();
  await chooseLoop(page, 'practice'); await toggle.click(); assert.equal(await card('raw').count(), 0);
  await dispenser.click(); await card('raw').click();
  await page.waitForTimeout(420);
  await beginDrag('raw');
  await page.mouse.move(1100, 650);
  const ghost = graph.locator('.card-ghost .token-paper');
  assert.match(await graph.locator('.card-ghost').evaluate(el => getComputedStyle(el).boxShadow), /0px 0px 24px 5px/);
  assert.equal(await ghost.evaluate(el => getComputedStyle(el).boxShadow),
    'rgba(20, 44, 32, 0.24) 0px 20px 42px 0px, rgba(20, 44, 32, 0.12) 0px 6px 14px 0px');
  const floatingCard = await center(ghost);
  assert.ok(Math.abs(floatingCard.x - 1100) < 1 && Math.abs(floatingCard.y - 650) < 3);
  const eligible = graph.locator('.loop-node.trade-eligible');
  assert.deepEqual(await eligible.evaluateAll(els => els.map(el => el.dataset.step).sort()), ['normalize', 'receive']);
  assert.deepEqual(await hoveredNodes(), []);
  const badge = graph.locator('[data-match=normalize]');
  assert.equal(await badge.innerText(), '可交易');
  // Sample the live CSS animations, including both halves of the rotating icon's pause.
  async function sampleAnimation(locator, name, property, phases) {
    return locator.evaluate((el, {name, property, phases}) => {
      const anim = el.getAnimations().find(a => a.animationName === name);
      const duration = anim.effect.getTiming().duration;
      return [duration, ...phases.map(phase => {
        anim.currentTime = duration * phase;
        return getComputedStyle(el)[property];
      })];
    }, {name, property, phases});
  }
  const [pulseMs, narrow, wide] = await sampleAnimation(step('normalize'), 'trade-pulse', 'boxShadow', [0, .5]);
  assert.equal(pulseMs, 1500); assert.notEqual(narrow, wide);
  const [spinMs, upright, half, pause] = await sampleAnimation(badge.locator('svg'), 'trade-spin', 'transform', [0, .45, .55]);
  assert.equal(spinMs, 1900); assert.notEqual(upright, half); assert.equal(half, pause);
  const geometry = await step('normalize').evaluate(el => el.closest('.vue-flow__node').getBoundingClientRect().toJSON());
  for (const node of ['normalize', 'receive', 'normalize']) {
    const { x, y } = await center(step(node));
    await page.mouse.move(x, y, { steps: 4 });
    assert.deepEqual(await hoveredNodes(), [node]);
    assert.equal(await graph.locator('.card-match.trade-hover').getAttribute('data-match'), node);
    assert.deepEqual(await step(node).evaluate(el => [getComputedStyle(el).animationName, getComputedStyle(el).scale]), ['none','1.035']);
  }
  assert.deepEqual(await step('normalize').evaluate(el => el.closest('.vue-flow__node').getBoundingClientRect().toJSON()), geometry);
  assert.equal(await popup.count(), 0);
  assert.deepEqual(await held(), ['guide', 'raw']);
  await page.keyboard.press('Escape');
  await page.mouse.up(); assert.equal(await feedback.count(), 0);
  for (const cancel of ['pointercancel', 'close-tool']) {
    await beginDrag('raw');
    const {x, y} = await center(step('receive'));
    await page.mouse.move(x, y);
    assert.deepEqual(await hoveredNodes(), ['receive']);
    if (cancel === 'pointercancel') await card('raw').dispatchEvent('pointercancel', { pointerId: 1 });
    else await toggle.press('Space');
    await page.mouse.up(); assert.equal(await feedback.count(), 0);
    if (cancel === 'close-tool') await toggle.click();
    assert.deepEqual(await held(), ['guide','raw']);
    assert.equal(await popup.count(), 0);
  }
  await give('raw','receive'); assert.match(await dialogText(), /答卷退回接收处/); await close();
  await give('raw','normalize');
  assert.match(await popup.locator('[data-face=raw]').innerText(), /原始分数来自表单文本/);
  assert.equal((await popup.locator('[data-face=record]').innerText()).match(/q_score/g)?.length, 1);
  // Keep the author's system clipboard intact while exercising both write outcomes.
  await page.evaluate(() => {
    Object.defineProperty(navigator.clipboard, 'writeText', { configurable: true, value: async text => { window.cardCopyResult = text; } });
  });
  await popup.locator('[data-face=removed] .face-copy').click();
  assert.equal(await page.evaluate(() => window.cardCopyResult), 'if ready:\n    print(1)\nprint(2)\n');
  await close();
  await chooseLoop(page, 'answer'); await graph.locator('.ground[data-token=raw]').waitFor();
  await graph.locator('.cards-rope').evaluate(el => Promise.all(el.getAnimations().map(a => a.finished)));
  const rope = await box(graph.locator('.hang-track'));
  assert.ok(rope.width >= 730 && rope.width <= 733);
  assert.deepEqual(await card('guide').evaluate(el => [el.offsetWidth, el.offsetHeight]), [122,58]);
  await drag('raw', { x: rope.x, y: rope.y + 14 }, undefined, true);
  assert.deepEqual(await held(), ['guide','raw']);
  assert.match(await card('raw').getAttribute('style'), /left: 0%/);
  await drag('raw', { x: rope.x + rope.width * .73, y: rope.y + 7 }, undefined, true);
  await drag('raw', { x: rope.x + rope.width, y: rope.y + 14 }, undefined, true);
  const slot = await card('raw').getAttribute('style');
  assert.match(slot, /100%/); await drag('raw', { x: 1100, y: 650 }, 'normalize');
  await drag('raw', await center(step('receive')), 'normalize');
  assert.equal(await card('raw').getAttribute('style'), slot);
  await toggle.click(); assert.equal(await dispenser.count(), 0); await toggle.click();
  const waitForSlot = () => page.waitForFunction(expected => [...document.querySelectorAll('.hung[data-token=raw]')].some(el =>
    el.getBoundingClientRect().width && el.getAttribute('style') === expected), slot);
  await waitForSlot();
  await card('raw').hover(); assert.match(await card('raw').innerText(), /q_score: "95"/);
  await page.screenshot({ path: path.join(run, 'rope.png') });
  await card('raw').click(); await popup.locator('pre code span').first().waitFor();
  assert.match(await dialogText(), /trace-7/); await page.keyboard.press('Escape');
  await beginDrag('raw');
  const hoveredPoint = await center(step('normalize'));
  await page.mouse.move(hoveredPoint.x + 34, hoveredPoint.y + 3);
  await graph.locator('[data-match=normalize].trade-hover').waitFor();
  await badge.evaluate(el => Promise.all(el.getAnimations().map(a => a.finished)));
  await page.screenshot({ path: path.join(run, 'hover.png') });
  await page.mouse.move(1100, 650); assert.deepEqual(await hoveredNodes(), []);
  await page.mouse.move(hoveredPoint.x, hoveredPoint.y);
  await page.mouse.up();
  assert.equal(await feedback.count(), 0);
  assert.equal(await popup.getByRole('heading', { name: '规范化字段' }).count(), 1);
  const face = id => popup.locator('[data-face="' + id + '"]');
  assert.deepEqual(JSON.parse(await face('raw').locator('code').innerText()), {q_score: '95', debug: 'trace-7'});
  assert.deepEqual(JSON.parse(await face('record').locator('code').innerText()), {q_score: 95});
  for (const id of ['raw','record']) {
    assert.equal((await face(id).innerText()).match(/q_score/g)?.length, 1);
    assert.equal(await face(id).locator('.face-expand').count(), 0);
  }
  assert.deepEqual(await popup.locator('.face-value:visible').allTextContents(), ['debug: "trace-7"']);
  assert.equal(await face('removed').locator('.card-prose').isVisible(), false);
  await checkCenters();
  const icon = arrow.locator('svg');
  const splitShape = await icon.locator('path').getAttribute('d');
  const initialIconX = (await box(icon)).x, initialButtonX = (await box(arrow)).x;
  await page.waitForFunction(x => Math.abs(document.querySelector('.trade-arrow svg').getBoundingClientRect().x - x) > 1, initialIconX);
  assert.equal((await box(arrow)).x, initialButtonX);
  await popup.locator('[data-face=removed] .face-expand').click();
  assert.match(await popup.locator('[data-face=removed]').innerText(), /只有 removed 进入 audit/);
  const teaching = popup.locator('[data-face=removed] code.language-javascript');
  await teaching.locator('span[class]').first().waitFor();
  assert.match(await teaching.textContent(), /console\.assert\(removed\.debug/);
  await popup.locator('[data-face=removed] pre').first().evaluate(el => { const r = document.createRange(); r.selectNodeContents(el); const s = getSelection(); s.removeAllRanges(); s.addRange(r); });
  assert.match(await page.evaluate(() => getSelection().toString()), /debug/);
  await page.evaluate(() => getSelection().removeAllRanges());
  await popup.locator('[data-face=removed] .face-expand').click();
  await page.screenshot({ path: path.join(run, 'trade.png') });
  await face('raw').getByRole('button', {name: '复制卡片内容 · 原始答卷'}).click();
  assert.equal(await page.evaluate(() => window.cardCopyResult), '{\n  "q_score": "95",\n  "debug": "trace-7"\n}\n');
  await face('removed').locator('.face-copy').click();
  assert.equal(await page.evaluate(() => window.cardCopyResult), cards.cards.find(c => c.id === 'removed').body);
  assert.equal(await face('removed').locator('.face-expand').getAttribute('aria-expanded'), 'false');
  await page.evaluate(() => {
    Object.defineProperty(navigator.clipboard, 'writeText', { configurable: true, value: async () => { throw new Error('clipboard denied'); } });
  });
  await face('record').locator('.face-copy').click();
  assert.equal(await face('record').locator('textarea').inputValue(), '{\n  "q_score": 95\n}\n');
  assert.deepEqual(await held(), ['guide','raw']);
  await close(); await waitForSlot();
  await give('raw','normalize'); await page.keyboard.press('Escape'); assert.deepEqual(await held(), ['guide','raw']);
  await give('raw','normalize');
  // A queued second activation on the original control must have no second effect.
  await arrow.evaluate(button => { button.click(); button.click(); });
  await popup.waitFor({ state: 'hidden' }); await page.waitForTimeout(430);
  assert.deepEqual(await held(), ['guide','record','removed']);
  await page.mouse.move(1050, 370); await page.waitForTimeout(900);
  await page.screenshot({ path: path.join(run, 'three-hung.png') });
  await give('record','publish'); assert.match(await dialogText(), /出示后保留/); await checkCenters();
  assert.notEqual(await icon.locator('path').getAttribute('d'), splitShape); await arrow.click();
  await page.waitForTimeout(430); assert.deepEqual(await held(), ['guide','receipt','record','removed']);
  await give('removed','audit'); assert.match(await dialogText(), /debug 已进入 audit 数组/); await checkCenters(); await accept();
  await dispenser.click(); await graph.locator('.ground[data-token=raw]').waitFor(); await card('raw').click();
  await chooseLoop(page, 'practice'); assert.deepEqual(await held(), ['guide','raw']);
  await chooseLoop(page, 'plain'); await step('receive').waitFor(); assert.equal(await toggle.count(), 0);
  await chooseLoop(page, 'answer'); assert.deepEqual(await held(), ['guide','raw','receipt','record']);
  await page.reload(); await toggle.waitFor(); await collapse(); assert.equal(await toggle.getAttribute('aria-pressed'), 'false');
  await toggle.click(); assert.deepEqual(await held(), ['guide']);
  const accents = new Set(), category = await card('guide').evaluate(el => getComputedStyle(el, '::before').backgroundImage);
  for (const theme of ['white', 'blue', 'black']) {
    await page.locator('[popovertarget=reader-theme-menu]').click(); await page.locator('[data-theme-choice=' + theme + ']').click();
    const cord = await graph.locator('.cord').evaluate(el => getComputedStyle(el).stroke);
    assert.equal(await dispenser.evaluate(el => getComputedStyle(el).color), cord);
    assert.equal(await card('guide').evaluate(el => getComputedStyle(el.querySelector('.token-meta i')).backgroundColor), 'rgb(170, 122, 32)');
    assert.match(category, /radial-gradient/);
    accents.add(cord);
    await page.screenshot({ path: path.join(run, theme + '-rope.png') });
  }
  assert.ok(accents.size >= 2);
  await page.emulateMedia({ reducedMotion: 'reduce' }); await page.setViewportSize({ width: 970, height: 630 });
  await dispenser.focus(); await page.keyboard.press('Space');
  assert.deepEqual(await ripples(card('raw')), [['none','0s'],['none','0s']]);
  await card('raw').press('Enter');
  const paperStyle = await card('raw').evaluate(button => {
    const bead = getComputedStyle(button,'::before');
    return [bead.width, bead.height, bead.borderRadius, getComputedStyle(button.querySelector('.token-paper')).borderTopWidth,
      button.matches(':focus-visible'), getComputedStyle(button).outlineStyle, getComputedStyle(button.querySelector('b')).textDecorationLine];
  });
  assert.deepEqual(paperStyle, ['12px','12px','50%','0px',true,'none','underline']);
  const narrowRope = await box(graph.locator('.hang-track'));
  await drag('raw', {x: narrowRope.x + 4, y: narrowRope.y + 7}, undefined, true);
  await beginDrag('raw'); await page.mouse.move(760,390);
  const staticRing = await step('normalize').evaluate(el => getComputedStyle(el).boxShadow);
  assert.equal(await badge.locator('svg').evaluate(el => el.getAnimations().length), 0);
  const still = await center(step('normalize')); await page.mouse.move(still.x, still.y);
  assert.deepEqual(await hoveredNodes(), ['normalize']);
  assert.deepEqual(await step('normalize').evaluate(el => [getComputedStyle(el).animationName, getComputedStyle(el).scale]), ['none','none']);
  assert.notEqual(await step('normalize').evaluate(el => getComputedStyle(el).boxShadow), staticRing);
  await page.keyboard.press('Escape'); await page.mouse.up();
  await give('raw','normalize');
  assert.equal(await icon.evaluate(el => el.getAnimations().length), 0);
  const bounds = await box(popup);
  assert.ok(bounds.x >= 0 && bounds.y >= 0 && bounds.x + bounds.width <= 970 && bounds.y + bounds.height <= 630);
  await page.screenshot({ path: path.join(run, 'dark-trade.png') });
  await close();
  await graph.locator('.loop-reader-toggle').click();
  await give('raw','normalize');
  const sidebar = await box(graph.locator('.canvas-inspector'));
  await face('removed').locator('.face-expand').click();
  await face('removed').locator('code.language-javascript').scrollIntoViewIfNeeded();
  await checkCenters();
  const floating = await box(popup);
  assert.ok(floating.x + floating.width <= sidebar.x + 1);
  const input = await box(face('raw').locator('code')), footer = await box(popup.locator('footer'));
  assert.ok(input.y >= floating.y && input.y + input.height <= footer.y);
  assert.ok(footer.y + footer.height <= 630);
  await page.keyboard.press('Escape'); await popup.waitFor({state: 'hidden'}); await collapse();
  assert.deepEqual(writes, []); assert.deepEqual(await snapshot(), initial);
  await give('raw','normalize'); await accept();
  await toggle.click(); await step('normalize').click();
  if (await graph.locator('.loop-reader-toggle').getAttribute('aria-expanded') !== 'true') await graph.locator('.loop-reader-toggle').click();
  await graph.locator('.loop-source-trigger').click();
  assert.match(await page.locator('.loop-source-panel:visible').innerText(), /Number\(q_score\)/);
  await collapse();
  const transform = graph.locator('.vue-flow__transformationpane');
  const beforeZoom = await transform.getAttribute('style');
  await graph.getByRole('button', { name: '放大画布', exact: true }).click();
  await page.waitForFunction(before => document.querySelector('.loop-canvas:not([style*="display: none"]) .vue-flow__transformationpane')?.getAttribute('style') !== before, beforeZoom);
  const beforePan = await transform.getAttribute('style');
  await toggle.click();
  assert.ok(await page.evaluate(() => !!document.elementFromPoint(760,390)?.closest('.vue-flow__pane')));
  await page.mouse.move(760,390); await page.mouse.down(); await page.mouse.move(820,415,{steps:8}); await page.mouse.up();
  assert.notEqual(await transform.getAttribute('style'), beforePan);
  const beforeMove = await center(step('receive'));
  await page.mouse.move(beforeMove.x, beforeMove.y); await page.mouse.down();
  await page.mouse.move(beforeMove.x + 48, beforeMove.y + 56, {steps: 8}); await page.mouse.up();
  assert.ok((await center(step('receive'))).y > beforeMove.y + 35);
  await dispenser.click(); await graph.locator('.ground[data-token=raw]').waitFor();
  const side = await box(dispenser), body = await box(step('receive'));
  assert.ok(side.x + side.width <= body.x && Math.abs(side.y + side.height / 2 - body.y - body.height / 2) < 3);
  await page.getByRole('button', {name:'文件依赖图', exact:true}).click();
  const dependencyCard = page.locator('[data-file="normalize.mjs"]:visible');
  assert.deepEqual(await naturalSize(dependencyCard), [228,67]);
  assert.deepEqual(await textSpacing(dependencyCard), ['11px','12px','4px']);
  await dependencyCard.click();
  await page.screenshot({path:path.join(run,'dependency.png')});
  assert.deepEqual(errors, []);
  console.log('SC-017–019 completed; project bytes and write requests verified before intentional canvas navigation.');
} catch (error) {
  if (page) await page.screenshot({ path: path.join(run, 'failure.png') });
  throw error;
} finally { await browser?.close(); await reader.server.close(); }
