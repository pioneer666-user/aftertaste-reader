<script setup lang="ts">
import { computed, ref, shallowRef, watchPostEffect } from 'vue';
import type { ReadingLoop } from '../application/loops.js';
import type { SavedNode } from '../core/loops.js';
import type { Point, Size } from '../core/canvas-layout.js';
import type { CardBounds } from '../core/canvas-routing.js';
import LoopSourceBody from './LoopSourceBody.vue';
import { attachedBounds, attachedLeader, canvasDrag, overlapsCanvas, placeSource, resizeSource, sourceSize } from './attached-panels.js';
import { translate, type Language } from './i18n.js';

const props = defineProps<{
  id: string; step: SavedNode; source: ReadingLoop['sources'][number]; commit: string; language: Language;
  anchor: CardBounds | undefined; note: CardBounds | undefined; area: CardBounds | undefined; visibleArea: CardBounds;
  zoom: number; raised: boolean; highlighted: boolean;
  leaderBack: SVGSVGElement | undefined; leaderFront: SVGSVGElement | undefined;
}>();
const emit = defineEmits<{ close: []; raise: [] }>();
const panel = ref<HTMLElement>();
const closeButton = ref<HTMLButtonElement>();
const t = (key: string) => translate(props.language, key);
const size = shallowRef(sourceSize);
const offset = shallowRef<Point>();
const windowPointed = ref(false);
const windowFocused = ref(false);
const highlighted = computed(() => props.highlighted || windowPointed.value || windowFocused.value);
const leaderLayer = computed(() => highlighted.value ? props.leaderFront : props.leaderBack);
const box = computed(() => props.anchor && offset.value && attachedBounds(props.anchor, offset.value, size.value));
const leader = computed(() => box.value && props.anchor && attachedLeader(props.anchor, box.value));
const offscreen = computed(() => !!box.value && !overlapsCanvas(box.value, props.visibleArea));
const gesture = shallowRef<{ pointer: number; start: Point; offset: Point; size: Size; resize: boolean }>();
defineExpose({ focusClose: () => closeButton.value?.focus({ preventScroll: true }) });

watchPostEffect(() => {
  if (!offset.value && props.anchor && props.area) {
    offset.value = placeSource(props.area, props.anchor, props.note);
  }
});

function startGesture(event: PointerEvent, resize: boolean) {
  if (!offset.value || gesture.value || event.button !== 0 || (event.target instanceof Element && event.target.closest('button'))) return;
  event.preventDefault();
  (event.currentTarget as HTMLElement).setPointerCapture(event.pointerId);
  gesture.value = { pointer: event.pointerId, start: { x: event.clientX, y: event.clientY }, offset: offset.value, size: size.value, resize };
}

function moveGesture(event: PointerEvent) {
  const drag = gesture.value;
  if (drag?.pointer !== event.pointerId) return;
  const delta = canvasDrag({ x: event.clientX, y: event.clientY }, drag.start, props.zoom);
  if (drag.resize) size.value = resizeSource(drag.size, delta);
  else offset.value = { x: drag.offset.x + delta.x, y: drag.offset.y + delta.y };
}

function endGesture(event: PointerEvent) {
  if (gesture.value?.pointer === event.pointerId) gesture.value = undefined;
}

function leaveWindowFocus(event: FocusEvent) {
  windowFocused.value = event.relatedTarget instanceof Node && !!panel.value?.contains(event.relatedTarget);
}
</script>

<template>
  <Teleport v-if="leader && leaderLayer" :to="leaderLayer">
    <g class="node-source-leader" :class="{ highlighted }" :data-source-leader="step.id">
      <path :d="leader.path" />
      <circle :cx="leader.start.x" :cy="leader.start.y" r="2.5" />
      <circle :cx="leader.end.x" :cy="leader.end.y" r="2.5" />
    </g>
  </Teleport>
  <section v-if="step.lines" v-show="box" :id="id" ref="panel" class="loop-source-panel loop-node-source"
    :class="{ raised }" :data-source-for="step.id" :aria-labelledby="id + '-owner'" :inert="offscreen && !gesture"
    :style="box && { left: box.x + 'px', top: box.y + 'px', width: box.width + 'px', height: box.height + 'px' }"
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
