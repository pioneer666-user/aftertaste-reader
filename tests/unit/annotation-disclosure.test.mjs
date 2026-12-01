import assert from 'node:assert/strict';
import { test } from 'node:test';
import { computed, effectScope, nextTick, ref } from 'vue';
import { useAnnotationDisclosure } from '../../src/web/annotation-disclosure.ts';

test('两条节点说明随同一画布出屏并返回，手动收起仍有效', async () => {
  const scope = effectScope();
  try {
    const nodes = [{ id: 'first', y: 180 }, { id: 'second', y: 200 }];
    const height = 700;
    const offset = ref(450);
    const defaults = computed(() => new Set(nodes.filter(node => node.y + offset.value + 275 <= height).map(node => node.id)));
    const { isOpen, choose } = scope.run(() => useAnnotationDisclosure(defaults));
    const shown = () => nodes.map(node => isOpen(node.id));
    const pan = async y => { offset.value = y; await nextTick(); };

    assert.deepEqual(shown(), [false, false]);
    choose('second', true); // 首次开启时，第二个节点已靠近下沿。
    assert.deepEqual(shown(), [false, true]);
    await pan(0);
    assert.deepEqual(shown(), [true, true]);
    await pan(450);
    assert.deepEqual(shown(), [true, true], '默认展开的第一条说明在下沿保持展开');
    await pan(730);
    assert.deepEqual(shown(), [true, true], '两条说明完全离屏时仍保持展开');
    await pan(0);
    assert.deepEqual(shown(), [true, true]);
    choose('first', false);
    await pan(730);
    await pan(0);
    assert.deepEqual(shown(), [false, true]);
    choose('first', true);
    assert.deepEqual(shown(), [true, true]);
  } finally { scope.stop(); }
});
