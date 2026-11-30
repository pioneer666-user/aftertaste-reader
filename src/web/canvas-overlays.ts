export const canvasControls = '.canvas-rail, .canvas-dock, .loop-canvas-heading > *, .loop-relations, .loop-reader-toggle, ' +
  '.canvas-group-float, .loop-group-menu, .loop-annotation.expanded, .canvas-workspace:not(.reader-stowed) .canvas-inspector, ' +
  '.canvas-tools[open] .canvas-tools-menu, .example-panel:popover-open, .switch-directions button, .loop-source-panel, .loop-node-actions, ' +
  '.cards-rope, .card-token, .card-dispenser, .card-dialog, .tutorial-bottom, .tutorial-trade-status';

export const canvasCards = 'button[data-step], button[data-legend], .loop-group-bar';

export function nodeSourceFrame(area: Element, tutorialClearance: number) {
  const workspace = area.closest('.canvas-workspace');
  if (!workspace) return;
  const frame = area.getBoundingClientRect();
  const reader = workspace.matches('.reader-stowed') ? undefined : workspace.querySelector('.canvas-inspector');
  const dock = workspace.querySelector('.canvas-dock')?.getBoundingClientRect();
  // On narrower desktops the relation bar sits above the dock.
  const dockClearance = window.innerWidth <= 1380 && dock ? frame.bottom - dock.top + 56 : 56;
  const left = Math.max(8, 8 - frame.left), top = Math.max(8, 8 - frame.top);
  const right = Math.min(frame.right, window.innerWidth, reader?.getBoundingClientRect().left ?? frame.right) - frame.left - 8;
  const bottom = Math.min(frame.bottom, window.innerHeight) - frame.top - Math.max(dockClearance, tutorialClearance);
  if (right - left >= 192 && bottom - top >= 120) return { frame, left, top, right, bottom };
}

export function watchCanvasGeometry(root: Element, workspace: Element, content: Element, selector: string,
  place: (elements: Element[]) => void, ignore = '') {
  let frame = 0;
  let observed = new Set<Element>();
  const resize = new ResizeObserver(schedule);
  const mutations = new MutationObserver(entries => {
    if (entries.some(({ target }) => !root.contains(target) && !(ignore && target instanceof Element && target.closest(ignore)))) schedule();
  });
  function measure() {
    frame = 0;
    const elements = [...workspace.querySelectorAll(selector)];
    const current = new Set([workspace, content, ...elements]);
    for (const element of current) if (!observed.has(element)) resize.observe(element);
    for (const element of observed) if (!current.has(element)) resize.unobserve(element);
    observed = current;
    place(elements);
  }
  function schedule() { if (!frame) frame = requestAnimationFrame(measure); }
  mutations.observe(workspace, { subtree: true, childList: true, attributes: true, attributeFilter: ['style', 'class', 'open', 'hidden'] });
  for (const event of ['transitionend', 'animationend', 'toggle']) workspace.addEventListener(event, schedule, true);
  window.addEventListener('scroll', schedule, true);
  window.addEventListener('resize', schedule);
  measure();
  return {
    schedule,
    stop() {
      cancelAnimationFrame(frame);
      resize.disconnect();
      mutations.disconnect();
      for (const event of ['transitionend', 'animationend', 'toggle']) workspace.removeEventListener(event, schedule, true);
      window.removeEventListener('scroll', schedule, true);
      window.removeEventListener('resize', schedule);
    },
  };
}
