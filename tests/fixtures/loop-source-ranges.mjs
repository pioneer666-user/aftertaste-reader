import { execFileSync } from 'node:child_process';
import { mkdir, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { cli } from './dependency-canvas.mjs';

export const loopId = 'stock-checkout';
export const checkout = 'checkout.mjs';
export const stock = 'stock.mjs';
export const stockLines = [
  'export function canReserve(available, requested) {',
  '  return Number.isInteger(requested) && requested > 0 && requested <= available;',
  '}',
];
export const checkoutLines = [
  "import { canReserve } from './stock.mjs';",
  '',
  'export function checkout(cart, requested) {',
  '  if (!canReserve(cart.available, requested)) return { status: "rejected" };',
  '  cart.available -= requested;',
  '  return { status: "reserved", remaining: cart.available };',
  '}',
];

export const input = {
  format: 'aftertaste-loop-input/v1',
  title: '库存不足时，下单会扣库存吗？',
  goal: '从下单入口追到库存判断，看被拒绝和预留成功各自怎样改变库存。',
  explanation: '下单先问库存规则能不能预留。当请求超过现有库存时，规则返回 false，下单立即返回拒绝，扣库存的语句没有执行。规则通过时，下单才扣库存并返回剩余量。\n\n**推演**：两次独立下单都从库存 2 开始。要 3 件会被拒绝，库存仍是 2。要 2 件会预留成功，剩余 0。',
  entry: 'start',
  nodes: [
    { id: 'start', path: checkout, lines: { start: 3, end: 4 }, title: '下单先询问能否预留',
      explanation: '入口拿到购物车和请求数量。它把库存与需求一起交给库存规则，这时购物车还没有被修改。' },
    { id: 'decision', path: stock, lines: { start: 2, end: 2 }, title: '库存规则核对请求数量',
      explanation: '需求必须是正整数，且小于或等于库存。库存 2、需求 3 时，最后一项比较返回 false。',
      hint: '看看等于库存时比较是否通过，再沿对应的箭头回到下单函数。' },
    { id: 'reject', path: checkout, lines: { start: 4, end: 4 }, title: '拒绝并保留原库存',
      explanation: '规则返回 false，取反后进入这句的提前返回。下一行扣库存没有机会执行，调用者收到 rejected。' },
    { id: 'reserve', path: checkout, lines: { start: 5, end: 7 }, title: '扣库存并返回剩余量',
      explanation: '规则返回 true，下单越过拒绝语句。它先从同一个购物车对象扣掉需求，再用扣减后的值填入 remaining。' },
  ],
  edges: [
    { from: 'start', to: 'decision', reason: '当前库存和请求数量一并传给 canReserve。' },
    { from: 'decision', to: 'reject', reason: '需求超过库存时，规则为 false，下单入口提前返回。' },
    { from: 'decision', to: 'reserve', reason: '正整数需求在库存范围内时，规则为 true，下单继续到扣减。' },
  ],
  reading_order: ['start', 'decision', 'reject', 'reserve'],
};

export const readerTarget = `#aftertaste-loop/${loopId}/start`;
export const git = (project, ...args) => execFileSync('git', ['-C', project, '-c', 'core.autocrlf=false',
  '-c', 'user.name=Synthetic Fixture', '-c', 'user.email=fixture@example.invalid', '-c', 'commit.gpgsign=false', ...args],
{ encoding: 'utf8', windowsHide: true });
export const command = (...args) => execFileSync(process.execPath, [cli, ...args], { encoding: 'utf8', windowsHide: true });

export async function createSourceProject(projectRoot) {
  await mkdir(projectRoot);
  await writeFile(path.join(projectRoot, checkout), checkoutLines.join('\n'));
  await writeFile(path.join(projectRoot, stock), stockLines.join('\r\n') + '\r\n');
  git(projectRoot, 'init', '--initial-branch=main', '--object-format=sha1');
  git(projectRoot, 'add', '--', checkout, stock);
  git(projectRoot, 'commit', '-m', 'add checkout and stock rule');
  const { source } = JSON.parse(command('pin', '--project', projectRoot));
  return source;
}

export const fixedArgs = source => ['--project', source.projectRoot, '--repository', source.repositoryRoot,
  '--prefix', source.projectPrefix, '--commit', source.commit];

export const documentPath = source => path.join(source.projectRoot, 'docs/aftertaste/current', stock + '.md');
export const ruleBlock = 'stock001';
export const pureBlock = 'stock002';
export const ruleBody = '规则只返回能否预留。下单函数负责实际扣减。';
export const pureBody = '库存不足的判定发生在规则里。调用方收到结果后负责结束这次下单。';
export async function addStockExplanation(source) {
  const document = documentPath(source);
  await mkdir(path.dirname(document), { recursive: true });
  await writeFile(document, [
    `<!-- aftertaste:document commit=${source.commit} -->`, '',
    `<!-- aftertaste:block id=${ruleBlock} lines=1-3 -->`, ruleBody, '<!-- aftertaste:end -->', '',
    `<!-- aftertaste:block id=${pureBlock} -->`, pureBody, '<!-- aftertaste:end -->', '',
  ].join('\n'));
}

export function mixedInput() {
  const draft = structuredClone(input);
  delete draft.nodes[1].lines;
  draft.nodes[1].block_id = ruleBlock;
  draft.nodes.push({ id: 'choice', path: stock, block_id: pureBlock, title: '规则如何交还决定权',
    explanation: '库存规则把布尔结果交回下单，拒绝和扣减都由调用方完成。' });
  draft.edges.push({ from: 'decision', to: 'choice', reason: '读完规则后回看判断与扣减分别在哪里发生。' });
  draft.reading_order.push('choice');
  return draft;
}

export async function writeLoop(source, directory, draft = input, id = loopId) {
  const file = path.join(directory, id + '-input.json');
  await writeFile(file, JSON.stringify(draft, null, 2) + '\n');
  return JSON.parse(command('create-loop', ...fixedArgs(source), '--id', id, '--input', file)).result;
}

export async function advanceSource(source) {
  await writeFile(path.join(source.projectRoot, stock), 'export const HEAD_ONLY = true;\n');
  git(source.projectRoot, 'add', '--', stock);
  git(source.projectRoot, 'commit', '-m', 'advance stock fixture');
  await writeFile(path.join(source.projectRoot, stock), 'export const WORKTREE_ONLY = true;\n');
  return git(source.projectRoot, 'rev-parse', 'HEAD').trim();
}
