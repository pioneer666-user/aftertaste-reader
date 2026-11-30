import { isLegendId, isLibrary, legendKey } from './dependency-graph.js';
import { isNodeId, LoopError, type SavedLoop } from './loops.js';
import type { LoopCards } from './loop-cards.js';
import { relationKey, switchVisibility } from './switch-visibility.js';

type Edge = { from: string; to: string };
type Focus = { node: string } | { legend: string };

export const isCardStep = (step: unknown) => !!step && typeof step === 'object' &&
  (Object.hasOwn(step, 'hand') || Object.hasOwn(step, 'trade'));

export function tutorialUsesCards(value: unknown): boolean {
  return !!value && typeof value === 'object' && 'steps' in value &&
    Array.isArray(value.steps) && value.steps.some(isCardStep);
}
const reference = (value: unknown) => typeof value === 'string' ? value : '（需要字符串 ID）';

export const loopTutorialPath = (id: string) => `docs/aftertaste/loops/${id}/current/tutorial.json`;

export interface TutorialStep {
  id: string;
  title: string;
  text?: string;
  focus: Focus;
  open_switches: string[];
  highlight: Edge[];
  background: Edge[];
  preview: string | null;
  hand: string[] | null;
  trade: { id: string; mode: 'guide' | 'compare' } | null;
}

export function resolveTutorial(value: unknown, loop: Pick<SavedLoop, 'reading_order' | 'legends' | 'nodes' | 'edges'>,
  path: string, cards?: LoopCards) {
  let stepId: string | undefined;
  function fail(field: string, reason: string): never {
    throw new LoopError('LOOP_TUTORIAL_INVALID', '闭环教程无法播放。', '修正教程后重新读取本图。', { path, field, reason, ...(stepId && { stepId }) });
  }
  function object(value: unknown, field: string, required: string[], optional: string[] = []) {
    if (!value || typeof value !== 'object' || Array.isArray(value)) return fail(field, '需要对象');
    for (const k of required) if (!Object.hasOwn(value, k)) fail(field + '.' + k, '缺少必填字段');
    for (const k of Object.keys(value)) if (!required.includes(k) && !optional.includes(k)) fail(field + '.' + k, '未知字段');
    return value as Record<string, unknown>;
  }
  function array(value: unknown, field: string): unknown[] {
    return Array.isArray(value) ? value : fail(field, '需要数组');
  }
  function text(value: unknown, field: string, singleLine = false) {
    if (typeof value !== 'string' || !value.isWellFormed() || !value.trim()) return fail(field, '需要有效的非空 Unicode 文本');
    if (singleLine && /[\r\n\u2028\u2029]/u.test(value)) fail(field, '标题须为单行');
    return value;
  }
  function unique(seen: Set<string>, id: string, field: string) {
    if (seen.has(id)) fail(field, '重复：' + id);
    seen.add(id);
    return id;
  }
  function refs(value: unknown, field: string, known: Set<string>) {
    const seen = new Set<string>();
    return array(value, field).map((id, i) => {
      const at = field + '[' + i + ']';
      if (typeof id !== 'string' || !known.has(id)) return fail(at, '未知 ID：' + reference(id));
      return unique(seen, id, at);
    });
  }

  const data = object(value, '$', ['format', 'title', 'steps']);
  if (data.format !== 'aftertaste-loop-tutorial/v1') fail('$.format', '未知教程格式');
  const title = text(data.title, '$.title', true);
  const rawSteps = array(data.steps, '$.steps');
  if (!rawSteps.length) fail('$.steps', '至少需要一步');
  const nodes = new Set(loop.reading_order);
  const edges = new Set(loop.edges.map(e => relationKey(e.from, e.to)));
  const switches = loop.legends.filter(l => !isLibrary(l));
  const switchIds = new Set(switches.map(l => l.id));
  const usedLibraries = new Set(loop.nodes.flatMap(n => n.library_uses?.map(use => use.id) ?? []));
  const legends = new Set(loop.legends.filter(l => !isLibrary(l) || usedLibraries.has(l.id)).map(l => l.id));
  const cardIds = new Set(cards?.cards.map(card => card.id));
  const seenSteps = new Set<string>(), visited = new Map<string, Edge>();
  let open: string[] = [];
  let nextHand: string[] | null = cards?.initial_cards ?? null;
  let usesCards = false;
  const steps = rawSteps.map((raw, i): TutorialStep => {
    const at = `$.steps[${i}]`;
    stepId = undefined;
    const step = object(raw, at, ['id', 'title', 'focus'], ['text', 'open_switches', 'hand', 'highlight', 'preview', 'trade']);
    if (!isNodeId(step.id)) return fail(at + '.id', '无效的步骤 ID：' + reference(step.id));
    stepId = step.id;
    const id = unique(seenSteps, step.id, at + '.id');
    const title = text(step.title, at + '.title', true);
    if ('open_switches' in step) open = refs(step.open_switches, at + '.open_switches', switchIds);
    const visible = switchVisibility(switches, open.map(legendKey));
    function node(id: unknown, field: string) {
      if (!isNodeId(id) || !nodes.has(id)) return fail(field, '未知节点：' + reference(id));
      if (!visible.node(id)) fail(field, '节点已收起：' + id);
      return id;
    }
    const target = object(step.focus, at + '.focus', [], ['node', 'legend']);
    if (Object.keys(target).length !== 1) fail(at + '.focus', '请选择一个节点或图例');
    const focus: Focus = 'node' in target ? { node: node(target.node, at + '.focus.node') } :
      { legend: isLegendId(target.legend) && legends.has(target.legend) ? target.legend : fail(at + '.focus.legend', '图上没有此图例：' + reference(target.legend)) };
    const preview = 'preview' in step ? node(step.preview, at + '.preview') : null;
    const current = new Set<string>();
    const highlight = array('highlight' in step ? step.highlight : [], at + '.highlight').map((item, j) => {
      const field = at + '.highlight[' + j + ']';
      const e = object(item, field, ['from', 'to']);
      const from = node(e.from, field + '.from'), to = node(e.to, field + '.to');
      const key = relationKey(from, to);
      if (!edges.has(key)) fail(field, '没有这条有向边：' + from + ' → ' + to);
      if (!visible.edge(from, to)) fail(field, '边已收起：' + from + ' → ' + to);
      unique(current, key, field);
      return { from, to };
    });
    const background = [...visited].filter(([key, e]) => !current.has(key) && visible.edge(e.from, e.to)).map(([, e]) => e);
    for (const e of highlight) visited.set(relationKey(e.from, e.to), e);

    if (isCardStep(step)) {
      usesCards = true;
      if (!cards) fail(at + ('hand' in step ? '.hand' : '.trade'), '需要本图有效的 cards.json');
    }
    const hand: string[] | null = 'hand' in step ? refs(step.hand, at + '.hand', cardIds) : nextHand;
    nextHand = hand;
    let trade: TutorialStep['trade'] = null;
    if ('trade' in step) {
      const cue = object(step.trade, at + '.trade', ['id'], ['mode']);
      const rule = cards?.trades.find(t => t.id === cue.id);
      if (!rule) return fail(at + '.trade.id', '未知交易：' + reference(cue.id));
      node(rule.node, at + '.trade.id');
      if (rule.input && !hand?.includes(rule.input.card)) fail(at + '.trade.id', '入口缺少输入卡：' + rule.input.card);
      const mode = 'mode' in cue ? cue.mode : 'guide';
      if (mode !== 'guide' && mode !== 'compare') return fail(at + '.trade.mode', '未知交易模式');
      if (mode === 'compare' && !rule.input) fail(at + '.trade.mode', '纯发卡交易只支持 guide');
      if (mode === 'compare' && preview) fail(at + '.preview', '对照交易时不能预览节点');
      trade = { id: rule.id, mode };
      const held = new Set(hand);
      if (rule.input?.use === 'consume') held.delete(rule.input.card);
      const outputs = rule.input ? rule.outputs : cards!.trades.filter(t => t.node === rule.node && !t.input).flatMap(t => t.outputs);
      for (const card of outputs) held.add(card);
      nextHand = [...held];
    }
    return { id, title, ...('text' in step && { text: text(step.text, at + '.text') }), focus, open_switches: open,
      highlight, background, preview, hand, trade };
  });
  return { title, steps, usesCards };
}
