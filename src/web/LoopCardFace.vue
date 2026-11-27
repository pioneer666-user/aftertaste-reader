<script setup lang="ts">
import { computed, ref, watch, watchEffect } from 'vue';
import type { LoopCard } from '../core/loop-cards.js';
import { translate, type Language } from './i18n.js';
import { renderMarkdown } from './markdown.js';
import { highlightFence } from './source-highlight.js';

const props = defineProps<{ card: LoopCard; language: Language; full?: boolean }>();
const html = ref(''), body = ref<HTMLElement>(), expanded = ref(false), clipped = ref(false);
const markup = computed(() => renderMarkdown(props.card.body));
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
  const element = body.value;
  if (!element || !element.firstElementChild) return;
  const observer = new ResizeObserver(() => { clipped.value = element.scrollHeight > element.clientHeight + 1; });
  observer.observe(element);
  observer.observe(element.firstElementChild);
  cleanup(() => observer.disconnect());
}, { flush: 'post' });
</script>

<template>
  <article class="trade-face" :data-color="card.color" :data-face="card.id">
    <small>{{ card.category }}</small><strong>{{ card.name }}</strong>
    <div v-if="card.preview" class="face-value">{{ card.preview }}</div>
    <div ref="body" class="card-prose" :class="{ limited: !full && !expanded }"><div v-html="html"></div></div>
    <button v-if="!full && (clipped || expanded)" type="button" class="face-expand" :aria-expanded="expanded"
      @click="expanded = !expanded">{{ translate(language, expanded ? 'cardsLess' : 'cardsFull') }}</button>
  </article>
</template>
