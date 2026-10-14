<script setup>
import { computed, onBeforeUnmount, onDeactivated, ref, watch } from 'vue';
import { TriangleAlert, CircleAlert, Leaf, Bug, Search, ChevronLeft, ChevronRight, Info, ClipboardList, X } from 'lucide-vue-next';
import DecisionDialogs from './DecisionDialogs.vue';
import { decisionRisks, initialDecisionTasks, latestDecisionTime, riskKey } from './decisionData';

const props = defineProps({ context: { type: Object, default: null } });
const storageKey = 'tea-decision-tasks';
const referenceDate = latestDecisionTime.slice(0, 10);
const riskType = ref('all');
const severityFilter = ref('high-medium');
const query = ref('');
const page = ref(1);
const pageSize = 6;
const selectedRiskId = ref(riskKey(decisionRisks[0]));
const dialog = ref({ open: false, kind: 'plan', riskId: null, taskId: null });
const contextNotice = ref('');
const toast = ref('');
let toastTimer;

const isDateTime = value => typeof value === 'string' && /^\d{4}-\d{2}-\d{2} \d{2}:\d{2}$/.test(value) && !Number.isNaN(new Date(value.replace(' ', 'T')).getTime());
const safeText = value => typeof value === 'string' ? value.slice(0, 2000) : '';
function normalizeTask(task) {
  if (!task || typeof task !== 'object' || typeof task.id !== 'string' || !task.id || task.id.length > 100) return null;
  const risk = decisionRisks.find(row => riskKey(row) === task.riskId);
  if (!risk || !['待执行', '已完成'].includes(task.status) || !isDateTime(task.plannedAt)) return null;
  return {
    id: task.id, riskId: riskKey(risk), plotId: risk.plotId, hazard: risk.hazard, type: risk.type,
    plannedAt: task.plannedAt, status: task.status,
    completedAt: task.status === '已完成' && isDateTime(task.completedAt) ? task.completedAt : null,
    notes: safeText(task.notes), executionNotes: safeText(task.executionNotes), feedback: safeText(task.feedback), rating: safeText(task.rating),
  };
}
function loadTasks() {
  const seed = () => initialDecisionTasks.map(normalizeTask).filter(Boolean);
  try {
    const saved = window.localStorage.getItem(storageKey);
    if (!saved) return seed();
    const parsed = JSON.parse(saved);
    if (!Array.isArray(parsed) || parsed.length > 1000) return seed();
    const normalized = parsed.map(normalizeTask);
    if (normalized.some(task => !task) || new Set(normalized.map(task => task.id)).size !== normalized.length) return seed();
    return normalized;
  } catch { return seed(); }
}
const tasks = ref(loadTasks());
const totals = computed(() => [
  { label: '高风险', value: decisionRisks.filter(row => row.severity === '高').length, icon: TriangleAlert, color: 'high' },
  { label: '中风险', value: decisionRisks.filter(row => row.severity === '中').length, icon: CircleAlert, color: 'medium' },
  { label: '病害风险', value: decisionRisks.filter(row => row.type === 'disease').length, icon: Leaf, color: 'disease' },
  { label: '虫害风险', value: decisionRisks.filter(row => row.type === 'pest').length, icon: Bug, color: 'pest' },
]);
const filteredRisks = computed(() => {
  const search = query.value.trim().toLowerCase();
  return decisionRisks.filter(row =>
    (riskType.value === 'all' || row.type === riskType.value)
    && (severityFilter.value === 'high-medium' || row.severity === (severityFilter.value === 'high' ? '高' : '中'))
    && (!search || `${row.plotId}号地块 ${row.hazard} ${row.type === 'disease' ? '病害' : '虫害'}`.toLowerCase().includes(search)))
    .sort((a, b) => (a.severity === '高' ? 0 : 1) - (b.severity === '高' ? 0 : 1));
});
const pageCount = computed(() => Math.max(1, Math.ceil(filteredRisks.value.length / pageSize)));
const displayedRisks = computed(() => filteredRisks.value.slice((page.value - 1) * pageSize, page.value * pageSize));
const currentRisk = computed(() => decisionRisks.find(row => riskKey(row) === dialog.value.riskId));
const currentTask = computed(() => tasks.value.find(task => task.id === dialog.value.taskId) || null);
const orderedTasks = computed(() => [...tasks.value].sort((a, b) => {
  if (a.status !== b.status) return a.status === '待执行' ? -1 : 1;
  return b.plannedAt.localeCompare(a.plannedAt);
}));
const typeTabs = [{ value: 'all', label: '全部风险' }, { value: 'disease', label: '病害风险', icon: Leaf }, { value: 'pest', label: '虫害风险', icon: Bug }];
const severityClass = severity => severity === '高' ? 'decision-high' : 'decision-medium';
const shortTime = value => value.slice(5);

watch([riskType, severityFilter, query], () => { page.value = 1; });
watch(pageCount, count => { page.value = Math.min(page.value, count); });
function announce(message) {
  toast.value = message;
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => { toast.value = ''; }, 4000);
}
function persist(message) {
  try { window.localStorage.setItem(storageKey, JSON.stringify(tasks.value)); announce(message); }
  catch { announce(`${message}；浏览器暂时无法保存记录`); }
}
function clearFilters() { riskType.value = 'all'; severityFilter.value = 'high-medium'; query.value = ''; page.value = 1; }
function openPlan(risk) {
  selectedRiskId.value = riskKey(risk);
  contextNotice.value = '';
  const pending = tasks.value.find(task => task.riskId === riskKey(risk) && task.status === '待执行');
  dialog.value = { open: true, kind: 'plan', riskId: riskKey(risk), taskId: pending?.id || null };
}
function openTask(task, kind = 'task') {
  selectedRiskId.value = task.riskId;
  dialog.value = { open: true, kind, riskId: task.riskId, taskId: task.id };
}
function confirmPlan(payload) {
  const risk = currentRisk.value;
  if (!risk || !isDateTime(payload.plannedAt) || payload.plannedAt < `${referenceDate} 08:30`) return;
  const pending = tasks.value.find(task => task.riskId === riskKey(risk) && task.status === '待执行');
  if (pending) { openTask(pending); announce('该风险已有待执行任务'); return; }
  const newTask = {
    id: window.crypto?.randomUUID?.() || `decision-${Date.now()}-${Math.random().toString(36).slice(2, 9)}`,
    riskId: riskKey(risk), plotId: risk.plotId, hazard: risk.hazard, type: risk.type,
    plannedAt: payload.plannedAt, status: '待执行', completedAt: null,
    notes: safeText(payload.notes), executionNotes: '', feedback: '', rating: '',
  };
  tasks.value.unshift(newTask);
  dialog.value.open = false;
  persist(`${risk.plotId}号地块方案已确认，执行任务已创建`);
}
function completeTask(payload) {
  const task = currentTask.value;
  const notes = safeText(payload.notes).trim();
  if (!task || task.status !== '待执行' || !notes) return;
  const now = new Date();
  const pad = value => String(value).padStart(2, '0');
  task.status = '已完成';
  task.completedAt = `${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(now.getDate())} ${pad(now.getHours())}:${pad(now.getMinutes())}`;
  task.executionNotes = notes;
  dialog.value.open = false;
  persist(`${task.plotId}号地块执行记录已保存`);
}
function saveFeedback(payload) {
  const task = currentTask.value;
  const feedback = safeText(payload.feedback).trim();
  if (!task || task.status !== '已完成' || !feedback || !['良好', '一般', '需调整'].includes(payload.rating)) return;
  task.feedback = feedback;
  task.rating = payload.rating;
  dialog.value.open = false;
  persist(`${task.plotId}号地块防控反馈已保存`);
}
watch(() => props.context, context => {
  if (!context?.plotId) return;
  clearFilters();
  const match = decisionRisks.find(row => row.plotId === Number(context.plotId) && row.hazard === context.hazard && (!context.type || row.type === context.type));
  if (match) openPlan(match);
  else {
    dialog.value.open = false;
    contextNotice.value = `${context.plotId}号地块 · ${context.hazard || '当前风险'} 暂无对应防控方案，可查看下方已有风险。`;
  }
}, { immediate: true, deep: true });
onDeactivated(() => { dialog.value.open = false; });
onBeforeUnmount(() => { dialog.value.open = false; clearTimeout(toastTimer); });
</script>

<template>
  <main class="decision-page">
    <div class="decision-page-heading"><h2><span/>防控决策</h2><span class="decision-update">最近更新：{{ latestDecisionTime }}</span></div>
    <div class="decision-summary">
      <section v-for="stat in totals" :key="stat.label" class="decision-stat" :class="`decision-stat-${stat.color}`">
        <span class="decision-stat-icon"><component :is="stat.icon"/></span><div><small>{{ stat.label }}</small><strong>{{ stat.value }}<em>项</em></strong></div>
      </section>
    </div>
    <div v-if="contextNotice" class="decision-context-notice" role="status"><Info/><span>{{ contextNotice }}</span><button aria-label="关闭提示" @click="contextNotice = ''"><X/></button></div>

    <section class="decision-panel decision-risks-panel">
      <div class="decision-panel-heading"><h3>中高风险地块与防控建议</h3><p>按风险等级排序，同一地块可有多项风险。</p></div>
      <div class="decision-toolbar">
        <div class="decision-tabs" aria-label="筛选风险类型"><button v-for="tab in typeTabs" :key="tab.value" :class="{ 'decision-active': riskType === tab.value }" :aria-pressed="riskType === tab.value" @click="riskType = tab.value"><component v-if="tab.icon" :is="tab.icon" :class="tab.value === 'disease' ? 'decision-leaf-icon' : 'decision-bug-icon'"/>{{ tab.label }}</button></div>
        <div class="decision-filters"><label class="decision-risk-filter"><span>风险等级</span><select v-model="severityFilter" aria-label="筛选风险等级"><option value="high-medium">高风险 + 中风险</option><option value="high">高风险</option><option value="medium">中风险</option></select></label><label class="decision-search"><Search/><input v-model="query" aria-label="搜索地块或病虫害" placeholder="搜索地块或病虫害"/><button v-if="query" type="button" aria-label="清空搜索" @click="query = ''"><X/></button></label></div>
      </div>
      <div class="decision-table-scroll" tabindex="0" role="region" aria-label="中高风险与防控建议表，可横向滚动">
        <table class="decision-risk-table"><colgroup><col class="decision-col-plot"/><col class="decision-col-hazard"/><col class="decision-col-risk"/><col class="decision-col-measures"/><col class="decision-col-arrangement"/><col class="decision-col-actions"/></colgroup>
          <thead><tr><th scope="col">地块</th><th scope="col">防控对象</th><th scope="col">风险等级</th><th scope="col">建议措施</th><th scope="col">建议安排</th><th scope="col">操作</th></tr></thead>
          <tbody><tr v-for="risk in displayedRisks" :key="riskKey(risk)" :data-risk-id="riskKey(risk)" :class="{ 'decision-selected': selectedRiskId === riskKey(risk) }" @click="selectedRiskId = riskKey(risk)">
            <td class="decision-plot-cell">{{ risk.plotId }}号地块</td><td><span class="decision-hazard"><Leaf v-if="risk.type === 'disease'" class="decision-leaf-icon"/><Bug v-else class="decision-bug-icon"/><strong>{{ risk.hazard }}</strong></span></td><td><span class="decision-risk-badge" :class="severityClass(risk.severity)">{{ risk.severity }}风险</span></td><td class="decision-measures-cell"><span v-for="(measure, index) in risk.measures" :key="index">{{ measure }}</span></td><td><span class="decision-arrangement" :class="severityClass(risk.severity)">{{ risk.arrangement }}</span></td><td><button class="decision-plan-button" :aria-label="`查看${risk.plotId}号地块${risk.hazard}防控方案`" @click.stop="openPlan(risk)">查看方案</button></td>
          </tr></tbody>
        </table>
      </div>
      <div v-if="!filteredRisks.length" class="decision-empty"><Search/><strong>暂无符合条件的风险</strong><span>试试其他地块、病虫害名称或风险等级</span><button @click="clearFilters">清除筛选</button></div>
      <div class="decision-table-footer"><span>共 {{ filteredRisks.length }} 项风险</span><small class="decision-scroll-note">横向滑动查看完整建议</small><div class="decision-pagination" aria-label="风险分页"><button :disabled="page <= 1" aria-label="上一页" @click="page--"><ChevronLeft/></button><span class="decision-page-number" :aria-label="`第${page}页，共${pageCount}页`">{{ page }}</span><button :disabled="page >= pageCount" aria-label="下一页" @click="page++"><ChevronRight/></button></div></div>
    </section>

    <section class="decision-panel decision-tasks-panel">
      <div class="decision-panel-heading"><h3>已确认方案与执行记录</h3><span v-if="tasks.length !== initialDecisionTasks.length" class="decision-task-count">{{ tasks.length }} 条记录</span></div>
      <div class="decision-table-scroll" tabindex="0" role="region" aria-label="已确认方案与执行记录表，可横向滚动"><table class="decision-task-table"><thead><tr><th scope="col">地块</th><th scope="col">防控对象</th><th scope="col">计划时间</th><th scope="col">状态</th><th scope="col">操作</th></tr></thead><tbody><tr v-for="task in orderedTasks" :key="task.id" :data-task-id="task.id"><td>{{ task.plotId }}号地块</td><td><span class="decision-hazard"><Leaf v-if="task.type === 'disease'" class="decision-leaf-icon"/><Bug v-else class="decision-bug-icon"/><strong>{{ task.hazard }}</strong></span></td><td class="decision-date-cell">{{ shortTime(task.plannedAt) }}</td><td><span class="decision-task-status" :class="task.status === '待执行' ? 'decision-pending' : 'decision-completed'">{{ task.status }}</span></td><td><button v-if="task.status === '待执行'" class="decision-task-action" :aria-label="`查看${task.plotId}号地块${task.hazard}执行任务`" @click="openTask(task)">查看任务</button><button v-else class="decision-task-action" :aria-label="`记录${task.plotId}号地块${task.hazard}防控反馈`" @click="openTask(task, 'feedback')">{{ task.feedback ? '查看反馈' : '记录反馈' }}</button></td></tr></tbody></table></div>
      <div v-if="!tasks.length" class="decision-empty"><ClipboardList/><strong>尚无执行记录</strong><span>查看风险方案并确认后，执行任务将显示在这里</span></div>
    </section>
    <p class="decision-demo-note"><Info/>界面风险与防控建议为示例，执行记录保存在本机浏览器。</p>
    <div class="decision-toast" :class="{ 'decision-toast-visible': toast }" role="status" aria-live="polite">{{ toast }}</div>
    <DecisionDialogs :open="dialog.open" :kind="dialog.kind" :risk="currentRisk" :task="currentTask" :reference-date="referenceDate" @close="dialog.open = false" @confirm-plan="confirmPlan" @complete-task="completeTask" @save-feedback="saveFeedback" @open-feedback="dialog.kind = 'feedback'"/>
  </main>
</template>

