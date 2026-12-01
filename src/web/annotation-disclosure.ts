import { reactive, watch, type ComputedRef } from 'vue';

export function useAnnotationDisclosure(defaults: ComputedRef<ReadonlySet<string>>) {
  const choices = reactive(new Map<string, boolean>());
  function rememberDefaults(ids: ReadonlySet<string>) {
    for (const id of ids) if (!choices.has(id)) choices.set(id, true);
  }
  watch(defaults, rememberDefaults, { immediate: true, flush: 'post' });
  return {
    isOpen: (id: string) => choices.get(id) === true,
    choose: (id: string, open: boolean) => choices.set(id, open),
    reset: () => { choices.clear(); rememberDefaults(defaults.value); },
  };
}
