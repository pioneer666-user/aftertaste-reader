<script setup lang="ts">
import { computed, onMounted, onUnmounted, ref, shallowRef, watch } from 'vue';
import type { ReadingLoop } from '../application/loops.js';
import type { SavedNode } from '../core/loops.js';
import type { Point } from '../core/canvas-layout.js';
import { canvasCurve } from '../core/canvas-routing.js';
import LoopSourceBody from './LoopSourceBody.vue';
import { nodeSourceFrame, watchCanvasGeometry } from './canvas-overlays.js';
import { translate, type Language } from './i18n.js';

const props = defineProps<{
  id: string; step: SavedNode; source: ReadingLoop['sources'][number]; commit: string; language: Language;
  zoom: number; clearance: number; raised: boolean; highlighted: boolean;
  leaderBack: SVGSVGElement | undefined; leaderFront: SVGSVGElement | undefined;
}>();
const emit = defineEmits<{ close: []; raise: [] }>();
const panel = ref<HTMLElement>();
const closeButton = ref<HTMLButtonElement>();
const t = (key: string) => translate(props.language, key);
const size = ref({ width: 410, height: 266 });
const offset = shallowRef<Point>();
const windowPointed = ref(false);
const windowFocused = ref(false);
const highlighted = computed(() => props.highlighted || windowPointed.value || windowFocused.value);
const leaderLayer = computed(() => highlighted.value ? props.leaderFront : props.leaderBack);
const placement = shallowRef<{
  node: Point; start: Point; end: Point; leader: string; x: number; y: number; width: number; height: number; offscreen: boolean;
}>();
const gesture = shallowRef<{ pointer: number; start: Point; x: number; y: number; width: number; height: number; resize: boolean }>();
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
      const space = nodeSourceFrame(area, props.clearance);
      if (!card || !space) { placement.value = undefined; return; }
      const { frame, left, right, top, bottom } = space;
      const bounds = card.getBoundingClientRect();
      if (!bounds.width || !bounds.height) { placement.value = undefined; return; }
      const node = { x: bounds.left + bounds.width / 2 - frame.left, y: bounds.bottom - frame.top };
      const width = Math.min(size.value.width, right - left);
      const height = Math.min(size.value.height, bottom - top);
      let x: number;
      let y: number;
      if (currentOffset) {
        x = node.x + currentOffset.x * props.zoom;
        y = node.y + currentOffset.y * props.zoom;
      } else {
        const note = card.parentElement?.querySelector('.loop-annotation:not(.above)')?.getBoundingClientRect();
        const below = Math.max(node.y, (note?.bottom ?? bounds.bottom) - frame.top) + 14;
        const above = bounds.top - frame.top - height - 14;
        x = clamp(node.x - 36, left, right - width);
        y = clamp(below + height > bottom && above >= top ? above : below, top, bottom - height);
        offset.value = { x: (x - node.x) / props.zoom, y: (y - node.y) / props.zoom };
      }
      // A single tangent curve follows the facing sides of the node and source window.
      const end = { x: clamp(node.x, x + 8, x + width - 8), y: y > node.y ? y : y + height };
      const start = { x: node.x, y: end.y <= bounds.top - frame.top ? bounds.top - frame.top : node.y };
      let normal = { x: 0, y: end.y > start.y ? 1 : -1 };
      if (node.y >= y && node.y <= y + height) {
        const direction = node.x < x + width / 2 ? 1 : -1;
        end.x = direction === 1 ? x : x + width;
        end.y = clamp(node.y, y + 8, y + height - 8);
        start.x = (direction === 1 ? bounds.right : bounds.left) - frame.left;
        start.y -= bounds.height / 2;
        normal = { x: direction, y: 0 };
      }
      const leader = canvasCurve({ point: start, normal }, { point: end, normal: { x: -normal.x, y: -normal.y } });
      const offscreen = x + width <= 0 || y + height <= 0 || x >= frame.width || y >= frame.height;
      placement.value = { node, start, end, leader, x, y, width, height, offscreen };
    });
});
watch([size, offset, () => props.zoom, () => props.clearance], () => geometry?.schedule(), { flush: 'post' });
onUnmounted(() => geometry?.stop());

function startGesture(event: PointerEvent, resize: boolean) {
  const current = placement.value;
  if (!current || gesture.value || event.button !== 0 || (event.target instanceof Element && event.target.closest('button'))) return;
  event.preventDefault();
  const handle = event.currentTarget as HTMLElement;
  handle.setPointerCapture(event.pointerId);
  const { x, y, width, height } = current;
  gesture.value = { pointer: event.pointerId, start: { x: event.clientX, y: event.clientY }, x, y, width, height, resize };
}

function moveGesture(event: PointerEvent) {
  const current = placement.value;
  const dragging = gesture.value;
  if (!dragging || !current || dragging.pointer !== event.pointerId) return;
  const dx = event.clientX - dragging.start.x, dy = event.clientY - dragging.start.y;
  const { x, y, width, height, resize } = dragging;
  if (resize) {
    size.value = { width: Math.max(240, width + dx), height: Math.max(165, height + dy) };
    return;
  }
  offset.value = { x: (x + dx - current.node.x) / props.zoom, y: (y + dy - current.node.y) / props.zoom };
}

function endGesture(event: PointerEvent) {
  if (gesture.value?.pointer === event.pointerId) gesture.value = undefined;
}

function leaveWindowFocus(event: FocusEvent) {
  windowFocused.value = event.relatedTarget instanceof Node && !!panel.value?.contains(event.relatedTarget);
}
</script>

<template>
  <Teleport v-if="placement && leaderLayer" :to="leaderLayer">
    <g class="node-source-leader" :class="{ highlighted }" :data-source-leader="step.id">
      <path :d="placement.leader" />
      <circle :cx="placement.start.x" :cy="placement.start.y" r="2.5" />
      <circle :cx="placement.end.x" :cy="placement.end.y" r="2.5" />
    </g>
  </Teleport>
  <section v-if="step.lines" v-show="placement" :id="id" ref="panel" class="loop-source-panel loop-node-source"
    :class="{ raised }" :data-source-for="step.id" :aria-labelledby="id + '-owner'" :inert="placement?.offscreen && !gesture"
    :style="placement && { left: placement.x + 'px', top: placement.y + 'px', width: placement.width + 'px', height: placement.height + 'px' }"
    @pointerdown.stop="emit('raise')" @pointermove.stop="moveGesture" @pointerup.stop="endGesture" @pointercancel.stop="endGesture"
    @lostpointercapture.stop="endGesture" @mousedown.stop @click.stop @dblclick.stop @wheel.stop
    @pointerenter="windowPointed = true" @pointerleave="windowPointed = false"
    @focusin="windowFocused = true; emit('raise')" @focusout="leaveWindowFocus" @keydown.esc.stop.prevent="emit('close')">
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
.node-source-leader { color: var(--edge); }
.node-source-leader.highlighted { color: var(--action); }
.node-source-leader path { stroke-width: 1.25; stroke-dasharray: 2 4; }
.node-source-leader circle { fill: var(--paper); stroke: currentColor; }
.loop-node-source {
  position: absolute; z-index: 1; pointer-events: auto; user-select: text;
  --corner-size: var(--corner-panel); border-radius: calc(var(--corner-size) * var(--corner-radius-scale)); corner-shape: squircle;
}
.loop-node-source.raised { z-index: 2; }
.loop-source-header { cursor: grab; touch-action: none; user-select: none; }
.loop-source-header:active { cursor: grabbing; }
.loop-source-header > div { min-width: 0; }
.loop-source-header strong { font-size: 14px; }
.loop-source-header p { overflow-wrap: anywhere; }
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
