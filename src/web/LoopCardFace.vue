<script setup lang="ts">
import { computed, ref, watch, watchEffect } from 'vue';
import type { LoopCard } from '../core/loop-cards.js';
import { translate, type Language } from './i18n.js';
import { renderMarkdown } from './markdown.js';
import { highlightFence } from './source-highlight.js';

const props = defineProps<{ card: LoopCard; language: Language; full?: boolean }>();
const html = ref(''), content = ref<HTMLElement>(), expanded = ref(false), long = ref(false);
const markup = computed(() => renderMarkdown(props.card.body));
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
    <header class="face-heading"><strong>{{ card.name }}</strong><small>{{ card.category }}</small></header>
    <div v-if="card.preview && (full || previewOnly || !previewInBody)" class="face-value">{{ card.preview }}</div>
    <div class="card-prose" :class="{ limited: !full && !expanded, 'preview-only': previewOnly }" :inert="previewOnly">
      <div ref="content" v-html="html"></div>
    </div>
    <button v-if="!full && (long || expanded)" type="button" class="face-expand" :aria-expanded="expanded"
      @click="expanded = !expanded">{{ translate(language, expanded ? 'cardsLess' : 'cardsFull') }}</button>
  </article>
</template>
