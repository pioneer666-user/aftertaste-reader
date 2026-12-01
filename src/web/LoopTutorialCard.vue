<script setup lang="ts">
import { computed, ref, shallowRef, watchPostEffect } from 'vue';
import type { Point } from '../core/canvas-layout.js';
import type { CardBounds } from '../core/canvas-routing.js';
import type { TutorialStep } from '../core/loop-tutorial.js';
import { renderMarkdown } from './markdown.js';
import { translate, type Language } from './i18n.js';
import { attachedBounds, attachedLeader, canvasDrag, overlapsCanvas, placeTutorial, tutorialFadeX, tutorialWidth } from './attached-panels.js';

const props = defineProps<{
  step: TutorialStep; number: number; language: Language; anchor: CardBounds | undefined;
  area: CardBounds; visibleArea: CardBounds; zoom: number; framing: boolean;
  source: { id: string; title: string } | undefined;
}>();
const emit = defineEmits<{ source: [id: string] }>();
const offset = defineModel<Point | undefined>('offset', { required: true });
const card = ref<HTMLElement>(), text = ref<HTMLElement>();
const size = shallowRef({ width: tutorialWidth, height: 0 });
const clipped = ref(false);
const gesture = shallowRef<{ pointer: number; start: Point; offset: Point }>();
const body = computed(() => props.step.text && renderMarkdown(props.step.text));
const sourceLabel = computed(() => {
  const action = translate(props.language, 'loopCompareSource');
  return props.source && ('legend' in props.step.focus || props.source.id !== props.step.focus.node)
    ? action + ' · ' + props.source.title : action;
});
const box = computed(() => props.anchor && offset.value && attachedBounds(props.anchor, offset.value, size.value));
const leader = computed(() => box.value && props.anchor && attachedLeader(props.anchor, box.value));
const offscreen = computed(() => !!box.value && !overlapsCanvas(box.value, props.visibleArea));

watchPostEffect(onCleanup => {
  const element = card.value;
  if (!element) return;
  const measure = () => { size.value = { width: tutorialWidth, height: element.offsetHeight }; };
  const observer = new ResizeObserver(measure);
  observer.observe(element);
  measure();
  onCleanup(() => observer.disconnect());
});
watchPostEffect(() => {
  if (!offset.value && !props.framing && props.anchor && size.value.height && props.area.width > 0 && props.area.height > 0) {
    offset.value = placeTutorial(props.area, props.anchor, size.value, 'node' in props.step.focus);
  }
});
watchPostEffect(onCleanup => {
  const element = text.value;
  if (!element?.firstElementChild) return;
  const measure = () => { clipped.value = element.scrollHeight > element.clientHeight; };
  const observer = new ResizeObserver(measure);
  observer.observe(element);
  observer.observe(element.firstElementChild);
  measure();
  onCleanup(() => observer.disconnect());
});

function startDrag(event: PointerEvent) {
  if (event.button !== 0 || gesture.value || !offset.value) return;
  event.preventDefault();
  (event.currentTarget as HTMLElement).setPointerCapture(event.pointerId);
  gesture.value = { pointer: event.pointerId, start: { x: event.clientX, y: event.clientY }, offset: offset.value };
}
function moveDrag(event: PointerEvent) {
  const drag = gesture.value;
  if (drag?.pointer !== event.pointerId) return;
  const delta = canvasDrag({ x: event.clientX, y: event.clientY }, drag.start, props.zoom);
  offset.value = { x: drag.offset.x + delta.x, y: drag.offset.y + delta.y };
}
function endDrag(event: PointerEvent) {
  if (gesture.value?.pointer === event.pointerId) gesture.value = undefined;
}
</script>

<template>
  <div class="tutorial-callout-layer attachment-plane">
    <svg v-if="leader" class="tutorial-leader" aria-hidden="true">
      <path :d="leader.path" />
      <circle :cx="leader.start.x" :cy="leader.start.y" r="2.5" />
    </svg>
    <article ref="card" class="tutorial-card" :class="{ placed: box }" :data-tutorial-step="step.id" :aria-label="step.title"
      :style="{ width: tutorialWidth + 'px', left: box && box.x + 'px', top: box && box.y + 'px', '--tutorial-fade-x': tutorialFadeX + 'px' }"
      :inert="offscreen && !gesture" @pointerdown.stop @mousedown.stop @click.stop @dblclick.stop @wheel.stop
      @pointermove.stop="moveDrag" @pointerup.stop="endDrag" @pointercancel.stop="endDrag" @lostpointercapture.stop="endDrag">
      <div class="tutorial-voice">
        <h2 @pointerdown="startDrag">
          <span class="tutorial-voice-waves" aria-hidden="true"><i></i><i></i><i></i></span>
          <span :key="step.id"><span class="tutorial-voice-number">{{ String(number).padStart(2, '0') }} · </span><span class="tutorial-voice-title">{{ step.title }}</span></span>
        </h2>
        <div v-if="body" :key="step.id" ref="text" class="tutorial-text" :tabindex="clipped ? 0 : undefined">
          <div class="markdown" v-html="body"></div>
        </div>
        <button v-if="source" type="button" @click="emit('source', source.id)">{{ sourceLabel }}</button>
      </div>
    </article>
  </div>
</template>

<style scoped>
.tutorial-callout-layer { z-index: 4; color: var(--text); }
.tutorial-leader { position: absolute; inset: 0; width: 100%; height: 100%; overflow: visible; color: var(--action); }
.tutorial-leader path { fill: none; stroke: currentColor; stroke-width: 1.15; opacity: .55; }
.tutorial-leader circle { fill: currentColor; }
.tutorial-card { position: absolute; visibility: hidden; }
.tutorial-card.placed { visibility: visible; pointer-events: auto; }
.tutorial-card::before {
  content: ''; position: absolute; inset: -18px calc(0px - var(--tutorial-fade-x)); background: var(--inset);
  mask-image: linear-gradient(90deg, transparent, #000 var(--tutorial-fade-x), #000 calc(100% - var(--tutorial-fade-x)), transparent),
    linear-gradient(transparent, #000 18px, #000 calc(100% - 18px), transparent);
  mask-composite: intersect; pointer-events: none;
}
.tutorial-voice { position: relative; display: grid; justify-items: start; gap: 5px; min-width: 0; }
h2 { display: flex; gap: 7px; margin: 0; color: var(--action); cursor: grab; touch-action: none; user-select: none; font-size: 12px; font-weight: 650; line-height: 1.45; overflow-wrap: anywhere; }
.tutorial-voice-waves { display: inline-flex; align-items: center; gap: 2px; height: 1.45em; flex: none; }
.tutorial-voice-waves i { width: 2px; border-radius: 2px; background: currentColor; opacity: .72; }
.tutorial-voice-waves i:nth-child(1) { height: 5px; }
.tutorial-voice-waves i:nth-child(2) { height: 10px; }
.tutorial-voice-waves i:nth-child(3) { height: 6px; }
.tutorial-voice-number { font-variant-numeric: tabular-nums; }
.tutorial-text { min-width: 0; width: 100%; font-size: 16px; line-height: 1.58; overflow-wrap: anywhere; }
h2:active { cursor: grabbing; }
.tutorial-text { overflow: auto; overscroll-behavior: contain; max-height: 230px; user-select: text; }
.tutorial-text :deep(.markdown > *) { margin: 0 0 7px; }
.tutorial-text :deep(.markdown > :last-child) { margin-bottom: 0; }
.tutorial-text :deep(strong) { color: var(--action); }
.tutorial-text :deep(pre) { overflow: auto; }
button { max-width: 100%; padding: 2px 0; border: 0; background: transparent; color: var(--accent); text-align: start; font-size: 13px; }
button:hover { text-decoration: underline; }
@media (prefers-reduced-motion: no-preference) {
  .tutorial-text { animation: tutorial-copy-in 380ms cubic-bezier(.2, .75, .25, 1) both; }
  @keyframes tutorial-copy-in { from { opacity: 0; } }
  .tutorial-voice-waves i { animation: tutorial-wave 1.65s ease-in-out infinite; }
  .tutorial-voice-waves i:nth-child(2) { animation-delay: 220ms; }
  .tutorial-voice-waves i:nth-child(3) { animation-delay: 440ms; }
  @keyframes tutorial-wave {
    0%, 100% { transform: scaleY(.55); opacity: .5; }
    50% { transform: scaleY(1); opacity: .95; }
  }
}
</style>
