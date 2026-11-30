import { isLibrary, isSwitchDefinition } from '../core/dependency-graph.js';
import path from 'node:path';
import { DocumentError, explanationSize, physicalLineCount } from '../core/document-blocks.js';
import { isLoopId, loopFormat, LoopError, parseLoopInput, parseSavedLoop } from '../core/loops.js';
import type { SavedLoop, SavedNode } from '../core/loops.js';
import type { GraphService } from './dependency-graph.js';
import type { DocumentService, ReadingDocument } from './document-blocks.js';
import { checkedFixedSource, FixedSourceService, SourceError, validateProjectRoot } from './fixed-source.js';
import type { ErrorContext, FixedSource } from './fixed-source.js';
import { loopCardsPath, parseLoopCards } from '../core/loop-cards.js';
import type { LoopCards } from '../core/loop-cards.js';
import { loopTutorialPath, resolveTutorial, tutorialUsesCards } from '../core/loop-tutorial.js';

export interface LoopStore {
  create(projectRoot: string, id: string, raw: string): Promise<void>;
  read(projectRoot: string, id: string): Promise<{ raw: string; projectRoot: string }>;
  readCards(projectRoot: string, id: string): Promise<string | undefined>;
  writeCards(projectRoot: string, id: string, raw: string): Promise<void>;
  readTutorial(projectRoot: string, id: string): Promise<unknown>;
  writeTutorial(projectRoot: string, id: string, raw: string): Promise<void>;
}

type SourceIssue = Pick<SourceError, 'code' | 'message' | 'nextStep' | 'context'>;
type NodeSource =
  | { node_id: string; status: 'not-applicable' }
  | { node_id: string; status: 'available'; lines: string[] }
  | { node_id: string; status: 'unavailable'; error: SourceIssue };

export interface ReadingLoop {
  loop: SavedLoop;
  sources: NodeSource[];
  sourceCheck: 'completed' | 'unavailable';
  mechanicallyValid: boolean;
  teachingQuality: 'unchecked';
  cards?: LoopCards;
}

export function checkLoopId(id: string): void {
  if (!isLoopId(id)) throw new SourceError('INVALID_ARGUMENT', '闭环 ID 无效。', '使用支持的小写名称，避开设备名。', { loopId: id });
}

const documentPath = (filePath: string) => `docs/aftertaste/current/${filePath}.md`;

function blockError(context: ErrorContext, reason: string, details: ErrorContext = {}): LoopError {
  return new LoopError('LOOP_BLOCK_INVALID', '闭环引用的讲解块无法使用。', '核对所指文档的固定版本、块与校验结果。', { ...details, ...context, reason });
}

function rangeError(lineCount: number): SourceError {
  return new SourceError('INVALID_ARGUMENT', '请求的行范围超出固定文件。', '核对该提交中文件的实际行数和步骤的行范围。',
    { reason: 'SOURCE_BOUNDS', lineCount });
}

function stepSourceError(problem: SourceError, fixed: FixedSource, node: SavedNode): SourceError {
  return new SourceError(problem.code, problem.message, problem.nextStep, {
    ...problem.context, ...fixed, path: node.path, nodeId: node.id,
    ...(node.lines && { start: node.lines.start, end: node.lines.end }),
    ...(node.block_id && { documentPath: documentPath(node.path), blockId: node.block_id }),
  });
}

export class LoopService {
  constructor(private readonly sources: FixedSourceService, private readonly documents: DocumentService,
    private readonly graphs: Pick<GraphService, 'queryLegends'>, private readonly store: LoopStore) {}

  async create(source: FixedSource, id: string, value: unknown) {
    checkLoopId(id);
    const fixed = checkedFixedSource(source);
    const { nodes, legends, ...route } = parseLoopInput(value);
    await this.sources.verify(fixed);
    const documents = new Map<string, ReadingDocument>();
    const lineCounts = new Map<string, number>();
    const savedNodes: SavedLoop['nodes'] = [];
    for (const node of nodes) {
      if (node.lines) {
        savedNodes.push(node);
        continue;
      }
      const document = documentPath(node.path);
      const context = { nodeId: node.id, documentPath: document, path: node.path, blockId: node.block_id, commit: fixed.commit };
      let result = documents.get(document);
      if (!result) {
        try { result = await this.documents.read(fixed, document); }
        catch (error) {
          if (error instanceof SourceError || error instanceof DocumentError) {
            throw blockError(context, error.code, { ...error.context, ...(error.context.reason ? { cause: error.context.reason } : {}) });
          }
          throw error;
        }
        if (result.commit && result.commit !== fixed.commit) throw blockError(context, 'VERSION_MISMATCH', { actualCommit: result.commit });
        if (result.sourceError) throw blockError(context, result.sourceError.code, result.sourceError.context);
        if (!result.mechanicallyValid) {
          const diagnostic = result.diagnostics.find(item => item.severity === 'error');
          throw blockError(context, diagnostic?.code ?? 'DOCUMENT_INVALID', { ...diagnostic?.params, ...(diagnostic?.line ? { documentLine: diagnostic.line } : {}) });
        }
        documents.set(document, result);
        if (result.sourceLineCount !== undefined) lineCounts.set(node.path, result.sourceLineCount);
      }
      const block = result.blocks.find(block => block.id === node.block_id);
      if (!block) throw blockError(context, 'BLOCK_NOT_FOUND');
      if (!block.body.trim() || explanationSize(block.body) === 0) throw blockError(context, 'EXPLANATION_EMPTY');
      savedNodes.push({ ...node, block_explanation: block.body, ...(block.lines ? { lines: block.lines } : {}) });
    }
    for (const node of nodes) {
      if (!node.lines) continue;
      try {
        let count = lineCounts.get(node.path);
        if (count === undefined) {
          count = physicalLineCount((await this.sources.read(fixed, node.path)).content);
          lineCounts.set(node.path, count);
        }
        if (node.lines.end > count) throw rangeError(count);
      } catch (error) {
        if (error instanceof SourceError) throw stepSourceError(error, fixed, node);
        throw error;
      }
    }
    const library = legends.some(item => !isSwitchDefinition(item)) ? (await this.graphs.queryLegends(fixed)).legends : [];
    const savedLegends = legends.map(selection => {
      if (isSwitchDefinition(selection)) return selection;
      const legend = library.filter(isLibrary).find(legend => legend.id === selection.id);
      const invalidLegend = (filePath?: string) => new LoopError('LOOP_LEGEND_INVALID', '闭环图例或指定用法不在固定版本文件图中。',
        '查询该版本图例和参与文件的用法后重新选择。', { legendId: selection.id, ...(filePath ? { path: filePath } : {}) });
      if (!legend) throw invalidLegend();
      const uses = selection.paths.map(filePath => {
        const use = legend.uses.find(use => use.path === filePath);
        if (!use) throw invalidLegend(filePath);
        return use;
      });
      return { ...legend, uses };
    });
    const loop: SavedLoop = { format: loopFormat, id, source_commit: fixed.commit, project_prefix: fixed.projectPrefix,
      ...route, nodes: savedNodes, legends: savedLegends };
    await this.store.create(fixed.projectRoot, id, JSON.stringify(loop, null, 2) + '\n');
    return { id, path: `docs/aftertaste/loops/${id}/current/loop.json`, source_commit: fixed.commit,
      mechanicallyValid: true, teachingQuality: 'unchecked' as const };
  }

  async read(projectRoot: string, id: string): Promise<ReadingLoop> {
    validateProjectRoot(projectRoot);
    checkLoopId(id);
    const saved = await this.store.read(projectRoot, id);
    return this.readSources(saved.projectRoot, parseSavedLoop(saved.raw, id));
  }

  async cardData(projectRoot: string, loop: SavedLoop) {
    const raw = await this.store.readCards(projectRoot, loop.id);
    if (raw === undefined) return null;
    const path = loopCardsPath(loop.id);
    let value: unknown;
    try { value = JSON.parse(raw); }
    catch { throw new LoopError('LOOP_CARDS_INVALID', '闭环卡片不是合法 JSON。', '重新制作这组卡片。',
      { path, field: '$', reason: 'JSON' }); }
    return parseLoopCards(value, loop.reading_order, path, true);
  }

  async cards(projectRoot: string, id: string, input?: { value: unknown; path: string }) {
    checkLoopId(id);
    const saved = await this.store.read(projectRoot, id);
    const loop = parseSavedLoop(saved.raw, id);
    if (input) {
      const candidate = parseLoopCards(input.value, loop.reading_order, input.path);
      await this.store.writeCards(saved.projectRoot, id, JSON.stringify(candidate, null, 2) + '\n');
    }
    return { id, path: loopCardsPath(id), source_commit: loop.source_commit, cards: await this.cardData(saved.projectRoot, loop) };
  }

  async tutorial(projectRoot: string, id: string, input?: { value: unknown; path: string }) {
    checkLoopId(id);
    const saved = await this.store.read(projectRoot, id);
    const loop = parseSavedLoop(saved.raw, id);
    const path = loopTutorialPath(id);
    const value = input ? input.value : await this.store.readTutorial(saved.projectRoot, id);
    if (input || value !== undefined) {
      const cards = tutorialUsesCards(value) ? await this.cardData(saved.projectRoot, loop) : null;
      resolveTutorial(value, loop, input?.path ?? path, cards ?? undefined);
      if (input) await this.store.writeTutorial(saved.projectRoot, id, JSON.stringify(value, null, 2) + '\n');
    }
    return { id, path, source_commit: loop.source_commit, tutorial: value ?? null };
  }

  async readSources(projectRoot: string, loop: SavedLoop, verifyStep?: string): Promise<ReadingLoop> {
    const projectPrefix = loop.project_prefix;
    const repositoryRoot = path.resolve(projectRoot, ...projectPrefix.split('/').filter(Boolean).map(() => '..'));
    const fixed = { projectRoot, repositoryRoot, projectPrefix, commit: loop.source_commit };
    const step = verifyStep && loop.nodes.find(node => node.id === verifyStep);
    if (step && !step.lines) await this.sources.read(fixed, step.path);
    const files = new Map<string, string[] | SourceError>();
    const sources: NodeSource[] = [];
    for (const node of loop.nodes) {
      const node_id = node.id;
      if (!node.lines) {
        sources.push({ node_id, status: 'not-applicable' });
        continue;
      }
      let file = files.get(node.path);
      if (!file) {
        try {
          const source = await this.sources.read(fixed, node.path);
          file = source.content.split(/\r\n|\r|\n/u).slice(0, physicalLineCount(source.content));
        } catch (error) {
          if (!(error instanceof SourceError)) throw error;
          file = error;
        }
        files.set(node.path, file);
      }
      const { start, end } = node.lines;
      const problem = file instanceof SourceError ? file : end > file.length ? rangeError(file.length) : undefined;
      if (problem) {
        const error = stepSourceError(problem, fixed, node);
        sources.push({ node_id, status: 'unavailable',
          error: { code: error.code, message: error.message, nextStep: error.nextStep, context: error.context } });
      } else if (Array.isArray(file)) sources.push({ node_id, status: 'available', lines: file.slice(start - 1, end) });
    }
    const mechanicallyValid = sources.every(source => source.status !== 'unavailable');
    return { loop, sources, mechanicallyValid, sourceCheck: mechanicallyValid ? 'completed' : 'unavailable', teachingQuality: 'unchecked' };
  }
}

function oneLine(value: string): string {
  return value.trim().replace(/[\r\n]+/gu, ' ');
}

function inlineCode(value: string): string {
  const fence = '`'.repeat(Math.max(0, ...Array.from(value.matchAll(/`+/gu), match => match[0].length)) + 1);
  return fence.length === 1 ? `${fence}${value}${fence}` : `${fence} ${value} ${fence}`;
}

function edgeNote({ label, color }: import('../core/edge-annotation.js').EdgeAnnotation): string {
  return [label && inlineCode(label), color && ({ red: '红色', green: '绿色', theme: '主题色' })[color]]
    .filter(Boolean).map(part => ' · ' + part).join('');
}

export function loopMarkdown(result: ReadingLoop): string {
  const { loop, sources } = result;
  const nodes = new Map(loop.nodes.map(node => [node.id, node]));
  const title = (id: string) => oneLine(nodes.get(id)!.title);
  const problems = new Map(sources.filter(source => source.status === 'unavailable').map(source => [source.node_id, source.error]));
  const parts = [`# ${oneLine(loop.title)}`, loop.goal, `固定提交 ${inlineCode(loop.source_commit)}`, loop.explanation,
    '## 推荐阅读顺序', `从 **${title(loop.entry)}** 进入。`];
  const blocks = new Map<string, { reference: string; explanation: string }>();
  for (const [index, nodeId] of loop.reading_order.entries()) {
    const node = nodes.get(nodeId)!;
    const ref = [inlineCode(node.path), ...(node.block_id ? [`块 ${inlineCode(node.block_id)}`] : []),
      node.lines ? `第 ${node.lines.start}–${node.lines.end} 行` : '纯讲解'].join(' · ');
    parts.push(`### ${index + 1}. ${title(nodeId)}`, ref, node.explanation);
    for (const use of node.library_uses ?? []) parts.push(`**${oneLine(loop.legends.filter(isLibrary).find(legend => legend.id === use.id)!.name)}**${edgeNote(use)} ${use.reason}`);
    if (node.annotation) parts.push('**节点说明**', node.annotation);
    if (node.hint) parts.push(`**提示** ${node.hint}`);
    const problem = problems.get(nodeId);
    if (problem) parts.push(`**固定源码不可用** ${problem.code} · ${problem.message} ${problem.nextStep}\n\n步骤 ${inlineCode(node.id)} · 仓库 ${inlineCode(String(problem.context.repositoryRoot))}`);
    if (node.block_id) {
      const blockKey = `${node.path}:${node.block_id}`;
      if (!blocks.has(blockKey)) blocks.set(blockKey, { reference: ref, explanation: node.block_explanation });
    }
  }
  if (loop.examples?.length) {
    parts.push('## 示例路线');
    for (const example of loop.examples) {
      parts.push('### ' + oneLine(example.name), example.scenario,
        example.steps.map(id => title(id) + ' ' + inlineCode(id)).join(' → '));
    }
  }
  parts.push('## 关系', loop.edges.map(edge => `- **${title(edge.from)} → ${title(edge.to)}**${edgeNote(edge)}\n\n  ${edge.reason.trim().replace(/\r\n|\r|\n/gu, '\n  ')}`).join('\n\n'));
  if (loop.legends.length) {
    parts.push('## 图例');
    for (const legend of loop.legends) {
      if (!isLibrary(legend)) {
        parts.push(`### ${oneLine(legend.question)}`, [...legend.nodes, ...legend.edges.map(e => e.from + ' → ' + e.to)].map(inlineCode).join('、'));
        continue;
      }
      parts.push(`### ${oneLine(legend.name)}`, legend.description, legend.uses.map(use =>
        `- ${inlineCode(use.path)}${edgeNote(use)} · ${use.reason.trim().replace(/\r\n|\r|\n/gu, '\n  ')}`).join('\n'));
    }
  }
  if (blocks.size) parts.push('## 保存的原块讲解');
  for (const block of blocks.values()) {
    parts.push(block.reference, block.explanation.trimEnd().split(/\r\n|\r|\n/u).map(line => line.trim() ? '> ' + line : '>').join('\n'));
  }
  return parts.join('\n\n') + '\n';
}
