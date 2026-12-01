import assert from 'node:assert/strict';
import { test } from 'node:test';
import { fileURLToPath } from 'node:url';
import { createServer } from 'vite';
import { moveMembers, nodeSize } from '../../dist/core/canvas-layout.js';

// Vite owns dist/web, so load the component's TypeScript without opening a socket.
const vite = await createServer({
  root: fileURLToPath(new URL('../../', import.meta.url)),
  configFile: false,
  server: { middlewareMode: true, watch: null, ws: false },
});
const {
  attachedBounds, attachedLeader, canvasBounds, canvasDrag, canvasTransform, overlapsCanvas,
  placeSource, placeTutorial, previewSize, resizeSource, sourceFits, sourceSize, tutorialFadeX, tutorialWidth,
} = await vite.ssrLoadModule('/src/web/attached-panels.ts').finally(() => vite.close());

const node = { x: 350, y: 410, ...nodeSize };
const area = { x: 0, y: 0, width: 1440, height: 900 };
const tutorial = { width: tutorialWidth, height: 100 };
const near = (actual, expected, label) => assert.ok(Math.abs(actual - expected) < 0.000001, label + ': ' + actual + ' vs ' + expected);
const distance = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);
function project(box, view) {
  const [x, y, zoom] = canvasTransform(view).match(/-?\d+(?:\.\d+)?/g).map(Number);
  return { x: box.x * zoom + x, y: box.y * zoom + y, width: box.width * zoom, height: box.height * zoom };
}
function onEdge(point, box) {
  assert.ok(point.x >= box.x - 0.000001 && point.x <= box.x + box.width + 0.000001);
  assert.ok(point.y >= box.y - 0.000001 && point.y <= box.y + box.height + 0.000001);
  near(Math.min(...[point.x - box.x, point.x - box.x - box.width, point.y - box.y, point.y - box.y - box.height].map(Math.abs)), 0, 'edge');
}

test('逐档比较四种附件的宽、高和偏移，源代码与教程引线随同裁切投影', () => {
  // The annotation and bubble are local to the node. Window dimensions and offsets come from the mounted components' geometry.
  const note = { x: 0, y: node.height, width: 240, height: 125 };
  const preview = attachedBounds(node, { x: (node.width - previewSize.width) / 2, y: -previewSize.height - previewSize.gap }, previewSize);
  const noteBox = attachedBounds(node, { x: note.x, y: note.y + 18 }, { width: note.width, height: note.height - 18 });
  const source = attachedBounds(node, placeSource(area, node, note), sourceSize);
  const callout = attachedBounds(node, placeTutorial(area, node, tutorial, true), tutorial);
  const baseline = [noteBox, preview, source, callout];
  for (const view of [
    { x: 0, y: 0, zoom: 1 }, { x: 95, y: -30, zoom: 0.5 }, { x: 0, y: 0, zoom: 1 },
    { x: -32, y: 12, zoom: 1.65 },
  ]) {
    const anchor = project(node, view);
    for (const box of baseline) {
      const actual = project(box, view);
      near(actual.width / anchor.width, box.width / node.width, 'width ratio');
      near(actual.height / anchor.height, box.height / node.height, 'height ratio');
      near(actual.x - anchor.x, (box.x - node.x) * view.zoom, 'horizontal offset');
      near(actual.y - anchor.y, (box.y - node.y) * view.zoom, 'vertical offset');
    }
    const bubble = project(preview, view);
    near(bubble.x + bubble.width / 2, anchor.x + anchor.width / 2, 'tail is centered');
    near(bubble.y + bubble.height + previewSize.gap * view.zoom, anchor.y, 'tail ends at node top');
    for (const box of [source, callout]) {
      const { start, end } = attachedLeader(node, box);
      const point = (p) => project({ ...p, width: 0, height: 0 }, view);
      onEdge(point(start), anchor);
      onEdge(point(end), project(box, view));
    }
  }
  const panned = { x: 2000, y: 150, zoom: 0.5 };
  assert.ok(baseline.every(box => !overlapsCanvas(box, canvasBounds(area, panned))));
  assert.ok(baseline.every(box => overlapsCanvas(box, canvasBounds(area, { x: 0, y: 0, zoom: 1 }))));
});

test('非 1 倍首开、左右择位、拖动与调尺寸均以画布单位计算', () => {
  for (const zoom of [0.5, 1, 1.5]) {
    const view = { x: 30, y: 20, zoom };
    const world = canvasBounds(area, view);
    const source = attachedBounds(node, placeSource(world, node), sourceSize);
    const callout = attachedBounds(node, placeTutorial(world, node, tutorial, true), tutorial);
    near(project(source, view).width, 410 * zoom, 'source first open');
    near(project(source, view).height, 266 * zoom, 'source first open height');
    near(project(callout, view).width, 350 * zoom, 'tutorial first open');
    near(project(callout, view).height, 100 * zoom, 'tutorial first open height');
  }
  assert.deepEqual(placeTutorial(area, node, tutorial, false), { x: 242, y: -114 });
  assert.deepEqual(placeTutorial(area, { ...node, x: 1150 }, tutorial, false), { x: -364, y: -114 });
  assert.deepEqual(placeTutorial(area, { ...node, x: 1150, y: 12 }, tutorial, false), { x: -60, y: -12 });
  assert.deepEqual(placeSource(area, { ...node, y: 760 }), { x: 78, y: -280 });
  const split = { x: 8, y: 8, width: 764, height: 560 };
  assert.equal(sourceFits(canvasBounds(split, { x: 0, y: 0, zoom: 1.5 })), true);
  assert.equal(sourceFits(canvasBounds(split, { x: 0, y: 0, zoom: 2 })), false);
  assert.equal(sourceFits(canvasBounds({ ...split, width: 990, height: 475 }, { x: 0, y: 0, zoom: 2 })), false);

  const delta = canvasDrag({ x: 175, y: 220 }, { x: 300, y: 250 }, 0.5);
  assert.deepEqual(delta, { x: -250, y: -60 });
  assert.deepEqual(resizeSource(sourceSize, delta), { width: 240, height: 206 });
  const offset = placeSource(area, node);
  const box = attachedBounds(node, { x: offset.x + delta.x, y: offset.y + delta.y }, sourceSize);
  const dragged = project(box, { x: 0, y: 0, zoom: 1 });
  assert.deepEqual([dragged.x, dragged.y], [node.x + offset.x - 250, node.y + offset.y - 60]);
});

test('教程在节点右上或左上首开时，羽化底也给预览留出空隙', () => {
  const previewOverhang = (previewSize.width - node.width) / 2;
  const right = placeTutorial(area, node, tutorial, true);
  assert.equal(right.x - node.width - previewOverhang - tutorialFadeX, 14);
  for (const focus of [{ ...node, x: 1150 }, { ...node, x: 1150, y: 12 }]) {
    const left = placeTutorial(area, focus, tutorial, true);
    assert.equal(-previewOverhang - (left.x + tutorial.width) - tutorialFadeX, 14);
  }
});

test('跨焦点拖教程，曲线连接实际两端；拖组时两端同步移动', () => {
  const focus = { x: 200, y: 250, ...nodeSize };
  const right = { x: 850, y: 255, width: tutorialWidth, height: 90 };
  const nearRight = { ...right, x: 465 };
  const left = { ...right, x: -500 };
  const rightLink = attachedLeader(focus, right);
  assert.deepEqual([rightLink.start.x, rightLink.end.x], [428, 850]);
  assert.match(rightLink.path, /^M 428,[\d.]+ C .* 850,[\d.]+$/);
  const nearLink = attachedLeader(focus, nearRight);
  assert.ok(distance(nearLink.start, nearLink.end) < distance(rightLink.start, rightLink.end));
  const leftLink = attachedLeader(focus, left);
  assert.deepEqual([leftLink.start.x, leftLink.end.x], [200, -150]);

  const [id, member] = ['focus', 'peer'];
  const moved = moveMembers({ [id]: focus, [member]: node }, [id, member], { x: 0, y: 0 }, { x: 60, y: -42 })[id];
  const shiftedFocus = { ...focus, ...moved };
  const shiftedBox = attachedBounds(shiftedFocus, { x: right.x - focus.x, y: right.y - focus.y }, tutorial);
  const link = attachedLeader(shiftedFocus, shiftedBox);
  assert.deepEqual([link.start.x, link.end.x], [488, 910]);
  onEdge(link.start, shiftedFocus);
  onEdge(link.end, shiftedBox);
});
