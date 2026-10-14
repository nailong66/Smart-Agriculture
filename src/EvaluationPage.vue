<script setup>
import { computed, nextTick, onBeforeUnmount, onDeactivated, ref, watch } from 'vue';
import { Leaf, Bug, CalendarDays, Clock3, Check, Camera, FileDown, Info, Upload, X, ClipboardList, ExternalLink, MessageSquare } from 'lucide-vue-next';
import Chart from './Chart.vue';
import SelectMenu from './SelectMenu.vue';
import { evaluationSeedRecords, evaluationSourceRecords, evaluationPublicStudies, stageDays, calculateEvaluation, addDays } from './evaluationData';

const emit = defineEmits(['navigate-decision']);
const storageKey = 'tea-evaluation-records';
const clone = value => JSON.parse(JSON.stringify(value));
const finiteValue = value => typeof value === 'number' && Number.isFinite(value) && value >= 0;
const validDate = value => { if (!/^\d{4}-\d{2}-\d{2}$/.test(value || '')) return false; const parsed = new Date(`${value}T00:00:00Z`); return !Number.isNaN(parsed.getTime()) && parsed.toISOString().slice(0, 10) === value; };
const localNow = new Date();
const actualToday = `${localNow.getFullYear()}-${String(localNow.getMonth() + 1).padStart(2, '0')}-${String(localNow.getDate()).padStart(2, '0')}`;
const safeText = value => typeof value === 'string' ? value.slice(0, 2000) : '';
function loadRecords() {
  const seeds = clone(evaluationSeedRecords);
  try {
    const saved = JSON.parse(window.localStorage.getItem(storageKey) || 'null');
    if (!Array.isArray(saved) || saved.length > 100) return seeds;
    for (const record of seeds) {
      const item = saved.find(value => value?.id === record.id);
      if (!item || !Array.isArray(item.measures)) continue;
      const normalized = stageDays.map(day => {
        const row = item.measures.find(value => value?.day === day);
        if (!row || (row.treatment !== null && !finiteValue(row.treatment)) || (row.control !== null && !finiteValue(row.control))) return null;
        if (record.type === 'disease' && (row.treatment > 100 || row.control > 100)) return null;
        if (row.observedAt !== null && (!validDate(row.observedAt) || (record.operationDate && row.observedAt < record.operationDate))) return null;
        return { day, observedAt: row.observedAt, treatment: row.treatment, control: row.control, notes: safeText(row.notes), manuallyRecorded: Boolean(row.manuallyRecorded) };
      });
      if (normalized.every(Boolean)) record.measures = normalized;
      record.feedback = safeText(item.feedback);
      record.feedbackRating = ['良好', '一般', '需调整'].includes(item.feedbackRating) ? item.feedbackRating : '';
    }
  } catch { /* Keep the demonstration records if local storage is unavailable. */ }
  return seeds;
}
const localRecords = ref(loadRecords());
const records = computed(() => [...localRecords.value, ...evaluationSourceRecords]);
const type = ref('disease');
const selectedId = ref(evaluationSeedRecords[0]?.id || '');
const selectedDay = ref(7);
const statusFilter = ref('全部状态');
const selectedRecord = computed(() => records.value.find(record => record.id === selectedId.value) || records.value[0]);
const typedRecords = computed(() => records.value.filter(record => record.type === type.value));
const plotKey = record => record.plotId == null ? `reference-${record.id}` : String(record.plotId);
const plotName = record => record.plotLabel || (record.plotId == null ? '公开试验参考' : `${record.plotId}号地块`);
const selectedPlot = computed({ get: () => selectedRecord.value ? plotKey(selectedRecord.value) : '', set: value => selectRecord(typedRecords.value.find(record => plotKey(record) === value)) });
const plots = computed(() => [...new Map(typedRecords.value.map(record => [plotKey(record), { value: plotKey(record), label: plotName(record) }])).values()]);
const plotTasks = computed(() => typedRecords.value.filter(record => plotKey(record) === selectedPlot.value));
const taskOptions = computed(() => plotTasks.value.map(record => ({ value: record.id, label: record.taskLabel })));
const statusOptions = ['全部状态', '已评估', '待补充数据', '待复查'].map(value => ({ value, label: value }));
const selectedTask = computed({ get: () => selectedId.value, set: value => selectRecord(records.value.find(record => record.id === value)) });
const latestDay = record => [...(record?.measures || [])].filter(item => item.day > 0 && finiteValue(item.treatment)).sort((a, b) => b.day - a.day)[0]?.day || 7;
function selectRecord(record) { if (!record) return; selectedId.value = record.id; type.value = record.type; selectedDay.value = latestDay(record); }
function switchType(value) { type.value = value; selectRecord(records.value.find(record => record.type === value)); }
const result = computed(() => {
  const calculated = calculateEvaluation(selectedRecord.value, selectedDay.value);
  return selectedDay.value === 0 ? { ...calculated, efficacy: null, change: null, status: '待复查', reason: '当前为防控前基线，选择复查阶段查看防效。' } : calculated;
});
const statusOf = record => calculateEvaluation(record, latestDay(record)).status;
const filteredRecords = computed(() => records.value.filter(record => statusFilter.value === '全部状态' || statusOf(record) === statusFilter.value));
const formatNumber = value => finiteValue(value) || (typeof value === 'number' && Number.isFinite(value)) ? Number(value.toFixed(2)).toString() : '—';
const percent = value => typeof value === 'number' && Number.isFinite(value) ? `${formatNumber(value)}%` : '—';
const shortDate = value => validDate(value) ? value.slice(5) : '未记录';
const phaseName = day => day === 0 ? '防控前' : `防控后${day}天`;
const trendTitle = computed(() => selectedRecord.value?.provenance === 'literature' ? `${selectedRecord.value.metric}变化趋势` : selectedRecord.value?.type === 'pest' ? '虫口密度变化趋势' : '病情变化趋势');
const conclusion = computed(() => {
  if (result.value.efficacy != null && result.value.efficacy < 0) return { text: '需重新核查', detail: '处理区相对对照区恶化，建议核查现场并调整措施。', warning: true };
  if (result.value.change == null) return { text: '等待复查', detail: '请补充该阶段的处理区与对照区调查数据。', warning: true };
  if (result.value.change > 0) return { text: selectedRecord.value?.provenance === 'literature' ? '采样虫数下降' : selectedRecord.value?.type === 'pest' ? '虫口密度下降' : '病情减轻', detail: selectedRecord.value?.provenance === 'literature' ? '公开试验处理组采样虫数下降，不代表本茶园防控结果。' : result.value.hasControl ? '处理区指标下降，需持续跟踪复查。' : '处理区指标下降；缺少对照，暂不能评价校正防效。', warning: false };
  return { text: result.value.change < 0 ? '指标上升' : '指标持平', detail: '请结合田间调查核查防控措施与监测数据。', warning: true };
});
const nextReview = computed(() => {
  const future = stageDays.find(day => day > selectedDay.value);
  if (future == null || !selectedRecord.value?.operationDate) return null;
  return addDays(selectedRecord.value.operationDate, future);
});
const isReference = computed(() => selectedRecord.value?.provenance === 'literature');
const hasManualRecords = computed(() => selectedRecord.value?.measures.some(item => item.manuallyRecorded));
const images = ref({});
const imageFor = day => images.value[`${selectedId.value}-${day}`] || selectedRecord.value?.images?.find(image => image.day === day)?.src;
const stageDate = day => {
  const row = selectedRecord.value.measures.find(item => item.day === day);
  return row?.observedAt ? shortDate(row.observedAt) : selectedRecord.value.operationDate ? `计划${shortDate(addDays(selectedRecord.value.operationDate, day))}` : '';
};
const sourceRecordFor = study => evaluationSourceRecords.find(record => record.studyId === study.id || record.id === study.id || record.source?.url === study.url);
const photoInput = ref();
let uploadDay = 0;
const toast = ref('');
let toastTimer;
function announce(message) { toast.value = message; clearTimeout(toastTimer); toastTimer = setTimeout(() => { toast.value = ''; }, 4500); }
function uploadImage(day) { uploadDay = day; if (photoInput.value) { photoInput.value.value = ''; photoInput.value.click(); } }
async function receiveImage(event) {
  const file = event.target.files?.[0];
  if (!file) return;
  if (!['image/jpeg', 'image/png', 'image/webp'].includes(file.type)) { announce('请选择 JPG、PNG 或 WebP 图片'); return; }
  if (file.size > 5 * 1024 * 1024) { announce('请上传小于 5 MB 的现场图片'); return; }
  const recordId = selectedId.value;
  const day = uploadDay;
  const reader = new FileReader();
  reader.onload = () => { images.value[`${recordId}-${day}`] = String(reader.result); announce('现场影像已添加，仅在本次页面会话中保留'); };
  reader.onerror = () => announce('图片读取失败，请重新选择');
  reader.readAsDataURL(file);
}
function persist(message) {
  try { window.localStorage.setItem(storageKey, JSON.stringify(localRecords.value)); announce(message); }
  catch { announce(`${message}；当前浏览器无法持久保存，请导出报告留存`); }
}
const trendOption = computed(() => {
  const record = selectedRecord.value;
  const days = [...new Set([...stageDays, ...(record?.measures || []).map(item => item.day)])].sort((a, b) => a - b);
  const measureFor = day => record?.measures.find(item => item.day === day);
  return {
    animationDuration: 250,
    color: ['#28e954', '#ffb336'],
    legend: { top: 0, right: 4, itemWidth: 21, itemHeight: 9, textStyle: { color: '#c3d9e8', fontSize: 12 } },
    tooltip: { trigger: 'axis', confine: true, backgroundColor: '#082b42', borderColor: '#176284', textStyle: { color: '#e9f6ff', fontSize: 12 }, valueFormatter: value => value == null ? '未采集' : `${formatNumber(value)}${record?.unit || ''}` },
    grid: { left: 51, right: 22, top: 45, bottom: 35 },
    xAxis: { type: 'category', data: days.map(day => day === 0 ? '防控前' : `${day}天`), boundaryGap: false, axisLine: { lineStyle: { color: '#779cb3' } }, axisTick: { show: false }, axisLabel: { color: '#c1d6e6', fontSize: 12 } },
    yAxis: { type: 'value', min: 0, name: record?.metric + (record?.unit ? `（${record.unit}）` : ''), nameLocation: 'middle', nameGap: 34, nameTextStyle: { color: '#b4d0e1', fontSize: 11 }, axisLabel: { color: '#b4d0e1', fontSize: 11 }, splitLine: { lineStyle: { color: '#13506b', type: 'dashed' } } },
    series: ['treatment', 'control'].map((key, index) => ({ name: index === 0 ? '处理区' : '对照区', type: 'line', data: days.map(day => measureFor(day)?.[key] ?? null), connectNulls: false, smooth: false, symbol: 'circle', symbolSize: 9, lineStyle: { width: 2 }, label: { show: true, position: 'top', align: 'left', color: '#e1ecf8', fontSize: 12, formatter: item => formatNumber(item.value) }, emphasis: { focus: 'series' } })),
  };
});

const dialog = ref('');
const dialogRoot = ref();
const formError = ref('');
const measureForm = ref({ day: 7, observedAt: '', treatment: '', control: '', notes: '' });
const feedbackForm = ref({ rating: '良好', notes: '' });
let previousFocus;
let previousOverflow = '';
function openMeasure() {
  if (isReference.value) return;
  const day = selectedDay.value;
  const row = selectedRecord.value.measures.find(item => item.day === day);
  measureForm.value = { day, observedAt: row?.observedAt || addDays(selectedRecord.value.operationDate, day) || '', treatment: row?.treatment ?? '', control: row?.control ?? '', notes: row?.notes || '' };
  formError.value = ''; dialog.value = 'measure';
}
function updateMeasureDay() {
  const row = selectedRecord.value.measures.find(item => item.day === Number(measureForm.value.day));
  measureForm.value.observedAt = row?.observedAt || addDays(selectedRecord.value.operationDate, Number(measureForm.value.day)) || '';
  measureForm.value.treatment = row?.treatment ?? ''; measureForm.value.control = row?.control ?? ''; measureForm.value.notes = row?.notes || '';
}
function saveMeasure() {
  const form = measureForm.value;
  const day = Number(form.day);
  const treatment = form.treatment === '' ? null : Number(form.treatment);
  const control = form.control === '' ? null : Number(form.control);
  const upper = selectedRecord.value.type === 'disease' ? 100 : Infinity;
  if (!stageDays.includes(day) || !validDate(form.observedAt) || form.observedAt < selectedRecord.value.operationDate) { formError.value = '请填写有效的复查日期，不能早于作业日期。'; return; }
  if (form.observedAt > actualToday) { formError.value = '实际调查日期不能晚于今天；未来复查请待采集后补录。'; return; }
  if (!finiteValue(treatment) || treatment > upper || (control !== null && (!finiteValue(control) || control > upper))) { formError.value = selectedRecord.value.type === 'disease' ? '病情指数须填写 0 至 100 的数值。' : '虫口密度须填写大于或等于 0 的数值。'; return; }
  if (!safeText(form.notes).trim()) { formError.value = '请填写调查方法或采样说明，便于追溯。'; return; }
  const record = localRecords.value.find(item => item.id === selectedId.value);
  if (!record) return;
  const row = record.measures.find(item => item.day === day);
  Object.assign(row, { observedAt: form.observedAt, treatment, control, notes: safeText(form.notes).trim(), manuallyRecorded: true });
  selectedDay.value = day; dialog.value = ''; persist('复查记录已保存');
}
function openFeedback() { if (isReference.value) return; feedbackForm.value = { rating: selectedRecord.value.feedbackRating || '良好', notes: selectedRecord.value.feedback || '' }; formError.value = ''; dialog.value = 'feedback'; }
function saveFeedback() {
  const notes = safeText(feedbackForm.value.notes).trim();
  if (!notes || !['良好', '一般', '需调整'].includes(feedbackForm.value.rating)) { formError.value = '请选择评价并填写反馈内容。'; return; }
  const record = localRecords.value.find(item => item.id === selectedId.value);
  if (!record) return;
  record.feedback = notes; record.feedbackRating = feedbackForm.value.rating; dialog.value = ''; persist('评估反馈已保存');
}
function closeDialog() { dialog.value = ''; }
function trapKeys(event) {
  if (!dialog.value) return;
  if (event.key === 'Escape') { event.preventDefault(); closeDialog(); return; }
  if (event.key !== 'Tab') return;
  const elements = [...(dialogRoot.value?.querySelectorAll('button:not([disabled]), input:not([disabled]), select:not([disabled]), textarea:not([disabled]), a[href]') || [])].filter(element => element.offsetParent !== null);
  const first = elements[0]; const last = elements.at(-1);
  if (!first) { event.preventDefault(); return; }
  if (event.shiftKey && (document.activeElement === first || !dialogRoot.value.contains(document.activeElement))) { event.preventDefault(); last.focus(); }
  else if (!event.shiftKey && (document.activeElement === last || !dialogRoot.value.contains(document.activeElement))) { event.preventDefault(); first.focus(); }
}
watch(dialog, async (value, old) => {
  if (value && !old) { previousFocus = document.activeElement; previousOverflow = document.body.style.overflow; document.body.style.overflow = 'hidden'; document.addEventListener('keydown', trapKeys); await nextTick(); dialogRoot.value?.querySelector('button')?.focus(); }
  else if (!value && old) { document.body.style.overflow = previousOverflow; document.removeEventListener('keydown', trapKeys); await nextTick(); previousFocus?.isConnected && previousFocus.focus(); }
});
function exportReport() {
  const record = selectedRecord.value;
  const lines = ['欧标茶园病虫害智慧防控 · 防效评估报告', '', `地块 / 数据集：${plotName(record)}`, `防控对象：${record.hazard}`, `防控任务：${record.taskLabel}`, `作业日期：${record.operationDate || record.operationPeriod || '文献未披露'}`, `数据性质：${isReference.value ? '公开试验参考，非本茶园现场实测' : hasManualRecords.value ? '示例任务含手工补录数据；未补录阶段仍为示例' : '设计稿示例数据，非现场实测'}`, `评估阶段：${phaseName(selectedDay.value)}`, `评估指标：${record.metric}${record.unit ? `（${record.unit}）` : ''}`, '', '阶段\t日期\t处理区\t对照区'];
  for (const row of record.measures) lines.push(`${phaseName(row.day)}\t${row.observedAt || '未记录'}\t${formatNumber(row.treatment)}\t${formatNumber(row.control)}${row.manuallyRecorded ? '（手工补录）' : ''}${row.notes ? `\n采样说明：${row.notes}` : ''}`);
  lines.push('', `校正防效：${percent(result.value.efficacy)}${result.value.efficacySE != null ? ` ± ${result.value.efficacySE.toFixed(2)} SE（${result.value.replicateCount}次重复）` : ''}`, `处理区指标下降率：${percent(result.value.change)}`, '计算方法：Henderson–Tilton 校正，(1 − 处理区复查值 × 对照区基线值 / (处理区基线值 × 对照区复查值)) × 100%。', result.value.method === 'paired-replicates' ? '文献采用逐重复校正后求均值，并报告标准误（SE）；图中计数是组均值。' : '', result.value.reason, `评价：${conclusion.value.text}`, `反馈：${record.feedbackRating || '未提交'} ${record.feedback || ''}`, '现场影像：用户上传的影像仅在当前会话展示，本报告不包含图片。');
  if (record.replicates?.length) { lines.push('', '原始重复数据（处理区 / 对照区）'); for (const replicate of record.replicates) lines.push(`重复${replicate.id}：${replicate.measures.map(row => `${phaseName(row.day)} ${row.treatment}/${row.control}`).join('；')}`); lines.push('文献防效按各重复分别校正后取均值，不能以组均值直接代入校正式。'); }
  if (record.source) lines.push('', `文献来源：${record.source.title}`, record.source.authors || '', record.source.context || '', `来源链接：${record.source.url}`, record.source.note || '');
  const blob = new Blob(['\ufeff', lines.filter(line => line !== undefined).join('\n')], { type: 'text/plain;charset=utf-8' });
  const url = URL.createObjectURL(blob); const link = document.createElement('a'); link.href = url; link.download = `防效评估-${record.hazard}-${selectedDay.value}天.txt`; link.click(); setTimeout(() => URL.revokeObjectURL(url), 1000); announce('评估报告已导出');
}
function activateRecord(record) { selectRecord(record); if (statusOf(record) !== '已评估' && record.provenance !== 'literature') openMeasure(); }
function cleanup() { dialog.value = ''; document.removeEventListener('keydown', trapKeys); if (document.body.style.overflow === 'hidden') document.body.style.overflow = previousOverflow; clearTimeout(toastTimer); }
onDeactivated(cleanup); onBeforeUnmount(cleanup);
</script>

<template>
  <main v-if="selectedRecord" class="evaluation-page">
    <div class="eval-page-heading"><h2><span/>防效评估</h2></div>
    <div class="eval-toolbar">
      <div class="eval-type-tabs" aria-label="病虫害评估类型"><button :class="{ 'eval-active': type === 'disease' }" :aria-pressed="type === 'disease'" @click="switchType('disease')">病害评估</button><button :class="{ 'eval-active': type === 'pest' }" :aria-pressed="type === 'pest'" @click="switchType('pest')">虫害评估</button></div>
      <label class="eval-select-field"><span>地块</span><SelectMenu v-model="selectedPlot" :options="plots" label="选择评估地块" id="eval-plot" variant="map"/></label>
      <label class="eval-select-field eval-task-select"><span>防控任务</span><SelectMenu v-model="selectedTask" :options="taskOptions" label="选择防控任务" id="eval-task" variant="map"/></label>
      <button class="eval-outline-button eval-export" @click="exportReport"><FileDown/>导出评估报告</button>
    </div>
    <div class="eval-summary">
      <section class="eval-stat"><span class="eval-stat-icon eval-green"><component :is="type === 'pest' ? Bug : Leaf"/></span><div><small>防控对象</small><strong>{{ selectedRecord.hazard }}</strong></div></section>
      <section class="eval-stat"><span class="eval-stat-icon eval-blue"><CalendarDays/></span><div><small>{{ selectedRecord.operationPeriod ? '试验时间' : '作业日期' }}</small><strong class="eval-date" :class="{ 'eval-period': selectedRecord.operationPeriod }">{{ selectedRecord.operationDate || selectedRecord.operationPeriod || '文献未披露' }}</strong></div></section>
      <section class="eval-stat"><span class="eval-stat-icon eval-blue"><Clock3/></span><div><small>评估时间</small><strong>{{ phaseName(selectedDay) }}</strong></div></section>
      <section class="eval-stat"><span class="eval-stat-icon" :class="result.status === '已评估' ? 'eval-green' : 'eval-amber'"><Check v-if="result.status === '已评估'"/><ClipboardList v-else/></span><div><small>数据状态</small><strong :class="[result.status === '已评估' ? 'eval-good' : 'eval-wait', { 'eval-source-state': isReference }]">{{ selectedDay === 0 ? '防控前基线' : result.status === '已评估' ? isReference ? '已发布试验数据' : '已完成复查' : result.status }}</strong></div></section>
    </div>
    <div v-if="isReference" class="eval-source-note"><Info/><div><strong>公共试验参考 · 非本茶园现场实测</strong><p>{{ selectedRecord.source?.context }}</p><a v-if="selectedRecord.source?.url" :href="selectedRecord.source.url" target="_blank" rel="noopener noreferrer">{{ selectedRecord.source.title }}<ExternalLink/></a><small v-if="selectedRecord.source?.note">{{ selectedRecord.source.note }}</small></div></div>
    <div class="eval-content-grid">
      <section class="eval-panel eval-images-panel">
        <div class="eval-panel-heading"><h3>防控前后影像</h3><span>{{ isReference ? '文献未提供时序影像' : '同一监测点 · 定点采集' }}</span></div>
        <div class="eval-stage-grid">
          <div v-for="day in stageDays" :key="day" class="eval-stage" :class="{ 'eval-stage-current': selectedDay === day }">
            <button class="eval-stage-select" :data-stage-day="day" :aria-pressed="selectedDay === day" @click="selectedDay = day">
              <img v-if="imageFor(day)" :src="imageFor(day)" :alt="`${selectedRecord.hazard} ${phaseName(day)}现场影像`"/>
              <span v-else class="eval-photo-empty"><Camera/><span>未提供现场影像</span></span>
              <strong>{{ phaseName(day) }}<small v-if="stageDate(day)">（{{ stageDate(day) }}）</small></strong>
            </button>
            <button v-if="!isReference" class="eval-upload-button" :aria-label="`上传${phaseName(day)}影像`" @click="uploadImage(day)"><Upload/>{{ imageFor(day) ? '更换影像' : '上传影像' }}</button>
            <small v-else class="eval-source-image-empty">文献未提供对应影像</small>
          </div>
        </div>
        <input ref="photoInput" type="file" accept="image/jpeg,image/png,image/webp" hidden @change="receiveImage"/>
        <p class="eval-image-note">{{ isReference ? '仅展示可核验的试验数据，不以无关照片代替试验影像。' : '上传同点位真实复查图片，影像仅在本次页面会话中保留。' }}</p>
      </section>
      <section class="eval-panel eval-trend-panel">
        <div class="eval-panel-heading"><h3>{{ trendTitle }}</h3></div>
        <Chart :option="trendOption"/>
        <div class="eval-trend-summary"><span>处理区{{ selectedRecord.metric }}：</span><strong>{{ formatNumber(result.baseline?.treatment) }} <em>→</em> {{ formatNumber(result.current?.treatment) }}</strong><small v-if="selectedRecord.unit">{{ selectedRecord.unit }}</small><span v-if="result.change != null" class="eval-change">下降率 {{ percent(result.change) }}</span></div>
      </section>
      <section class="eval-panel eval-result-panel">
        <div class="eval-panel-heading"><h3>防效评估结果</h3><span class="eval-provenance">{{ isReference ? '公共试验参考' : '示例' }}</span></div>
        <div class="eval-efficacy"><strong :class="{ 'eval-negative': result.efficacy < 0, 'eval-unavailable': result.efficacy == null, 'eval-long-efficacy': percent(result.efficacy).length > 5 }">{{ percent(result.efficacy) }}</strong><div><span>校正防效</span><small>{{ phaseName(selectedDay) }}</small><em v-if="result.efficacySE != null" class="eval-efficacy-se">± {{ result.efficacySE.toFixed(2) }} SE · {{ result.replicateCount }}次重复</em></div></div>
        <dl class="eval-result-details"><div><dt>评估指标：</dt><dd>{{ selectedRecord.metric }}</dd></div><div><dt>处理区：</dt><dd>{{ formatNumber(result.baseline?.treatment) }} <em>→</em> <strong>{{ formatNumber(result.current?.treatment) }}</strong></dd></div><div><dt>对照区：</dt><dd>{{ formatNumber(result.baseline?.control) }} <em>→</em> <strong class="eval-control-value">{{ formatNumber(result.current?.control) }}</strong></dd></div><div><dt>评估方法：</dt><dd>{{ result.method === 'paired-replicates' ? '逐重复校正后求均值' : '处理区与对照区前后校正' }}</dd></div></dl>
        <div class="eval-conclusion"><h4>评估结论</h4><div><span class="eval-conclusion-icon" :class="{ 'eval-warning': conclusion.warning }"><Info v-if="conclusion.warning"/><Check v-else/></span><strong :class="{ 'eval-warning': conclusion.warning }">{{ conclusion.text }}</strong><p>{{ conclusion.detail }}</p></div></div>
        <div class="eval-next"><h4>{{ isReference ? '试验记录' : '后续安排' }}</h4><div><CalendarDays/><p><strong>{{ isReference ? '按论文公布采样阶段展示' : nextReview ? `下次复查：${shortDate(nextReview)}` : '后续复查：按现场计划安排' }}</strong><small>{{ isReference ? '不对应本茶园现场复查安排。' : `持续调查${type === 'pest' ? '虫口密度与诱捕变化' : '新发病叶及病情变化'}。` }}</small></p></div></div>
        <div v-if="!isReference" class="eval-result-actions"><button class="eval-outline-button" @click="openMeasure">补充复查记录</button><button class="eval-primary-button" @click="openFeedback">{{ selectedRecord.feedback ? '查看评估反馈' : '提交评估反馈' }}</button></div>
        <p class="eval-method-note"><Info/><span>{{ result.reason }}<small v-if="hasManualRecords">该任务包含手工补录记录，未补录阶段仍为示例。</small></span></p>
      </section>
    </div>
    <section class="eval-panel eval-records-panel">
      <div class="eval-panel-heading"><h3>防效评估记录</h3><SelectMenu v-model="statusFilter" :options="statusOptions" label="筛选评估记录状态" id="eval-status" variant="map"/></div>
      <div class="eval-table-scroll" tabindex="0" aria-label="防效评估记录，可横向滚动"><table class="eval-record-table"><thead><tr><th>地块</th><th>防控对象</th><th>作业日期</th><th>复查时间</th><th>校正防效</th><th>状态</th><th>操作</th></tr></thead><tbody><tr v-for="record in filteredRecords" :key="record.id" :data-record-id="record.id" :class="{ 'eval-selected-record': record.id === selectedId }"><td><button class="eval-plot-button" @click="selectRecord(record)">{{ plotName(record) }}</button></td><td><span class="eval-record-hazard"><component :is="record.type === 'pest' ? Bug : Leaf" :class="record.type === 'pest' ? 'eval-bug' : 'eval-leaf'"/><strong>{{ record.hazard }}</strong><small v-if="record.provenance === 'literature'">文献</small></span></td><td>{{ record.operationDate ? shortDate(record.operationDate) : '未披露具体日期' }}</td><td>{{ calculateEvaluation(record, latestDay(record)).current?.observedAt ? shortDate(calculateEvaluation(record, latestDay(record)).current.observedAt) : record.provenance === 'literature' && statusOf(record) === '已评估' ? phaseName(latestDay(record)) : '待复查' }}</td><td class="eval-record-efficacy">{{ percent(calculateEvaluation(record, latestDay(record)).efficacy) }}</td><td><span class="eval-status" :class="statusOf(record) === '已评估' ? 'eval-status-done' : 'eval-status-wait'">{{ statusOf(record) }}</span></td><td><button class="eval-record-action" @click="activateRecord(record)">{{ statusOf(record) === '已评估' ? '查看报告' : '补充记录' }}</button><button v-if="statusOf(record) === '待复查' && record.provenance !== 'literature'" class="eval-task-link" @click="emit('navigate-decision', record)">查看任务</button></td></tr><tr v-if="!filteredRecords.length"><td colspan="7" class="eval-empty-row">暂无符合该状态的评估记录</td></tr></tbody></table></div>
      <p class="eval-scroll-note">窄屏可左右滑动查看完整记录</p>
    </section>
    <section v-for="study in evaluationPublicStudies" :key="study.id" class="eval-panel eval-public-study" :data-study-id="study.id">
      <div class="eval-panel-heading"><h3>公开试验参考</h3><span>{{ study.hazard }} · {{ study.journal }} {{ study.year }}</span><button v-if="sourceRecordFor(study)" class="eval-outline-button" @click="selectRecord(sourceRecordFor(study))">载入真实试验</button><a :href="study.url" target="_blank" rel="noopener noreferrer">查看原文<ExternalLink/></a></div>
      <div class="eval-study-body"><div class="eval-study-context"><strong>{{ study.title }}</strong><p>{{ study.context }} {{ study.treatment }}</p><small>{{ study.method }}</small><small>{{ study.note }}</small></div><div class="eval-study-results"><div v-for="row in study.results" :key="row.day"><small>防控后{{ row.day }}天</small><strong>{{ formatNumber(row.efficacy) }}<em>%</em></strong><span>± {{ row.error.toFixed(2) }} SE</span></div></div></div>
      <div v-if="sourceRecordFor(study)?.replicates?.length && selectedId === sourceRecordFor(study).id" class="eval-replicate-section"><p>原始采样幼虫数（头 / 重复）：各重复分别校正后求均值；折线展示 3 次重复的组均值。</p><div class="eval-table-scroll"><table class="eval-replicate-table"><thead><tr><th>重复</th><th>防控前 处理 / 对照</th><th>3天 处理 / 对照</th><th>7天 处理 / 对照</th></tr></thead><tbody><tr v-for="replicate in sourceRecordFor(study).replicates" :key="replicate.id"><th>{{ replicate.id }}</th><td v-for="day in [0,3,7]" :key="day">{{ replicate.measures.find(row => row.day === day)?.treatment }} / {{ replicate.measures.find(row => row.day === day)?.control }}</td></tr></tbody></table></div></div>
    </section>
    <div class="eval-toast" :class="{ 'eval-toast-visible': toast }" role="status">{{ toast }}</div>
    <Teleport to="body"><div v-if="dialog" class="eval-dialog-backdrop" @mousedown.self="closeDialog"><section ref="dialogRoot" class="eval-dialog" role="dialog" aria-modal="true" aria-labelledby="eval-dialog-title"><header><div><h2 id="eval-dialog-title">{{ dialog === 'measure' ? '补充复查记录' : '评估反馈' }}</h2><p>{{ plotName(selectedRecord) }} · {{ selectedRecord.hazard }}</p></div><button aria-label="关闭弹窗" @click="closeDialog"><X/></button></header><div class="eval-dialog-body">
      <form v-if="dialog === 'measure'" id="eval-measure-form" novalidate @submit.prevent="saveMeasure"><p class="eval-form-note"><Info/>请填写现场调查数据。缺少对照区数据时，仅展示前后变化。</p><div class="eval-form-grid"><label for="eval-measure-day">调查阶段<select id="eval-measure-day" v-model="measureForm.day" @change="updateMeasureDay"><option v-for="day in stageDays" :key="day" :value="day">{{ phaseName(day) }}</option></select></label><label for="eval-observed-at">实际调查日期<input id="eval-observed-at" v-model="measureForm.observedAt" type="date" :min="selectedRecord.operationDate" :max="actualToday" required/></label><label for="eval-treatment">处理区{{ selectedRecord.metric }}<input id="eval-treatment" v-model="measureForm.treatment" type="number" min="0" :max="type === 'disease' ? 100 : undefined" step="any" required :placeholder="selectedRecord.unit || '0—100'"/></label><label for="eval-control">对照区{{ selectedRecord.metric }}<input id="eval-control" v-model="measureForm.control" type="number" min="0" :max="type === 'disease' ? 100 : undefined" step="any" placeholder="可留空，暂不计算校正防效"/></label></div><label for="eval-measure-notes" class="eval-textarea-label">调查方法 / 采样说明 <span>必填</span><textarea id="eval-measure-notes" v-model="measureForm.notes" required maxlength="2000" placeholder="填写采样位置、样本数量及调查方法，确保前后可比较。"/></label></form>
      <form v-else id="eval-feedback-form" novalidate @submit.prevent="saveFeedback"><fieldset><legend>防控效果评价</legend><label v-for="rating in ['良好', '一般', '需调整']" :key="rating"><input v-model="feedbackForm.rating" type="radio" name="eval-feedback-rating" :value="rating"/>{{ rating }}</label></fieldset><label for="eval-feedback-notes" class="eval-textarea-label">反馈内容 <span>必填</span><textarea id="eval-feedback-notes" v-model="feedbackForm.notes" maxlength="2000" required placeholder="记录现场效果、异常情况及后续建议。"/></label><p class="eval-form-note"><MessageSquare/>反馈保存在本机浏览器，可再次查看和修改。</p></form>
      <p v-if="formError" class="eval-form-error" role="alert">{{ formError }}</p>
    </div><footer><button class="eval-outline-button" @click="closeDialog">取消</button><button class="eval-primary-button" type="submit" :form="dialog === 'measure' ? 'eval-measure-form' : 'eval-feedback-form'">{{ dialog === 'measure' ? '保存复查记录' : '保存反馈' }}</button></footer></section></div></Teleport>
  </main>
</template>
