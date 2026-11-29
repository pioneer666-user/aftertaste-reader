import { readFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import Ajv2020 from 'ajv/dist/2020.js';
import { isLibrary, legendKey } from '../dist/core/dependency-graph.js';
import { parseLoopCards } from '../dist/core/loop-cards.js';
import { parseLoopInput, parseSavedLoop } from '../dist/core/loops.js';
import { relationKey, switchVisibility } from '../dist/core/switch-visibility.js';
import { input as stockLoop } from '../tests/fixtures/loop-source-ranges.mjs';

const feature = fileURLToPath(new URL('../specs/008-loop-authoring/', import.meta.url));
const sample = path.join(feature, 'examples/stock-tutorial');

function readJson(file) {
  try {
    return JSON.parse(readFileSync(file, 'utf8').replace(/^\uFEFF/u, ''));
  } catch (error) {
    throw new Error(`${file}: ${error.message}`);
  }
}

function checkFile(file, check) {
  try {
    return check();
  } catch (error) {
    const { field, reason } = error.context ?? {};
    throw new Error(`${file}: ${field ? field + ' ' : ''}${reason ?? error.message}`);
  }
}

function resolveSteps(tutorial, loop, cards) {
  const nodes = new Set(loop.reading_order);
  const edges = new Set(loop.edges.map(({ from, to }) => relationKey(from, to)));
  const switches = loop.legends.filter(legend => !isLibrary(legend));
  const switchIds = new Set(switches.map(legend => legend.id));
  const usedLibraries = new Set(loop.nodes.flatMap(node => (node.library_uses ?? []).map(use => use.id)));
  const renderedLegends = new Set(loop.legends.filter(legend => !isLibrary(legend) || usedLibraries.has(legend.id))
    .map(legend => legend.id));
  const cardIds = new Set(cards?.cards.map(card => card.id));
  const trades = new Map(cards?.trades.map(trade => [trade.id, trade]));
  const seenSteps = new Set();
  const visited = new Map();
  let open = [];
  let nextHand = cards?.initial_cards ?? null;

  return tutorial.steps.map((step, index) => {
    const at = `$.steps[${index}]`;
    function fail(field, reason) {
      throw new Error(`${at}.${field} ${reason}`);
    }
    if (seenSteps.has(step.id)) fail('id', `教程步骤 ID 重复：${step.id}`);
    seenSteps.add(step.id);

    open = step.open_switches ?? open;
    open.forEach((id, i) => {
      if (!switchIds.has(id)) fail(`open_switches[${i}]`, `本图没有这个开关：${id}`);
    });
    const visible = switchVisibility(switches, open.map(legendKey));
    function visibleNode(field, id) {
      if (!nodes.has(id)) fail(field, `本图没有这个教学节点：${id}`);
      if (!visible.node(id)) fail(field, `节点在当前步已收起：${id}`);
    }
    if ('node' in step.focus) visibleNode('focus.node', step.focus.node);
    else if (!renderedLegends.has(step.focus.legend)) fail('focus.legend', `图上没有此图例：${step.focus.legend}`);
    if (step.preview !== undefined) visibleNode('preview', step.preview);

    const highlight = step.highlight ?? [];
    const current = new Set();
    highlight.forEach(({ from, to }, i) => {
      const key = relationKey(from, to);
      if (!edges.has(key)) fail(`highlight[${i}]`, `本图没有这条有向教学边：${from} → ${to}`);
      if (!visible.edge(from, to)) fail(`highlight[${i}]`, `这条教学边或其端点已收起：${from} → ${to}`);
      current.add(key);
    });
    const background = [...visited].filter(([key, edge]) => !current.has(key) && visible.edge(edge.from, edge.to))
      .map(([, edge]) => edge);
    for (const edge of highlight) visited.set(relationKey(edge.from, edge.to), edge);

    const hand = step.hand ?? nextHand;
    nextHand = hand;
    step.hand?.forEach((id, i) => {
      if (!cardIds.has(id)) fail(`hand[${i}]`, `卡包里没有这张卡：${id}`);
    });
    let cue = null;
    if (step.trade) {
      const rule = trades.get(step.trade.id);
      if (!rule) fail('trade.id', `卡包里没有这笔交易：${step.trade.id}`);
      visibleNode('trade.id', rule.node);
      if (rule.input && !hand.includes(rule.input.card)) fail('trade.id', `入口手牌缺少交易输入卡：${rule.input.card}`);
      const mode = step.trade.mode ?? 'guide';
      if (mode === 'compare' && !rule.input) fail('trade.mode', '纯发卡交易只支持 guide');
      cue = { id: rule.id, mode };
      const held = new Set(hand);
      if (rule.input?.use === 'consume') held.delete(rule.input.card);
      const outputs = rule.input ? rule.outputs : cards.trades
        .filter(trade => trade.node === rule.node && trade.input === null)
        .flatMap(trade => trade.outputs);
      for (const id of outputs) held.add(id);
      nextHand = [...held];
    }
    return { id: step.id, focus: step.focus, open_switches: open, hand, highlight, background,
      preview: step.preview ?? null, trade: cue };
  });
}

function run(args) {
  if (![0, 2, 3].includes(args.length)) {
    throw new Error('用法：node scripts/check-tutorial-design.mjs [<tutorial.json> <loop.json> [cards.json]]');
  }
  const [tutorialPath = path.join(sample, 'tutorial.json'), loopPath, cardsPath] = args;
  const tutorial = readJson(tutorialPath);
  const schema = readJson(path.join(feature, 'contracts/tutorial.schema.json'));
  const validate = new Ajv2020({ allErrors: true }).compile(schema);
  if (!validate(tutorial)) {
    const problems = validate.errors.map(error => {
      const child = error.params.missingProperty ?? error.params.additionalProperty;
      return `${tutorialPath}: $${error.instancePath}${child ? '/' + child : ''} ${error.message}`;
    });
    throw new Error(problems.join('\n'));
  }
  function checkText(text, field) {
    if (!text.isWellFormed()) throw new Error(`${tutorialPath}: ${field} 含无效 Unicode 字符`);
  }
  checkText(tutorial.title, '$.title');
  tutorial.steps.forEach((step, i) => {
    checkText(step.title, `$.steps[${i}].title`);
    if (step.text !== undefined) checkText(step.text, `$.steps[${i}].text`);
  });

  let loop;
  if (loopPath) {
    const value = readJson(loopPath);
    loop = checkFile(loopPath, () => parseSavedLoop(JSON.stringify(value), value?.id));
  } else {
    const switchesPath = path.join(sample, 'switches.json');
    const legends = readJson(switchesPath);
    loop = checkFile(switchesPath, () => parseLoopInput({ ...stockLoop, legends }));
  }
  const firstCardStep = tutorial.steps.findIndex(step => 'hand' in step || 'trade' in step);
  let cards;
  if (firstCardStep >= 0) {
    const file = loopPath ? cardsPath : path.join(sample, 'cards.json');
    if (!file) {
      const key = 'hand' in tutorial.steps[firstCardStep] ? 'hand' : 'trade';
      throw new Error(`${tutorialPath}: $.steps[${firstCardStep}].${key} 此教程使用卡片，请提供 cards.json`);
    }
    const deck = readJson(file);
    cards = checkFile(file, () => parseLoopCards(deck, loop.reading_order, file, true));
  }
  const steps = checkFile(tutorialPath, () => resolveSteps(tutorial, loop, cards));
  process.stdout.write(JSON.stringify({ ok: true, steps }, null, 2) + '\n');
}

try {
  run(process.argv.slice(2));
} catch (error) {
  console.error(error.message);
  process.exitCode = 1;
}
