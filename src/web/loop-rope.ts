import { reactive, ref } from 'vue';

// The reference integrates the cord and each paper hanger at 60 Hz.
export function useLoopRope(load: () => number, reduced: () => boolean) {
  const sag = ref(34);
  const swings = reactive(new Map<string, { angle: number; speed: number }>());
  let speed = 0, frame = 0, last = 0;

  function settle() {
    cancelAnimationFrame(frame);
    frame = 0;
    speed = 0;
    sag.value = load();
    swings.clear();
  }
  function tick(now: number) {
    frame = 0;
    if (reduced()) { settle(); return; }
    let active = true;
    // Bound catch-up after the browser has been backgrounded.
    last = Math.max(last, now - 66.7);
    while (last + 1000 / 60 <= now && active) {
      last += 1000 / 60;
      const rest = load();
      speed = (speed + (rest - sag.value) * .14) * .78;
      sag.value += speed;
      active = Math.abs(rest - sag.value) + Math.abs(speed) > .03;
      if (!active) { sag.value = rest; speed = 0; }
      for (const [id, motion] of swings) {
        motion.speed = (motion.speed - motion.angle * .11) * .84;
        motion.angle += motion.speed;
        if (Math.abs(motion.angle) + Math.abs(motion.speed) < .04) swings.delete(id);
        else active = true;
      }
    }
    if (active) frame = requestAnimationFrame(tick);
  }
  function wake() {
    if (reduced()) { settle(); return; }
    if (!frame) { last = performance.now(); frame = requestAnimationFrame(tick); }
  }
  function pluck(ids: Iterable<string>, impulse: number, caught = '', angle = 0) {
    let index = 0;
    for (const id of ids) {
      const old = swings.get(id);
      swings.set(id, { angle: id === caught ? angle : old?.angle ?? 0,
        speed: (old?.speed ?? 0) + (index++ % 2 ? -1 : 1) * impulse * .45 });
    }
    speed += impulse;
    wake();
  }
  return { sag, swings, pluck, wake, settle };
}
