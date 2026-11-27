<script setup lang="ts">
import { computed, nextTick, onUnmounted, ref, watch, watchEffect } from 'vue';
import type { LoopCards, LoopTrade as TradeRule } from '../core/loop-cards.js';
import { translate, type Language } from './i18n.js';
import LoopCardFace from './LoopCardFace.vue';
import LoopTrade from './LoopTrade.vue';
import './loop-cards.css';

const props = defineProps<{ deck: LoopCards; graph: HTMLElement; visible: boolean; language: Language }>();
const emit = defineEmits<{ busy: [value: boolean] }>();
const t = (key: string) => translate(props.language, key);
const layer = ref<HTMLElement>(), rope = ref<HTMLElement>(), dialog = ref<HTMLElement>();
const faces = computed(() => new Map(props.deck.cards.map(card => [card.id, card])));
const hand = ref(new Map<string, number>()), ground = ref(new Map<string, string>());
const full = ref(''), pending = ref<TradeRule>();
const drag = ref<{ id: string; pointer: number; startX: number; startY: number; x: number; y: number; moved: boolean }>();
const reduced = () => matchMedia('(prefers-reduced-motion: reduce)').matches;
const clamp = (n: number, min: number, max: number) => Math.max(min, Math.min(n, max));
type StepBox = { x: number; y: number; w: number; h: number };
const steps = ref(new Map<string, StepBox>()), size = ref({ w: 0, h: 0 }), dialogSize = ref({ w: 0, h: 0 });
const stepElement = (node: string) => props.graph.querySelector<HTMLElement>('[data-step="' + CSS.escape(node) + '"]');
const token = (id: string) => layer.value?.querySelector<HTMLButtonElement>('[data-token="' + CSS.escape(id) + '"]');
const sourceSteps = computed(() => new Set(props.deck.trades.filter(rule => !rule.input).map(rule => rule.node)));
const matches = computed(() => props.deck.trades.filter(rule => drag.value?.moved && hand.value.has(drag.value.id) && rule.input?.card === drag.value.id));

function nextSlot() {
  const used = [...hand.value.values()].sort((a, b) => a - b);
  if (!used.length) return .5;
  const gaps = [0, ...used, 1];
  let left = 0, width = 0;
  for (let i = 1; i < gaps.length; i++) {
    const gap = gaps[i]! - gaps[i - 1]!;
    if (gap > width) { left = gaps[i - 1]!; width = gap; }
  }
  return left + width / 2;
}
function reset() {
  hand.value = new Map(props.deck.initial_cards.map((id, i, all) => [id, (i + 1) / (all.length + 1)]));
  ground.value.clear();
  close(false);
  drag.value = undefined;
}
watch(() => JSON.stringify(props.deck), reset, { immediate: true });
watch(() => props.visible, visible => { if (!visible) { close(false); drag.value = undefined; } });
watchEffect(() => emit('busy', !!(pending.value || full.value || drag.value)));
onUnmounted(() => emit('busy', false));

// The canvas owns node positions and zoom. Observe its rendered geometry only while the tool is open.
watchEffect(cleanup => {
  const el = layer.value, graph = props.graph;
  if (!props.visible || !el) return;
  let frame = 0;
  function measure() {
    frame = 0;
    const bounds = el!.getBoundingClientRect();
    size.value = { w: bounds.width, h: bounds.height };
    const boxes = new Map<string, StepBox>();
    for (const node of graph.querySelectorAll<HTMLElement>('[data-step]')) {
      const box = node.getBoundingClientRect();
      boxes.set(node.dataset.step!, { x: box.x - bounds.x, y: box.y - bounds.y, w: box.width, h: box.height });
    }
    steps.value = boxes;
  }
  const schedule = () => { if (!frame) frame = requestAnimationFrame(measure); };
  const resize = new ResizeObserver(schedule);
  resize.observe(el);
  const mutation = new MutationObserver(schedule);
  mutation.observe(graph, { subtree: true, childList: true, attributes: true, attributeFilter: ['style', 'transform'] });
  measure();
  cleanup(() => { resize.disconnect(); mutation.disconnect(); cancelAnimationFrame(frame); });
}, { flush: 'post' });
watchEffect(cleanup => {
  const el = dialog.value;
  if (!el) return;
  const observer = new ResizeObserver(() => { dialogSize.value = { w: el.offsetWidth, h: el.offsetHeight }; });
  observer.observe(el);
  cleanup(() => observer.disconnect());
});
const dialogAt = computed(() => {
  const box = steps.value.get(pending.value?.node ?? '');
  const { w, h } = dialogSize.value;
  if (!box) return {};
  const right = box.x + box.w + 12;
  const x = right + w <= size.value.w ? right : box.x - w - 12 >= 8 ? box.x - w - 12 : (size.value.w - w) / 2;
  const y = x < box.x + box.w && x + w > box.x ? box.y + box.h + 10 : box.y + (box.h - h) / 2;
  return { left: clamp(x, 8, size.value.w - w - 8) + 'px', top: clamp(y, 8, size.value.h - h - 8) + 'px' };
});
function animate(el: HTMLElement | undefined | null, frames: Keyframe[], duration: number) {
  if (el && !reduced()) el.animate(frames, { duration, easing: 'cubic-bezier(.2,.75,.22,1)' });
}
function issue(node: string) {
  if (!props.visible || !sourceSteps.value.has(node)) return false;
  if (pending.value || full.value) return true;
  animate(stepElement(node), [{ scale: '1' }, { scale: '1.05 .88', offset: .32 }, { scale: '.98 1.04', offset: .68 }, { scale: '1' }], 320);
  for (const trade of props.deck.trades.filter(rule => rule.node === node && !rule.input)) {
    for (const id of trade.outputs) {
      if (ground.value.has(id) || hand.value.has(id)) continue;
      ground.value.set(id, node);
      nextTick(() => animate(token(id), [{ translate: '0 -28px', opacity: .2 }, { translate: '0 3px' }, { translate: '0 0', opacity: 1 }], 340));
    }
  }
  return true;
}
defineExpose({ issue });
const loose = computed(() => {
  const counts = new Map<string, number>();
  return [...ground.value].flatMap(([id, node]) => {
    const s = steps.value.get(node);
    if (!s || s.x + s.w < 0 || s.x > size.value.w || s.y + s.h < 0 || s.y > size.value.h) return [];
    const i = counts.get(node) ?? 0;
    counts.set(node, i + 1);
    return [{ id, x: clamp(s.x + s.w / 2 - 42, 4, size.value.w - 88), y: clamp(s.y + s.h + 7 + i * 35, 0, size.value.h - 32) }];
  });
});
function hang(id: string, at: number, from?: { x: number; y: number }) {
  ground.value.delete(id);
  hand.value.set(id, at);
  nextTick(() => {
    const el = token(id);
    if (!el || !from) return;
    const box = el.getBoundingClientRect();
    animate(el, [{ translate: (from.x - box.x - box.width / 2) + 'px ' + (from.y - box.y - box.height / 2) + 'px', rotate: '-7deg' },
      { translate: '0 0', rotate: '0deg' }], 390);
  });
}
function close(focus = true) {
  const id = pending.value?.input?.card || full.value;
  pending.value = undefined;
  full.value = '';
  if (focus && id) nextTick(() => token(id)?.focus({ preventScroll: true }));
}
function confirm() {
  const trade = pending.value;
  if (!trade?.input || !hand.value.has(trade.input.card)) return;
  const box = stepElement(trade.node)?.getBoundingClientRect();
  const origin = box && { x: box.x + box.width / 2, y: box.y + box.height / 2 };
  close(false);
  if (trade.input.use === 'consume') hand.value.delete(trade.input.card);
  for (const id of trade.outputs) if (!hand.value.has(id)) hang(id, nextSlot(), origin);
  nextTick(() => (token(trade.outputs[0] ?? trade.input!.card) ?? stepElement(trade.node))?.focus({ preventScroll: true }));
}
function activate(id: string) {
  if (pending.value || full.value) return;
  if (ground.value.has(id)) {
    const bounds = token(id)?.getBoundingClientRect();
    hang(id, nextSlot(), bounds && { x: bounds.x + bounds.width / 2, y: bounds.y + bounds.height / 2 });
  } else { full.value = id; nextTick(() => dialog.value?.focus({ preventScroll: true })); }
}
function start(e: PointerEvent, id: string) {
  if (e.button !== 0 || !e.isPrimary || drag.value || pending.value || full.value) return;
  const el = e.currentTarget as HTMLElement;
  el.setPointerCapture(e.pointerId);
  drag.value = { id, pointer: e.pointerId, x: e.clientX, y: e.clientY, startX: e.clientX, startY: e.clientY, moved: false };
}
function move(e: PointerEvent) {
  const d = drag.value;
  if (!d || e.pointerId !== d.pointer) return;
  d.x = e.clientX; d.y = e.clientY;
  if (Math.hypot(d.x - d.startX, d.y - d.startY) > 4) d.moved = true;
}
function release(e: PointerEvent) {
  const d = drag.value;
  if (!d || e.pointerId !== d.pointer) return;
  const allowed = matches.value;
  drag.value = undefined;
  if (!d.moved) { activate(d.id); return; }
  const x = e.clientX, y = e.clientY, line = rope.value!.getBoundingClientRect();
  if (x >= line.left && x <= line.right && y >= line.top - 8 && y <= line.bottom + 12) {
    hang(d.id, clamp((x - line.x - 40) / Math.max(1, line.width - 80), 0, 1), { x, y }); return;
  }
  const node = document.elementFromPoint(x, y)?.closest('.loop-node');
  const canvasNode = node && props.graph.contains(node) ? node.getAttribute('data-step') : null;
  const trade = allowed.find(rule => rule.node === canvasNode);
  if (trade) { pending.value = trade; nextTick(() => dialog.value?.focus({ preventScroll: true })); return; }
  const rect = token(d.id)?.getBoundingClientRect();
  if (rect) animate(token(d.id), [{ translate: (x - rect.x - rect.width / 2) + 'px ' + (y - rect.y - rect.height / 2) + 'px' }, { translate: '0 0' }], 330);
}
function escape(e: KeyboardEvent) {
  if (e.key !== 'Escape' || !(pending.value || full.value || drag.value)) return;
  e.preventDefault(); e.stopImmediatePropagation(); drag.value = undefined; close();
}
watchEffect(cleanup => {
  if (!props.visible) return;
  window.addEventListener('keydown', escape, true);
  cleanup(() => window.removeEventListener('keydown', escape, true));
});
</script>
<template>
  <div v-show="visible" ref="layer" class="cards-layer" @pointermove="move" @pointerup="release" @pointercancel="drag = undefined"
    @lostpointercapture="drag = undefined" :data-dragging="drag?.moved || undefined">
    <div ref="rope" class="cards-rope" :aria-label="t('cardsHand')" role="group">
      <svg viewBox="0 0 400 22" preserveAspectRatio="none" aria-hidden="true">
        <path class="cord-shadow" d="M3 4 Q200 27 397 4"/><path class="cord" d="M3 3 Q200 26 397 3"/>
        <path class="cord-glint" d="M3 2 Q200 25 397 2"/><circle cx="3" cy="3" r="3"/><circle cx="397" cy="3" r="3"/>
      </svg>
      <div class="hang-track">
        <button v-for="[id, at] in hand" :key="id" class="card-token hung" :data-token="id" :data-color="faces.get(id)!.color"
          :style="{left: (at * 100) + '%', top: (3 + 46 * at * (1 - at)) + 'px'}"
          :aria-label="faces.get(id)!.category + ' · ' + faces.get(id)!.name" @pointerdown="start($event, id)" @click="!$event.detail && activate(id)">
          <span>{{ faces.get(id)!.name }}</span><small class="token-tip">{{ faces.get(id)!.preview || faces.get(id)!.body }}</small>
        </button>
      </div>
    </div>
    <button v-for="item in loose" :key="item.id" class="card-token ground" :data-token="item.id" :data-color="faces.get(item.id)!.color"
      :style="{left: item.x + 'px', top: item.y + 'px'}" :aria-label="t('cardsIssue') + ' · ' + faces.get(item.id)!.name"
      @pointerdown="start($event, item.id)" @click="!$event.detail && activate(item.id)">＋ {{ faces.get(item.id)!.name }}</button>
    <template v-for="rule in matches" :key="rule.id">
      <span v-if="steps.get(rule.node)" class="card-match" :data-match="rule.node" :aria-label="t('cardsMatch')"
        :style="{left: (steps.get(rule.node)!.x + steps.get(rule.node)!.w / 2) + 'px', top: steps.get(rule.node)!.y + 'px'}">⇄</span>
    </template>
    <div v-if="drag?.moved" class="card-token card-ghost" :data-color="faces.get(drag.id)!.color" :style="{left: drag.x + 'px', top: drag.y + 'px'}">{{ faces.get(drag.id)!.name }}</div>
    <section v-if="pending?.input || full" ref="dialog" class="card-dialog" :class="{ 'card-full': full }" :style="pending ? dialogAt : {}"
      role="dialog" tabindex="-1" :aria-label="full ? faces.get(full)!.name : t('cardsConfirm')">
      <LoopTrade v-if="pending?.input" :trade="pending" :faces="faces" :language="language"
        :title="stepElement(pending.node)?.querySelector('span')?.textContent || ''" @cancel="close()" @confirm="confirm" />
      <template v-else-if="full"><LoopCardFace :card="faces.get(full)!" :language="language" full />
        <footer><button @click="close()">{{ t('cardsClose') }}</button></footer></template>
    </section>
  </div>
</template>
