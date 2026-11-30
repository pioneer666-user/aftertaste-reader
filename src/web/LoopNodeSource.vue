<script setup lang="ts">
import { onMounted, onUnmounted, ref, shallowRef, watch } from 'vue';
import type { ReadingLoop } from '../application/loops.js';
import type { SavedNode } from '../core/loops.js';
import type { Point } from '../core/canvas-layout.js';
import LoopSourceBody from './LoopSourceBody.vue';
import { watchCanvasGeometry } from './canvas-overlays.js';
import { translate, type Language } from './i18n.js';

const props = defineProps<{
  id: string; step: SavedNode; source: ReadingLoop['sources'][number]; commit: string; language: Language;
  zoom: number; clearance: number; raised: boolean;
}>();
const emit = defineEmits<{ close: []; raise: [] }>();
const panel = ref<HTMLElement>();
const closeButton = ref<HTMLButtonElement>();
const t = (key: string) => translate(props.language, key);
const size = ref({ width: 410, height: 266 });
const offset = shallowRef<Point>();
const placement = shallowRef<{
  node: Point; start: Point; end: Point; leader: string; x: number; y: number; width: number; height: number;
}>();
let gesture: { pointer: number; start: Point; x: number; y: number; width: number; height: number; resize: boolean } | undefined;
let geometry: ReturnType<typeof watchCanvasGeometry> | undefined;
const clamp = (value: number, lower: number, upper: number) => Math.max(lower, Math.min(value, upper));
defineExpose({ focusClose: () => closeButton.value?.focus({ preventScroll: true }) });

onMounted(() => {
  const windowElement = panel.value;
  const area = windowElement?.closest('.graph-area');
  const workspace = area?.closest('.canvas-workspace');
  if (!windowElement || !area || !workspace) return;
  const selector = '[data-step="' + CSS.escape(props.step.id) + '"]';
  geometry = watchCanvasGeometry(windowElement, workspace, area,
    selector + ', .canvas-workspace:not(.reader-stowed) .canvas-inspector, .loop-annotation, .canvas-dock, .tutorial-footer', () => {
      const currentOffset = offset.value;
      const card = area.querySelector(selector);
      if (!card) { placement.value = undefined; return; }
      const frame = area.getBoundingClientRect();
      const bounds = card.getBoundingClientRect();
      const reader = workspace.matches('.reader-stowed') ? undefined : workspace.querySelector('.canvas-inspector');
      const right = Math.min(frame.right, reader?.getBoundingClientRect().left ?? frame.right) - frame.left - 8;
      // In a split view the relation bar moves above the dock.
      const dock = workspace.querySelector('.canvas-dock')?.getBoundingClientRect();
      const dockClearance = window.innerWidth <= 1380 && dock ? frame.bottom - dock.top + 56 : 56;
      const bottom = Math.min(frame.bottom, window.innerHeight) - frame.top - Math.max(dockClearance, props.clearance);
      const top = Math.max(8, -frame.top + 8);
      if (right < 200 || bottom - top < 120) { placement.value = undefined; return; }
      const node = { x: bounds.left + bounds.width / 2 - frame.left, y: bounds.bottom - frame.top };
      const width = Math.min(size.value.width, right - 8);
      const height = Math.min(size.value.height, bottom - top);
      const note = card.parentElement?.querySelector('.loop-annotation:not(.above)')?.getBoundingClientRect();
      const below = Math.max(node.y, (note?.bottom ?? bounds.bottom) - frame.top) + 14;
      const above = bounds.top - frame.top - height - 14;
      const x = clamp(currentOffset ? node.x + currentOffset.x * props.zoom : node.x - 36, 8, right - width);
      const y = clamp(currentOffset ? node.y + currentOffset.y * props.zoom :
        below + height > bottom && above >= top ? above : below, top, bottom - height);
      // Use the nearest facing sides, leaving the label and the teaching edges unobscured.
      const end = { x: clamp(node.x, x + 8, x + width - 8), y: y > node.y ? y : y + height };
      const start = { x: node.x, y: end.y <= bounds.top - frame.top ? bounds.top - frame.top : node.y };
      if (node.y >= y && node.y <= y + height) {
        end.x = node.x < x + width / 2 ? x : x + width;
        end.y = clamp(node.y, y + 8, y + height - 8);
        start.x = (end.x < node.x ? bounds.left : bounds.right) - frame.left;
        start.y -= bounds.height / 2;
      }
      let bend = '';
      if (note && start.y === node.y && end.y > node.y && note.bottom - frame.top < end.y) {
        start.x = bounds.right - frame.left;
        start.y -= 8;
        bend = `H ${Math.max(start.x, note.right - frame.left) + 8} V ${note.bottom - frame.top + 5}`;
      }
      const leader = `M ${start.x} ${start.y} ${bend} L ${end.x} ${end.y}`;
      placement.value = { node, start, end, leader, x, y, width, height };
    });
});
watch([size, offset, () => props.zoom, () => props.clearance], () => geometry?.schedule(), { flush: 'post' });
onUnmounted(() => geometry?.stop());

function startGesture(event: PointerEvent, resize: boolean) {
  const current = placement.value;
  if (!current || gesture || event.button !== 0 || (event.target instanceof Element && event.target.closest('button'))) return;
  event.preventDefault();
  const handle = event.currentTarget as HTMLElement;
  handle.setPointerCapture(event.pointerId);
  const { x, y, width, height } = current;
  gesture = { pointer: event.pointerId, start: { x: event.clientX, y: event.clientY }, x, y, width, height, resize };
}

function moveGesture(event: PointerEvent) {
  const current = placement.value;
  if (!gesture || !current || gesture.pointer !== event.pointerId) return;
  const dx = event.clientX - gesture.start.x, dy = event.clientY - gesture.start.y;
  const { x, y, width, height, resize } = gesture;
  if (resize) {
    size.value = { width: Math.max(240, width + dx), height: Math.max(165, height + dy) };
  }
  offset.value = { x: (x + (resize ? 0 : dx) - current.node.x) / props.zoom, y: (y + (resize ? 0 : dy) - current.node.y) / props.zoom };
}

function endGesture(event: PointerEvent) {
  if (gesture?.pointer === event.pointerId) gesture = undefined;
}
</script>

<template>
  <svg v-if="placement" class="node-source-leader" :data-source-leader="step.id" aria-hidden="true">
    <path :d="placement.leader" />
    <circle :cx="placement.start.x" :cy="placement.start.y" r="2.5" />
    <circle :cx="placement.end.x" :cy="placement.end.y" r="2.5" />
  </svg>
  <section v-if="step.lines" v-show="placement" :id="id" ref="panel" class="loop-source-panel loop-node-source"
    :class="{ raised }" :data-source-for="step.id" :aria-labelledby="id + '-owner'"
    :style="placement && { left: placement.x + 'px', top: placement.y + 'px', width: placement.width + 'px', height: placement.height + 'px' }"
    @pointerdown.stop="emit('raise')" @pointermove.stop="moveGesture" @pointerup.stop="endGesture" @pointercancel.stop="endGesture"
    @lostpointercapture.stop="endGesture" @mousedown.stop @click.stop @dblclick.stop @wheel.stop
    @focusin="emit('raise')" @keydown.esc.stop.prevent="emit('close')">
    <header class="loop-source-header" @pointerdown="startGesture($event, false)">
      <div>
        <strong :id="id + '-owner'">{{ step.title }}</strong>
        <p><code>{{ step.path }}</code> · {{ step.lines.start }}–{{ step.lines.end }} {{ t('loopSourceLines') }}</p>
      </div>
      <button ref="closeButton" type="button" :aria-label="t('loopCloseSource')" :title="t('loopCloseSource')" @click="emit('close')">
        <svg viewBox="0 0 16 16" aria-hidden="true"><path d="m4 4 8 8m0-8-8 8" /></svg>
      </button>
    </header>
    <p class="canvas-hint">{{ t('commit') }} <code :title="commit">{{ commit }}</code></p>
    <LoopSourceBody :source="source" :path="step.path" :start="step.lines.start" :language="language" />
    <span class="node-source-resize" aria-hidden="true" @pointerdown="startGesture($event, true)">
      <svg viewBox="0 0 16 16"><path d="m4 12 8-8m-3 8 3-3" /></svg>
    </span>
  </section>
</template>

<style scoped>
.node-source-leader {
  position: absolute; inset: 0; width: 100%; height: 100%; overflow: visible; pointer-events: none;
  color: var(--action);
}
.node-source-leader path { stroke-width: 1.25; stroke-dasharray: 2 4; opacity: .8; }
.node-source-leader circle { fill: var(--paper); stroke: currentColor; }
.loop-node-source {
  position: absolute; z-index: 1; pointer-events: auto; user-select: text;
  --corner-size: var(--corner-panel); border-radius: calc(var(--corner-size) * var(--corner-radius-scale)); corner-shape: squircle;
}
.loop-node-source.raised { z-index: 2; }
.loop-source-header { cursor: grab; touch-action: none; user-select: none; }
.loop-source-header:active { cursor: grabbing; }
.loop-source-header strong { font-size: 14px; }
.loop-source-header button { display: grid; place-items: center; }
.loop-node-source > .source-pane { min-height: 0; max-height: none; }
.loop-node-source > .source-pane:focus-visible { outline-offset: -2px; }
.loop-node-source > .canvas-hint { padding-bottom: 7px; }
.loop-node-source > .canvas-hint code { font-size: 11px; }
.node-source-resize {
  position: absolute; right: 0; bottom: 0; display: grid; place-items: center; width: 23px; height: 23px;
  background: var(--paper); color: var(--secondary); cursor: nwse-resize; touch-action: none; user-select: none;
}
.node-source-resize:hover { color: var(--text); background: var(--hover); }
svg path { fill: none; stroke: currentColor; stroke-width: 1.5; stroke-linecap: round; }
button svg, .node-source-resize svg { width: 16px; height: 16px; }
</style>
