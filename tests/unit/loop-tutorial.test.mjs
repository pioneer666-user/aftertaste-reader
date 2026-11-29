import assert from 'node:assert/strict';
import { test } from 'node:test';
import { readFileSync } from 'node:fs';
import { resolveTutorial } from '../../dist/core/loop-tutorial.js';
import { cards } from '../fixtures/loop-cards.mjs';
import { input } from '../fixtures/loop-source-ranges.mjs';

const json = relative => JSON.parse(readFileSync(new URL(relative, import.meta.url)));
const draft = json('../fixtures/stock-tutorial.json');
const legends = json('../../specs/008-loop-authoring/examples/stock-tutorial/switches.json');
const graph = { ...input, legends };
const resolve = (value, g = graph, cards) => resolveTutorial(value, g, 'tutorial.json', cards);
const edge = (from, to) => ({ from, to });

test('每一步从前缀独立推导，回退、重进或清空集合均无未来边', () => {
  const tutorial = resolve(draft);
  assert.equal(tutorial.usesCards, false);
  for (const i of [5, 1, 3, 2, 0, 4, 5]) {
    assert.deepEqual(tutorial.steps[i], resolve({ ...draft, steps: draft.steps.slice(0, i + 1) }).steps.at(-1));
  }
  assert.deepEqual(tutorial.steps[1].background, []);
  assert.deepEqual(tutorial.steps[5].background, [edge('decision','reject')]);
  assert.deepEqual(tutorial.steps[4].open_switches, ['show-reject']);
  const reset = { ...draft.steps[1], id: 'reset', open_switches: [], highlight: [] };
  assert.deepEqual(resolve({ ...draft, steps: [...draft.steps, reset] }).steps.at(-1).background, [edge('start','decision')]);
});

test('共享开关与单控边都要求真实可见；单步和历史显隐', () => {
  const common = { ...legends[0], id: 'also-reject' };
  const gate = { ...legends[1], id: 'entry-edge', nodes: [], edges: [edge('start','decision')] };
  const g = { ...graph, legends: [...legends, common, gate] };
  const one = step => resolve({ ...draft, steps: [step] }, g);
  assert.equal(one({ ...draft.steps[3], open_switches: ['also-reject'] }).steps.length, 1);
  assert.throws(() => one(draft.steps[1]), error => error.context.field.includes('highlight') && error.context.reason.includes('start'));
  assert.throws(() => one({ ...draft.steps[3], open_switches: [] }), error => error.context.reason.includes('reject'));
  assert.throws(() => one({ ...draft.steps[0], preview: 'absent' }), error => error.context.field.endsWith('preview'));
});

test('整篇用卡、答卷四步接力、同节点全发和显式空手覆盖入口', () => {
  const answer = json('../../specs/008-loop-authoring/examples/answer-tutorial/tutorial.json');
  const reading_order = ['receive', 'normalize', 'publish', 'audit'];
  const graph = { reading_order, nodes: reading_order.map(id => ({ id })), legends: [],
    edges: answer.steps.flatMap(step => step.highlight ?? []) };
  assert.equal(resolve({ ...answer, steps: [{ id: 'free', title: '自由读', focus: { node: 'receive' } }] }, graph, cards).usesCards, false);
  const normal = resolve(answer, graph, cards);
  assert.equal(normal.usesCards, true);
  assert.deepEqual(normal.steps.map(s => s.hand), [
    ['guide'], ['guide','raw'], ['guide','record','removed'], ['guide','record','removed','receipt'],
  ]);
  const extra = { id: 'second', node: 'receive', input: null, outputs: ['receipt', 'raw'] };
  answer.steps[0].hand = [];
  const expanded = resolve(answer, graph, { ...cards, trades: [...cards.trades, extra] });
  assert.deepEqual(expanded.steps.slice(0, 2).map(s => s.hand), [[], ['raw','receipt']]);
});
