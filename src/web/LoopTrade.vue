<script setup lang="ts">
import type { LoopCard, LoopTrade } from '../core/loop-cards.js';
import { translate, type Language } from './i18n.js';
import LoopCardFace from './LoopCardFace.vue';
const props = defineProps<{ trade: LoopTrade; title: string; faces: Map<string, LoopCard>; language: Language }>();
const emit = defineEmits<{ cancel: []; confirm: [] }>();
const t = (key: string) => translate(props.language, key);
</script>
<template>
  <header class="trade-heading"><h2>{{ title }}</h2></header>
  <div v-if="trade.input" class="trade-columns">
    <section>
      <h3>{{ t(trade.input.use === 'show' ? 'cardsShow' : 'cardsConsume') }}</h3>
      <div class="trade-stack"><LoopCardFace :card="faces.get(trade.input.card)!" :language="language" /></div>
    </section>
    <button type="button" class="trade-arrow" :aria-label="t('cardsConfirm')" :title="t('cardsConfirm')" @click="emit('confirm')">
      <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.3" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
        <path v-if="trade.input.use === 'show'" d="M5 12h14 M12 5l7 7-7 7" />
        <path v-else d="M17 2l4 4-4 4 M3 11v-1a4 4 0 0 1 4-4h14 M7 22l-4-4 4-4 M21 13v1a4 4 0 0 1-4 4H3" />
      </svg>
    </button>
    <section>
      <h3>{{ t(trade.outputs.length ? 'cardsReceive' : 'cardsDestination') }}</h3>
      <div class="trade-stack">
        <LoopCardFace v-for="id in trade.outputs" :key="id" :card="faces.get(id)!" :language="language" />
        <p v-if="trade.destination" class="trade-destination">{{ trade.destination }}</p>
      </div>
    </section>
  </div>
  <footer><button @click="emit('cancel')">{{ t('cardsCancel') }}</button><button class="accept" @click="emit('confirm')">{{ t('cardsConfirm') }}</button></footer>
</template>
