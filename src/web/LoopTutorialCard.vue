<script setup lang="ts">
import { computed, onMounted, onUnmounted, ref, shallowRef, watch } from 'vue';
import type { TutorialStep } from '../core/loop-tutorial.js';
import { renderMarkdown } from './markdown.js';
import { translate, type Language } from './i18n.js';
import { canvasCards, canvasControls, watchCanvasGeometry } from './canvas-overlays.js';
import { calloutLeader, placeCallout, type CalloutPosition } from './tutorial-callout-position.js';

const props = defineProps<{
  step: TutorialStep; number: number; area: HTMLElement; language: Language;
  dragging: boolean; source: { id: string; title: string } | undefined;
}>();
defineEmits<{ source: [id: string] }>();
const root = ref<HTMLElement>(), copy = ref<HTMLElement>(), text = ref<HTMLElement>();
const body = computed(() => props.step.text && renderMarkdown(props.step.text));
const sourceLabel = computed(() => {
  const action = translate(props.language, 'loopCompareSource');
  return props.source && ('legend' in props.step.focus || props.source.id !== props.step.focus.node)
    ? action + ' · ' + props.source.title : action;
});
function scrollText(event: WheelEvent) {
  const code = event.target instanceof Element && event.target.closest('pre');
  if (clipped.value || code && code.scrollWidth > code.clientWidth) event.stopPropagation();
}
const placed = ref(false), clipped = ref(false);
const leader = shallowRef<ReturnType<typeof calloutLeader>>();
const softSelector = '.foreground-edges .edge-label:not(.awaiting-reveal), .foreground-edges g:not(.awaiting-reveal) > .route-band';
let position: CalloutPosition | undefined;
let geometry: ReturnType<typeof watchCanvasGeometry> | undefined;
const sizes = new Map<number, { height: number; fixed: number }>();
function invalidate() {
  sizes.clear();
  geometry?.schedule();
}

onMounted(() => {
  const layer = root.value!, content = copy.value!, area = props.area;
  const workspace = area.closest('.canvas-workspace')!;
  const controls = canvasControls + ', .loop-step-preview:popover-open';
  document.fonts.addEventListener('loadingdone', invalidate);
  window.addEventListener('resize', invalidate);
  geometry = watchCanvasGeometry(layer, workspace, content, [controls, canvasCards, softSelector].join(', '), elements => {
    const origin = area.getBoundingClientRect();
    const bounds = {
      left: Math.max(0, origin.left) + 16, right: Math.min(innerWidth, origin.right) - 16,
      top: Math.max(0, origin.top) + 16, bottom: Math.min(innerHeight, origin.bottom) - 16,
    };
    const focus = props.step.focus;
    const target = 'node' in focus ? '[data-step="' + CSS.escape(focus.node) + '"]' : '[data-legend="' + CSS.escape(focus.legend) + '"]';
    const anchor = area.querySelector(target)?.getBoundingClientRect();
    const card = bounds.right - bounds.left;
    const intersects = (r: DOMRectReadOnly) => r.width > 0 && r.height > 0 && r.right > bounds.left && r.left < bounds.right &&
      r.bottom > bounds.top && r.top < bounds.bottom;
    if (!anchor || card < 100 || bounds.bottom <= bounds.top) { placed.value = false; leader.value = undefined; return; }
    const important: DOMRectReadOnly[] = [], nodes: DOMRectReadOnly[] = [], soft: DOMRectReadOnly[] = [];
    for (const el of elements) {
      const rect = el.getBoundingClientRect();
      if (el instanceof SVGPathElement) {
        if (!el.getAttribute('d')) continue;
        const matrix = el.getScreenCTM(), length = el.getTotalLength();
        if (matrix) for (let i = 1; i < 8; i++) {
          const point = el.getPointAtLength(length * i / 8).matrixTransform(matrix);
          soft.push(new DOMRectReadOnly(point.x - 3, point.y - 3, 6, 6));
        }
      } else if (!intersects(rect)) continue;
      else if (el.matches(softSelector)) soft.push(rect);
      else {
        const padded = new DOMRectReadOnly(rect.left - 8, rect.top - 8, rect.width + 16, rect.height + 16);
        (el.matches(controls) ? important : nodes).push(padded);
      }
    }
    const readingArea = { ...bounds };
    // The sidebar owns its entire strip, including the blank part around the source panel.
    const inspector = workspace.querySelector('.canvas-workspace:not(.reader-stowed) .canvas-inspector')?.getBoundingClientRect();
    if (inspector && intersects(inspector)) readingArea.right = Math.min(readingArea.right, inspector.left - 16);
    const widths = [...new Set([320, 270, 218, 176].map(w => Math.min(w, readingArea.right - readingArea.left)))].filter(w => w >= 124);
    const all = [...important, ...nodes];
    let best: CalloutPosition | undefined;
    for (const blockers of [all, important]) {
      for (const width of widths) {
        const bodyEl = text.value;
        let size = sizes.get(width);
        if (!size) {
          content.style.width = width + 'px';
          if (bodyEl) bodyEl.style.maxHeight = '';
          size = { height: content.offsetHeight, fixed: content.offsetHeight - (bodyEl?.clientHeight ?? 0) };
          sizes.set(width, size);
        }
        const { height, fixed } = size;
        const minimum = Math.min(height, fixed + (bodyEl ? 46 : 0));
        const result = placeCallout(readingArea, anchor, blockers, blockers === all ? soft : [...soft, ...nodes],
          width, height, minimum, position?.side, props.dragging);
        if (result) {
          result.score += (widths[0]! - width) * .45;
          if (!best || result.score < best.score) best = result;
        }
      }
      if (best) break;
    }
    if (!best) { placed.value = false; leader.value = undefined; return; }
    position = best;
    content.style.width = best.width + 'px';
    content.style.left = best.x - origin.left + 'px';
    content.style.top = best.y - origin.top + 'px';
    const bodyEl = text.value;
    if (bodyEl) {
      bodyEl.style.maxHeight = Math.max(0, best.height - sizes.get(best.width)!.fixed) + 'px';
      clipped.value = best.height < sizes.get(best.width)!.height;
    } else clipped.value = false;
    const visible = anchor.left < readingArea.right && anchor.right > readingArea.left &&
      anchor.top < readingArea.bottom && anchor.bottom > readingArea.top;
    leader.value = visible ? calloutLeader(best, anchor, origin) : undefined;
    placed.value = true;
  });
});
watch([() => props.step, sourceLabel], invalidate, { flush: 'post' });
watch(() => props.dragging, () => geometry?.schedule(), { flush: 'post' });
onUnmounted(() => {
  geometry?.stop();
  document.fonts.removeEventListener('loadingdone', invalidate);
  window.removeEventListener('resize', invalidate);
});
</script>

<template>
  <div ref="root" class="tutorial-callout-layer" :class="{ placed }" @load.capture="invalidate">
    <svg v-if="leader" class="tutorial-leader" aria-hidden="true">
      <path :d="leader.path" />
      <circle :cx="leader.x" :cy="leader.y" r="2.5" />
    </svg>
    <article ref="copy" class="tutorial-card" :data-tutorial-step="step.id" :aria-label="step.title">
      <div :key="step.id" class="tutorial-voice" @pointerdown.stop @dblclick.stop>
        <h2>
          <span class="tutorial-voice-waves" aria-hidden="true"><i></i><i></i><i></i></span>
          <span><span class="tutorial-voice-number">{{ String(number).padStart(2, '0') }} · </span><span class="tutorial-voice-title">{{ step.title }}</span></span>
        </h2>
        <div v-if="body" ref="text" class="tutorial-text markdown" :class="{ clipped }" :tabindex="clipped ? 0 : undefined"
          @wheel="scrollText" v-html="body"></div>
        <button v-if="source" type="button" @click="$emit('source', source.id)">{{ sourceLabel }}</button>
      </div>
    </article>
  </div>
</template>

<style scoped>
.tutorial-callout-layer { position: absolute; inset: 0; z-index: 2; pointer-events: none; visibility: hidden; color: var(--text); }
.tutorial-callout-layer.placed { visibility: visible; }
.tutorial-leader { position: absolute; inset: 0; width: 100%; height: 100%; color: var(--action); }
.tutorial-leader path { fill: none; stroke: currentColor; stroke-width: 1.15; opacity: .55; }
.tutorial-leader circle { fill: currentColor; }
.tutorial-card { position: absolute; }
.tutorial-card::before {
  content: ''; position: absolute; inset: -18px -22px; background: var(--inset);
  mask-image: linear-gradient(90deg, transparent, #000 22px, #000 calc(100% - 22px), transparent),
    linear-gradient(transparent, #000 18px, #000 calc(100% - 18px), transparent);
  mask-composite: intersect;
}
.tutorial-voice { position: relative; display: grid; justify-items: start; gap: 5px; min-width: 0; }
h2 { display: flex; gap: 7px; margin: 0; color: var(--action); font-size: 12px; font-weight: 650; line-height: 1.45; overflow-wrap: anywhere; }
.tutorial-voice-waves { display: inline-flex; align-items: center; gap: 2px; height: 1.45em; flex: none; }
.tutorial-voice-waves i { width: 2px; border-radius: 2px; background: currentColor; opacity: .72; }
.tutorial-voice-waves i:nth-child(1) { height: 5px; }
.tutorial-voice-waves i:nth-child(2) { height: 10px; }
.tutorial-voice-waves i:nth-child(3) { height: 6px; }
.tutorial-voice-number { font-variant-numeric: tabular-nums; }
.tutorial-text { min-width: 0; width: 100%; font-size: 16px; line-height: 1.58; overflow-wrap: anywhere; }
.tutorial-text.clipped { pointer-events: auto; overflow: auto; overscroll-behavior: contain; }
.tutorial-text :deep(> *) { margin: 0 0 7px; }
.tutorial-text :deep(> :last-child) { margin-bottom: 0; }
.tutorial-text :deep(strong) { color: var(--action); }
.tutorial-text :deep(pre) { overflow: auto; }
h2, .tutorial-text :deep(> *), button { pointer-events: auto; user-select: text; }
button { max-width: 100%; padding: 2px 0; border: 0; background: transparent; color: var(--accent); text-align: start; font-size: 13px; }
button:hover { text-decoration: underline; }
@media (prefers-reduced-motion: no-preference) {
  .tutorial-voice { animation: tutorial-copy-in 380ms cubic-bezier(.2, .75, .25, 1) both; }
  @keyframes tutorial-copy-in { from { opacity: 0; translate: 0 5px; } }
  .tutorial-voice-waves i { animation: tutorial-wave 1.65s ease-in-out infinite; }
  .tutorial-voice-waves i:nth-child(2) { animation-delay: 220ms; }
  .tutorial-voice-waves i:nth-child(3) { animation-delay: 440ms; }
  @keyframes tutorial-wave {
    0%, 100% { transform: scaleY(.55); opacity: .5; }
    50% { transform: scaleY(1); opacity: .95; }
  }
}
</style>
