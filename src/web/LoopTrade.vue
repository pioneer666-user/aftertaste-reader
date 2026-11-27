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
    <section><h3>{{ t(trade.input.use === 'show' ? 'cardsShow' : 'cardsConsume') }}</h3>
      <LoopCardFace :card="faces.get(trade.input.card)!" :language="language" /></section>
    <section><h3>{{ t(trade.outputs.length ? 'cardsReceive' : 'cardsDestination') }}</h3>
      <LoopCardFace v-for="id in trade.outputs" :key="id" :card="faces.get(id)!" :language="language" />
      <p v-if="trade.destination" class="trade-destination">{{ trade.destination }}</p></section>
  </div>
  <footer><button @click="emit('cancel')">{{ t('cardsCancel') }}</button><button class="accept" @click="emit('confirm')">{{ t('cardsConfirm') }}</button></footer>
</template>
