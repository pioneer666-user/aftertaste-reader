import assert from 'node:assert/strict';
import test from 'node:test';
import { alignBounds } from '../../dist/core/canvas-alignment.js';
import { defaultLayout, groupBounds, moveMembers, nodeSize, reconcileLayout, rearrange, updateGroup, parseLayout } from '../../dist/core/canvas-layout.js';

const a = 'src/a.mjs';
const b = 'src/b.mjs';
const c = 'constructor';
const d = '__proto__';
const first = '10000000-0000-4000-8000-000000000000';
const second = '20000000-0000-4000-8000-000000000000';

test('缩放后拖组只改变显式成员及组框，覆盖多组、非成员和原型同名路径', () => {
  let seed = 237;
  const int = () => ((seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) % 300) - 150;
  for (let i = 0; i < 80; i++) {
    const x = int(), y = int();
    const positions = Object.fromEntries([[a, { x, y }], [b, { x: x + 232, y: y + 80 }],
      [c, { x: x + 10, y: y + 10 }], [d, { x: x + 110, y: y + 40 }]]);
    const boundsOf = positions => groupBounds(positions, [a, b], id =>
      id === a ? { width: 250, height: 90 } : { width: 212, height: 56 });
    const bounds = boundsOf(positions);
    assert.deepEqual(bounds, { x: x - 20, y: y - 44, width: 484, height: 200 });
    const zoom = i % 2 ? 0.5 : 1.6;
    const dx = int(), dy = int();
    const moved = { ...positions, ...moveMembers(positions, [a, b], bounds,
      { x: bounds.x + dx / zoom, y: bounds.y + dy / zoom }) };
    for (const id of [a, b]) {
      assert.ok(Math.abs((moved[id].x - positions[id].x) * zoom - dx) < 1e-9);
      assert.ok(Math.abs((moved[id].y - positions[id].y) * zoom - dy) < 1e-9);
    }
    assert.deepEqual(moved[c], positions[c]);
    assert.deepEqual(moved[d], positions[d]);
    assert.ok(Math.abs(boundsOf(moved).width - bounds.width) < 1e-9);
  }
});

test('增删按身份协调，显式转组和保组重排', () => {
  const layout = defaultLayout([a, b, c]);
  layout.groups = [ { id: first, name: '一组', members: [a] }, { id: second, name: '二组', members: [b, c] } ];
  const next = reconcileLayout(layout, [b, c, d]);
  assert.deepEqual(next.positions[b], layout.positions[b]);
  assert.deepEqual(next.positions[c], layout.positions[c]);
  assert.ok(next.positions[d].x > Math.max(...Object.values(layout.positions).map(p => p.x)) + 212);
  assert.ok(Object.hasOwn(next.positions, d));
  assert.equal(Object.hasOwn(next.positions, a), false);
  assert.deepEqual(next.groups, [layout.groups[1]]);
  assert.deepEqual(reconcileLayout(next, [b, c, d]), next);
  const readded = new Set([a]);
  assert.deepEqual(reconcileLayout(layout, [a, b], readded),
    reconcileLayout(reconcileLayout(layout, [b]), [a, b], readded));
  const updated = updateGroup(layout.groups, { id: first, name: '改名', members: [a, b, c] });
  assert.deepEqual(updated, [{ id: first, name: '改名', members: [a, b, c] }]);
  assert.deepEqual(rearrange({ ...layout, groups: updated }, [a, b, c]).groups, updated);
  assert.deepEqual(parseLayout(JSON.parse(JSON.stringify(next))), next);
  assert.throws(() => parseLayout({ ...next, groups: [...next.groups, { id: first, name: '重复', members: [c] }] }),
    { code: 'LAYOUT_INVALID' });
});

test('已有排布逼近坐标边界时，新增位置仍有效且不重叠', () => {
  const layout = defaultLayout([a, b, c, d, 'middle']);
  layout.positions[a] = { x: 1e9, y: 0 };
  layout.positions[b] = { x: -1e9, y: 0 };
  layout.positions[c] = { x: 0, y: 1e9 };
  layout.positions[d] = { x: 0, y: -1e9 };
  layout.positions.middle = { x: 30, y: 64 };
  const ids = [...Object.keys(layout.positions), 'new'];
  const next = reconcileLayout(layout, ids);
  for (const [id, point] of Object.entries(layout.positions)) assert.deepEqual(next.positions[id], point);
  assert.deepEqual(next.positions.new, { x: 30, y: 176 });
  assert.deepEqual(parseLayout(next), next);
});

test('分支在同层分行，汇合在所有来路右侧，环内保留身份，多根与孤点可复排', () => {
  const ids = ['z', 'b', 'c', 'join', 'cycle', 'root', 'alone', 'lib'];
  const edges = [['z','b'], ['z','c'], ['b','join'], ['c','join'], ['join','cycle'],
    ['cycle','join'], ['cycle','cycle'], ['root','join']].map(([from,to]) => ({ from, to }));
  const relations = { edges, libraries: [{ id: 'lib', targets: ['c'] }] };
  const { positions: p } = defaultLayout(ids, relations);
  assert.equal(p.b.x, p.c.x);
  assert.notEqual(p.b.y, p.c.y);
  assert.ok(p.z.x < p.b.x && p.b.x < p.join.x && p.root.x < p.join.x);
  assert.notDeepEqual(p.join, p.cycle);
  assert.deepEqual(defaultLayout([...ids].reverse(), { ...relations, edges: [...edges].reverse() }).positions, p);
  assert.equal(new Set(Object.values(p).map(point => JSON.stringify(point))).size, ids.length);
  const manual = defaultLayout(['z']);
  manual.positions.z = { x: -617, y: 411 };
  const next = reconcileLayout(manual, ids, undefined, relations);
  assert.deepEqual(next.positions.z, manual.positions.z);
  assert.ok(next.positions.b.x > -617 && next.positions.join.x > next.positions.b.x);
  assert.notDeepEqual(next.positions.b, next.positions.c);
});


test('多列图例、入口、18 个分支和汇合点各层居中，分列不改变逻辑层', () => {
  const middle = Array.from({ length: 18 }, (_, i) => 'branch-' + i);
  const roots = ['first', 'second'];
  const edges = middle.flatMap((id, i) => [{ from: roots[i % 2], to: id }, { from: id, to: 'join' }]);
  for (const size of [0, 3, 13]) {
    const libraries = Array.from({ length: size }, (_, i) => ({ id: 'lib-' + i, targets: ['first', 'second'] }));
    const ids = [...roots, ...middle, 'join', ...libraries.map(lib => lib.id)];
    const layout = defaultLayout(ids, { edges, libraries });
    const p = layout.positions;
    const xs = list => [...new Set(list.map(id => p[id].x))].sort((a, b) => a - b);
    const bands = [libraries.map(lib => lib.id), roots, middle, ['join']].filter(b => b.length);
    assert.equal(xs(middle).length, 3);
    assert.equal(xs(bands[0])[0], 72);
    const midline = p.join.y + nodeSize.height / 2;
    for (const [i, band] of bands.entries()) {
      for (const x of xs(band)) {
        const ys = band.filter(id => p[id].x === x).map(id => p[id].y).sort((a, b) => a - b);
        assert.equal((ys[0] + ys.at(-1) + nodeSize.height) / 2, midline);
        assert.ok(ys.every((y, row) => !row || y - ys[row - 1] > nodeSize.height));
      }
      if (i) assert.ok(xs(band)[0] - xs(bands[i - 1]).at(-1) - 212 > xs(middle)[1] - xs(middle)[0] - 212);
    }
    assert.deepEqual(rearrange(layout, ids, { edges, libraries }), layout);
  }
});

test('屏幕吸附距离随倍率保持一致，两个轴均能拖离', () => {
  for (const axis of ['x', 'y']) {
    const cross = axis === 'x' ? 'y' : 'x';
    for (const zoom of [.25, .51, .88, 1, 1.73, 2]) {
      const target = { x: -53, y: 72, width: 212, height: 112 };
      for (const sign of [-1, 1]) {
        for (const pixels of [0, 1.5, 4.9, 5.1, 7]) {
          const moving = { ...target, [axis]: target[axis] + sign * pixels / zoom, [cross]: target[cross] + (axis === 'x' ? target.height : target.width) + 50 };
          const { position, guides } = alignBounds(moving, [target], zoom);
          assert.ok(Math.abs(position[axis] - (pixels < 5 ? target[axis] : moving[axis])) < 1e-9);
          assert.equal(guides.some(guide => guide.from[axis] === guide.to[axis]), pixels < 5);
        }
      }
    }
  }
});
