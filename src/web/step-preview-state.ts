import { computed, ref, watch } from 'vue';

// The card and its preview share an owner across pointer and keyboard transitions.
export function useStepPreview(enabled: () => boolean, visible: (id: string) => boolean,
  automatic: () => string, manualEnabled: () => boolean) {
  const pointed = ref(''), focused = ref('');
  const dismissedPointer = ref(''), dismissedFocus = ref('');
  const automaticDismissed = ref(false);
  const stepVisit = ref(0);
  const owner = ref(''), leaving = ref(false), keyboardFirst = ref(false);
  const fallback = computed(() => {
    const id = automatic();
    return enabled() && !automaticDismissed.value && visible(id) ? id : '';
  });
  const wanted = computed(() => {
    if (!enabled() || !manualEnabled()) return fallback.value;
    const preferFocus = keyboardFirst.value || document.activeElement?.closest('.loop-step-preview');
    const pointer = pointed.value !== dismissedPointer.value ? pointed.value : '';
    const focus = focused.value !== dismissedFocus.value ? focused.value : '';
    const id = preferFocus && focus ? focus : pointer || focus;
    return visible(id) ? id : fallback.value;
  });
  let openTimer: number | undefined, closeTimer: number | undefined;
  function cancelTimers() {
    window.clearTimeout(openTimer);
    window.clearTimeout(closeTimer);
  }
  function step(target: EventTarget | null) {
    return target instanceof Element ? target.closest<HTMLElement>('[data-step], [data-preview-for]')?.dataset : undefined;
  }
  function idOf(target: EventTarget | null) {
    const data = step(target);
    return data?.step ?? data?.previewFor ?? '';
  }
  function setFocus(id: string) {
    focused.value = id;
    if (id !== dismissedFocus.value) dismissedFocus.value = '';
  }
  function point(event: PointerEvent) {
    if (event.pointerType === 'touch') return;
    if (owner.value && document.activeElement?.matches('[data-step]') && idOf(document.activeElement) === owner.value) setFocus(owner.value);
    const next = idOf(event.type === 'pointerout' ? event.relatedTarget : event.target);
    if (next && next !== pointed.value) keyboardFirst.value = false;
    pointed.value = next;
    if (next !== dismissedPointer.value) dismissedPointer.value = '';
  }
  function focus(event: FocusEvent) {
    const target = event.target;
    setFocus(target instanceof Element && (target.matches(':focus-visible') || idOf(target) === owner.value || target.closest('.loop-step-preview'))
      ? idOf(target) : '');
    keyboardFirst.value = target instanceof Element && target.matches(':focus-visible');
  }
  function blur(event: FocusEvent) {
    setFocus(idOf(event.relatedTarget));
  }
  function reset() {
    cancelTimers();
    dismissedPointer.value = pointed.value;
    dismissedFocus.value = focused.value;
    pointed.value = focused.value = owner.value = '';
    leaving.value = false;
  }
  function enterStep() {
    reset();
    automaticDismissed.value = false;
    stepVisit.value++;
  }
  function escape(event: KeyboardEvent, area: HTMLElement | undefined) {
    if (event.key !== 'Escape' || (!owner.value && !wanted.value)) return;
    const id = owner.value || wanted.value;
    dismissedPointer.value = pointed.value;
    automaticDismissed.value = true;
    cancelTimers();
    if (document.activeElement?.closest('.loop-step-preview')) {
      area?.querySelector<HTMLButtonElement>('[data-step="' + CSS.escape(id) + '"]')?.focus({ preventScroll: true });
    }
    dismissedFocus.value = focused.value;
    event.preventDefault();
    event.stopPropagation();
  }

  watch([wanted, focused, fallback, enabled, manualEnabled, stepVisit], ([id], _, onCleanup) => {
    onCleanup(cancelTimers);
    cancelTimers();
    if (owner.value && !visible(owner.value)) { owner.value = ''; leaving.value = false; }
    if (id === owner.value) { leaving.value = false; return; }
    if (!manualEnabled() && !id) { reset(); return; }
    if (id && (id === focused.value || id === fallback.value)) { leaving.value = false; owner.value = id; return; }
    if (id && fallback.value && owner.value === fallback.value) {
      openTimer = window.setTimeout(() => { owner.value = id; }, 350);
      return;
    }
    if (owner.value) {
      leaving.value = true;
      closeTimer = window.setTimeout(() => { owner.value = ''; }, matchMedia('(prefers-reduced-motion: reduce)').matches ? 0 : 100);
    }
    if (id) openTimer = window.setTimeout(() => { leaving.value = false; owner.value = id; }, 350);
  }, { flush: 'post' });
  watch(enabled, ok => { if (!ok) reset(); }, { flush: 'sync' });
  return { owner, leaving, point, focus, blur, escape, enterStep };
}
