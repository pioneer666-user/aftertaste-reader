import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { mkdir, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { applyGraphUpdate, cli } from './dependency-canvas.mjs';
import { fixedArgs } from './loop-authoring.mjs';

const source = {
  'answer.mjs': [
    "import { normalize } from './normalize.mjs';",
    'export const answer = { q_score: "95", debug: "trace-7" };',
    'export const { record, removed } = normalize(answer);',
    'export const receipt = { accepted: record.q_score >= 60 };',
    'export const audit = [removed];',
  ],
  'normalize.mjs': [
    'export function normalize({ q_score, debug }) {',
    '  const record = { q_score: Number(q_score) };',
    '  return { record, removed: { debug } };',
    '}',
  ],
};
const nodes = [
  ['receive', 'answer.mjs', '收到答卷', '答卷带来字符串分数和一次调用的调试标记。打开闭环卡片，点节点左侧的出卡钮取出原始答卷。'],
  ['normalize', 'normalize.mjs', '规范化字段', '把分数转为数字。调试标记从答卷中分离，随另一份结果返回。'],
  ['publish', 'answer.mjs', '核验成绩', '从规范化后的记录读取分数，与及格线 60 比较，保留记录并生成回执。'],
  ['audit', 'answer.mjs', '收存调试记录', '将分离出的字段交给审计数组，成绩记录本身不再携带 debug。'],
].map(([id, file, title, explanation]) => ({ id, path: file, block_id: file === 'answer.mjs' ? 'answer01' : 'normal01', title, explanation }));
const loop = {
  format: 'aftertaste-loop-input/v1', title: '一份答卷的两种去向', goal: '追踪分数的类型和调试字段的去向。',
  explanation: '从一份带调试信息的答卷开始。规范化函数返回两份结果，成绩用于核验，调试信息单独收存。',
  entry: 'receive', nodes, reading_order: nodes.map(n => n.id),
  edges: [
    { from: 'receive', to: 'normalize', reason: '将原始答卷传入 normalize。' },
    { from: 'normalize', to: 'publish', reason: 'record 用于判断分数是否及格。' },
    { from: 'normalize', to: 'audit', reason: 'removed 单独进入审计数组。' },
  ],
};
const json = value => '```json\n' + JSON.stringify(value, null, 2) + '\n```';
export const cards = {
  format: 'aftertaste-loop-cards/v1',
  cards: [
    { id: 'guide', name: '及格线', color: 'yellow', category: '规则', body: '核验时使用的及格线是 **60 分**。', preview: '60 分' },
    { id: 'raw', name: '原始答卷', color: 'theme', category: '输入', preview: 'q_score: "95"', body: json({ q_score: '95', debug: 'trace-7' }) },
    { id: 'record', name: '成绩记录', color: 'green', category: '成绩', preview: 'q_score: 95', body: json({ q_score: 95 }) },
    { id: 'removed', name: '剔除字段', color: 'red', category: '审计', preview: 'debug: "trace-7"', body: json({ debug: 'trace-7' }) +
      '\n\n用断言验证两张结果卡：\n\n```javascript\nconsole.assert(record.q_score === 95);\nconsole.assert(!("debug" in record));\nconsole.assert(removed.debug === "trace-7");\n```\n\n在调用处，只有 removed 进入 audit 数组。' },
    { id: 'receipt', name: '核验回执', color: 'yellow', category: '核验', preview: 'accepted: true', body: json({ accepted: true }) },
  ],
  initial_cards: ['guide'],
  trades: [
    { id: 'issue', node: 'receive', input: null, outputs: ['raw'] },
    { id: 'split', node: 'normalize', input: { card: 'raw', use: 'consume' }, outputs: ['record', 'removed'] },
    { id: 'verify', node: 'publish', input: { card: 'record', use: 'show' }, outputs: ['receipt'] },
    { id: 'archive', node: 'audit', input: { card: 'removed', use: 'consume' }, outputs: [], destination: 'debug 已进入 audit 数组，供审计查阅。' },
  ],
};

export async function buildCardsProject(run) {
  const projectRoot = path.resolve(run, 'project');
  await mkdir(run, { recursive: true });
  await mkdir(projectRoot);
  const options = { encoding: 'utf8', windowsHide: true };
  const git = (...args) => execFileSync('git', ['-C', projectRoot, '-c', 'core.autocrlf=false', ...args], {
    ...options, env: { ...process.env, GIT_AUTHOR_DATE: '2026-11-26T00:00:00Z', GIT_COMMITTER_DATE: '2026-11-26T00:00:00Z' },
  });
  git('init', '--initial-branch=main', '--object-format=sha1');
  for (const [name, lines] of Object.entries(source)) await writeFile(path.join(projectRoot, name), lines.join('\n') + '\n');
  await writeFile(path.join(projectRoot, '.gitignore'), '/docs/aftertaste/\n');
  git('add', '.gitignore', ...Object.keys(source));
  git('-c', 'user.name=Synthetic Fixture', '-c', 'user.email=fixture@example.invalid', '-c', 'commit.gpgsign=false', 'commit', '-m', 'Synthetic answer normalization');
  const commit = git('rev-parse', 'HEAD').trim();
  const current = path.join(projectRoot, 'docs/aftertaste/current');
  const invoke = (args, input) => JSON.parse(execFileSync(process.execPath, [cli, ...args], { ...options, input }));
  const fixed = fixedArgs({ projectRoot, commit });
  assert.equal(invoke(['pin', '--project', projectRoot]).source.commit, commit);
  const ids = ['answer', 'practice', 'plain'];
  const plan = Object.keys(source).map(file => ({ path: 'docs/aftertaste/current/' + file + '.md', staging: 'file' }));
  for (const id of ids) {
    const prefix = 'docs/aftertaste/loops/' + id + '/current/';
    plan.push({ path: prefix + 'loop.json', staging: 'loop' });
    if (id !== 'plain') plan.push({ path: prefix + 'cards.json', staging: 'file' });
  }
  const visibility = invoke(['project-privacy', '--project', projectRoot, '--action', 'check'], JSON.stringify(plan));
  assert.ok(visibility.result.files.length >= plan.length && visibility.result.files.every(file => file.status === 'ignored'));
  await mkdir(current, { recursive: true });
  for (const [name, lines] of Object.entries(source)) {
    assert.equal(invoke(['read', ...fixed, '--path', name]).file.content, lines.join('\n') + '\n');
    const node = nodes.find(node => node.path === name);
    await writeFile(path.join(current, name + '.md'), '<!-- aftertaste:document commit=' + commit + ' -->\n\n<!-- aftertaste:block id=' + node.block_id +
      ' lines=1-' + lines.length + ' -->\n' + nodes.filter(n => n.path === name).map(n => n.explanation).join('\n\n') + '\n<!-- aftertaste:end -->\n');
  }
  await applyGraphUpdate({ projectRoot, commit }, {
    register: Object.keys(source),
    reviews: [
      { path: 'answer.mjs', analysis: 'reviewed', dependencies: [{ path: 'normalize.mjs', reason: '调用 normalize，分离成绩记录和调试字段。' }] },
      { path: 'normalize.mjs', analysis: 'reviewed', dependencies: [] },
    ],
  });
  const command = (...args) => JSON.parse(execFileSync(process.execPath, [cli, ...args], options)).result;
  const input = path.resolve(run, 'loop.json'), draft = path.resolve(run, 'input-cards.json');
  for (const id of ids) {
    await writeFile(input, JSON.stringify({ ...loop, title: id === 'answer' ? loop.title : id === 'practice' ? '答卷练习' : '答卷源码导读' }));
    command('create-loop', ...fixedArgs({ projectRoot, commit }), '--id', id, '--input', input);
    const args = ['--project', projectRoot, '--id', id];
    const reading = command('read-loop', ...args);
    assert.ok(reading.mechanicallyValid);
    for (const step of reading.sources) assert.deepEqual(step.lines, source[nodes.find(n => n.id === step.node_id).path]);
    assert.equal(command('read-loop-cards', ...args).cards, null);
    if (id === 'plain') continue;
    const firstDraft = structuredClone(cards);
    firstDraft.cards.find(card => card.id === 'raw').preview = '原始分数来自表单文本';
    firstDraft.cards[0].body = '及格线为 60 分。';
    firstDraft.initial_cards = [];
    for (const revision of [firstDraft, cards]) {
      await writeFile(draft, JSON.stringify(revision, null, 2));
      command('write-loop-cards', ...args, '--input', draft);
      const published = command('read-loop-cards', ...args).cards;
      assert.deepEqual(published, revision);
      for (const card of published.cards) {
        for (const lines of Object.values(source)) assert.ok(!card.body.includes(lines.join('\n')), card.id);
      }
    }
  }
  return { projectRoot, commit, draft };
}
if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) console.log(await buildCardsProject(process.argv[2]));
