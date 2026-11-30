<script setup lang="ts">
import { shallowRef, watch } from 'vue';
import type { ReadingLoop } from '../application/loops.js';
import { problemText, translate, type Language } from './i18n.js';
import { highlightSource } from './source-highlight.js';

const props = defineProps<{ source: ReadingLoop['sources'][number] | undefined; path: string; start: number; language: Language }>();
const tokens = shallowRef<Awaited<ReturnType<typeof highlightSource>>>();
watch([() => props.source, () => props.path], async ([source, path], _, cleanup) => {
  tokens.value = undefined;
  if (source?.status !== 'available') return;
  let current = true;
  cleanup(() => { current = false; });
  const result = await highlightSource(path, source.lines);
  if (current) tokens.value = result;
}, { immediate: true });
</script>

<template>
  <div v-if="source?.status === 'available'" class="source-scroll source-pane" tabindex="0" role="region" :aria-label="translate(language, 'sourceScroll')">
    <pre><code><span v-for="(line, index) in source.lines" :key="index" class="source-line"><span class="line-number" aria-hidden="true">{{ start + index }}</span><span v-if="tokens"><span v-for="(part, i) in tokens[index]" :key="i" :class="part.className">{{ part.text }}</span></span><span v-else>{{ line }}</span>{{ '\n' }}</span></code></pre>
  </div>
  <div v-else-if="source?.status === 'unavailable'" role="alert" class="canvas-problem">
    <strong>{{ translate(language, 'unavailable') }}</strong>
    <p>{{ problemText(language, source.error).message }} {{ problemText(language, source.error).nextStep }}</p>
    <code>{{ source.error.code }} · {{ source.error.context.repositoryRoot }}</code>
  </div>
</template>
