import { copyFile, cp, mkdir, mkdtemp, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { repository } from './dependency-canvas.mjs';
import { buildCardsProject } from './loop-cards.mjs';

export async function createAnswerTutorial(prefix) {
  const root = process.env.AFTERTASTE_TUTORIAL_RUNS ?? path.join(repository, '.local/D066');
  await mkdir(root, { recursive: true });
  const run = await mkdtemp(path.join(root, prefix + '-'));
  const { projectRoot: project, commit } = await buildCardsProject(run);
  const loops = path.join(project, 'docs/aftertaste/loops');
  await copyFile(new URL('../../specs/008-loop-authoring/examples/answer-tutorial/tutorial.json', import.meta.url),
    path.join(loops, 'answer/current/tutorial.json'));
  return { run, project, commit, loops };
}

// Build first, then run this fixture directly to keep a separate, reopenable desktop copy.
if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const { run } = await createAnswerTutorial('author');
  await cp(path.join(repository, 'dist'), path.join(run, 'reviewed-dist'), { recursive: true });
  const reopen = path.join(run, 'reopen.cmd');
  await writeFile(reopen, [
    '@echo off', 'chcp 65001 >nul',
    '"' + process.execPath + '" "%~dp0reviewed-dist\\cli\\main.js" open-reader --project "%~dp0project" --port 43676 --mode open --target "#aftertaste-loop/answer/receive"',
    'if errorlevel 1 pause', '',
  ].join('\r\n'));
  console.log(reopen);
}
