import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { readFile, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { chromium } from 'playwright';
import { openReader, registerEntry } from '../../tests/fixtures/reader-session.mjs';

const run = fileURLToPath(new URL('../../.local/D071/first-pair/', import.meta.url));
const cli = path.join(run, 'package/dist/cli/main.js');
const [trial, id, port, ...decisive] = process.argv.slice(2);
const project = path.join(run, 'reader-' + trial);
const loop = JSON.parse(await readFile(path.join(project, 'docs/aftertaste/loops', id, 'current/loop.json'), 'utf8'));
const target = `#aftertaste-loop/${id}/${loop.entry}`;
const commit = 'b4eb83bbb48107720d95162ccecf829ba16be91e';
assert.equal(loop.source_commit, commit);

function call(command, args) {
  const call = spawnSync(process.execPath, [cli, command, '--project', project, ...args], { encoding: 'utf8', windowsHide: true });
  assert.equal(call.status, 0, `${command} failed with exit ${call.status} (${call.error?.code ?? 'no process error'})`);
  const result = JSON.parse(call.stdout);
  assert.equal(result.ok, true);
  return result;
}

const result = call('read-loop', ['--id', id]).result;
assert.equal(result.sourceCheck, 'completed');
assert.equal(result.mechanicallyValid, true);
assert.deepEqual(result.loop, loop);

const report = { version: process.version, trial, id, target, commit, checks: [], pageErrorCount: 0, layoutWriteCount: 0 };
const browser = await chromium.launch({ channel: 'msedge' });
report.browser = browser.version();
try {
  for (const [width, height] of [[1440, 900], [960, 780]]) {
    const entry = call('open-reader', ['--port', port, '--mode', 'link', '--target', target]);
    const check = { viewport: [width, height], coldStart: entry.reused === false, steps: [], evidence: [], examples: [] };
    let context;
    try {
      assert.ok(check.coldStart);
      const reuse = call('open-reader', ['--port', port, '--mode', 'link', '--target', target]);
      assert.equal(reuse.reused, true);
      assert.ok(reuse.url === entry.url, 'Reused entry matches the active instance');
      check.reused = true;
      const entryUrl = new URL(entry.url);
      entryUrl.hash = '';
      const origin = await registerEntry(entryUrl.toString());
      context = await browser.newContext({ viewport: { width, height }, reducedMotion: 'reduce' });
      const page = await context.newPage();
      page.setDefaultTimeout(10000);
      page.on('pageerror', () => report.pageErrorCount++);
      page.on('request', request => {
        if (request.method() === 'PUT') report.layoutWriteCount++;
      });
      await openReader(page, origin + '/' + target);
      const graph = page.locator('.loop-canvas:visible');
      const step = page.locator('[data-reading-step]:visible');
      const ensureInspector = async () => {
        const side = graph.locator('.loop-reader-toggle');
        await side.waitFor();
        if (await side.getAttribute('aria-expanded') !== 'true') await side.click();
      };
      await ensureInspector();
      assert.equal(await step.getAttribute('data-reading-step'), loop.entry);
      await page.screenshot({ path: path.join(run, `trial-${trial}-${width}.png`) });
      for (const example of loop.examples ?? []) {
        await graph.locator('.example-trigger').click();
        await graph.locator('.example-panel').getByRole('button', { name: example.name, exact: false }).click();
        await page.waitForFunction(({ nodes, edges }) => {
          const graph = document.querySelector('.loop-canvas:not([style*="display: none"])');
          const keys = (selector, key) => [...graph.querySelectorAll(selector)].map(element => element.dataset[key]).sort().join('|');
          return keys('[data-step][data-route-member]', 'step') === nodes && keys('[data-route-edge]', 'edge') === edges;
        }, {
          nodes: [...example.steps].sort().join('|'),
          edges: example.steps.slice(1).map((to, index) => `file:${example.steps[index]}→file:${to}`).sort().join('|'),
        });
        assert.equal(await graph.locator('.example-caption').innerText(), example.name);
        check.examples.push({ name: example.name, steps: example.steps });
      }
      if (check.examples.length) {
        await graph.locator('.example-trigger').click();
        await graph.locator('.example-all').click();
        await graph.locator('.example-caption').waitFor({ state: 'hidden' });
      }
      for (const stepId of loop.reading_order) {
        const node = loop.nodes.find(node => node.id === stepId);
        assert.ok(node);
        if (await step.getAttribute('data-reading-step') !== stepId) {
          const choice = step.locator(`[data-choice="${stepId}"]`);
          if (await choice.isVisible()) await choice.click();
          else {
            await page.goto('about:blank');
            await openReader(page, origin + '/' + `#aftertaste-loop/${id}/${stepId}`);
            await ensureInspector();
          }
        }
        await page.locator(`[data-reading-step="${stepId}"]:visible`).waitFor();
        assert.equal(await step.locator('.loop-step-heading').innerText(), node.title);
        assert.ok((await step.locator('.loop-step-explanation').innerText()).trim());
        check.steps.push(stepId);
        if (!decisive.includes(stepId)) continue;
        await step.locator('.loop-source-trigger').click();
        const panel = page.locator('.loop-source-panel:visible');
        await panel.locator('.source-line').first().waitFor();
        assert.equal(await panel.locator('.canvas-hint code').innerText(), commit);
        assert.equal(await panel.locator('.loop-source-header strong').innerText(), node.path);
        const shown = await panel.locator('.source-line').evaluateAll(rows => rows.map(row =>
          [Number(row.children[0].textContent), row.children[1].textContent]));
        const fixed = spawnSync('git', ['-C', project, 'show', `${commit}:${node.path}`], { encoding: 'utf8', windowsHide: true });
        assert.equal(fixed.status, 0, 'The selected source can be read from the fixed Git object');
        const lines = fixed.stdout.split(/\r\n|\n|\r/u).slice(node.lines.start - 1, node.lines.end);
        assert.equal(shown.length, lines.length);
        assert.ok(shown.every(([number, content], index) => number === node.lines.start + index && content === lines[index]),
          'Each displayed line matches the fixed Git object');
        check.evidence.push({ step: stepId, path: node.path, lines: node.lines });
        await panel.getByRole('button', { name: '关闭源码' }).click();
      }
      assert.equal(check.evidence.length, decisive.length);
      report.checks.push(check);
    } finally {
      await context?.close();
      check.stopStatus = call('stop-reader', []).status;
      assert.equal(check.stopStatus, 'stopped');
    }
  }
  assert.equal(report.pageErrorCount, 0);
  assert.equal(report.layoutWriteCount, 0);
  await writeFile(path.join(run, `trial-${trial}-desktop.json`), JSON.stringify(report, null, 2) + '\n');
  console.log(JSON.stringify(report));
} finally {
  await browser.close();
}
