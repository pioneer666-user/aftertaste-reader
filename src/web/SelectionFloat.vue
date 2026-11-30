<script setup lang="ts">
import { onMounted, onUnmounted, ref, watch } from 'vue';
import { fitFloatingAxis } from './floating-position.js';

const props = defineProps<{ anchor: { x: number; y: number }; topLayer?: boolean }>();
const panel = ref<HTMLElement>();
const keyboardLabel = ref(false);
let observer: ResizeObserver | undefined;

function place() {
  const element = panel.value;
  if (!element) return;
  const left = fitFloatingAxis(props.anchor.x, element.offsetWidth, window.innerWidth);
  const top = fitFloatingAxis(props.anchor.y, element.offsetHeight, window.innerHeight);
  const readingTop = element.closest('.reading-pane, .canvas-inspector')?.getBoundingClientRect().top ?? 0;
  element.classList.toggle('labels-below', top - readingTop < 48);
  element.classList.toggle('labels-inward', left > window.innerWidth / 2);
  element.style.left = left + 'px';
  element.style.top = top + 'px';
}

watch(() => props.anchor, place, { flush: 'post' });
onMounted(() => {
  if (!panel.value) return;
  if (props.topLayer) panel.value.showPopover();
  place();
  observer = new ResizeObserver(place);
  observer.observe(panel.value);
  window.addEventListener('resize', place);
});
onUnmounted(() => {
  observer?.disconnect();
  window.removeEventListener('resize', place);
});
</script>

<template>
  <div ref="panel" :popover="topLayer ? 'manual' : undefined" class="selection-float selection-actions"
    :class="{ 'keyboard-label': keyboardLabel }" @focusin="keyboardLabel = true" @pointermove="keyboardLabel = false">
    <slot />
  </div>
</template>

<style scoped>
.selection-actions {
  position: fixed;
  inset: auto;
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  margin: 0;
  padding: 1px 3px;
  border: 1px solid var(--control-rim);
  border-radius: 10px;
  corner-shape: squircle;
  overflow: visible;
  background: var(--panel);
  box-shadow: inset 0 1px color-mix(in srgb, var(--paper) 95%, transparent), 0 2px 7px color-mix(in srgb, var(--shadow-ink) 12%, transparent);
}
@supports (backdrop-filter: blur(4px)) {
  .selection-actions {
    background: linear-gradient(145deg, color-mix(in srgb, var(--paper) 52%, transparent), transparent 65%), color-mix(in srgb, var(--panel) 70%, transparent);
    backdrop-filter: blur(4px);
  }
}
@media (forced-colors: active) {
  .selection-actions { background: Canvas; border-color: ButtonText; backdrop-filter: none; }
}
.selection-actions :deep(.selection-float-action) {
  display: inline-grid;
  place-items: center;
  vertical-align: middle;
  width: 28px;
  height: 28px;
  min-height: 28px;
  background: transparent;
  color: var(--text);
  padding: 0;
}
.selection-actions :deep(.selection-float-action svg) { width: 16px; height: 16px; }
.selection-actions :deep(.selection-float-action:is(:hover, :focus-visible, [aria-expanded="true"])) {
  background: var(--hover);
  border-color: var(--control-rim);
}
@media (pointer: coarse) {
  .selection-actions :deep(.selection-float-action) { width: 44px; min-height: 44px; }
}
.selection-actions :deep(.selection-label) {
  display: none;
  position: absolute;
  inset: auto 0 calc(100% + 4px);
  padding: 4px;
  border: 1px solid var(--line);
  border-radius: 6px;
  background: var(--paper);
  color: var(--text);
  font-size: 12px;
  line-height: 1.4;
  white-space: normal;
  pointer-events: none;
}
.labels-below :deep(.selection-label) { inset-block: calc(100% + 4px) auto; }
.selection-actions :deep(.selection-float-action:is(:hover, :focus-visible) .selection-label) { display: block; }
.selection-actions:not(.keyboard-label):has(button:hover) :deep(button:not(:hover) .selection-label),
.keyboard-label:has(:focus-visible) :deep(button:not(:focus-visible) .selection-label) { display: none; }
.selection-actions:has(> button:only-of-type) :deep(.selection-label) {
  inset-inline: 0 auto;
  width: max-content;
  max-width: 13rem;
}
.selection-actions.labels-inward:has(> button:only-of-type) :deep(.selection-label) { inset-inline: auto 0; }
</style>
