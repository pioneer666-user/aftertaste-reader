import { readFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { isCardStep, resolveTutorial } from '../dist/core/loop-tutorial.js';
import { parseLoopCards } from '../dist/core/loop-cards.js';
import { parseLoopInput, parseSavedLoop } from '../dist/core/loops.js';
import { input as stockLoop } from '../tests/fixtures/loop-source-ranges.mjs';

const feature = fileURLToPath(new URL('../specs/008-loop-authoring/', import.meta.url));
const sample = path.join(feature, 'examples/stock-tutorial');

function readJson(file) {
  try {
    return JSON.parse(new TextDecoder('utf-8', { fatal: true }).decode(readFileSync(file)));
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

function run(args) {
  if (![0, 2, 3].includes(args.length)) {
    throw new Error('用法：node scripts/check-tutorial-design.mjs [<tutorial.json> <loop.json> [cards.json]]');
  }
  const [tutorialPath = path.join(sample, 'tutorial.json'), loopPath, cardsPath] = args;
  const tutorial = readJson(tutorialPath);
  let loop;
  if (loopPath) {
    const value = readJson(loopPath);
    loop = checkFile(loopPath, () => parseSavedLoop(JSON.stringify(value), value?.id));
  } else {
    const switchesPath = path.join(sample, 'switches.json');
    const legends = readJson(switchesPath);
    loop = checkFile(switchesPath, () => parseLoopInput({ ...stockLoop, legends }));
  }
  const file = loopPath ? cardsPath : path.join(sample, 'cards.json');
  let cards;
  if (file && Array.isArray(tutorial?.steps) && tutorial.steps.some(isCardStep)) {
    const deck = readJson(file);
    cards = checkFile(file, () => parseLoopCards(deck, loop.reading_order, file, true));
  }
  const steps = checkFile(tutorialPath, () => resolveTutorial(tutorial, loop, tutorialPath, cards).steps);
  process.stdout.write(JSON.stringify({ ok: true, steps }, null, 2) + '\n');
}

try {
  run(process.argv.slice(2));
} catch (error) {
  console.error(error.message);
  process.exitCode = 1;
}
