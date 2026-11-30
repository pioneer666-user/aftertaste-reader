<script setup lang="ts">
import { computed, nextTick, onUnmounted, ref, watch, watchEffect } from 'vue';
import type { LoopCards, LoopTrade as TradeRule } from '../core/loop-cards.js';
import type { TutorialStep } from '../core/loop-tutorial.js';
import { translate, type Language } from './i18n.js';
import LoopCardFace from './LoopCardFace.vue';
import LoopTrade from './LoopTrade.vue';
import LoopCardPaper from './LoopCardPaper.vue';
import { useLoopRope } from './loop-rope.js';
import { playCardSound } from './loop-card-sounds.js';
import './loop-cards.css';

const props = defineProps<{ deck: LoopCards; graph: HTMLElement; visible: boolean; language: Language; clearance: number }>();
const emit = defineEmits<{ busy: [value: boolean]; advance: [] }>();
const t = (key: string) => translate(props.language, key);
const layer = ref<HTMLElement>(), dialog = ref<HTMLElement>();
const faces = computed(() => new Map(props.deck.cards.map(card => [card.id, card])));
const hand = ref(new Map<string, number>()), ground = ref(new Map<string, string>());
const full = ref(''), pending = ref<TradeRule>();
const drag = ref<{ id: string; pointer: number; startX: number; startY: number; x: number; y: number; tilt: number; moved: boolean }>();
const reduced = () => matchMedia('(prefers-reduced-motion: reduce)').matches;
const clamp = (n: number, min: number, max: number) => Math.max(min, Math.min(n, max));
type StepBox = { x: number; y: number; w: number; h: number };
const steps = ref(new Map<string, StepBox>()), size = ref({ w: 0, h: 0 }), dialogSize = ref({ w: 0, h: 0 });
const stepElement = (node: string) => props.graph.querySelector<HTMLElement>('[data-step="' + CSS.escape(node) + '"]');
const token = (id: string) => layer.value?.querySelector<HTMLButtonElement>('[data-token="' + CSS.escape(id) + '"]');
function inView(box: StepBox | undefined): box is StepBox {
  return !!box && box.x + box.w > 0 && box.x < size.value.w && box.y + box.h > 0 && box.y < size.value.h;
}
const heldId = computed(() => drag.value?.moved && hand.value.has(drag.value.id) ? drag.value.id : undefined);
const matches = computed(() => {
  const targets = new Map<string, TradeRule>();
  if (heldId.value) for (const rule of props.deck.trades) {
    if (rule.input?.card === heldId.value && inView(steps.value.get(rule.node))) targets.set(rule.node, rule);
  }
  return targets;
});
const track = ref<HTMLElement>(), trackWidth = ref(1);
const issued = ref(new Set<string>());
const cue = ref<TradeRule>();
const completed = ref(false), playing = ref(false);
const phase = ref<'input' | 'issue' | 'ground' | 'compare' | 'confirm' | 'result'>();
const guideNode = computed(() => !completed.value ? cue.value?.node : undefined);
const result = ref<{ rule: string; text: string; serial: number }>();
const deposit = ref<{ card: string; x: number; y: number }>();
const sourceCards = (node: string) => [...new Set(props.deck.trades.filter(rule => !rule.input && rule.node === node).flatMap(rule => rule.outputs))];
// Once dealt, a card leaves this visit's pickup list even if the reader later spends it.
let awaitingPickup: Set<string> | undefined;
let skipping = false, serial = 0, epoch = 0, timer = 0, settledAt = 0, groundReady = 0;
const flights = new Set<Animation>();
function trackFlight(flight: Animation) {
  flights.add(flight);
  const forget = () => flights.delete(flight);
  flight.addEventListener('finish', forget, { once: true });
  flight.addEventListener('cancel', forget, { once: true });
  return flight;
}
function afterRender(action: () => void) {
  const visit = epoch;
  void nextTick(() => { if (visit === epoch) action(); });
}
function stopPlaying() {
  clearTimeout(timer);
  skipping = false;
  playing.value = false;
  phase.value = undefined;
}
function interrupt() {
  epoch++;
  stopPlaying();
  drag.value = undefined;
  for (const flight of flights) flight.cancel();
  flights.clear();
  deposit.value = undefined;
  rope.settle();
}
function leaveStep() {
  if (pending.value?.input && !hand.value.has(pending.value.input.card)) close(false);
  interrupt();
  cue.value = undefined;
  awaitingPickup = undefined;
  completed.value = false;
  result.value = undefined;
}
function enterStep(step: TutorialStep, forward: boolean) {
  const retained = forward ? new Map(hand.value) : undefined;
  leaveStep();
  arrange(step.hand ?? [], retained);
  cue.value = props.deck.trades.find(rule => rule.id === step.trade?.id);
  if (step.trade?.mode === 'compare') openTrade(cue.value!);
}
function openTrade(trade: TradeRule) {
  pending.value = trade;
  if (!playing.value) afterRender(() => { if (pending.value === trade) dialog.value?.focus({ preventScroll: true }); });
}
function dropStep(x: number, y: number) {
  const step = document.elementFromPoint(x, y)?.closest<HTMLElement>('.loop-node');
  return step && props.graph.contains(step) ? step.dataset.step : undefined;
}
const hovered = ref<string>();
watchEffect(() => {
  const d = drag.value;
  const node = d && matches.value.size ? dropStep(d.x, d.y) : undefined;
  hovered.value = node && matches.value.has(node) ? node : undefined;
}, { flush: 'post' });
function landing(x: number, y: number, id: string) {
  const line = track.value?.getBoundingClientRect();
  if (!line || line.width <= 0 || x < line.left - 24 || x > line.right + 24 || y < line.top - 10 || y > line.top + 132) return;
  if (dropStep(x, y)) return;
  const wanted = clamp((x - line.left) / line.width, 0, 1);
  // Leave a grabbable edge even when dropping onto another card's hanger.
  const occupied = [...hand.value].filter(([key]) => key !== id).map(([, at]) => at);
  const gap = Math.min(124 / line.width, 0.48 / Math.max(1, occupied.length));
  const candidates = [wanted, 0, 1, ...occupied.flatMap(at => [at - gap, at + gap])];
  return candidates.filter(at => at >= 0 && at <= 1 && occupied.every(other => Math.abs(at - other) >= gap - 1e-6))
    .sort((a, b) => Math.abs(a - wanted) - Math.abs(b - wanted))[0] ?? wanted;
}
const target = computed(() => drag.value?.moved ? landing(drag.value.x, drag.value.y, drag.value.id) : undefined);
const load = computed(() => 34 + Math.min(hand.value.size, 8) * 4.2 + (target.value === undefined ? 0 : 8));
const rope = useLoopRope(() => load.value, reduced);
const ropeY = (at: number) => 14 + 4 * rope.sag.value * at * (1 - at);
function cardAngle(id: string, at: number) {
  const slope = 4 * rope.sag.value * (1 - 2 * at) / trackWidth.value;
  return Math.atan(slope) * 180 / Math.PI * .62 + (rope.swings.get(id)?.angle ?? 0);
}
const cordPath = computed(() => 'M0 14 Q' + trackWidth.value / 2 + ' ' + (14 + 2 * rope.sag.value) + ' ' + trackWidth.value + ' 14');
watch(load, () => { if (props.visible) rope.wake(); });

function nextSlot() {
  const used = [...hand.value.values()].sort((a, b) => a - b);
  if (!used.length) return .5;
  const gaps = [0, ...used, 1];
  let left = 0, width = 0;
  for (let i = 1; i < gaps.length; i++) {
    const gap = gaps[i]! - gaps[i - 1]!;
    if (gap > width) { left = gaps[i - 1]!; width = gap; }
  }
  // At the ends only one neighbor needs clearance. Keep every existing pin in place.
  const paper = track.value?.querySelector('button');
  if (paper) {
    const clearance = (paper.offsetWidth + 8) / trackWidth.value;
    const first = used[0]!, last = used[used.length - 1]!;
    if (width / 2 < clearance && Math.max(first, 1 - last) > width / 2) {
      return first >= 1 - last ? Math.max(0, first - clearance) : Math.min(1, last + clearance);
    }
  }
  return left + width / 2;
}
function arrange(cards: string[], retained?: Map<string, number>) {
  hand.value = retained ? new Map([...retained].filter(([id]) => cards.includes(id)))
    : new Map(cards.map((id, i) => [id, (i + 1) / (cards.length + 1)]));
  for (const id of cards) if (!hand.value.has(id)) hand.value.set(id, nextSlot());
  ground.value.clear();
  issued.value.clear();
  groundReady = settledAt = 0;
  close(false);
}
watch(() => JSON.stringify(props.deck), () => {
  leaveStep();
  arrange(props.deck.initial_cards);
}, { immediate: true });
watch(() => props.visible, visible => {
  if (visible) rope.pluck(hand.value.keys(), 8);
  else { interrupt(); close(false); }
});
watchEffect(() => emit('busy', !!(pending.value || full.value || drag.value || playing.value)));
onUnmounted(() => { leaveStep(); emit('busy', false); });

// The canvas owns node positions and zoom. Observe its rendered geometry only while the tool is open.
watchEffect(cleanup => {
  const el = layer.value, graph = props.graph;
  if (!props.visible || !el) return;
  let frame = 0;
  function measure() {
    frame = 0;
    const bounds = el!.getBoundingClientRect();
    if (track.value?.clientWidth) trackWidth.value = track.value.clientWidth;
    size.value = { w: bounds.width, h: bounds.height };
    const boxes = new Map<string, StepBox>();
    for (const node of graph.querySelectorAll<HTMLElement>('[data-step]')) {
      // Anchor drops to the canvas node, independent of its paper squashing or lifting on hover.
      const box = (node.closest('.vue-flow__node') ?? node).getBoundingClientRect();
      boxes.set(node.dataset.step!, { x: box.x - bounds.x, y: box.y - bounds.y, w: box.width, h: box.height });
    }
    steps.value = boxes;
  }
  const schedule = () => { if (!frame) frame = requestAnimationFrame(measure); };
  const resize = new ResizeObserver(schedule);
  resize.observe(el);
  const mutation = new MutationObserver(schedule);
  mutation.observe(graph, { subtree: true, childList: true, attributes: true, attributeFilter: ['style', 'transform'] });
  measure();
  cleanup(() => { resize.disconnect(); mutation.disconnect(); cancelAnimationFrame(frame); });
}, { flush: 'post' });
watchEffect(cleanup => {
  const el = dialog.value;
  if (!el) return;
  const observer = new ResizeObserver(() => { dialogSize.value = { w: el.offsetWidth, h: el.offsetHeight }; });
  observer.observe(el);
  cleanup(() => observer.disconnect());
});
const dialogAt = computed(() => {
  const box = steps.value.get(pending.value?.node ?? '');
  const { w, h } = dialogSize.value;
  if (!box) return {};
  const right = box.x + box.w + 12;
  const x = right + w <= size.value.w ? right : box.x - w - 12 >= 8 ? box.x - w - 12 : (size.value.w - w) / 2;
  const y = x < box.x + box.w && x + w > box.x ? box.y + box.h + 10 : box.y + (box.h - h) / 2;
  const bottom = props.clearance || 8;
  const ceiling = bottom === 8 ? 8 : clamp(size.value.h - h - bottom, 8, 132);
  return { left: clamp(x, 8, size.value.w - w - 8) + 'px', top: clamp(y, ceiling, size.value.h - h - bottom) + 'px' };
});
function animate(el: HTMLElement | undefined | null, frames: Keyframe[], duration: number, delay = 0) {
  if (el && !skipping && !reduced()) return trackFlight(el.animate(frames, { duration, delay, fill: 'backwards', easing: 'cubic-bezier(.2,.75,.22,1)' }));
}
function fly(el: HTMLElement | undefined | null, from: { x: number; y: number }, duration: number, delay = 0, arc = true, bend = 0) {
  if (!el || reduced()) return;
  const box = el.getBoundingClientRect();
  const dx = from.x - box.x - box.width / 2, dy = from.y - box.y - box.height / 2;
  const lift = arc ? clamp(Math.hypot(dx, dy) * .34, 58, 110) : 0;
  const frames = Array.from({ length: 25 }, (_, i) => {
    const t = i / 24, remaining = 1 - t, curve = 4 * t * remaining;
    return { translate: (dx * remaining + bend * curve) + 'px ' + (dy * remaining - lift * curve) + 'px',
      rotate: (-8 * remaining + 5 * curve) + 'deg', scale: String(.86 + .14 * t),
      opacity: delay && !i ? 0 : 1 };
  });
  return animate(el, frames, duration, delay);
}
function spit(el: HTMLButtonElement | undefined | null, source: DOMRect, order: number) {
  if (!el || skipping || reduced()) return;
  const end = el.getBoundingClientRect();
  const dx = source.x + source.width * .52 - (end.x + end.width / 2);
  const dy = source.y + source.height * .55 - (end.y + end.height / 2);
  const height = clamp(Math.hypot(dx, dy) * .34, 58, 110);
  // Sample the prototype's cubic travel and parabolic lift once. Only the compositor moves the paper.
  const frames = Array.from({ length: 25 }, (_, i) => {
    const t = i / 24, remaining = (1 - t) ** 3;
    const x = dx * remaining, y = dy * remaining - 4 * t * (1 - t) * height;
    const scale = t <= .75 ? .42 + .64 * t / .75 : 1.06 - .06 * (t - .75) / .25;
    const angle = -2.5 - 15.5 * remaining;
    return { transform: `translate3d(${x}px, ${y}px, 0) rotate(${angle}deg) scale(${scale})`,
      visibility: i === 0 ? 'hidden' : 'visible' };
  });
  el.inert = true;
  const flight = trackFlight(el.animate(frames, { duration: 440 + 60 * order, delay: 145, fill: 'backwards' }));
  flight.onfinish = flight.oncancel = () => { el.inert = false; };
}
function issue(node: string) {
  if (pending.value || full.value || drag.value) return;
  playCardSound('deal');
  const source = stepElement(node), box = source?.getBoundingClientRect();
  if (source && !skipping && !reduced()) trackFlight(source.animate([
    { transform: 'none' }, { transform: 'scale(1.08,.85) translateY(3px)', offset: .24 },
    { transform: 'scale(.95,1.07) translateY(-3px)', offset: .52 },
    { transform: 'scale(1.02,.98)', offset: .76 }, { transform: 'none' },
  ], { duration: 480, easing: 'cubic-bezier(.22,1,.36,1)' }));
  let order = 0;
  const ids = sourceCards(node);
  for (const id of ids) {
    if (ground.value.has(id) || hand.value.has(id)) continue;
    ground.value.set(id, node);
    issued.value.add(node);
    const index = order++;
    if (box) afterRender(() => spit(token(id), box, index));
  }
  if (cue.value?.node === node && !cue.value.input && !completed.value) {
    awaitingPickup = new Set(ids.filter(id => ground.value.has(id)));
    groundReady = performance.now() + (reduced() ? 160 : 600 + 60 * order);
    checkPickup();
  }
}
function markResult(rule: TradeRule, ids: string[], lastLanding = 0) {
  completed.value = true;
  result.value = { rule: rule.id, serial: ++serial, text: t(rule.input ? 'tutorialSettled' : 'tutorialPickup') + ' · ' +
    (rule.destination ?? ids.map(id => faces.value.get(id)!.name).join('、')) };
  settledAt = performance.now() + (reduced() ? 280 : Math.max(780, lastLanding + 600));
}
function checkPickup() {
  const rule = cue.value;
  if (rule && awaitingPickup?.size === 0 && !completed.value) markResult(rule, sourceCards(rule.node));
}
defineExpose({ issue, issued, matches, hovered, enterStep, leaveStep, interrupt, advance, playing, completed, guideNode });
const loose = computed(() => {
  const counts = new Map<string, number>();
  return [...ground.value].flatMap(([id, node]) => {
    const s = steps.value.get(node);
    if (!inView(s)) return [];
    const i = counts.get(node) ?? 0;
    counts.set(node, i + 1);
    return [{ id, x: clamp(s.x + s.w / 2 - 74, 4, size.value.w - 152), y: clamp(s.y + s.h + 28 + i * 72, 4, size.value.h - 70) }];
  });
});
function hang(id: string, at: number, from?: { x: number; y: number }, tossed = true, delay = 0, bend = 0, duration = tossed ? 380 : 120) {
  ground.value.delete(id);
  hand.value.set(id, at);
  if (awaitingPickup?.delete(id)) checkPickup();
  afterRender(() => {
    const el = token(id);
    const visit = epoch;
    const catchCard = () => {
      if (visit === epoch && props.visible && token(id) === el && hand.value.get(id) === at) {
        rope.pluck([id], 4, id, at < .5 ? 7 : -7);
        playCardSound('clip');
      }
    };
    const flight = from && fly(el, from, duration, delay, tossed, bend);
    if (flight) flight.onfinish = catchCard;
    else catchCard();
  });
}
function close(focus = true) {
  const id = pending.value?.input?.card || full.value;
  pending.value = undefined;
  full.value = '';
  if (focus && id) afterRender(() => token(id)?.focus({ preventScroll: true }));
}
function confirm(fast = false) {
  const trade = pending.value;
  if (!trade?.input) return;
  const designated = trade.id === cue.value?.id;
  if (designated && completed.value) { close(false); return; }
  if (!hand.value.has(trade.input.card)) {
    if (!designated || !playing.value) return;
    if (trade.input.use === 'show') hand.value.set(trade.input.card, nextSlot());
  }
  const box = stepElement(trade.node)?.getBoundingClientRect();
  const origin = box && { x: box.x + box.width / 2, y: box.y + box.height / 2 };
  const input = token(trade.input.card);
  const inputBox = input?.getBoundingClientRect();
  close(false);
  if (trade.input.use === 'consume') hand.value.delete(trade.input.card);
  playCardSound('trade');
  let lastLanding = 0;
  const outputs = trade.outputs.filter(id => !hand.value.has(id));
  const showing = trade.input.use === 'show';
  const returnFlight = 960;
  if (showing && !fast && !reduced()) rope.pluck([trade.input.card], 2, trade.input.card, -7);
  for (const [i, id] of outputs.entries()) {
    const delay = (showing ? 300 : 0) + i * Math.min(420, 1600 / Math.max(1, outputs.length - 1));
    const at = nextSlot();
    hang(id, at, origin, true, delay, at < .5 ? -58 : 58, returnFlight);
    lastLanding = delay + returnFlight;
  }
  if (!trade.outputs.length && !showing && origin && inputBox && layer.value && !fast && !reduced()) {
    const bounds = layer.value.getBoundingClientRect();
    deposit.value = { card: trade.input.card, x: origin.x - bounds.x, y: origin.y - bounds.y };
    const landing = deposit.value;
    afterRender(() => {
      const paper = layer.value?.querySelector<HTMLElement>('.trade-deposit');
      const flight = fly(paper, { x: inputBox.x + inputBox.width / 2, y: inputBox.y + inputBox.height / 2 }, 780);
      const clear = () => { if (deposit.value === landing) deposit.value = undefined; };
      if (flight) flight.onfinish = clear;
      else clear();
    });
    lastLanding = 780;
  }
  if (designated) {
    markResult(trade, trade.outputs, lastLanding);
    if (playing.value) finishResult(fast);
  }
  if (!playing.value) afterRender(() => (token(trade.outputs[0] ?? trade.input!.card) ?? stepElement(trade.node))?.focus({ preventScroll: true }));
}
function pickup(id: string) {
  if (!ground.value.has(id)) return;
  playCardSound('lift');
  const bounds = token(id)?.getBoundingClientRect();
  hang(id, nextSlot(), bounds && { x: bounds.x + bounds.width / 2, y: bounds.y + bounds.height / 2 });
}
function activate(id: string) {
  if (playing.value || pending.value || full.value) return;
  if (ground.value.has(id)) {
    pickup(id);
    afterRender(() => token(id)?.focus({ preventScroll: true }));
  } else { full.value = id; afterRender(() => dialog.value?.focus({ preventScroll: true })); }
}
function later(delay: number, action: () => void) {
  clearTimeout(timer);
  const visit = epoch;
  timer = window.setTimeout(() => { if (epoch === visit && playing.value) action(); }, Math.max(0, delay));
}
function finishResult(fast: boolean) {
  phase.value = 'result';
  later(fast ? 200 : Math.max(0, settledAt - performance.now()), () => {
    stopPlaying();
    emit('advance');
  });
}
function advance() {
  const rule = cue.value;
  if (!rule) return;
  const fast = playing.value;
  if (fast) {
    skipping = true;
    for (const flight of flights) flight.finish();
  }
  if (fast && phase.value === 'result') {
    // Repeated clicks share the same pending step change.
    if (settledAt > performance.now() + 200) {
      settledAt = performance.now() + 200;
      finishResult(true);
    }
    return;
  }
  clearTimeout(timer);
  playing.value = true;
  drag.value = undefined;
  full.value = '';
  if (pending.value?.id !== rule.id) close(false);
  if (completed.value) { finishResult(fast); return; }

  if (!rule.input) {
    const collect = () => {
      for (const id of awaitingPickup ?? []) pickup(id);
      finishResult(fast);
    };
    const dispense = () => {
      phase.value = 'ground';
      if (!awaitingPickup) issue(rule.node);
      if (fast) collect();
      else later(Math.max(160, groundReady - performance.now()), collect);
    };
    if (awaitingPickup || fast) dispense();
    else { phase.value = 'issue'; later(reduced() ? 160 : 320, dispense); }
    return;
  }
  const settle = () => {
    if (completed.value) finishResult(fast);
    else confirm(fast);
  };
  const press = () => {
    phase.value = 'confirm';
    if (fast) settle();
    else later(reduced() ? 160 : 240, settle);
  };
  const compare = () => {
    if (completed.value) { finishResult(fast); return; }
    if (!pending.value) openTrade(rule);
    phase.value = 'compare';
    if (fast) press();
    else later(reduced() ? 300 : 1150, press);
  };
  if (pending.value?.id === rule.id) press();
  else if (fast) compare();
  else {
    phase.value = 'input';
    afterRender(() => {
      const ghost = layer.value?.querySelector<HTMLElement>('.tutorial-input');
      const origin = (token(rule.input!.card) ?? track.value)?.getBoundingClientRect();
      if (origin) fly(ghost, { x: origin.x + origin.width / 2, y: origin.y + origin.height / 2 }, 620);
    });
    later(reduced() ? 180 : 700, compare);
  }
}
function cancelDialog() {
  stopPlaying();
  close();
}
function start(e: PointerEvent, id: string) {
  if (playing.value || e.button !== 0 || !e.isPrimary || drag.value || pending.value || full.value) return;
  if (result.value && flights.size) { interrupt(); settledAt = 0; }
  const el = e.currentTarget as HTMLElement;
  el.setPointerCapture(e.pointerId);
  drag.value = { id, pointer: e.pointerId, x: e.clientX, y: e.clientY, startX: e.clientX, startY: e.clientY, tilt: 0, moved: false };
}
function move(e: PointerEvent) {
  const d = drag.value;
  if (!d || e.pointerId !== d.pointer) return;
  d.tilt = clamp((e.clientX - d.x) * .65, -13, 13);
  d.x = e.clientX; d.y = e.clientY;
  if (!d.moved && Math.hypot(d.x - d.startX, d.y - d.startY) >= 6) {
    d.moved = true;
    playCardSound('lift');
    if (hand.value.has(d.id)) rope.pluck(hand.value.keys(), -6);
  }
}
function release(e: PointerEvent) {
  const d = drag.value;
  if (!d || e.pointerId !== d.pointer) return;
  const x = e.clientX, y = e.clientY;
  const canvasNode = d.moved ? dropStep(x, y) : undefined;
  const trade = canvasNode && matches.value.get(canvasNode);
  drag.value = undefined;
  if (!d.moved) { activate(d.id); return; }
  const at = landing(x, y, d.id);
  if (at !== undefined) {
    hang(d.id, at, { x, y }, false); return;
  }
  if (trade) {
    if (trade.id !== cue.value?.id || !completed.value) openTrade(trade);
    return;
  }
  playCardSound('return');
  if (canvasNode) animate(stepElement(canvasNode), [{translate:'0'}, {translate:'-6px'}, {translate:'6px'}, {translate:'-4px'}, {translate:'3px'}, {translate:'0'}], 380);
  const returning = fly(token(d.id), {x, y}, 340, 0, false);
  const visit = epoch;
  if (returning) returning.onfinish = () => { if (visit === epoch && props.visible && hand.value.has(d.id)) rope.pluck(hand.value.keys(), 5); };
}
function escape(e: KeyboardEvent) {
  if (e.key !== 'Escape' || !(pending.value || full.value || drag.value)) return;
  e.preventDefault(); e.stopImmediatePropagation(); drag.value = undefined; cancelDialog();
}
watchEffect(cleanup => {
  if (!props.visible) return;
  window.addEventListener('keydown', escape, true);
  cleanup(() => window.removeEventListener('keydown', escape, true));
});
</script>
<template>
  <div v-show="visible" ref="layer" class="cards-layer" @pointermove="move" @pointerup="release" @pointercancel="drag = undefined"
    @lostpointercapture="drag = undefined" :data-dragging="drag?.moved || undefined" :data-demo-phase="phase">
    <div class="cards-rope" :aria-label="t('cardsHand')" role="group">
      <svg aria-hidden="true">
        <path class="cord-shadow" :d="cordPath" transform="translate(0 3)"/><path class="cord" :d="cordPath"/>
        <path class="cord-glint" :d="cordPath" transform="translate(0 -.6)"/>
        <g v-for="x in [0, trackWidth]" :key="x"><circle class="cord-eye" :cx="x" cy="14" r="6.5"/><circle :cx="x" cy="14" r="2.4"/></g>
      </svg>
      <div ref="track" class="hang-track">
        <button v-for="[id, at] in hand" :key="id" class="card-token hung" :data-token="id" :data-color="faces.get(id)!.color"
          :class="{ lifted: (drag?.moved && drag.id === id) || (phase === 'input' && cue?.input?.card === id), 'tutorial-held': !completed && cue?.input?.card === id }" :style="{left: (at * 100) + '%', top: ropeY(at) + 'px', '--angle': cardAngle(id, at) + 'deg'}"
          :aria-label="faces.get(id)!.category + ' · ' + faces.get(id)!.name" @pointerdown="start($event, id)" @click="!$event.detail && activate(id)">
          <LoopCardPaper :card="faces.get(id)!"/><small class="token-tip"><b>{{ faces.get(id)!.name }}</b><code>{{ faces.get(id)!.preview || faces.get(id)!.body }}</code></small>
        </button>
        <i v-if="target !== undefined && drag" class="hang-target" :data-color="faces.get(drag.id)!.color" aria-hidden="true"
          :style="{left: (target * 100) + '%', top: ropeY(target) + 'px'}"/>
      </div>
    </div>
    <button v-for="item in loose" :key="item.id" class="card-token ground" :data-token="item.id" :data-color="faces.get(item.id)!.color"
      :class="{ lifted: drag?.moved && drag.id === item.id }" :style="{left: item.x + 'px', top: item.y + 'px'}" :aria-label="t('cardsIssue') + ' · ' + faces.get(item.id)!.name"
      @pointerdown="start($event, item.id)" @click="!$event.detail && activate(item.id)"><LoopCardPaper :card="faces.get(item.id)!"/><span class="pickup-mark" aria-hidden="true">↑</span></button>
    <span v-for="[node] in matches" :key="node" class="card-match" :data-match="node" :class="{ 'trade-hover': hovered === node }"
      :style="{left: clamp(steps.get(node)!.x + steps.get(node)!.w / 2, 46, size.w - 46) + 'px', top: Math.max(4, steps.get(node)!.y - 34) + 'px'}">
      <svg aria-hidden="true" width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.3" stroke-linecap="round" stroke-linejoin="round">
        <path d="m17 2 4 4-4 4M3 11v-1a4 4 0 0 1 4-4h14M7 22l-4-4 4-4M21 13v1a4 4 0 0 1-4 4H3"/>
      </svg>{{ t('cardsMatch') }}
    </span>
    <div v-if="drag?.moved" class="card-token card-ghost" aria-hidden="true" :data-color="faces.get(drag.id)!.color"
      :style="{ '--drag-x': drag.x + 'px', '--drag-y': drag.y + 'px', '--tilt': drag.tilt + 'deg' }"><LoopCardPaper :card="faces.get(drag.id)!"/></div>
    <div v-if="phase === 'input' && cue?.input" class="card-token tutorial-input" aria-hidden="true" :data-color="faces.get(cue.input.card)!.color"
      :style="{ left: clamp((steps.get(cue.node)?.x ?? size.w / 2) + 40, 8, size.w - 152) + 'px', top: clamp(steps.get(cue.node)?.y ?? size.h / 2, 8, size.h - 70) + 'px' }">
      <LoopCardPaper :card="faces.get(cue.input.card)!"/>
    </div>
    <p v-if="cue && (result || playing)" class="tutorial-trade-status" role="status" :key="result?.serial" :data-settled-trade="result?.rule">
      {{ result?.text ?? t('tutorialDemo') }}
    </p>
    <div v-if="deposit" class="card-token trade-deposit" aria-hidden="true" :data-color="faces.get(deposit.card)!.color"
      :style="{ left: deposit.x + 'px', top: deposit.y + 'px' }"><LoopCardPaper :card="faces.get(deposit.card)!"/></div>
    <section v-if="pending?.input || full" ref="dialog" class="card-dialog" :class="{ 'card-full': full, 'tutorial-press': phase === 'confirm' }" :style="pending ? dialogAt : {}"
      role="dialog" tabindex="-1" :aria-label="full ? faces.get(full)!.name : t('cardsConfirm')">
      <LoopTrade v-if="pending?.input" :trade="pending" :faces="faces" :language="language"
        :title="stepElement(pending.node)?.querySelector('span')?.textContent || ''" @cancel="cancelDialog" @confirm="confirm" />
      <template v-else-if="full"><LoopCardFace :card="faces.get(full)!" :language="language" full />
        <footer><button @click="close()">{{ t('cardsClose') }}</button></footer></template>
    </section>
  </div>
</template>
