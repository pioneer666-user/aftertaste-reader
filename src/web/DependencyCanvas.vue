<script setup lang="ts">
import { computed, nextTick, onMounted, onUnmounted, ref, shallowReactive, shallowRef, watch, watchPostEffect } from 'vue';
import { getMarkerId, Handle, MarkerType, Position, VueFlow, useVueFlow } from '@vue-flow/core';
import type { Edge, Node, NodeDragEvent, ViewportTransform } from '@vue-flow/core';
import '@vue-flow/core/dist/style.css';
import '@vue-flow/core/dist/theme-default.css';
import './canvas.css';
import { alignBounds } from '../core/canvas-alignment.js';
import type { AlignmentGuide } from '../core/canvas-alignment.js';
import { type CardBounds, canvasRoutes } from '../core/canvas-routing.js';
import { placeEdgeLabels, sampleCurve } from './edge-labels.js';
import type { EdgeAnnotation } from '../core/edge-annotation.js';
import DependencyEdge from './DependencyEdge.vue';
import DependencyMiniMap from './DependencyMiniMap.vue';
import DependencyDots from './DependencyDots.vue';
import DependencyCard from './DependencyCard.vue';
import LoopRelations from './LoopRelations.vue';
import type { NoteQuote } from '../core/notes.js';
import LoopStepPreview from './LoopStepPreview.vue';
import { useStepPreview } from './step-preview-state.js';
import LoopAnnotation from './LoopAnnotation.vue';
import { useAnnotationDisclosure } from './annotation-disclosure.js';
import LoopExamplePicker from './LoopExamplePicker.vue';
import LoopTutorialCard from './LoopTutorialCard.vue';
import LoopCards from './LoopCards.vue';
import { cardSoundOn } from './loop-card-sounds.js';
import LoopReading from './LoopReading.vue';
import LoopNodeSource from './LoopNodeSource.vue';
import SelectionFloat from './SelectionFloat.vue';
import { nodeSourceFrame, watchCanvasGeometry } from './canvas-overlays.js';
import { canvasBounds, canvasTransform, sourceFits } from './attached-panels.js';
import { groupBounds, librarySize, maxZoom, minZoom, moveMembers, nodeSize, rearrange, reconcileLayout, renewedPaths, updateGroup } from '../core/canvas-layout.js';
import type { CanvasGroup, CanvasLayout, Point } from '../core/canvas-layout.js';
import { relationKey, switchVisibility } from '../core/switch-visibility.js';
import SwitchDirections from './SwitchDirections.vue';
import { canvasIds, isLibrary, isLegendKey, legendKey } from '../core/dependency-graph.js';
import type { LibraryLegend, SwitchLegend } from '../core/dependency-graph.js';
import type { CanvasReading } from '../application/dependency-canvas.js';
import type { LayoutWrite } from '../application/canvas-layout.js';
import type { LoopCanvasReading, LoopEntry, LoopRoute } from '../application/loop-reader.js';
import type { ReaderProblem } from '../application/file-reader.js';
import { failed, request } from './reader-api.js';
import { fitFloatingAxis } from './floating-position.js';
import { problemText, translate } from './i18n.js';
import type { Language } from './i18n.js';
import type { CanvasPosition } from './canvas-position.js';

const props = defineProps<{
  language: Language; active: boolean; loopId?: string; routeChoice?: Pick<LoopEntry, 'id' | 'title'> | undefined; toolsCovered?: boolean; openingDocument?: string;
}>();
const emit = defineEmits<{ read: [documentPath: string]; readRoute: []; clearRoute: []; readingChoice: []; addToNotes: [quote: NoteQuote] }>();
const t = (key: string) => translate(props.language, key);
// The parent keys each retained canvas by graph, including its in-flight requests and draft.
const loopRoute = props.loopId ? '/api/loops/' + encodeURIComponent(props.loopId) : '';
const readRoute = loopRoute || '/api/dependency-canvas';
const writeRoute = loopRoute ? loopRoute + '/layout' : '/api/dependency-layout';
const flowId = props.loopId ? 'loop-canvas-' + props.loopId : 'dependency-canvas';
const groupControl = props.loopId ? flowId + '-group' : 'canvas-group';
const { setNodes, setEdges, findNode, updateNode, setViewport, viewport, getNodes, getEdges, dimensions: paneSize, paneDragging } = useVueFlow({ id: flowId });
const reading = shallowRef<CanvasReading | LoopCanvasReading>();
const layout = shallowRef<CanvasLayout>();
const selected = ref('');
const hoverNode = ref('');
const focusNode = ref('');
const litNode = computed(() => hoverNode.value || focusNode.value);
const rearrangeDialog = ref<HTMLDialogElement>();

function cardId(target: EventTarget | null) {
  return target instanceof Element ? target.closest('.file-node')?.closest<HTMLElement>('.vue-flow__node')?.dataset.id ?? '' : '';
}

function pointAtCard(event: PointerEvent) {
  if (event.pointerType === 'touch') return;
  hoverNode.value = cardId(event.target);
}
function readingOverlay(target: EventTarget | null) {
  return target instanceof Element && target.closest('.loop-node-actions, .loop-node-source, .loop-annotation, .loop-step-preview, .tutorial-card');
}
function canvasWheel(event: WheelEvent) {
  if (!readingOverlay(event.target)) cancelCamera();
}
function beginPointer(event: PointerEvent) {
  draggedSourceClick = '';
  if (readingOverlay(event.target)) return;
  cancelCamera();
  if (event.pointerType === 'touch') { hoverNode.value = ''; focusNode.value = ''; }
  if (!(event.target instanceof Element && event.target.closest('.card-dispenser'))) startSelection(event);
}
function focusCard(event: FocusEvent) {
  focusNode.value = event.target instanceof Element && event.target.matches(':focus-visible') ? cardId(event.target) : '';
  if (focusNode.value) hoverNode.value = '';
}
watch(() => props.active, active => {
  if (!active) { hoverNode.value = ''; focusNode.value = ''; }
});
const groupId = ref('');
const groupName = ref('');
const members = ref<string[]>([]);
const loading = ref(false);
const ready = ref(false);
const dirty = ref(false);
const saving = ref(false);
const moving = ref(false);
const dragging = ref(false);
const readProblem = ref<ReaderProblem>();
const saveProblem = ref<ReaderProblem>();
const graphArea = ref<HTMLElement>();
const toolsMenu = ref<HTMLDetailsElement>();
const toolsRail = ref<HTMLElement>();
const labelsDismissed = ref(false);
const detailHeading = ref<HTMLElement>();
const inspector = ref<HTMLElement>();
const groupTrigger = shallowRef<HTMLElement>();
const selectedEdgeId = ref('');
const focusedEdgeId = ref('');
const selectedEdge = computed(() => getEdges.value.find(edge => edge.id === selectedEdgeId.value));
const route = shallowRef<LoopRoute>();
const routeProblem = ref<ReaderProblem>();
watch(() => props.routeChoice, async (choice, _, onCleanup) => {
  route.value = undefined;
  routeProblem.value = undefined;
  if (!choice) return;
  const controller = new AbortController();
  onCleanup(() => controller.abort());
  try {
    const result = await request<LoopRoute>('/api/loops/' + encodeURIComponent(choice.id) + '/route', { signal: controller.signal });
    if (!controller.signal.aborted) route.value = result;
  } catch (error) {
    if (!controller.signal.aborted) routeProblem.value = failed(error);
  }
}, { immediate: true, flush: 'sync' });
const panelOpen = ref(false);
watch([selected, selectedEdgeId, panelOpen], () => {
  if (props.active && props.loopId) emit('readingChoice');
}, { flush: 'sync' });
const groupMenu = ref<HTMLElement>();
const menuGroup = ref<CanvasGroup>();
const groupNameInput = ref<HTMLInputElement>();
const memberFields = ref<HTMLFieldSetElement>();
const groupPicker = ref<HTMLSelectElement>();
const groupEditor = ref(false);
const selectionPanel = ref<HTMLElement>();
const selectionInput = ref<HTMLInputElement>();
const box = shallowRef<{ pointer: number; start: Point; end: Point }>();
const boxAnchor = shallowRef<Point>();
const boxMembers = ref<string[]>([]);
const naming = ref(false);
const selectionName = ref('');
const fixedTool = ref<'hand' | 'select'>('hand');
const ctrlHeld = ref(false);
const mapOpen = ref(!window.matchMedia('(max-width: 760px)').matches);
const mapDragging = ref(false);
const miniMap = ref<InstanceType<typeof DependencyMiniMap>>();
let draggedNodeId = '';
const dots = ref<InstanceType<typeof DependencyDots>>();
const newGroups = new Set<string>();
const savedGroupId = ref('');
const savedGroupName = computed(() => layout.value?.groups.find(group => group.id === savedGroupId.value)?.name);
let revision: string | null = null;
let pending: LayoutWrite | undefined;
// Only ordinary edits replace the snapshot that the save queue may publish.
let saveDraft: CanvasLayout | undefined;
let dragGroup: { group: CanvasGroup; origin: Point; layout: CanvasLayout } | undefined;

const nodeId = (id: string) => isLegendKey(id) ? id : 'file:' + encodeURIComponent(id);
const groupNodeId = (id: string) => 'group:' + id;
const legendKind = (kind: LibraryLegend['kind']) => t(kind === 'standard' ? 'canvasStandardLibrary' : 'canvasThirdPartyLibrary');
const canSave = computed(() => !!reading.value && !loading.value && !readProblem.value && !reading.value.layoutProblem);
const editable = computed(() => props.active && ready.value && canSave.value);
const idle = computed(() => !dragging.value && !moving.value && !paneDragging.value && !mapDragging.value);
const effectiveTool = computed(() => box.value ? 'select' : paneDragging.value ? 'hand' :
  ctrlHeld.value ? (fixedTool.value === 'hand' ? 'select' : 'hand') : fixedTool.value);
const mapNodes = computed(() => getNodes.value.map(node => ({
  id: node.id, type: node.type ?? '', selected: !!selected.value && node.data.key === selected.value,
  x: node.position.x, y: node.position.y, width: node.dimensions.width, height: node.dimensions.height,
})));
function attachmentAnchor(id: string) {
  const node = findNode(nodeId(id));
  if (node?.dimensions.width && node.dimensions.height) return { ...node.position, ...node.dimensions };
}
const attachmentTransform = computed(() => ({ transform: canvasTransform(viewport.value) }));
const visibleAttachmentArea = computed(() => canvasBounds({ x: 0, y: 0, ...paneSize.value }, viewport.value));
const routes = computed(() => canvasRoutes(
  new Map(getNodes.value.filter(node => node.type !== 'canvasGroup').map(node => [
    node.id, { ...node.position, ...(node.dimensions.width ? node.dimensions : nodeSize) },
  ])), getEdges.value,
));
const guides = shallowRef<AlignmentGuide[]>([]);
const dotGroups = computed(() => mapNodes.value.filter(node => node.type === 'canvasGroup').map(node => ({
  ...node, id: node.id.slice(6),
})));
const dependency = computed(() => reading.value && 'graph' in reading.value ? reading.value : undefined);
const routeIssue = computed(() => {
  if (!route.value) return '';
  const graph = dependency.value?.graph;
  if (!graph || readProblem.value) return t('routeGraphUnavailable');
  if (graph.source_commit !== route.value.source_commit) {
    return [t('routeVersion'), route.value.source_commit, '≠', graph.source_commit].join(' ');
  }
  const problem = route.value.mappingProblem;
  if (problem) {
    const message = problemText(props.language, problem).message;
    return problem.code === 'LOOP_PREFIX_MISMATCH'
      ? [message, problem.context.saved || '.', '≠', problem.context.current || '.'].join(' ')
      : message;
  }
  const paths = new Set(graph.nodes.map(node => node.path));
  const missing = route.value.paths.filter(path => !paths.has(path));
  return missing.length ? t('routeMissing') + ' · ' + missing.join(', ') : '';
});
const loop = computed(() => reading.value && 'result' in reading.value ? reading.value.result : undefined);
const lesson = computed(() => reading.value && 'tutorial' in reading.value ? reading.value.tutorial : undefined);
const stepIndex = ref(-1);
const tutorialStep = computed(() => lesson.value?.steps[stepIndex.value]);
const copyIndex = ref(-1);
const tutorialCopy = computed(() => lesson.value?.steps[copyIndex.value]);
const tutorialFooter = ref<HTMLElement>();
const tutorialClearance = ref(0);
watchPostEffect(cleanup => {
  const footer = tutorialFooter.value;
  if (!footer || !tutorialStep.value) { tutorialClearance.value = 0; return; }
  const measure = () => { tutorialClearance.value = footer.offsetHeight + 16; };
  const observer = new ResizeObserver(measure);
  observer.observe(footer);
  measure();
  cleanup(() => observer.disconnect());
});
const emergingNodes = shallowRef(new Set<string>());
const waitingEdges = shallowRef(new Set<string>());
let edgeBeat = 0, copyBeat = 0;
function clearReveal() {
  clearTimeout(edgeBeat);
  clearTimeout(copyBeat);
  emergingNodes.value = new Set();
  waitingEdges.value = new Set();
}
const tutorialFocus = computed(() => {
  const focus = tutorialStep.value?.focus;
  return focus ? ('node' in focus ? focus.node : legendKey(focus.legend)) : '';
});
// App retains each keyed graph for the page lifetime, so revisits recover its own focal offsets.
const tutorialOffsets = shallowReactive(new Map<string, Point>());
const tutorialPreview = computed(() => copyIndex.value === stepIndex.value ? tutorialCopy.value?.preview ?? '' : '');
const tutorialSource = computed(() => {
  if (copyIndex.value !== stepIndex.value) return;
  const step = tutorialCopy.value;
  const id = step?.preview ?? (step && 'node' in step.focus ? step.focus.node : undefined);
  return loop.value?.loop.nodes.find(n => n.id === id && n.lines);
});
const tutorialHistory = computed(() => new Set(tutorialStep.value?.background.map(e => relationKey(e.from, e.to))));
const exampleName = ref('');
const cardsOpen = ref(false);
const cardsBusy = ref(false);
const cardSources = computed(() => new Set(loop.value?.cards?.trades.filter(rule => !rule.input).map(rule => rule.node)));
const cardTable = ref<InstanceType<typeof LoopCards>>();
const example = computed(() => loop.value?.loop.examples?.find(item => item.name === exampleName.value));
const highlight = computed(() => {
  if (tutorialStep.value) return { nodes: new Set([tutorialFocus.value]),
    edges: new Set(tutorialStep.value.highlight.map(e => relationKey(e.from, e.to))) };
  const steps = example.value?.steps ?? [];
  const nodes = loop.value ? steps : routeIssue.value ? [] : route.value?.paths;
  const edges = new Set<string>();
  for (let i = 1; i < steps.length; i++) edges.add(relationKey(steps[i - 1]!, steps[i]!));
  return { nodes: new Set(nodes), edges };
});
function memberAttributes(key: string) {
  return highlight.value.nodes.has(key) ? {
    'data-route-member': true, 'aria-description': t(loop.value ? 'exampleMember' : 'routeMember'),
  } : {};
}
const readingPanel = ref<InstanceType<typeof LoopReading>>();
const raisedNote = ref('');
const noteOffsets = ref(new Map<string, CardBounds>());
function noteBounds(id: string, offset: CardBounds | undefined) {
  if (offset) noteOffsets.value.set(id, offset);
  else noteOffsets.value.delete(id);
}
function setNote(id: string, open: boolean) {
  chooseNote(id, open);
  raisedNote.value = open ? id : '';
}
function selectCard(id: string, annotated: boolean, event: MouseEvent) {
  if (event.detail && draggedSourceClick === id) return;
  if (annotated) setNote(id, true);
  selectDetail(id);
  sourceActions.value = undefined;
  if (!desktopSource.value || !nodeSources.value.has(id) || cardsBusy.value || props.toolsCovered) return;
  const trigger = event.currentTarget as HTMLButtonElement;
  const bounds = trigger.getBoundingClientRect();
  sourceActions.value = { id, trigger, anchor: event.detail ? { x: event.clientX, y: event.clientY } :
    { x: bounds.left + bounds.width / 2, y: bounds.top + bounds.height / 2 } };
  if (!event.detail) nextTick(() => nodeSourceAction.value?.focus({ preventScroll: true }));
}
async function readAnnotation(id: string, source: boolean) {
  if (source && (openSources.value.has(id) || sourceFits(sourceArea.value))) {
    openNodeSource(id, document.activeElement);
    return;
  }
  const generation = navigationGeneration;
  selectDetail(id);
  panelOpen.value = true;
  await nextTick();
  if (!props.active || generation !== navigationGeneration || selected.value !== id) return;
  readingPanel.value?.showAnnotation(source);
}
const stepNavigation = computed(() => {
  const graph = loop.value?.loop;
  if (!graph) return [];
  const index = graph.reading_order.indexOf(selected.value);
  const actions = [{ key: 'entry', label: 'loopEntry', id: graph.entry }];
  if (index >= 0) actions.push(
    { key: 'previous', label: 'loopPrevious', id: graph.reading_order[index - 1] ?? '' },
    { key: 'next', label: 'loopNext', id: graph.reading_order[index + 1] ?? '' },
  );
  return actions.map(action => ({ ...action, title: [t(action.label), graph.nodes.find(node => node.id === action.id)?.title].filter(Boolean).join(' · ') }));
});
const allNodes = computed(() => loop.value ?
  loop.value.loop.nodes.map(node => ({ key: node.id, label: node.title, step: node, entry: node.id === loop.value?.loop.entry,
    order: loop.value?.loop.reading_order.indexOf(node.id) ?? -1 })) :
  (dependency.value?.graph.nodes ?? []).map(node => ({ key: node.path, label: node.path, analysis: node.analysis })));
const ids = computed(() => reading.value ? readingIds(reading.value) : []);
const selectedNode = computed(() => dependency.value?.graph.nodes.find(node => node.path === selected.value));
const selectedFileName = computed(() => {
  const path = selectedNode.value?.path;
  if (!path) return '';
  const name = basename(path);
  return dependency.value?.graph.nodes.some(node => node.path !== path && basename(node.path) === name) ? path : name;
});
const legends = computed(() => loop.value?.loop.legends ?? dependency.value?.graph.legends ?? []);
const libraries = computed(() => legends.value.filter(isLibrary));
const switches = computed(() => legends.value.filter((item): item is SwitchLegend => !isLibrary(item)));
const expanded = computed(() => layout.value?.expanded ?? []);
const visibleWith = (open: readonly string[]) => switchVisibility(switches.value, open, example.value ? highlight.value : undefined);
const visibility = computed(() => visibleWith(expanded.value));
const nodes = computed(() => allNodes.value.filter(node => visibility.value.node(node.key)));
const visibleLegends = computed(() => legends.value.filter(legend => !isLibrary(legend) || !loop.value ||
  reading.value?.relations.libraries.some(item => item.id === legendKey(legend.id) && item.targets.length)));
const legendLabel = (legend: typeof legends.value[number]) => isLibrary(legend) ? legend.name + ' · ' + legendKind(legend.kind) : legend.question;
const edgeId = (from: string, to: string) => nodeId(from) + '→' + nodeId(to);
function switchChange(legend: SwitchLegend) {
  const key = legendKey(legend.id);
  const open = expanded.value.includes(key);
  const next = open ? expanded.value.filter(id => id !== key) : [...expanded.value, key];
  const after = visibleWith(next);
  const nodes = legend.nodes.filter(id => visibility.value.node(id) !== after.node(id));
  const changedNodes = new Set(nodes);
  const edges = legend.edges.filter(({ from, to }) => visibility.value.edge(from, to) !== after.edge(from, to) &&
    !changedNodes.has(from) && !changedNodes.has(to)).map(e => edgeId(e.from, e.to));
  return { next, open, nodes, edges };
}
const switchHints = computed(() => new Map(switches.value.map(legend => {
  const { open, nodes, edges } = switchChange(legend);
  const count = nodes.length || edges.length;
  const unit = nodes.length || (!edges.length && legend.nodes.length) ? (loop.value ? 'Steps' : 'Files') : 'Relations';
  return [legend.id, t(open ? 'switchClose' : 'switchOpen') + ' ' + count + ' ' + t('switch' + unit)];
})));
const disclosure = shallowRef<{ id: string; nodes: string[]; edges: string[] }>();
const pulse = shallowRef(new Set<string>());
let pulseTimer: ReturnType<typeof setTimeout>;
function toggleSwitch(legend: SwitchLegend) {
  if (!editable.value || !layout.value || dragging.value) return;
  const change = switchChange(legend);
  clearSelection();
  changed({ ...layout.value, expanded: change.next });
  disclosure.value = change.open ? undefined : { id: legend.id, nodes: change.nodes,
    edges: change.edges };
  clearTimeout(pulseTimer);
  pulse.value = new Set(change.open ? [] : [...change.nodes.map(nodeId), ...change.edges]);
  pulseTimer = setTimeout(() => { pulse.value = new Set(); }, 1300);
  render();
  if (selectedEdgeId.value && !getEdges.value.some(edge => edge.id === selectedEdgeId.value)) selectedEdgeId.value = '';
}
function focusSwitch(id: string) {
  const source = graphArea.value?.querySelector<HTMLButtonElement>('[data-legend="' + CSS.escape(id) + '"]');
  (source ?? graphArea.value)?.focus({ preventScroll: true });
}
function revealStep(id: string) {
  if (!layout.value || visibility.value.node(id)) return;
  const legend = switches.value.find(item => item.nodes.includes(id));
  if (legend) {
    changed({ ...layout.value, expanded: [...expanded.value, legendKey(legend.id)] });
    render();
  }
}
const visibleKeys = computed(() => new Set([...nodes.value.map(node => node.key), ...visibleLegends.value.map(legend => legendKey(legend.id))]));
const sourceFrame = shallowRef<CardBounds>();
const desktopSource = computed(() => !!sourceFrame.value);
const sourceArea = computed(() => sourceFrame.value && canvasBounds(sourceFrame.value, viewport.value));
const tutorialArea = computed(() => canvasBounds({
  x: 16, y: 16, width: annotationPaneWidth.value - 32, height: paneSize.value.height - 32 - tutorialClearance.value,
}, viewport.value));
watchPostEffect(cleanup => {
  const area = graphArea.value;
  const workspace = area?.closest('.canvas-workspace');
  const clearance = tutorialStep.value ? tutorialClearance.value : 0;
  if (!loopRoute || !props.active || !area || !workspace || paneSize.value.width <= 760) {
    sourceFrame.value = undefined;
    return;
  }
  const geometry = watchCanvasGeometry(area, workspace, area, '.canvas-dock, .canvas-inspector', () => {
    const space = nodeSourceFrame(area, clearance);
    sourceFrame.value = space && { x: space.left, y: space.top, width: space.right - space.left, height: space.bottom - space.top };
  });
  cleanup(geometry.stop);
});
const nodeSources = computed(() => new Map(loop.value?.sources
  .filter(source => source.status !== 'not-applicable').map(source => [source.node_id, source])));
const sourceActions = shallowRef<{ id: string; trigger: HTMLButtonElement; anchor: Point }>();
const nodeSourceAction = ref<HTMLButtonElement>();
const openSources = shallowRef(new Map<string, Element | null>());
const frontSource = ref('');
const sourceLineBack = ref<SVGSVGElement>();
const sourceLineFront = ref<SVGSVGElement>();
const sourcePanels = new Map<string, InstanceType<typeof LoopNodeSource>>();
let draggedSourceClick = '';
const sourceElements = computed(() => {
  const steps = new Map(loop.value?.loop.nodes.filter(step => visibleKeys.value.has(step.id)).map(step => [step.id, step]));
  return [...openSources.value.keys()].flatMap(id => {
    const step = steps.get(id), source = nodeSources.value.get(id);
    return step?.lines && source ? [{ step, source }] : [];
  });
});
const nodeSourceId = (id: string) => flowId + '-source-' + id;

function hideSourceActions(restoreFocus = false) {
  if (restoreFocus) sourceActions.value?.trigger.focus({ preventScroll: true });
  sourceActions.value = undefined;
}
function clearNodeSources() {
  hideSourceActions();
  openSources.value = new Map();
  frontSource.value = '';
}
function openNodeSource(id: string, trigger: Element | null, focus = true) {
  if (!visibleKeys.value.has(id) || !nodeSources.value.has(id)) return;
  if (!openSources.value.has(id) || focus) openSources.value = new Map(openSources.value).set(id, trigger);
  frontSource.value = id;
  if (focus) nextTick(() => sourcePanels.get(id)?.focusClose());
}
function closeNodeSource(id: string, restoreFocus = true) {
  const trigger = openSources.value.get(id);
  const remaining = new Map(openSources.value);
  remaining.delete(id);
  openSources.value = remaining;
  if (frontSource.value === id) frontSource.value = '';
  if (!restoreFocus) return;
  const target = sourceActions.value?.id === id ? nodeSourceAction.value : trigger;
  if (target instanceof HTMLElement && target.getClientRects().length) target.focus({ preventScroll: true });
  else graphArea.value?.querySelector<HTMLElement>('[data-step="' + CSS.escape(id) + '"]')?.focus({ preventScroll: true });
}
function toggleNodeSource(id: string) {
  if (openSources.value.has(id)) closeNodeSource(id, false);
  else if (sourceFits(sourceArea.value)) openNodeSource(id, nodeSourceAction.value ?? null, false);
  else void readAnnotation(id, true);
}
watch([selected, visibleKeys, idle, desktopSource, () => props.toolsCovered, cardsBusy], ([id, shown, still, desktop, covered, busy]) => {
  if (!desktop || !still || covered || busy || sourceActions.value?.id !== id || !shown.has(id)) hideSourceActions();
  for (const owner of openSources.value.keys()) if (!shown.has(owner) || !desktop) closeNodeSource(owner, false);
});
const { owner: previewStep, leaving: previewLeaving, ...preview } = useStepPreview(
  () => !!loopRoute && props.active && !cardsBusy.value && !props.toolsCovered && !groupEditor.value && !loading.value && !box.value,
  id => !!id && visibleKeys.value.has(id),
  () => tutorialPreview.value,
  () => idle.value,
);
const previewEdge = computed(() => {
  const steps = example.value?.steps;
  const id = previewStep.value;
  if (!steps || !id || id !== previewStep.value || steps[0] === id) return '';
  const from = new Set(steps.flatMap((step, i) => step === id && i > 0 ? [steps[i - 1]!] : []));
  return from.size === 1 ? edgeId([...from][0]!, id) : '';
});
const visibleGroups = computed(() => (layout.value?.groups ?? []).map(group =>
  ({ ...group, members: group.members.filter(id => visibleKeys.value.has(id)) })).filter(group => group.members.length));
// Short bounds along the actual curves also cover bottom ports, returns and library links.
const curves = computed(() => new Map(Array.from(routes.value, ([id, line]) => [id, sampleCurve(line)])));
const disclosedPoints = computed(() => {
  const current = disclosure.value;
  if (!current) return [];
  const points = current.nodes.flatMap(id => {
    const node = findNode(nodeId(id));
    return node ? [{ unit: loop.value ? 'Steps' : 'Files', points: [{
      x: node.position.x + node.dimensions.width / 2, y: node.position.y + node.dimensions.height / 2,
    }] }] : [];
  });
  for (const id of current.edges) {
    const curve = curves.value.get(id);
    if (curve) points.push({ unit: 'Relations', points: Array.from({ length: curve.segments.length + 1 }, (_, i) =>
      curve.path.getPointAtLength(curve.length * i / curve.segments.length)) });
  }
  return points;
});
const noteEdgeBounds = computed(() => Array.from(curves.value.values()).flatMap(curve => curve.segments));
const annotationPaneWidth = computed(() =>
  paneSize.value.width - (loopRoute && panelOpen.value ? inspector.value?.offsetWidth ?? 0 : 0));
// The annotation lives outside the measured card, so its disclosure never moves ports or writes layout.
const defaultOpenNotes = computed(() => {
  const open = new Set<string>();
  if (!props.active || !ready.value || loading.value || !loop.value || !layout.value || paneSize.value.width <= 760) return open;
  const { positions } = layout.value;
  const { x, y, zoom } = viewport.value;
  const groupHeaders = visibleGroups.value.map(group => groupBounds(positions, group.members, dimensions));
  for (const step of loop.value.loop.nodes) {
    if (!step.annotation || !visibility.value.node(step.id)) continue;
    const p = positions[step.id]!;
    const right = p.x + 240, top = p.y + nodeSize.height, bottom = top + 208;
    if ((p.x + nodeSize.width) * zoom + x <= 0 || top * zoom + y <= 0) continue;
    if (right * zoom + x > annotationPaneWidth.value || bottom * zoom + y > paneSize.value.height) continue;
    const overlaps = (q: Point, width: number, height: number) =>
      q.x < right && q.x + width > p.x && q.y < bottom && q.y + height > top;
    if ([...visibleKeys.value].some(id => id !== step.id && overlaps(positions[id]!, nodeSize.width, nodeSize.height))) continue;
    if (loop.value.loop.nodes.some(other => other.annotation && visibility.value.node(other.id) && other.id !== step.id &&
      overlaps(positions[other.id]!, 240, nodeSize.height + 208))) continue;
    if (noteEdgeBounds.value.some(line => line.x < right && line.x + line.width > p.x &&
      line.y < bottom && line.y + line.height > top + 18)) continue;
    if (groupHeaders.some(header => overlaps(header, header.width, 40))) continue;
    open.add(step.id);
  }
  return open;
});
const { isOpen: noteOpen, choose: chooseNote, reset: resetNotes } = useAnnotationDisclosure(defaultOpenNotes);
const selectedLegend = computed(() => libraries.value.find(legend => legendKey(legend.id) === selected.value));
const usedLibraries = computed(() => libraries.value.filter(legend => legend.uses.some(use => use.path === selected.value)));
const hasNodes = computed(() => ids.value.length > 0);
const documentPath = computed(() => dependency.value?.documents.find(entry => entry.sourcePath === selected.value)?.documentPath);
const readingExplanation = computed(() => !!documentPath.value && props.openingDocument === documentPath.value);
const dependencies = computed(() => dependency.value?.graph.edges.filter(edge => edge.dependent === selected.value) ?? []);
const dependents = computed(() => dependency.value?.graph.edges.filter(edge => edge.dependency === selected.value) ?? []);
const fileRelations = computed(() => [
  { summary: 'canvasSummaryDependencies', items: dependencies.value.map(edge => edge.dependency) },
  { summary: 'canvasSummaryDependents', items: dependents.value.map(edge => edge.dependent) },
  { summary: 'canvasSummaryLibraries', items: usedLibraries.value.map(legend => legend.name) },
].filter(relation => relation.items.length));
const nodeStatus = computed(() => selectedNode.value?.analysis === 'unreviewed' ? 'canvasUnreviewed' :
  dependencies.value.length || usedLibraries.value.length ? 'canvasReviewed' : 'canvasNoDependencies');
const replaceDraft = computed(() => saveProblem.value?.code === 'LAYOUT_CONFLICT');
const refreshDraft = computed(() => dirty.value && (readProblem.value || ['LAYOUT_GRAPH_CHANGED', 'LAYOUT_GRAPH_UNCONFIRMED', 'GRAPH_NOT_FOUND',
  'GRAPH_INVALID', 'GRAPH_READ_FAILED', 'GRAPH_PATH_UNSAFE', 'LOOP_NOT_FOUND', 'LOOP_INVALID', 'LOOP_READ_FAILED',
  'LOOP_PATH_UNSAFE'].includes(saveProblem.value?.code ?? '')));
const problems = computed(() => [readProblem.value, reading.value?.layoutProblem, reading.value && 'tutorialProblem' in reading.value ? reading.value.tutorialProblem : undefined, reading.value && 'cardsProblem' in reading.value ? reading.value.cardsProblem : undefined, saveProblem.value]
  .filter((problem): problem is ReaderProblem => !!problem));
const statusKey = computed(() => {
  if (saveProblem.value) return 'canvasSaveFailed';
  if (readProblem.value || reading.value?.layoutProblem) return 'canvasSaveBlocked';
  if (saving.value || dirty.value) return 'canvasSaving';
  if (!idle.value) return 'canvasEditing';
  return revision ? 'canvasSaved' : 'canvasDefault';
});
const hasSelection = computed(() => !!selectedNode.value || !!selectedLegend.value || !!selectedEdge.value);
const selectionRect = computed(() => box.value && rectangle(box.value.start, box.value.end));
const picked = computed(() => new Set(boxMembers.value));
const transfers = computed(() => {
  const labels = new Map(legends.value.map(legend => [legendKey(legend.id), legendLabel(legend)]));
  return (layout.value?.groups ?? []).flatMap(group =>
    group.members.filter(id => picked.value.has(id)).map(id => ({ id, label: labels.get(id) ?? id, group: group.name })));
});

function dimensions(id: string) {
  const measured = findNode(nodeId(id))?.dimensions;
  if (measured?.width && measured.height) return measured;
  if (isLegendKey(id) && legends.value.some(legend => legendKey(legend.id) === id && isLibrary(legend))) return librarySize;
  return { width: nodeSize.width, height: stepHeight(id) };
}
const stepHeight = (id: string) => cardSources.value.has(id) ? 72 : nodeSize.height;

function readingIds(value: CanvasReading | LoopCanvasReading): string[] {
  if ('graph' in value) return canvasIds(value.graph);
  const { reading_order, legends } = value.result.loop;
  return [...reading_order, ...legends.map(legend => legendKey(legend.id))];
}

function basename(path: string): string { return path.slice(path.lastIndexOf('/') + 1); }

function capturePosition(): CanvasPosition {
  const currentViewport = ready.value ? { ...viewport.value } : layout.value?.viewport;
  return {
    selected: selected.value,
    ...(currentViewport && { viewport: currentViewport }),
    edge: selectedEdgeId.value,
    ...(props.loopId && { panelOpen: panelOpen.value }),
    detailScroll: inspector.value?.scrollTop ?? 0,
  };
}

async function restorePosition(position: CanvasPosition, isCurrent = () => true): Promise<boolean> {
  const generation = navigationGeneration;
  const current = () => generation === navigationGeneration && props.active && isCurrent();
  const before = reading.value;
  const beforeRevision = revision;
  const beforeLayout = layout.value;
  const beforeSelection = selected.value;
  const beforeEdge = selectedEdgeId.value;
  const beforeGroupEditor = groupEditor.value;
  const beforeViewport = { ...viewport.value };
  let latest: CanvasReading | LoopCanvasReading | undefined;
  try {
    latest = await request<CanvasReading | LoopCanvasReading>(readRoute);
    if (!current()) return false;
    // An unfinished edit keeps its original graph and revision for the existing recovery controls.
    const keepLayout = dirty.value || saving.value || revision !== beforeRevision || layout.value !== beforeLayout;
    if (loading.value || reading.value !== before) latest = reading.value;
    else if (!keepLayout) {
      reading.value = latest;
      layout.value = latest.layout;
      revision = latest.revision;
      readProblem.value = undefined;
      render();
    } else if (latest.graphVersion === before?.graphVersion && !latest.layoutProblem) {
      reading.value = latest;
      readProblem.value = undefined;
    } else {
      readProblem.value = latest.layoutProblem ?? { code: 'LAYOUT_GRAPH_CHANGED', message: '', nextStep: '', context: {} };
    }
  } catch (error) {
    if (!current()) return false;
    readProblem.value = failed(error);
  }
  const changedSelection = selected.value !== beforeSelection || selectedEdgeId.value !== beforeEdge;
  const target = changedSelection ? selected.value : position.selected;
  const available = !target || (ids.value.includes(target) && (!latest || readingIds(latest).includes(target)));
  if (available && target && loop.value) revealStep(target);
  selected.value = available ? target : loop.value?.loop.entry ?? '';
  const edge = changedSelection ? selectedEdgeId.value : position.edge;
  const edgeAvailable = !edge || getEdges.value.some(item => item.id === edge);
  selectedEdgeId.value = edgeAvailable ? edge : '';
  if (props.loopId && position.panelOpen !== undefined) panelOpen.value = position.panelOpen;
  if (groupEditor.value === beforeGroupEditor) groupEditor.value = false;
  await nextTick();
  if (!current()) return false;
  // Vue Flow's programmatic transform has no user move-end event; only gestures and dock tools save.
  const targetViewport = (available ? position.viewport : undefined) ?? layout.value?.viewport;
  if (targetViewport && viewport.value.x === beforeViewport.x && viewport.value.y === beforeViewport.y &&
      viewport.value.zoom === beforeViewport.zoom) await setViewport(targetViewport);
  if (!current()) return false;
  if (inspector.value && !changedSelection) inspector.value.scrollTop = available ? position.detailScroll : 0;
  return !!latest && available && edgeAvailable;
}

let initialLoad: Promise<void>;
async function prepareStep(id: string, refresh: boolean, current: () => boolean) {
  await initialLoad;
  if (!current()) return;
  if (refresh) {
    const latest = await request<LoopCanvasReading>(readRoute);
    if (!current()) return;
    if (!latest.result.loop.nodes.some(node => node.id === id)) return t('noteStepMissing');
    if (dirty.value || saving.value) {
      if (latest.graphVersion !== reading.value?.graphVersion) return t('graphPositionUnavailable');
    } else {
      layout.value = latest.layout;
      revision = latest.revision;
    }
    reading.value = latest;
    readProblem.value = undefined;
    render();
  }
  if (readProblem.value) return problemText(props.language, readProblem.value).message;
  if (!loop.value?.loop.nodes.some(node => node.id === id)) return t('noteStepMissing');
}
function openStep(id: string) {
  panelOpen.value = true;
  selectDetail(id);
  void nextTick(() => {
    if (!inspector.value || !props.active || selected.value !== id) return;
    inspector.value.scrollTop = 0;
    inspector.value.querySelector<HTMLElement>('.loop-step-heading')?.focus({ preventScroll: true });
  });
}
defineExpose({ capturePosition, restorePosition, prepareStep, openStep });

function render() {
  if (!reading.value || !layout.value) return;
  const current = layout.value;
  setNodes([
    ...visibleGroups.value.map((group): Node => {
      const { x, y, width, height } = groupBounds(current.positions, group.members, dimensions);
      return { id: groupNodeId(group.id), type: 'canvasGroup', position: { x, y }, dragHandle: '.group-handle',
        data: { name: group.name }, style: { width: width + 'px', height: height + 'px' } };
    }),
    ...nodes.value.map((node): Node => ({
      id: nodeId(node.key), type: 'canvasFile', position: { ...current.positions[node.key]! }, data: node,
      style: { width: nodeSize.width + 'px', height: stepHeight(node.key) + 'px' },
    })),
    ...visibleLegends.value.map((legend): Node => ({
      id: legendKey(legend.id), type: 'canvasLegend', position: { ...current.positions[legendKey(legend.id)]! },
      data: { ...legend, key: legendKey(legend.id) },
      ...(isLibrary(legend) && { style: { width: librarySize.width + 'px', height: librarySize.height + 'px' } }),
    })),
  ]);
  renderEdges();
}

function renderEdges() {
  const titles = new Map(loop.value?.loop.nodes.map(node => [node.id, node.title]));
  const edge = (from: string, to: string, relation: EdgeAnnotation & { reason: string }, libraryName?: string): Edge => {
    const library = libraryName !== undefined;
    const id = edgeId(from, to);
    const onRoute = highlight.value.edges.has(relationKey(from, to));
    const historical = tutorialHistory.value.has(relationKey(from, to));
    const direct = !tutorialStep.value && !selectedEdgeId.value && (from === selected.value || to === selected.value);
    const accent = tutorialStep.value && onRoute ? 'var(--route-ink)' : historical ? 'color-mix(in srgb, var(--route-ink) 52%, var(--edge))' : relation.color === 'red' ? 'var(--danger)' : relation.color === 'green' ? 'var(--success)'
      : onRoute ? 'var(--route-ink)' : library ? 'var(--library-direct)' : 'var(--direct-edge)';
    const ink = historical || relation.color === 'red' || relation.color === 'green' || direct || onRoute ||
      id === selectedEdgeId.value || id === focusedEdgeId.value ? accent
      : library ? 'var(--library-edge)' : 'var(--edge)';
    return {
      id, source: nodeId(from), target: nodeId(to), sourceHandle: 'out',
      targetHandle: from === to ? 'self' : 'in', type: 'dependency', focusable: true, domAttributes: { tabindex: -1 },
      data: { fromKey: from, toKey: to, from: libraryName ?? titles.get(from) ?? from, to: titles.get(to) ?? to,
        reason: relation.reason, label: relation.label, accent, direct, onRoute, historical },
      class: [library && 'library-use-edge', direct && 'direct-relation'].filter(Boolean).join(' '),
      style: { stroke: ink, strokeWidth: direct ? 2.8 : 1.9 },
      markerEnd: { type: MarkerType.ArrowClosed, markerUnits: 'userSpaceOnUse', width: 30, height: 30, color: ink },
      ariaLabel: relation.reason,
    };
  };
  const graph = dependency.value?.graph;
  const edges = graph ? [
    ...graph.edges.map(item => edge(item.dependency, item.dependent, item)),
    ...libraries.value.flatMap(legend => legend.uses.map(use => edge(legendKey(legend.id), use.path, use, legend.name))),
  ].sort((a, b) => Number(a.data.direct) - Number(b.data.direct)) :
    [...(loop.value?.loop.edges ?? []).map(item => edge(item.from, item.to, item)),
      ...(loop.value?.loop.nodes ?? []).flatMap(node => (node.library_uses ?? []).map(use =>
        edge(legendKey(use.id), node.id, use, libraries.value.find(legend => legend.id === use.id)!.name)))];
  setEdges(edges.filter(item => visibility.value.edge(item.data.fromKey, item.data.toKey)));
}

watch(exampleName, () => {
  render();
  if (selectedEdgeId.value && !getEdges.value.some(edge => edge.id === selectedEdgeId.value)) selectedEdgeId.value = '';
});
watch([selected, selectedEdgeId, focusedEdgeId], renderEdges);
const foregroundEdges = computed(() => getEdges.value.filter(edge =>
  edge.data.onRoute || edge.data.direct || edge.id === selectedEdgeId.value || edge.id === focusedEdgeId.value)
  .sort((a, b) => Number(a.id === selectedEdgeId.value) - Number(b.id === selectedEdgeId.value)));
const edgeLabels = computed(() => {
  const candidates = getEdges.value.filter(edge => edge.data.label && (edge.data.direct || edge.data.onRoute ||
    edge.id === selectedEdgeId.value || edge.id === focusedEdgeId.value ||
    edge.source === litNode.value || edge.target === litNode.value))
    .sort((a, b) => Number(b.id === selectedEdgeId.value) - Number(a.id === selectedEdgeId.value));
  if (!candidates.length) return [];
  const obstacles: CardBounds[] = [];
  for (const node of mapNodes.value) {
    obstacles.push({ ...node, height: node.type === 'canvasGroup' ? 40 : node.height });
    const note = noteOffsets.value.get(node.id);
    if (note) obstacles.push({ ...note, x: node.x + note.x, y: node.y + note.y });
  }
  return placeEdgeLabels(candidates, curves.value, obstacles, viewport.value, annotationPaneWidth.value, paneSize.value.height);
});

async function load(mode: 'normal' | 'refresh' | 'discard' = 'normal') {
  if (loading.value || saving.value || !idle.value || box.value || (dirty.value && mode === 'normal')) return;
  if (!loopRoute) {
    closeTools(true);
    clearSelection();
  }
  endTutorial();
  clearNodeSources();
  const carry = dirty.value && mode === 'refresh' ? saveDraft : undefined;
  const beforeRevision = revision;
  loading.value = true;
  try {
    const next = await request<CanvasReading | LoopCanvasReading>(readRoute);
    readProblem.value = undefined;
    if (dirty.value && next.layoutProblem) {
      readProblem.value = next.layoutProblem;
      return;
    }
    if (carry && beforeRevision !== next.revision && pending?.revision !== next.revision) {
      saveProblem.value = { code: 'LAYOUT_CONFLICT', message: '', nextStep: '', context: {} };
      return;
    }
    const ids = readingIds(next);
    if (carry) {
      const accountedFor = new Set([...ids, ...('graph' in next ? next.confirmedRemovals : [])]);
      const unconfirmed = Object.keys(carry.positions).find(path => !accountedFor.has(path));
      if (unconfirmed !== undefined) {
        readProblem.value = { code: 'LAYOUT_GRAPH_UNCONFIRMED', message: '', nextStep: '', context: { field: unconfirmed } };
        return;
      }
    }
    const renewed = 'graph' in next ? renewedPaths(ids, dependency.value?.nodeRemovals ?? {}, next.nodeRemovals) : undefined;
    layout.value = carry ? reconcileLayout(carry, ids, renewed, next.relations) : next.layout;
    if (!carry) {
      newGroups.clear();
      savedGroupId.value = '';
    }
    reading.value = next;
    if (exampleName.value && !example.value) exampleName.value = '';
    revision = next.revision;
    pending = undefined;
    dirty.value = !next.layoutProblem && (!!carry || next.reconciled);
    saveDraft = dirty.value ? layout.value : undefined;
    saveProblem.value = undefined;
    if (!ids.includes(selected.value)) {
      selected.value = '';
    }
    editGroup('');
    render();
    if (ready.value) await setViewport(layout.value.viewport);
  } catch (error) { readProblem.value = failed(error); }
  finally { loading.value = false; }
  if (dirty.value) void save();
}

const anchor = computed(() => attachmentAnchor(tutorialFocus.value));
const framingFocus = ref(false);
let navigationGeneration = 0, cameraFrame = 0, moveGeneration = 0, dragDuringTutorial = false;
function cancelCamera() {
  cancelAnimationFrame(cameraFrame);
  cameraFrame = 0;
  framingFocus.value = false;
}
function frameStep() {
  const node = findNode(nodeId(tutorialFocus.value));
  if (!node) { cancelCamera(); return; }
  const width = annotationPaneWidth.value, height = paneSize.value.height;
  const from = { ...viewport.value };
  const zoom = Math.min(1.2, Math.max(0.82, from.zoom));
  const x = node.position.x + (node.dimensions.width || nodeSize.width) / 2;
  const y = node.position.y + (node.dimensions.height || nodeSize.height) / 2;
  const adjacent = tutorialStep.value?.highlight.flatMap(e => [e.from, e.to])
    .map(id => layout.value?.positions[id]).filter((p): p is Point => !!p) ?? [];
  // Keep a nearby highlighted branch in view without zooming out to a distant endpoint.
  const offset = adjacent.reduce((sum, p) => sum + Math.max(-width / 5, Math.min(width / 5, (p.x - node.position.x) * zoom)), 0);
  const to = { x: width / 2 - x * zoom - offset / (1 + adjacent.length), y: height * 0.56 - y * zoom, zoom };
  if (matchMedia('(prefers-reduced-motion: reduce)').matches) {
    void setViewport(to).finally(cancelCamera);
    return;
  }
  const start = performance.now();
  function tick(now: number) {
    const progress = Math.min(1, (now - start) / 300), t = 1 - (1 - progress) ** 3;
    void setViewport({ x: from.x + (to.x - from.x) * t, y: from.y + (to.y - from.y) * t, zoom: from.zoom + (zoom - from.zoom) * t });
    if (progress < 1) cameraFrame = requestAnimationFrame(tick);
    else cancelCamera();
  }
  cameraFrame = requestAnimationFrame(tick);
}
function goToStep(index: number) {
  const step = lesson.value?.steps[index];
  if (!props.active || !layout.value || !step || !ready.value || loading.value) return;
  const previousFocus = tutorialFocus.value;
  const previousIndex = stepIndex.value;
  const before = visibility.value;
  clearReveal();
  preview.enterStep();
  cancelCamera();
  navigationGeneration++;
  emit('readingChoice');
  finishTutorialGestures();
  readingPanel.value?.closeSource();
  clearNodeSources();
  panelOpen.value = false;
  selected.value = '';
  stepIndex.value = index;
  if (lesson.value?.usesCards) {
    cardsOpen.value = true;
    cardTable.value?.enterStep(step, previousIndex >= 0 && index === previousIndex + 1);
  } else cardTable.value?.interrupt();
  exampleName.value = '';
  disclosure.value = undefined;
  pulse.value = new Set();
  clearSelection();
  selectedEdgeId.value = '';
  layout.value = { ...layout.value, expanded: step.open_switches.map(legendKey) };
  const forward = previousIndex >= 0 && index === previousIndex + 1;
  const newEdges = step.highlight.filter(e => !before.edge(e.from, e.to));
  if (forward && newEdges.length && !matchMedia('(prefers-reduced-motion: reduce)').matches) {
    emergingNodes.value = new Set(nodes.value.filter(n => !before.node(n.key)).map(n => n.key));
    waitingEdges.value = new Set(newEdges.map(e => edgeId(e.from, e.to)));
    edgeBeat = window.setTimeout(() => { waitingEdges.value = new Set(); }, 240);
    copyIndex.value = previousFocus === tutorialFocus.value ? previousIndex : -1;
    copyBeat = window.setTimeout(() => { copyIndex.value = index; }, 480);
  } else copyIndex.value = index;
  render();
  if (previousFocus !== tutorialFocus.value) {
    framingFocus.value = true;
    cameraFrame = requestAnimationFrame(frameStep);
  }
}
function advanceStep() {
  if (!tutorialStep.value || !lesson.value) return;
  if (stepIndex.value + 1 < lesson.value.steps.length) goToStep(stepIndex.value + 1);
  else endTutorial();
}
function nextStep(event: MouseEvent) {
  if (event.detail > 1 && !cardTable.value?.playing) return;
  if (tutorialStep.value?.trade && cardTable.value) {
    cardsOpen.value = true;
    cardTable.value.advance();
  } else advanceStep();
}
function finishTutorialGestures() {
  miniMap.value?.endGesture();
  if (dragging.value) finishDrag();
}
function endTutorial() {
  if (stepIndex.value < 0) return;
  clearReveal();
  preview.enterStep();
  copyIndex.value = -1;
  finishTutorialGestures();
  cancelCamera();
  navigationGeneration++;
  if (layout.value) layout.value = { ...layout.value, viewport: { ...viewport.value } };
  cardTable.value?.leaveStep();
  stepIndex.value = -1;
  renderEdges();
}

async function init() {
  if (ready.value || !layout.value) return;
  await setViewport(layout.value.viewport);
  ready.value = true;
}

async function save() {
  if (!canSave.value || saving.value || !dirty.value || replaceDraft.value || refreshDraft.value) return;
  saving.value = true;
  saveProblem.value = undefined;
  try {
    while (dirty.value && saveDraft && reading.value) {
      const attempt = pending ??= {
        graphVersion: reading.value.graphVersion, expectedRevision: revision, revision: crypto.randomUUID(), layout: saveDraft,
      };
      try {
        const result: { revision: string } = await request(writeRoute, {
          method: 'PUT', headers: { 'Content-Type': 'application/json', 'X-Aftertaste-Layout': '1' },
          body: JSON.stringify({ ...attempt, layout: { ...attempt.layout, positions: Object.entries(attempt.layout.positions) } }),
        });
        revision = result.revision;
        for (const group of attempt.layout.groups) {
          if (newGroups.delete(group.id) && props.active) {
            dots.value?.ripple(group.id);
            savedGroupId.value = group.id;
          }
        }
        pending = undefined;
        dirty.value = saveDraft !== attempt.layout;
      } catch (error) {
        const problem = failed(error);
        if (problem.code === 'LAYOUT_INVALID') {
          pending = undefined;
          if (saveDraft !== attempt.layout) continue;
        }
        saveProblem.value = problem;
        break;
      }
    }
  } finally { saving.value = false; }
}

function changed(next: CanvasLayout, temporary = !!tutorialStep.value) {
  savedGroupId.value = '';
  layout.value = next;
  if (temporary) return;
  saveDraft = next;
  dirty.value = true;
  if (saveProblem.value?.code === 'LAYOUT_INVALID') saveProblem.value = undefined;
  if (!saveProblem.value) void save();
}

function editGroup(id: string) {
  const group = layout.value?.groups.find(item => item.id === id);
  groupId.value = group?.id ?? '';
  groupName.value = group?.name ?? '';
  members.value = group ? [...group.members] : [];
}

function applyGroup() {
  if (!layout.value || !editable.value || !idle.value) return;
  if (members.value.length ? !groupName.value.trim() : !groupId.value) return;
  const group = { id: groupId.value || crypto.randomUUID(), name: groupName.value.trim(), members: [...members.value] };
  commitGroup(group);
  editGroup(group.id);
  if (loopRoute || groupTrigger.value?.classList.contains('group-more')) closeGroupEditor();
}

function commitGroup(group: CanvasGroup) {
  if (!layout.value) return;
  if (!loopRoute && !layout.value.groups.some(item => item.id === group.id)) newGroups.add(group.id);
  changed({ ...layout.value, groups: updateGroup(layout.value.groups, group) });
  render();
}

function closeTools(restoreFocus = false) {
  if (!toolsMenu.value?.open) return;
  toolsMenu.value.open = false;
  if (restoreFocus) toolsMenu.value.querySelector('summary')?.focus();
}

function outsideTools(event: PointerEvent) {
  if (menuGroup.value && event.target instanceof Element && !event.target.closest('.loop-group-menu, .group-more')) menuGroup.value = undefined;
  if (event.target instanceof Element && !toolsMenu.value?.contains(event.target)) closeTools();
}

function selectDetail(id: string) {
  revealStep(id);
  menuGroup.value = undefined;
  groupEditor.value = false;
  selectedEdgeId.value = '';
  selected.value = id;
}

async function focusRelationship(id: string) {
  selectDetail(id);
  await nextTick();
  if (inspector.value) inspector.value.scrollTop = 0;
  detailHeading.value?.focus({ preventScroll: true });
}

function selectEdge(id: string) {
  if (!loopRoute) selectDetail('');
  groupEditor.value = false;
  menuGroup.value = undefined;
  selectedEdgeId.value = id;
}

function closeEdge() {
  const id = selectedEdgeId.value;
  selectedEdgeId.value = '';
  graphArea.value?.querySelector<SVGElement>('[data-edge="' + CSS.escape(id) + '"]')?.focus({ preventScroll: true });
}

async function openGroupEditor(id: string, event?: MouseEvent, field?: 'name' | 'members') {
  editGroup(id);
  closeTools();
  clearSelection();
  menuGroup.value = undefined;
  if (event?.currentTarget instanceof HTMLElement) groupTrigger.value = event.currentTarget;
  groupEditor.value = true;
  await nextTick();
  const target = field === 'name' ? groupNameInput.value : field === 'members' ? memberFields.value?.querySelector('input') : groupPicker.value;
  target?.focus({ preventScroll: true });
}

async function openGroupMenu(id: string, event: MouseEvent) {
  if (!(event.currentTarget instanceof HTMLElement)) return;
  groupTrigger.value = event.currentTarget;
  groupEditor.value = false;
  if (menuGroup.value?.id === id) { menuGroup.value = undefined; return; }
  menuGroup.value = layout.value?.groups.find(group => group.id === id);
  await nextTick();
  const menu = groupMenu.value;
  if (!menu || !graphArea.value) return;
  const anchor = groupTrigger.value.getBoundingClientRect();
  const area = graphArea.value.getBoundingClientRect();
  menu.style.left = fitFloatingAxis(anchor.left - area.left, menu.offsetWidth, area.width) + 'px';
  menu.style.top = fitFloatingAxis(anchor.bottom - area.top, menu.offsetHeight, area.height) + 'px';
  menu.querySelector('button')?.focus({ preventScroll: true });
}

function leaveGroupMenu(event: FocusEvent) {
  const next = event.relatedTarget;
  if (next instanceof Element && next !== groupTrigger.value && !groupMenu.value?.contains(next)) menuGroup.value = undefined;
}

function dissolveGroup() {
  if (!menuGroup.value || !editable.value || !idle.value) return;
  commitGroup({ ...menuGroup.value, members: [] });
  menuGroup.value = undefined;
  graphArea.value?.focus({ preventScroll: true });
}

function closeGroupEditor() {
  menuGroup.value = undefined;
  groupEditor.value = false;
  (groupTrigger.value?.getClientRects().length ? groupTrigger.value : graphArea.value)?.focus({ preventScroll: true });
}

function clearDetail() {
  hideSourceActions();
  selected.value = '';
  if (loopRoute && inspector.value) inspector.value.scrollTop = 0;
  selectedEdgeId.value = '';
  graphArea.value?.focus({ preventScroll: true });
}

function rectangle(start: Point, end: Point) {
  return { x: Math.min(start.x, end.x), y: Math.min(start.y, end.y),
    width: Math.abs(end.x - start.x), height: Math.abs(end.y - start.y) };
}

function boxPoint(event: PointerEvent, pane: DOMRect): Point {
  return { x: Math.max(0, Math.min(pane.width, event.clientX - pane.left)),
    y: Math.max(0, Math.min(pane.height, event.clientY - pane.top)) };
}

function clearSelection(restoreFocus = false) {
  const pointer = box.value?.pointer;
  box.value = undefined;
  if (pointer !== undefined && graphArea.value?.hasPointerCapture(pointer)) graphArea.value.releasePointerCapture(pointer);
  boxMembers.value = [];
  boxAnchor.value = undefined;
  naming.value = false;
  selectionName.value = '';
  if (restoreFocus) graphArea.value?.focus({ preventScroll: true });
}

function startSelection(event: PointerEvent) {
  const area = graphArea.value;
  const target = event.target;
  if (!area || !(target instanceof Element) || !target.closest('.vue-flow') || event.button !== 0 || box.value) return;
  if (target.closest('.group-more, .vue-flow__edge')) return;
  clearSelection();
  ctrlHeld.value = event.ctrlKey;
  if (!editable.value || !idle.value || effectiveTool.value !== 'select' ||
      target.closest('.vue-flow__node:not(.vue-flow__node-canvasGroup), .group-handle, .group-more')) return;
  event.preventDefault();
  event.stopPropagation();
  const start = boxPoint(event, area.getBoundingClientRect());
  area.focus({ preventScroll: true });
  area.setPointerCapture(event.pointerId);
  box.value = { pointer: event.pointerId, start, end: start };
}

function moveSelection(event: PointerEvent) {
  const area = graphArea.value;
  if (!area || box.value?.pointer !== event.pointerId) return;
  box.value = { ...box.value, end: boxPoint(event, area.getBoundingClientRect()) };
}

function finishSelection(event: PointerEvent) {
  const area = graphArea.value;
  if (!area || box.value?.pointer !== event.pointerId) return;
  const pane = area.getBoundingClientRect();
  const end = boxPoint(event, pane);
  const bounds = rectangle(box.value.start, end);
  box.value = undefined;
  boxMembers.value = Array.from(area.querySelectorAll<HTMLButtonElement>('.file-node, .switch-question')).flatMap(node => {
    const rect = node.getBoundingClientRect();
    const id = node.dataset.file ?? node.dataset.step ?? (node.dataset.legend ? legendKey(node.dataset.legend) : undefined);
    return id && rect.left >= pane.left + bounds.x && rect.top >= pane.top + bounds.y &&
      rect.right <= pane.left + bounds.x + bounds.width && rect.bottom <= pane.top + bounds.y + bounds.height ? [id] : [];
  });
  if (boxMembers.value.length) boxAnchor.value = { x: pane.left + end.x, y: pane.top + end.y };
}

function cancelPointer(event: PointerEvent) {
  if (box.value?.pointer === event.pointerId) clearSelection();
}

async function nameSelection() {
  if (!editable.value || !idle.value || naming.value || !boxMembers.value.length) return;
  naming.value = true;
  await nextTick();
  selectionInput.value?.focus({ preventScroll: true });
}

function applySelection() {
  const name = selectionName.value.trim();
  if (!layout.value || !editable.value || !idle.value || !boxMembers.value.length || !name) return;
  commitGroup({ id: crypto.randomUUID(), name, members: [...boxMembers.value] });
  if (groupEditor.value) {
    if (groupId.value && !layout.value.groups.some(group => group.id === groupId.value)) {
      groupEditor.value = false;
      editGroup('');
    } else {
      members.value = members.value.filter(member => !picked.value.has(member));
    }
  }
  clearSelection(true);
}

function selectionKeys(event: KeyboardEvent) {
  if (!props.active || event.isComposing) return;
  if (event.key === 'Escape' && (box.value || boxAnchor.value)) {
    event.preventDefault();
    event.stopPropagation();
    clearSelection(true);
  } else if (editable.value && idle.value && boxAnchor.value && !naming.value && event.ctrlKey && !event.altKey &&
      !event.shiftKey && !event.metaKey && event.key.toLowerCase() === 'g' &&
      !(event.target instanceof HTMLElement && event.target.closest('input, textarea, select, [contenteditable]'))) {
    event.preventDefault();
    event.stopPropagation();
    void nameSelection();
  }
}

watch(() => props.active, active => {
  if (active) return;
  endTutorial();
  clearNodeSources();
  rearrangeDialog.value?.close();
  interruptDrag();
  ctrlHeld.value = false;
  newGroups.clear();
  savedGroupId.value = '';
  if (mapDragging.value && layout.value) void setViewport(layout.value.viewport);
  mapDragging.value = false;
  clearSelection();
  closeTools();
  labelsDismissed.value = false;
}, { flush: 'sync' });

watch(() => props.toolsCovered, covered => { if (covered) menuGroup.value = undefined; });

function trackControl(event: KeyboardEvent) {
  if (!props.active) return;
  if (event.type === 'keydown' && event.key === 'Escape' && !event.defaultPrevented &&
      !props.toolsCovered && !document.querySelector(':popover-open')) {
    const helpOpen = toolsMenu.value?.open;
    if (helpOpen || (!labelsDismissed.value && toolsRail.value?.matches(':hover, :has(:focus-visible)'))) {
      closeTools(true);
      labelsDismissed.value = true;
      if (helpOpen) event.preventDefault();
    }
  }
  if (event.type === 'keydown' && !event.defaultPrevented) {
    if (event.key === 'Escape' && sourceActions.value) {
      event.preventDefault();
      hideSourceActions(document.activeElement === nodeSourceAction.value);
    } else preview.escape(event, graphArea.value);
  }
  if (event.key !== 'Control') return;
  const editing = event.target instanceof Element && event.target.closest('input, textarea, select, [contenteditable]');
  ctrlHeld.value = event.type === 'keydown' && !editing;
}

function interruptDrag() {
  if (!dragging.value) return;
  guides.value = [];
  dragging.value = false;
  dragGroup = undefined;
  render();
}

function releaseControl() { ctrlHeld.value = false; interruptDrag(); }

function mapNavigate(next: ViewportTransform, commit: boolean) {
  if (!editable.value) return;
  cancelCamera();
  void setViewport(next);
  if (commit) storeViewport(next);
}

watchPostEffect(onCleanup => {
  const panel = selectionPanel.value;
  const anchor = boxAnchor.value;
  if (!panel || !anchor) return;
  const place = () => {
    panel.style.left = fitFloatingAxis(anchor.x, panel.offsetWidth, window.innerWidth) + 'px';
    panel.style.top = fitFloatingAxis(anchor.y, panel.offsetHeight, window.innerHeight) + 'px';
  };
  place();
  const observer = new ResizeObserver(place);
  observer.observe(panel);
  window.addEventListener('resize', place);
  onCleanup(() => {
    observer.disconnect();
    window.removeEventListener('resize', place);
  });
});

function startDrag({ node }: NodeDragEvent) {
  if (!editable.value || !layout.value) return;
  draggedSourceClick = node.data.key;
  hideSourceActions();
  draggedNodeId = node.id;
  dragDuringTutorial = !!tutorialStep.value;
  dragging.value = true;
  const group = layout.value.groups.find(item => groupNodeId(item.id) === node.id);
  if (group) dragGroup = { group, origin: { ...node.position }, layout: layout.value };
}

function previewDrag({ node }: NodeDragEvent) {
  if (!dragging.value || !layout.value) return;
  const owner = visibleGroups.value.find(group => group.members.includes(node.data.key));
  const excluded = new Set([node.id, ...(owner ? [groupNodeId(owner.id)] : []),
    ...(dragGroup?.group.members.map(nodeId) ?? [])]);
  const targets = getNodes.value.filter(item => !excluded.has(item.id)).map(item => ({ ...item.position, ...item.dimensions }));
  const { position, guides: hits } = alignBounds({ ...node.position, ...node.dimensions }, targets, viewport.value.zoom);
  guides.value = hits;
  updateNode(node.id, { position });
  if (dragGroup) {
    const moved = moveMembers(dragGroup.layout.positions, dragGroup.group.members, dragGroup.origin, position);
    for (const [id, point] of Object.entries(moved)) {
      if (visibleKeys.value.has(id)) updateNode(nodeId(id), { position: point });
    }
  } else if (owner) {
    const positions = { ...layout.value.positions, [node.data.key]: position };
    const { x, y, width, height } = groupBounds(positions, owner.members, dimensions);
    updateNode(groupNodeId(owner.id), { position: { x, y }, style: { width: width + 'px', height: height + 'px' } });
  }
}

function endDrag(event: NodeDragEvent) {
  if (!layout.value) return;
  if (!dragging.value) { render(); return; }
  previewDrag(event);
  finishDrag();
}

function finishDrag() {
  const node = findNode(draggedNodeId);
  if (!node || !layout.value) { interruptDrag(); return; }
  const moved = dragGroup
    ? moveMembers(dragGroup.layout.positions, dragGroup.group.members, dragGroup.origin, node.position)
    : { [node.data.key]: { ...node.position } };
  const positions = { ...layout.value.positions, ...moved };
  guides.value = [];
  dragGroup = undefined;
  dragging.value = false;
  changed({ ...layout.value, positions }, dragDuringTutorial || !!tutorialStep.value);
  render();
}

function storeViewport(next: ViewportTransform, temporary = !!tutorialStep.value) {
  if (!editable.value || !layout.value) return;
  const current = layout.value.viewport;
  if (current.x !== next.x || current.y !== next.y || current.zoom !== next.zoom) {
    changed({ ...layout.value, viewport: { ...next } }, temporary);
  }
}

function moved({ flowTransform }: { flowTransform: ViewportTransform }) {
  moving.value = false;
  if (moveGeneration === navigationGeneration) storeViewport(flowTransform);
}

async function zoom(factor: number) {
  if (!editable.value || !idle.value) return;
  cancelCamera();
  const desired = { ...viewport.value, zoom: Math.min(maxZoom, Math.max(minZoom, viewport.value.zoom * factor)) };
  storeViewport(desired);
  await setViewport(desired);
}

async function relayout() {
  if (!rearrangeDialog.value?.open) return;
  rearrangeDialog.value.close();
  if (!editable.value || !idle.value || !layout.value || !reading.value) return;
  clearSelection();
  raisedNote.value = '';
  changed(rearrange(layout.value, ids.value, reading.value.relations));
  render();
  await setViewport(layout.value.viewport);
  resetNotes();
}

function discardDraft() {
  if (window.confirm(t('canvasDiscardConfirm'))) void load('discard');
}

onMounted(() => {
  window.addEventListener('keydown', trackControl);
  window.addEventListener('keyup', trackControl, true);
  window.addEventListener('blur', releaseControl);
  initialLoad = load();
});
onUnmounted(() => {
  clearReveal();
  navigationGeneration++;
  cancelCamera();
  clearTimeout(pulseTimer);
  window.removeEventListener('keydown', trackControl);
  window.removeEventListener('keyup', trackControl, true);
  window.removeEventListener('blur', releaseControl);
});
</script>

<template>
  <main :id="loopId ? flowId + '-reading' : 'canvas-reading'" class="canvas-page"
    :class="loopId ? 'loop-canvas' : { 'dependency-canvas': true, 'canvas-active': active }"
    :aria-label="loopId ? undefined : t('dependencyCanvas')" tabindex="-1" @pointerdown.capture="outsideTools">
    <div v-if="loopId && !reading" class="loop-field">
      <DependencyDots :active="active" :quiet="false" :groups="[]" :viewport="{ x: 0, y: 0, zoom: 1 }" />
    </div>
    <div class="canvas-notices">
      <p v-if="loading || readingExplanation" role="status" class="canvas-status">{{ t('loading') }}</p>
      <p v-else-if="reading" v-show="statusKey !== 'canvasSaved' && statusKey !== 'canvasDefault'" role="status"
        class="canvas-status" data-testid="layout-status" :data-state="statusKey">{{ t(statusKey) }}</p>
      <p v-if="!loopId && savedGroupName && statusKey === 'canvasSaved'" class="canvas-group-saved" role="status">
        {{ t('canvasGroupSaved').replace('{name}', savedGroupName) }}
      </p>
      <section v-for="problem in problems" :key="problem.code" class="canvas-problem" role="alert">
        <p>{{ problemText(language, problem).message }} {{ problemText(language, problem).nextStep }}</p>
        <code>{{ problem.code }} {{ problem.context.path ?? problem.context.loopPath }} {{ problem.context.field }} {{ problem.context.stepId }} {{ problem.context.diagnostic }} {{ problem.context.reason }}</code>
      </section>
      <div v-if="dirty && (saveProblem || readProblem)" class="canvas-actions canvas-recovery">
        <button v-if="refreshDraft && !replaceDraft" type="button" :disabled="loading || saving || !idle" @click="load('refresh')">{{ t('canvasRefreshDraft') }}</button>
        <button v-else-if="!replaceDraft" type="button" :disabled="!canSave || saving" @click="save">{{ t('canvasRetrySave') }}</button>
        <button v-if="replaceDraft" type="button" :disabled="loading || saving || !idle" @click="discardDraft">{{ t('canvasLoadSaved') }}</button>
      </div>
      <p v-if="reading && !hasNodes" class="canvas-empty">{{ t('canvasEmpty') }}</p>
    </div>

    <div v-if="!loopId || reading" v-show="!loopId || hasNodes" class="canvas-workspace" :class="{ 'reader-stowed': loopId && !panelOpen }"
      :style="tutorialStep ? { '--tutorial-clearance': tutorialClearance + 'px' } : undefined">
      <dialog ref="rearrangeDialog" class="rearrange-dialog" :aria-labelledby="flowId + '-rearrange-title'"
        :aria-describedby="flowId + '-rearrange-body'" @keydown.esc.stop>
        <h2 :id="flowId + '-rearrange-title'">{{ t('canvasRearrangeTitle') }}</h2>
        <p :id="flowId + '-rearrange-body'"><strong>{{ loop?.loop.title ?? t('dependencyCanvas') }}</strong> · {{ t('canvasRearrangeBody') }}</p>
        <div class="canvas-actions">
          <button type="button" autofocus @click="rearrangeDialog?.close()">{{ t('canvasCancelGroup') }}</button>
          <button type="button" @click="relayout">{{ t('canvasRearrange') }}</button>
        </div>
      </dialog>
      <div ref="toolsRail" :inert="toolsCovered" :id="loopId ? flowId + '-tools' : 'dependency-tools'" class="canvas-rail" role="group"
        :aria-label="t('canvasTools')" :data-labels-dismissed="labelsDismissed || undefined"
        @pointerenter="labelsDismissed = false" @focusin="labelsDismissed = false">
        <button type="button" :aria-label="t('canvasRearrange')"
          :disabled="!hasNodes || !editable || !idle || !!box" @click="rearrangeDialog?.showModal()">
          <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M9 6h12M16 12h5M9 18h12M3 4h4v4H3zM3 10h11v4H3zM3 16h4v4H3z" /></svg>
          <span class="canvas-tool-label" aria-hidden="true" @click.stop.prevent>{{ t('canvasRearrange') }}</span>
        </button>
        <button type="button" :aria-label="t('canvasEditGroup')"
          :disabled="!hasNodes || !editable || !idle || !!box" @click="openGroupEditor('', $event)">
          <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M9 4h6m3 0h2v2m0 3v6m0 3v2h-2m-3 0H9m-3 0H4v-2m0-3V9m0-3V4h2m2 5h5v5H8zM13 11h3v5h-5v-2" /></svg>
          <span class="canvas-tool-label" aria-hidden="true" @click.stop.prevent>{{ t('canvasEditGroup') }}</span>
        </button>
        <LoopExamplePicker v-if="loop?.loop.examples?.length && !tutorialStep" :id="flowId + '-examples'" v-model="exampleName"
          :examples="loop.loop.examples" :language="language" :active="active && !toolsCovered" />
        <button v-if="loop?.cards" type="button" class="cards-toggle" :aria-pressed="cardsOpen" :aria-label="t('loopCards')" @click="cardsOpen = !cardsOpen">
          <svg viewBox="0 0 24 24" aria-hidden="true"><path d="m4 7 4-1m-3 4 2 10 9-2"/><rect x="9" y="4" width="11" height="13" rx="2"/><path d="M12 8h5m-5 3h3"/></svg>
          <span class="canvas-tool-label" aria-hidden="true">{{ t('loopCards') }}</span>
        </button>
        <button v-if="loop?.cards && cardsOpen" type="button" :aria-label="t('cardSounds')" :aria-pressed="cardSoundOn" @click="cardSoundOn = !cardSoundOn">
          <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M3 9h4l5-4v14l-5-4H3z"/><path v-if="cardSoundOn" d="M15 8q4 4 0 8m3-11q7 7 0 14"/><path v-else d="m16 9 5 6m0-6-5 6"/></svg>
          <span class="canvas-tool-label" aria-hidden="true">{{ t('cardSounds') }}</span>
        </button>
        <button type="button" :aria-label="t('canvasRefresh')"
          :aria-busy="loading" :disabled="loading || saving || dirty || !idle || !!box" @click="load()">
          <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M20 11a8 8 0 0 0-14-5L4 8m0-5v5h5m-5 5a8 8 0 0 0 14 5l2-2m0 5v-5h-5" /></svg>
          <span class="canvas-tool-label" aria-hidden="true" @click.stop.prevent>{{ t('canvasRefresh') }}</span>
        </button>
        <details ref="toolsMenu" class="canvas-tools">
          <summary :aria-label="t('canvasControlsHelp')">
            <svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="8"/><path d="M12 11v5m0-8v.1" /></svg>
            <span class="canvas-tool-label" aria-hidden="true" @click.stop.prevent>{{ t('canvasControlsHelp') }}</span>
          </summary>
          <div class="canvas-tools-menu">
            <p>{{ t('canvasToolOrder') }}</p>
            <p>{{ t('canvasGestures') }}</p>
            <p>{{ t(loopId ? 'loopEdgeDirection' : legends.length ? 'canvasLibraryDirection' : 'canvasDirection') }}</p>
          </div>
        </details>
      </div>
      <section ref="graphArea" class="graph-area" :class="{ 'node-relations-active': litNode }" :aria-label="t(loopId ? 'loopGraph' : 'dependencyCanvas')"
        :data-tool="effectiveTool" tabindex="0" @keydown="selectionKeys"
        @pointerover="pointAtCard($event); loopId && preview.point($event)" @pointerout="loopId && preview.point($event)" @pointerleave="hoverNode = ''"
        @focusin="focusCard($event); loopId && preview.focus($event)" @focusout="focusNode = ''; loopId && preview.blur($event)"
        @wheel.capture="canvasWheel" @pointerdown.capture="beginPointer" @pointermove="moveSelection" @pointerup="finishSelection"
        @pointercancel="cancelPointer($event); interruptDrag()" @lostpointercapture="cancelPointer">
        <section v-if="routeChoice" class="route-actions" :inert="toolsCovered" :aria-label="t('loopCatalog')">
          <strong>{{ route?.title ?? routeChoice.title }}</strong>
          <button v-if="route" type="button" class="route-read" @click="emit('readRoute')">{{ t('readRoute') }}</button>
          <button type="button" @click="emit('clearRoute')">{{ t('clearRoute') }}</button>
          <p v-if="routeProblem" role="alert">{{ problemText(language, routeProblem).message }} · {{ routeProblem.code }}</p>
          <p v-else-if="routeIssue || !route" role="status">{{ routeIssue || t('loading') }}</p>
        </section>
        <div v-else :class="{ 'loop-canvas-heading': loop, 'heading-beside-rope': tutorialStep && cardsOpen && loop?.cards }">
          <button v-if="loop" type="button" class="loop-overview-link" :title="loop.loop.title" :inert="toolsCovered"
            :aria-label="t('loopOpenOverview') + ' · ' + loop.loop.title" @click="panelOpen = true; clearDetail()">{{ loop.loop.title }}</button>
          <nav v-if="lesson && !tutorialStep" class="tutorial-controls" :inert="toolsCovered" :aria-label="lesson.title">
            <button type="button" class="tutorial-primary" :disabled="!editable || !idle" :title="lesson.title" @click="goToStep(0)">{{ t('tutorialStart') }}</button>
          </nav>
          <span v-if="example" class="example-caption" :title="example.name">{{ example.name }}</span>
          <p v-else-if="!lesson && !loop?.loop.examples?.length" class="canvas-node-hint">{{ t('canvasNodeHint') }}</p>
        </div>
        <div v-if="boxAnchor" ref="selectionPanel" class="selection-float canvas-group-float">
          <button v-if="!naming" type="button" class="selection-float-action" aria-keyshortcuts="Control+G"
            @click="nameSelection">{{ t('canvasGroups') }}</button>
          <form v-else class="canvas-selection-form" @submit.prevent="applySelection">
            <p>{{ t('canvasSelectionCount').replace('{count}', String(boxMembers.length)) }}</p>
            <label for="canvas-selection-name">{{ t('canvasGroupName') }}</label>
            <input id="canvas-selection-name" ref="selectionInput" v-model="selectionName" maxlength="160" />
            <div v-if="transfers.length" class="canvas-transfers">
              <p>{{ t('canvasTransferSelection') }}</p>
              <ul tabindex="0">
                <li v-for="item in transfers" :key="item.id">{{ item.label }} · {{ item.group }}</li>
              </ul>
            </div>
            <div class="canvas-actions">
              <button type="submit" :disabled="!editable || !idle || !selectionName.trim()">{{ t('canvasConfirmGroup') }}</button>
              <button type="button" @click="clearSelection(true)">{{ t('canvasCancelGroup') }}</button>
            </div>
          </form>
        </div>
        <DependencyDots ref="dots" :active="active && hasNodes" :quiet="!idle || !!box"
          :viewport="viewport" :groups="dotGroups" />
        <svg v-if="sourceElements.length" ref="sourceLineBack" class="source-line-layer attachment-plane"
          :style="attachmentTransform" aria-hidden="true"></svg>
        <VueFlow v-if="reading" v-show="hasNodes" :id="flowId" :min-zoom="minZoom" :max-zoom="maxZoom" :nodes-connectable="false" :nodes-draggable="editable"
          :pan-activation-key-code="fixedTool === 'select' && editable ? 'Control' : null"
          :elements-selectable="false" :delete-key-code="null" :selection-key-code="null" :multi-selection-key-code="null"
          :disable-keyboard-a11y="true" :pan-on-drag="editable" :zoom-on-scroll="editable && !box" :zoom-on-pinch="editable && !box"
          :zoom-on-double-click="false" :prevent-scrolling="editable"
          @init="init" @node-drag-start="startDrag" @node-drag="previewDrag" @node-drag-stop="endDrag"
          @move-start="moveGeneration = navigationGeneration; moving = !paneDragging; cancelCamera()" @move-end="moved"
          @pane-click="hideSourceActions(); selectedEdge ? closeEdge() : clearDetail()">
          <template #node-canvasFile="{ data }">
            <Handle id="in" type="target" :position="Position.Left" />
            <Handle id="self" class="self-handle" type="target" :position="Position.Top" />
            <DependencyCard v-if="!loopId" :label="data.key" :kind="data.analysis" :class="{ 'switch-pulse': pulse.has(nodeId(data.key)) }" :data-file="data.key" v-bind="memberAttributes(data.key)"
              :status="t(data.analysis === 'unreviewed' ? 'canvasReviewPending' : 'canvasReviewed')"
              :aria-pressed="selected === data.key" :data-box-selected="picked.has(data.key) || undefined" @click="selectDetail(data.key)" />
            <button v-else type="button" class="file-node loop-node" :class="{ 'switch-pulse': pulse.has(nodeId(data.key)), 'tutorial-emerge': emergingNodes.has(data.key),
              'trade-eligible': cardTable?.matches.has(data.key) || cardTable?.guideNode === data.key, 'trade-hover': cardTable?.hovered === data.key }" :data-step="data.key" v-bind="memberAttributes(data.key)" :aria-pressed="selected === data.key"
              :data-box-selected="picked.has(data.key) || undefined" :aria-describedby="previewStep === data.key ? flowId + '-step-preview' : undefined" @click="selectCard(data.key, !!data.step.annotation, $event)">
              <small class="loop-node-number">{{ String(data.order + 1).padStart(2, '0') }}<template v-if="data.entry"> · {{ t('loopEntry') }}</template></small>
              <span>{{ data.label }}</span>
            </button>
            <button v-if="cardsOpen && active && !toolsCovered && cardSources.has(data.key)" type="button" class="card-dispenser nodrag nopan"
              :class="{ emitted: cardTable?.issued.has(data.key), 'tutorial-issue': cardTable?.guideNode === data.key }" :aria-label="t('cardsDispense') + ' · ' + data.label" :title="t('cardsDispense')" :disabled="cardsBusy"
              @pointerdown.stop @mousedown.stop @dblclick.stop @click.stop="cardTable?.issue(data.key)">
              <span class="dispenser-slot" aria-hidden="true"><i/></span>
              <span>{{ t(cardTable?.issued.has(data.key) ? 'cardsDealAgain' : 'cardsDispense') }}</span>
            </button>
            <LoopStepPreview v-if="loopId && previewStep === data.key" :id="flowId + '-step-preview'" :step-id="data.key"
              :explanation="data.step.explanation" :language="language" :leaving="previewLeaving" />
            <LoopAnnotation v-if="loopId && data.step.annotation" :step="data.step" :language="language"
              :open="noteOpen(data.key)" :raised="raisedNote === data.key"
              @bounds="noteBounds(nodeId(data.key), $event)" @toggle="setNote(data.key, $event)" @read="readAnnotation(data.key, $event)" />
            <Handle id="out" type="source" :position="Position.Right" />
          </template>
          <template #node-canvasLegend="{ data }">
            <button v-if="data.type === 'switch'" type="button" class="switch-question" :data-legend="data.id"
              :data-box-selected="picked.has(data.key) || undefined" :aria-expanded="expanded.includes(data.key)"
              @click.stop="toggleSwitch(data)"><span>{{ data.question }}</span><small>{{ switchHints.get(data.id) }}</small></button>
            <DependencyCard v-else-if="!loopId" :label="data.name" kind="library" :status="legendKind(data.kind)" :data-legend="data.id"
              :aria-pressed="selected === data.key" :data-box-selected="picked.has(data.key) || undefined" @click="selectDetail(data.key)" />
            <button v-else type="button" class="file-node library-node" :data-legend="data.id" :aria-pressed="selected === data.key"
              :data-box-selected="picked.has(data.key) || undefined" :title="data.name" @click="selectDetail(data.key)">
              <span>{{ data.name }}</span>
              <small>{{ legendKind(data.kind) }}</small>
            </button>
            <Handle v-if="data.type !== 'switch'" id="out" type="source" :position="Position.Right" />
          </template>
          <template #node-canvasGroup="{ data, id }">
            <div class="group-frame" :data-group="id">
              <div class="loop-group-bar">
                <span class="group-handle" :title="data.name">{{ data.name }}</span>
                <button type="button" class="group-more nodrag nopan" :aria-label="t('loopGroupActions') + ' · ' + data.name"
                  :disabled="!editable || !idle" :aria-expanded="menuGroup?.id === id.slice(6)"
                  @blur="leaveGroupMenu" @click.stop="openGroupMenu(id.slice(6), $event)">⋯</button>
              </div>
            </div>
          </template>
          <template #zoom-pane>
            <svg v-if="foregroundEdges.length || edgeLabels.length" class="foreground-edges" aria-hidden="true">
              <g v-for="edge in foregroundEdges" :key="edge.id" :class="{ 'awaiting-reveal': waitingEdges.has(edge.id) }" :style="{ color: edge.data.accent }">
                <path v-if="edge.data.onRoute" class="route-band" :d="routes.get(edge.id)" />
                <path v-if="edge.id === focusedEdgeId" class="edge-focus-ring" :d="routes.get(edge.id)" />
                <path :d="routes.get(edge.id)" :class="{ 'library-use': edge.source.startsWith('legend:'), 'selected-curve': edge.id === selectedEdgeId }"
                  :marker-end="`url('#${getMarkerId(edge.markerEnd, flowId)}')`" />
                <path v-if="edge.id === previewEdge" class="preview-trace" :d="routes.get(edge.id)" pathLength="100" />
                <circle v-if="edge.id === selectedEdgeId" :cx="curves.get(edge.id)?.start.x" :cy="curves.get(edge.id)?.start.y" r="4" />
              </g>
              <g v-for="item in edgeLabels" :key="'label-' + item.id" class="edge-label" :class="{ 'awaiting-reveal': waitingEdges.has(item.id) }" :style="{ color: item.color }"
                :transform="'translate(' + item.x + ' ' + item.y + ') scale(' + 1 / viewport.zoom + ')'">
                <rect :x="-item.width / 2" y="-10" :width="item.width" height="20" rx="5" />
                <text text-anchor="middle" dy="4">{{ item.label }}</text>
              </g>
            </svg>
          </template>
          <template #edge-dependency="edge"><DependencyEdge v-bind="edge" :line="routes.get(edge.id)"
            :class="{ 'switch-pulse': pulse.has(edge.id) }" :aria-description="edge.data.onRoute ? t('exampleMember') : undefined" :data-route-edge="edge.data.onRoute || undefined" :data-tutorial-history="edge.data.historical || undefined"
            :lit="litNode === edge.source || litNode === edge.target" :active="selectedEdgeId === edge.id"
            @keydown.esc.stop="selectedEdge && closeEdge()" @keyboard-focus="focusedEdgeId = $event ? edge.id : ''" @inspect="selectEdge(edge.id)" /></template>
        </VueFlow>
        <svg v-if="sourceElements.length" ref="sourceLineFront" class="source-line-layer on-top attachment-plane"
          :style="attachmentTransform" aria-hidden="true"></svg>
        <SelectionFloat v-if="sourceActions" :anchor="sourceActions.anchor" top-layer class="loop-node-actions"
          role="group" :aria-label="t('loopNodeActions')" @pointerdown.stop @mousedown.stop @click.stop @dblclick.stop @wheel.stop
          @keydown.esc.stop.prevent="hideSourceActions(true)">
          <button ref="nodeSourceAction" type="button" class="selection-float-action"
            :aria-label="t('loopCompareSource')" :aria-expanded="openSources.has(sourceActions.id)"
            :aria-controls="openSources.has(sourceActions.id) ? nodeSourceId(sourceActions.id) : undefined" @click="toggleNodeSource(sourceActions.id)">
            <svg viewBox="0 0 16 16" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round">
              <polyline points="5.5,4.5 2,8 5.5,11.5" /><polyline points="10.5,4.5 14,8 10.5,11.5" />
            </svg>
            <span class="selection-label" aria-hidden="true">{{ t('loopCompareSource') }}</span>
          </button>
        </SelectionFloat>
        <div v-if="loop && sourceElements.length" class="node-source-layer attachment-plane"
          :style="attachmentTransform" :inert="toolsCovered || cardsBusy">
          <LoopNodeSource v-for="{ step, source } in sourceElements" :key="step.id"
            :ref="panel => { if (panel) sourcePanels.set(step.id, panel as InstanceType<typeof LoopNodeSource>); else sourcePanels.delete(step.id) }"
            :id="nodeSourceId(step.id)" :step="step" :source="source" :commit="loop.loop.source_commit" :language="language"
            :anchor="attachmentAnchor(step.id)" :note="noteOffsets.get(nodeId(step.id))" :area="sourceArea"
            :visible-area="visibleAttachmentArea" :zoom="viewport.zoom" :raised="frontSource === step.id"
            :leader-back="sourceLineBack" :leader-front="sourceLineFront"
            :highlighted="litNode === nodeId(step.id) || (selected === step.id && !selectedEdgeId)"
            @close="closeNodeSource(step.id)" @raise="frontSource = step.id" />
        </div>
        <LoopTutorialCard v-if="tutorialStep && tutorialCopy && graphArea && !toolsCovered" :key="tutorialFocus"
          :style="attachmentTransform" :step="tutorialCopy" :number="copyIndex + 1" :anchor="anchor" :area="tutorialArea"
          :visible-area="visibleAttachmentArea" :zoom="viewport.zoom" :framing="framingFocus" :language="language"
          :offset="tutorialOffsets.get(tutorialFocus)" @update:offset="point => { if (point) tutorialOffsets.set(tutorialFocus, point) }"
          :source="tutorialSource" @source="readAnnotation($event, true)" />
        <SwitchDirections v-if="switches.length" v-show="active" :source="disclosure?.id"
          :targets="disclosedPoints" :viewport="viewport" :width="annotationPaneWidth" :height="paneSize.height"
          :language="language" @navigate="mapNavigate($event, true)"
          @return-focus="focusSwitch" />
        <svg v-if="guides.length" class="canvas-alignment" aria-hidden="true">
          <g :transform="`translate(${viewport.x} ${viewport.y}) scale(${viewport.zoom})`">
            <line v-for="(guide, index) in guides" :key="index" :x1="guide.from.x" :y1="guide.from.y"
              :x2="guide.to.x" :y2="guide.to.y" vector-effect="non-scaling-stroke" />
          </g>
        </svg>
        <div v-if="menuGroup" ref="groupMenu" class="loop-group-menu" @keydown.esc.stop.prevent="closeGroupEditor"
          @focusout="leaveGroupMenu">
          <button type="button" @click="openGroupEditor(menuGroup.id, undefined, 'name')">{{ t('loopRename') }}</button>
          <button type="button" @click="openGroupEditor(menuGroup.id, undefined, 'members')">{{ t('loopMembers') }}</button>
          <button type="button" @click="dissolveGroup">{{ t('loopDissolve') }}<small>{{ t('loopStay') }}</small></button>
        </div>

        <div v-if="selectionRect" class="canvas-selection-rect" aria-hidden="true" :style="{
          left: selectionRect.x + 'px', top: selectionRect.y + 'px',
          width: selectionRect.width + 'px', height: selectionRect.height + 'px',
        }"></div>
        <div v-if="hasNodes" class="canvas-dock">
          <DependencyMiniMap v-if="active && mapOpen" ref="miniMap" :nodes="mapNodes" :viewport="viewport" :size="paneSize"
            :label="t('canvasMap')" :hint="t('canvasMapHint')" :enabled="editable"
            @dragging="mapDragging = $event" @navigate="mapNavigate" />
          <div class="canvas-zoom">
            <button type="button" :title="t('canvasMap')" :aria-label="t('canvasMap')" :aria-expanded="mapOpen" @click="mapOpen = !mapOpen">
              <svg viewBox="0 0 24 24" aria-hidden="true"><path d="m3 5 6-2 6 3 6-2v15l-6 2-6-3-6 2z M9 3v15m6-12v15" /></svg>
            </button>
            <button type="button" :disabled="!editable" :title="t('canvasHand')" :aria-label="t('canvasHand')"
              :aria-pressed="effectiveTool === 'hand'" @click="fixedTool = 'hand'">
              <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M7 12V7.5a1.5 1.5 0 0 1 3 0V11 4.5a1.5 1.5 0 0 1 3 0V11 5.5a1.5 1.5 0 0 1 3 0V12 8a1.5 1.5 0 0 1 3 0v6c0 4.5-2.5 7-6.5 7-2.7 0-4.2-1.4-5.8-3.6l-3.1-4.2a1.6 1.6 0 0 1 2.3-2.1L7 12Z" /></svg>
            </button>
            <button type="button" :disabled="!editable" :title="t('canvasSelect')" :aria-label="t('canvasSelect')"
              :aria-pressed="effectiveTool === 'select'" @click="fixedTool = 'select'">
              <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 3.5 19.5 13l-7 1.1-3.2 6.4z" /></svg>
            </button>
            <button type="button" :disabled="!editable || !idle || viewport.zoom <= minZoom" :aria-label="t('canvasZoomOut')" @click="zoom(1 / 1.2)">−</button>
            <output>{{ Math.round(viewport.zoom * 100) }}%</output>
            <button type="button" :disabled="!editable || !idle || viewport.zoom >= maxZoom" :aria-label="t('canvasZoomIn')" @click="zoom(1.2)">+</button>
          </div>
        </div>
      </section>
      <div ref="tutorialFooter" :class="tutorialStep ? 'tutorial-footer' : 'canvas-detail-slot'">
        <nav v-if="lesson && tutorialStep" class="tutorial-controls tutorial-bottom" :inert="toolsCovered" :aria-label="lesson.title">
          <span class="tutorial-count" aria-live="polite">{{ String(stepIndex + 1).padStart(2, '0') }} / {{ String(lesson.steps.length).padStart(2, '0') }}</span>
          <div class="tutorial-dots" aria-hidden="true" :style="{ '--step-count': lesson.steps.length }">
            <i v-for="(step, index) in lesson.steps" :key="step.id" :class="{ current: index === stepIndex, past: index < stepIndex }"></i>
          </div>
          <span class="tutorial-step-title" :title="tutorialCopy?.title">{{ tutorialCopy?.title }}</span>
          <button type="button" :disabled="!stepIndex" @click="goToStep(stepIndex - 1)">{{ t('tutorialBack') }}</button>
          <button type="button" class="tutorial-primary" :class="{ skipping: cardTable?.playing }" @keydown.enter="$event.repeat && $event.preventDefault()" @click="nextStep">{{ t(cardTable?.playing ? 'tutorialSkip' : stepIndex + 1 < lesson.steps.length ? 'tutorialNext' : tutorialStep.trade && !cardTable?.completed ? 'tutorialDemoDone' : 'tutorialDone') }}</button>
          <button type="button" class="tutorial-exit" :aria-label="t('tutorialExit')" @click="endTutorial">{{ t('tutorialExitShort') }}</button>
        </nav>
        <section v-if="selectedEdge && !groupEditor" class="canvas-panel canvas-panel-compact edge-details"
          :class="{ 'loop-relations': loopId }" :aria-label="t('canvasRelationshipDetails')" :inert="toolsCovered" @keydown.esc.stop="closeEdge">
          <div class="canvas-summary">
            <div class="canvas-summary-heading">
              <h2>{{ selectedEdge.data.from }} → {{ selectedEdge.data.to }}</h2>
              <p v-if="selectedEdge.data.label" class="detail-edge-label">{{ selectedEdge.data.label }}</p>
              <p class="edge-reason">{{ selectedEdge.data.reason }}</p>
            </div>
            <div class="canvas-summary-actions"><button type="button" class="canvas-clear-detail" :aria-label="t('canvasClearSelection')" @click="closeEdge">
              <svg viewBox="0 0 24 24" aria-hidden="true"><path d="m6 6 12 12M18 6 6 18" /></svg>
            </button></div>
          </div>
        </section>
        <LoopRelations v-else-if="loop && selected && !selectedLegend && !groupEditor" :loop="loop.loop" :selected="selected"
          :panel-open="panelOpen" :language="language" @toggle="panelOpen = !panelOpen" :inert="toolsCovered" @select="selectDetail" />
      </div>
      <LoopCards v-if="loop?.cards && graphArea" ref="cardTable" :deck="loop.cards" :graph="graphArea" :language="language" :clearance="tutorialClearance"
        :visible="cardsOpen && active && !toolsCovered" @busy="cardsBusy = $event" @advance="advanceStep" />
      <button v-if="loop" type="button" class="loop-reader-toggle" :aria-expanded="panelOpen" :aria-controls="flowId + '-inspector'"
        :aria-label="t(panelOpen ? 'loopCollapse' : 'loopExpand')" :inert="toolsCovered"
        @click="panelOpen = !panelOpen"><span aria-hidden="true">{{ panelOpen ? '›' : '‹' }}</span></button>
      <component :is="loopId ? 'aside' : 'div'" v-if="loopId || (hasSelection && !selectedEdge && !groupEditor)" ref="inspector"
        :id="loopId ? flowId + '-inspector' : undefined" :aria-hidden="loopId && !panelOpen || undefined"
        :class="loopId ? 'canvas-inspector' : ['canvas-panel', { 'canvas-panel-compact': !!selectedNode }]">
        <nav v-if="loop" class="loop-step-nav" :aria-label="t('loopOrder')" :inert="toolsCovered || !panelOpen">
          <button v-for="item in stepNavigation" :key="item.key" type="button" :data-step-nav="item.key" :class="{ 'loop-entry': item.key === 'entry' }"
            :disabled="!item.id" :aria-label="item.title" @click="selectDetail(item.id)">
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
              <path v-if="item.key === 'entry'" d="M5 20V4h13l-3 4 3 4H5" />
              <path v-else-if="item.key === 'previous'" d="m13 6-6 6 6 6M7 12h13" />
              <path v-else d="m11 6 6 6-6 6M17 12H4" />
            </svg>
            <span aria-hidden="true" class="loop-nav-tip">{{ item.title }}</span>
          </button>
        </nav>
        <LoopReading v-if="loop" ref="readingPanel" :reading="loop" :language="language" :selected="selected" :active="active" :panel-open="panelOpen" :tutorial="!!tutorialStep" :legend-selected="!!selectedLegend" @select="selectDetail" @add-to-notes="emit('addToNotes', $event)" />
        <template v-if="!loopId && hasSelection && !groupEditor">
          <section class="canvas-summary" :aria-label="t(selectedNode ? 'canvasSelected' : 'canvasSelectedLibrary')"
            @keydown.esc.stop="clearDetail()">
            <div class="canvas-summary-heading">
              <h2 ref="detailHeading" tabindex="-1" :title="selectedNode?.path">
                {{ selectedNode ? selectedFileName : selectedLegend?.name }}
              </h2>
              <p v-if="selectedNode">
                {{ t(nodeStatus) }}<template v-if="!documentPath"> · {{ t(dependency?.documentsUnavailable ? 'canvasDocumentsUnavailable' : 'canvasNoDocument') }}</template>
              </p>
              <p v-else-if="selectedLegend">{{ legendKind(selectedLegend.kind) }}</p>
            </div>
            <ul v-if="fileRelations.length" class="canvas-summary-relations">
              <li v-for="relation in fileRelations" :key="relation.summary" :title="relation.items[0]">
                {{ t(relation.summary) }} <strong>{{ basename(relation.items[0]!) }}</strong>
                <span v-if="relation.items.length > 1"> +{{ relation.items.length - 1 }}</span>
              </li>
            </ul>
            <div class="canvas-summary-actions">
              <button v-if="documentPath" type="button" class="canvas-read" :aria-busy="readingExplanation"
                :disabled="readingExplanation" @click="emit('read', documentPath)">{{ t('canvasRead') }}</button>
              <button type="button" class="canvas-clear-detail" :aria-label="t('canvasClearSelection')" :title="t('canvasClearSelection')" @click="clearDetail">
                <svg viewBox="0 0 24 24" aria-hidden="true"><path d="m6 6 12 12M18 6 6 18" /></svg>
              </button>
            </div>
          </section>
          <section v-if="selectedLegend" class="canvas-details canvas-selection" :aria-label="t('canvasSelectedLibrary')">
            <p class="library-description">{{ selectedLegend.description }}</p>
            <h3>{{ t('canvasDependents') }}</h3>
            <ul v-if="selectedLegend.uses.length" class="canvas-relations">
              <li v-for="use in selectedLegend.uses" :key="use.path">
                <button type="button" @click="focusRelationship(use.path)">{{ use.path }}</button>
                <p>{{ use.reason }}</p>
              </li>
            </ul>
            <p v-else class="canvas-hint">{{ t('canvasNoEdges') }}</p>
          </section>
        </template>
        <section v-if="loopId && selectedLegend" :inert="!panelOpen" class="canvas-selection" :aria-label="t('canvasSelectedLibrary')">
          <div class="detail-file">
            <h2>{{ selectedLegend.name }}</h2>
            <p class="canvas-hint">{{ legendKind(selectedLegend.kind) }}</p>
            <p class="library-description">{{ selectedLegend.description }}</p>
          </div>
          <div>
            <ul class="canvas-relations">
              <li v-for="node in loop?.loop.nodes.filter(n => n.library_uses?.some(use => use.id === selectedLegend?.id))" :key="node.id">
                <button type="button" @click="openStep(node.id)">{{ node.title }}</button>
                <p>{{ node.library_uses?.find(use => use.id === selectedLegend?.id)?.reason }}</p>
              </li>
            </ul>
            <h3>{{ t('loopLibraryFiles') }}</h3>
            <ul v-if="selectedLegend.uses.length" class="canvas-relations">
              <li v-for="use in selectedLegend.uses" :key="use.path">
                <code>{{ use.path }}</code>
                <p>{{ use.reason }}</p>
              </li>
            </ul>
            <p v-else>{{ t('canvasNoEdges') }}</p>
          </div>
        </section>
      </component>
      <div v-if="groupEditor" class="canvas-panel canvas-group-panel" :class="{ 'loop-edit-panel': loopId }">
        <form class="canvas-groups" @submit.prevent="applyGroup"
          @keydown.esc.stop.prevent="closeGroupEditor">
          <div class="canvas-group-heading">
            <h2>{{ t('canvasGroups') }}</h2>
            <button type="button" @click="closeGroupEditor">{{ t('canvasCloseGroups') }}</button>
          </div>
          <label :for="groupControl + '-picker'">{{ t('canvasEditGroup') }}</label>
          <select :id="groupControl + '-picker'" ref="groupPicker" :value="groupId" :disabled="!editable || !idle"
            @change="editGroup(($event.target as HTMLSelectElement).value)">
            <option value="">{{ t('canvasNewGroup') }}</option>
            <option v-for="group in visibleGroups" :key="group.id" :value="group.id">{{ group.name }}</option>
          </select>
          <label :for="groupControl + '-name'">{{ t('canvasGroupName') }}</label>
          <input :id="groupControl + '-name'" ref="groupNameInput" v-model="groupName" maxlength="160" :disabled="!editable || !idle" />
          <fieldset ref="memberFields" :disabled="!editable || !idle">
            <legend>{{ t('canvasMembers') }}</legend>
            <label v-for="node in nodes" :key="node.key" class="canvas-member">
              <input v-model="members" type="checkbox" :value="node.key" />{{ node.label }}
            </label>
            <label v-for="legend in visibleLegends" :key="legendKey(legend.id)" class="canvas-member">
              <input v-model="members" type="checkbox" :value="legendKey(legend.id)" />{{ legendLabel(legend) }}
            </label>
          </fieldset>
          <button type="submit" :disabled="!editable || !idle || (members.length ? !groupName.trim() : (!!loopId || !groupId))">{{ t('canvasApplyGroup') }}</button>
          <p class="canvas-hint">{{ t(loopId ? 'loopGroupEditorHelp' : 'canvasGroupEditorHelp') }}</p>
        </form>
      </div>
    </div>
  </main>
</template>
