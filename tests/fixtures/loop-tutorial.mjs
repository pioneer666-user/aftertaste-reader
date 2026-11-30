import { mkdir, mkdtemp, readFile, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { repository } from './dependency-canvas.mjs';
import { advanceSource, createSourceProject, input, loopId, writeLoop } from './loop-source-ranges.mjs';

const example = new URL('../../specs/008-loop-authoring/examples/stock-tutorial/', import.meta.url);
export const sample = async name => JSON.parse(await readFile(new URL(name, example), 'utf8'));
export const stockTutorial = JSON.parse(await readFile(new URL('./stock-tutorial.json', import.meta.url), 'utf8'));

export async function createTutorialProject(prefix, withTrades = false) {
  const root = process.env.AFTERTASTE_TUTORIAL_RUNS ?? path.join(repository, withTrades ? '.local/D066' : '.local/D065');
  await mkdir(root, { recursive: true });
  const run = await mkdtemp(path.join(root, prefix + '-'));
  const project = path.join(run, 'project');
  const source = await createSourceProject(project);
  const graph = { ...input, legends: await sample('switches.json'), examples: [
    { name: '请求三件', scenario: '库存两件，请求三件。', steps: ['start', 'decision', 'reject'] },
  ] };
  await writeLoop(source, run, graph);
  await writeLoop(source, run, { ...input, title: '自由阅读库存判断' }, 'free-stock');
  const directory = path.join(project, 'docs/aftertaste/loops', loopId);
  const tutorial = path.join(directory, 'current/tutorial.json');
  const deck = path.join(directory, 'current/cards.json');
  await writeFile(tutorial, JSON.stringify(withTrades ? await sample('tutorial.json') : stockTutorial));
  await writeFile(deck, JSON.stringify(await sample('cards.json')));
  await advanceSource(source);
  return { run, project, directory, tutorial, deck, layout: path.join(directory, 'layout.json'), commit: source.commit };
}
