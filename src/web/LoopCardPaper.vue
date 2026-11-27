<script setup lang="ts">
import type { LoopCard } from '../core/loop-cards.js';
defineProps<{ card: LoopCard }>();
</script>
<template>
  <span class="token-paper">
    <span class="token-title">
      <svg viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
        <path v-if="card.color === 'yellow'" d="m8 1.8 6.4 11.5H1.6z M8 5.7v3.5 M8 11.2h.01"/>
        <path v-else-if="card.color === 'green'" d="M12 7v5.5a1 1 0 0 1-1 1h-8a1 1 0 0 1-1-1v-8a1 1 0 0 1 1-1h6 M5 7.5l2.5 2.5L14 3"/>
        <path v-else-if="card.color === 'red'" d="M5.3 1.5h5.4l3.8 3.8v5.4l-3.8 3.8H5.3l-3.8-3.8V5.3z M8 4.6v4.6 M8 11.6h.01"/>
        <path v-else d="M2 4h12v9H2z M2.5 5l5.5 4 5.5-4"/>
      </svg>
      <b>{{ card.name }}</b>
    </span>
    <span class="token-meta"><span>{{ card.category }}</span><i aria-hidden="true"/></span>
  </span>
</template>
