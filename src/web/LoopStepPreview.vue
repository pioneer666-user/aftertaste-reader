<script setup lang="ts">
import { computed, ref, watchPostEffect } from 'vue';
import { renderMarkdown } from './markdown.js';
import { translate, type Language } from './i18n.js';
import { previewSize } from './attached-panels.js';

const props = defineProps<{ stepId: string; explanation: string; language: Language; leaving: boolean; id: string }>();
const html = computed(() => renderMarkdown(props.explanation));
const body = ref<HTMLElement>();
const clipped = ref(false);
const inView = ref(false);
watchPostEffect(onCleanup => {
  const content = body.value;
  if (!content?.firstElementChild) return;
  const measure = () => { clipped.value = content.scrollHeight > previewSize.height - 22; };
  const resize = new ResizeObserver(measure);
  resize.observe(content.firstElementChild);
  measure();
  const intersection = new IntersectionObserver(([entry]) => {
    inView.value = !!entry && entry.intersectionRect.width > 0 && entry.intersectionRect.height > 0;
  }, { threshold: [0, Number.EPSILON] });
  intersection.observe(content);
  onCleanup(() => { resize.disconnect(); intersection.disconnect(); });
});
</script>

<template>
  <div :id="id" class="loop-step-preview nodrag nopan nowheel" :data-preview-for="stepId" :class="{ leaving, clipped }"
    :style="{ width: previewSize.width + 'px', '--preview-gap': previewSize.gap + 'px', '--preview-height': previewSize.height + 'px' }"
    role="region" :aria-label="translate(language, 'loopStepExplanation')"
    @pointerdown.stop @mousedown.stop @click.stop @dblclick.stop @wheel.stop>
    <div class="preview-motion">
      <div class="preview-paper">
        <div ref="body" class="preview-body" :inert="!inView" :tabindex="clipped ? 0 : undefined"><div class="markdown" v-html="html"></div></div>
        <small v-if="clipped">{{ translate(language, 'loopPreviewMore') }}</small>
      </div>
    </div>
  </div>
</template>

<style scoped>
.loop-step-preview {
  position: absolute; left: 50%; bottom: 100%; transform: translateX(-50%);
  color: var(--text); text-align: start; cursor: auto; user-select: text;
}
.preview-motion { position: relative; padding-bottom: var(--preview-gap); filter: drop-shadow(0 3px 7px color-mix(in srgb, var(--shadow-ink) 15%, transparent)); }
.preview-motion::after {
  content: ''; position: absolute; bottom: 0; left: calc(50% - 8px); pointer-events: none;
  border: 8px solid transparent; border-top-color: var(--paper); border-bottom: 0;
}
.preview-paper {
  position: relative; overflow: hidden; color: var(--text); background: var(--paper); padding: 11px 15px;
  --corner-size: var(--corner-control); border-radius: calc(var(--corner-size) * var(--corner-radius-scale)); corner-shape: squircle;
}
.preview-paper::before { content: ''; position: absolute; inset: 0 auto 0 0; width: 3px; background: var(--action); }
.preview-body { overflow: auto; overscroll-behavior: contain; max-height: calc(var(--preview-height) - 22px); }
.clipped .preview-body { max-height: calc(var(--preview-height) - 42px); }
.preview-body .markdown { font-size: 15px; line-height: 1.55; }
.preview-body :deep(.markdown > *) { margin-block: 0 6px; }
.preview-body :deep(.markdown > :last-child) { margin-bottom: 0; }
.preview-body :deep(.markdown pre) { padding: 8px; }
.preview-paper small { display: block; padding-top: 4px; color: var(--secondary); font-size: 12px; line-height: 16px; }
@media (prefers-reduced-motion: no-preference) {
  .loop-step-preview { transition: translate 140ms var(--canvas-ease-out, ease-out); }
  .preview-motion { transition: opacity 150ms ease-out; }
  .leaving .preview-motion { opacity: 0; transition: opacity 100ms ease-in; }
  @starting-style { .preview-motion { opacity: 0; } }
}
</style>
