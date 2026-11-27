<script setup lang="ts">
import { computed, nextTick, onUnmounted, ref, watch, watchEffect } from 'vue';
import type { LoopCard } from '../core/loop-cards.js';
import { translate, type Language } from './i18n.js';
import { cardCopyText, renderMarkdown } from './markdown.js';
import { highlightFence } from './source-highlight.js';

const props = defineProps<{ card: LoopCard; language: Language; full?: boolean }>();
const html = ref(''), content = ref<HTMLElement>(), expanded = ref(false), long = ref(false);
const markup = computed(() => renderMarkdown(props.card.body));
const copyText = computed(() => cardCopyText(props.card.body));
const copyState = ref<'ready' | 'copied' | 'manual'>('ready'), manual = ref<HTMLTextAreaElement>();
const copyLabel = computed(() => translate(props.language, 'cardsCopy') + ' · ' + props.card.name);
let resetCopy: number | undefined;
async function copyCard() {
  window.clearTimeout(resetCopy);
  try {
    await navigator.clipboard.writeText(copyText.value);
    copyState.value = 'copied';
    resetCopy = window.setTimeout(() => { copyState.value = 'ready'; }, 1800);
  } catch {
    copyState.value = 'manual';
    await nextTick();
    manual.value?.focus({ preventScroll: true });
    manual.value?.select();
  }
}
onUnmounted(() => window.clearTimeout(resetCopy));
const previewInBody = computed(() => {
  const preview = props.card.preview?.trim();
  if (!preview) return false;
  const template = document.createElement('template');
  template.innerHTML = markup.value;
  if ([...template.content.children].some(block => block.textContent?.trim() === preview)) return true;
  // Compare the original scalar spelling so quotes and numeric precision survive.
  return [...template.content.querySelectorAll('code.language-json')].some(code => {
    let found = false;
    try {
      JSON.parse(code.textContent ?? '', function (key, value, context?: { source?: string }) {
        if (key && !Array.isArray(this) && context?.source !== undefined) {
          found ||= [key, JSON.stringify(key)].some(name =>
            preview.startsWith(name + ':') && preview.slice(name.length + 1).trim() === context.source);
        }
        return value;
      });
    } catch { return false; }
    return found;
  });
});
const previewOnly = computed(() => !props.full && long.value && !expanded.value && !!props.card.preview);
watch(markup, async (raw, _, cleanup) => {
  html.value = raw;
  let current = true;
  cleanup(() => { current = false; });
  const template = document.createElement('template');
  template.innerHTML = raw;
  for (const code of template.content.querySelectorAll('pre > code[class^="language-"]')) {
    const lines = await highlightFence(code.className.slice(9), (code.textContent ?? '').split('\n'));
    if (!current) return;
    if (!lines) continue;
    code.replaceChildren();
    lines.forEach((parts, i) => {
      if (i) code.append('\n');
      for (const part of parts) {
        const span = document.createElement('span');
        if (part.className) span.className = part.className;
        span.textContent = part.text;
        code.append(span);
      }
    });
  }
  if (current) html.value = template.innerHTML;
}, { immediate: true });
watchEffect(cleanup => {
  const element = content.value;
  if (!element || props.full) return;
  const observer = new ResizeObserver(() => {
    long.value = element.offsetHeight > 8 * parseFloat(getComputedStyle(element).lineHeight) + 1;
  });
  observer.observe(element);
  cleanup(() => observer.disconnect());
}, { flush: 'post' });
</script>

<template>
  <article class="trade-face" :data-color="card.color" :data-face="card.id">
    <header class="face-heading">
      <strong>{{ card.name }}</strong><small>{{ card.category }}</small>
      <button v-if="!full" class="face-copy" type="button" :title="copyLabel" :aria-label="copyLabel" @click="copyCard">
        <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
          <path v-if="copyState === 'copied'" d="m4 12 5 5L20 6" />
          <g v-else><rect x="8" y="8" width="12" height="13" rx="2" /><path d="M15 5V4a1 1 0 0 0-1-1H5a2 2 0 0 0-2 2v10a1 1 0 0 0 1 1h1" /></g>
        </svg>
      </button>
    </header>
    <span v-if="!full" class="visually-hidden" role="status">{{ copyState === 'copied' ? translate(language, 'copied') : '' }}</span>
    <template v-if="copyState === 'manual'">
      <p role="alert">{{ translate(language, 'copyFailed') }}</p>
      <textarea ref="manual" class="face-copy-text" readonly rows="3" :aria-label="copyLabel" :value="copyText"></textarea>
    </template>
    <div v-if="card.preview && (full || previewOnly || !previewInBody)" class="face-value">{{ card.preview }}</div>
    <div class="card-prose" :class="{ limited: !full && !expanded, 'preview-only': previewOnly }" :inert="previewOnly">
      <div ref="content" v-html="html"></div>
    </div>
    <button v-if="!full && (long || expanded)" type="button" class="face-expand" :aria-expanded="expanded"
      @click="expanded = !expanded">{{ translate(language, expanded ? 'cardsLess' : 'cardsFull') }}</button>
  </article>
</template>
