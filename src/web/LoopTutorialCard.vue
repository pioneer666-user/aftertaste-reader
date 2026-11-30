<script setup lang="ts">
import { computed, ref, watch } from 'vue';
import type { TutorialStep } from '../core/loop-tutorial.js';
import type { CardBounds } from '../core/canvas-routing.js';
import type { ViewportTransform } from '@vue-flow/core';
import { renderMarkdown } from './markdown.js';
import { translate, type Language } from './i18n.js';

const props = defineProps<{
  step: TutorialStep; anchor: CardBounds; viewport: ViewportTransform; width: number; height: number; language: Language;
  preview: { title: string; explanation: string } | undefined; sourceId: string | undefined;
  dragging: boolean; cardsOpen: boolean; panelOpen: boolean; neighbors: CardBounds[]; clearance: number;
}>();
defineEmits<{ source: [id: string] }>();
const body = computed(() => props.step.text && renderMarkdown(props.step.text));
const explanation = computed(() => props.preview && renderMarkdown(props.preview.explanation));
const geometry = computed(() => {
  const { anchor, viewport: v, width, height } = props;
  const center = (anchor.x + anchor.width / 2) * v.zoom + v.x;
  const top = anchor.y * v.zoom + v.y, bottom = top + anchor.height * v.zoom;
  const size = Math.min(340, width - 24);
  if (size < 120 || center < 0 || (!props.panelOpen && center > width) || bottom < 0 || top > height) return;
  const left = Math.max(12, Math.min(width - size - 12, center - size / 2));
  let ceiling = props.cardsOpen ? 116 : 44, floor = height - props.clearance;
  for (const n of props.neighbors) {
    const x = n.x * v.zoom + v.x, y = n.y * v.zoom + v.y;
    if (x >= left + size || x + n.width * v.zoom <= left) continue;
    if (y + n.height * v.zoom <= top) ceiling = Math.max(ceiling, y + n.height * v.zoom + 6);
    if (y >= bottom) floor = Math.min(floor, y - 6);
  }
  return { left, size, top, bottom, ceiling, floor, above: top - ceiling - 10, below: floor - bottom - 10 };
});
const preferAbove = computed(() => !!geometry.value && (geometry.value.above >= 215 || geometry.value.above >= geometry.value.below));
const lockedAbove = ref(false);
watch(() => props.dragging, active => { if (active) lockedAbove.value = preferAbove.value; }, { flush: 'sync' });
const placement = computed(() => {
  const g = geometry.value;
  if (!g) return;
  const above = props.dragging ? lockedAbove.value : preferAbove.value;
  const maxHeight = Math.min(310, Math.max(76, above ? g.above : g.below));
  const y = above ? Math.min(g.floor, Math.max(g.ceiling + maxHeight, g.top - 10))
    : Math.max(g.ceiling, Math.min(g.floor - maxHeight, g.bottom + 10));
  return { left: g.left + 'px', top: y + 'px', width: g.size + 'px',
    maxHeight: maxHeight + 'px', transform: above ? 'translateY(-100%)' : undefined };
});
</script>
<template>
  <article v-if="placement" class="tutorial-card" :style="placement" :data-tutorial-step="step.id" :aria-label="step.title"
    @wheel.stop @pointerdown.stop @dblclick.stop>
    <div :key="step.id" class="tutorial-copy">
      <h2>{{ step.title }}</h2>
      <div v-if="body" class="markdown" v-html="body"></div>
      <details v-if="preview" open>
        <summary>{{ preview.title }}</summary>
        <div class="markdown" v-html="explanation"></div>
      </details>
      <button v-if="sourceId" type="button" @click="$emit('source', sourceId)">{{ translate(language, 'loopCompareSource') }}</button>
    </div>
  </article>
</template>
<style scoped>
.tutorial-card {
  position: absolute; z-index: 2; box-sizing: border-box; padding: 14px 18px; overflow: auto; overscroll-behavior: contain;
  background: var(--paper); color: var(--text); border: 1px solid var(--line); border-inline-start: 3px solid var(--action);
  --corner-size: var(--corner-control); border-radius: calc(var(--corner-size) * var(--corner-radius-scale)); corner-shape: squircle;
  box-shadow: 0 4px 12px color-mix(in srgb, var(--shadow-ink) 12%, transparent);
}
h2 { margin: 0; font-size: 17px; line-height: 1.4; }
@media (prefers-reduced-motion: no-preference) {
  .tutorial-copy { animation: tutorial-copy-in 180ms ease-out; }
  @keyframes tutorial-copy-in { from { opacity: .3; translate: 0 3px; } }
}
.markdown { font-size: 14px; line-height: 1.6; overflow-wrap: anywhere; }
.markdown :deep(> *) { margin: 6px 0 0; }
details { margin-top: 10px; padding-top: 8px; border-top: 1px solid var(--line); }
summary { cursor: pointer; font-weight: 600; }
button { margin-top: 8px; color: var(--accent); }
</style>
