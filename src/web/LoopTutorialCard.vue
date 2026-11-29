<script setup lang="ts">
import { computed } from 'vue';
import type { TutorialStep } from '../core/loop-tutorial.js';
import type { CardBounds } from '../core/canvas-routing.js';
import type { ViewportTransform } from '@vue-flow/core';
import { renderMarkdown } from './markdown.js';
import { translate, type Language } from './i18n.js';

const props = defineProps<{
  step: TutorialStep; anchor: CardBounds; viewport: ViewportTransform; width: number; height: number; language: Language;
  preview: { title: string; explanation: string } | undefined; sourceId: string | undefined;
}>();
defineEmits<{ source: [id: string] }>();
const body = computed(() => props.step.text && renderMarkdown(props.step.text));
const explanation = computed(() => props.preview && renderMarkdown(props.preview.explanation));
const placement = computed(() => {
  const { anchor, viewport: v, width, height } = props;
  const center = (anchor.x + anchor.width / 2) * v.zoom + v.x;
  const top = anchor.y * v.zoom + v.y, bottom = top + anchor.height * v.zoom;
  const size = Math.min(340, width - 24);
  if (size < 120 || center < 0 || center > width || bottom < 0 || top > height) return;
  const left = Math.max(12, Math.min(width - size - 12, center - size / 2));
  const above = top > 220 || top > height - bottom;
  const space = above ? top - 55 : height - bottom - 45;
  if (space < 65) return;
  return { left: left + 'px', top: (above ? top - 10 : bottom + 10) + 'px', width: size + 'px',
    maxHeight: Math.min(310, space) + 'px', transform: above ? 'translateY(-100%)' : undefined };
});
</script>
<template>
  <article v-if="placement" class="tutorial-card" :style="placement" :data-tutorial-step="step.id" :aria-label="step.title"
    @wheel.stop @pointerdown.stop @dblclick.stop>
    <h2>{{ step.title }}</h2>
    <div v-if="body" class="markdown" v-html="body"></div>
    <details v-if="preview" open>
      <summary>{{ preview.title }}</summary>
      <div class="markdown" v-html="explanation"></div>
    </details>
    <button v-if="sourceId" type="button" @click="$emit('source', sourceId)">{{ translate(language, 'loopCompareSource') }}</button>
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
.markdown { font-size: 14px; line-height: 1.6; overflow-wrap: anywhere; }
.markdown :deep(> *) { margin: 6px 0 0; }
details { margin-top: 10px; padding-top: 8px; border-top: 1px solid var(--line); }
summary { cursor: pointer; font-weight: 600; }
button { margin-top: 8px; color: var(--accent); }
</style>
