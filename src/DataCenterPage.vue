<script setup>
import { computed, nextTick, onBeforeUnmount, onDeactivated, onMounted, ref, watch } from 'vue';
import { Activity, Bug, CalendarDays, Camera, ChartNoAxesCombined, CheckCircle2, ChevronLeft, ChevronRight, ClipboardList, Download, FileSpreadsheet, Info, Leaf, RotateCcw, Search, Settings, Signal, Thermometer, UserRound, X } from 'lucide-vue-next';
import Chart from './Chart.vue';
import SelectMenu from './SelectMenu.vue';
import { dataCenterRecords, dataCenterReferenceTime, dataCenterSources } from './dataCenterData.js';

const categories = [
  { value: 'environment', label: '环境监测', title: '环境监测数据', icon: Thermometer },
  { value: 'disease', label: '病情数据', title: '病情调查数据', icon: Leaf },
  { value: 'pest', label: '虫情数据', title: '虫情调查数据', icon: Bug },
  { value: 'image', label: '影像资料', title: '影像与识别资料', icon: Camera },
  { value: 'control', label: '防控记录', title: '防控作业记录', icon: ClipboardList },
  { value: 'evaluation', label: '防效评估', title: '防效评估数据', icon: ChartNoAxesCombined },
];
const records = ref(dataCenterRecords);
const category = ref('environment'), source = ref('all');
const plot = ref('all'), device = ref('all'), metric = ref('temp'), status = ref('all');
const startDate = ref('2026-09-01'), endDate = ref('2026-09-10'), keyword = ref('');
const page = ref(1), pageSize = ref('6'), selectedIds = ref([]), selectedRow = ref(null), dialogElement = ref(null), toast = ref('');
let restoreFocus = null, previousOverflow = '', toastTimeout;
const activeCategory = computed(() => categories.find(item => item.value === category.value));
const categoryRows = computed(() => records.value.filter(row => row.category === category.value));
const sourceRows = computed(() => categoryRows.value.filter(row => source.value === 'all' || row.source === source.value));
const categoryCounts = computed(() => Object.fromEntries(categories.map(item => [item.value, records.value.filter(row => row.category === item.value).length])));
const summaryCards = computed(() => [
  { label: '监测数据', count: categoryCounts.value.environment, unit: '条', icon: Thermometer, color: 'blue' },
  { label: '病虫害记录', count: categoryCounts.value.disease + categoryCounts.value.pest, unit: '条', icon: Leaf, color: 'green' },
  { label: '影像资料', count: categoryCounts.value.image, unit: '张', icon: Camera, color: 'blue' },
  { label: '防控记录', count: categoryCounts.value.control, unit: '条', icon: ClipboardList, color: 'blue' },
]);
const metricOptions = computed(() => category.value === 'environment'
  ? [{ value: 'temp', label: '温度' }, { value: 'humidity', label: '空气湿度' }, { value: 'leafWetness', label: '叶面湿度' }, { value: 'precipitation', label: '降水量' }]
  : [{ value: 'all', label: '全部指标' }, ...Array.from(new Set(sourceRows.value.map(row => row.values?.metric).filter(Boolean))).map(value => ({ value, label: value }))]);
const statusOptions = [{ value: 'all', label: '全部状态' }, ...['正常', '缺测', '异常'].map(value => ({ value, label: value }))];
const pageSizeOptions = ['6', '10', '20'].map(value => ({ value, label: value + '条' }));
const plotOptions = computed(() => [{ value: 'all', label: '全部地块' }, ...Array.from(new Map(sourceRows.value.map(row => [String(row.plotId ?? row.plotLabel), { value: String(row.plotId ?? row.plotLabel), label: row.plotLabel || row.plotId + '号地块' }])).values())]);
const deviceOptions = computed(() => [{ value: 'all', label: '全部设备' }, ...Array.from(new Map(sourceRows.value.filter(row => row.deviceId || row.deviceLabel).map(row => [String(row.deviceId || row.deviceLabel), { value: String(row.deviceId || row.deviceLabel), label: row.deviceLabel || row.deviceId }])).values())]);
const currentSource = computed(() => dataCenterSources.find(item => item.value === source.value)?.label || '全部来源');
const visibleRows = computed(() => {
  const q = keyword.value.trim().toLowerCase();
  return sourceRows.value.filter(row => {
    const date = String(row.time || '').slice(0, 10);
    return (plot.value === 'all' || String(row.plotId ?? row.plotLabel) === plot.value)
      && (device.value === 'all' || String(row.deviceId || row.deviceLabel) === device.value)
      && (status.value === 'all' || row.status === status.value)
      && (!date || ((!startDate.value || date >= startDate.value) && (!endDate.value || date <= endDate.value)))
      && (category.value === 'environment' || metric.value === 'all' || row.values?.metric === metric.value)
      && (!q || [row.time, row.plotLabel, row.deviceLabel, row.summary, ...Object.values(row.values || {})].join(' ').toLowerCase().includes(q));
  }).sort((a, b) => String(b.time || '').localeCompare(String(a.time || '')) || String(a.id).localeCompare(String(b.id)));
});
const totalPages = computed(() => Math.max(1, Math.ceil(visibleRows.value.length / Number(pageSize.value))));
const pagedRows = computed(() => visibleRows.value.slice((page.value - 1) * Number(pageSize.value), page.value * Number(pageSize.value)));
const selectedRecords = computed(() => visibleRows.value.filter(row => selectedIds.value.includes(row.id)));
const pageSelected = computed(() => pagedRows.value.length > 0 && pagedRows.value.every(row => selectedIds.value.includes(row.id)));
const somePageSelected = computed(() => pagedRows.value.some(row => selectedIds.value.includes(row.id)) && !pageSelected.value);
const pageNumbers = computed(() => Array.from(new Set([1, ...Array.from({ length: 3 }, (_, index) => page.value + index - 1).filter(value => value > 1 && value < totalPages.value), totalPages.value])).sort((a, b) => a - b));
const columns = computed(() => {
  if (category.value === 'environment') return [
    { key: 'time', label: '采集时间' }, { key: 'plot', label: '地块' }, { key: 'device', label: '设备' },
    { key: 'temp', label: '温度（℃）' }, { key: 'humidity', label: '湿度（%）' }, { key: 'leafWetness', label: '叶面湿度（%）' },
    ...(metric.value === 'precipitation' ? [{ key: 'precipitation', label: '降水量（mm）' }] : []),
  ];
  const base = [{ key: 'time', label: category.value === 'control' ? '作业时间' : '记录时间' }, { key: 'plot', label: '地块' }];
  if (category.value === 'disease' || category.value === 'pest') return [...base, { key: 'hazard', label: '防控对象' }, { key: 'metric', label: '调查指标' }, { key: 'value', label: '调查数值' }, { key: 'risk', label: '风险等级' }];
  if (category.value === 'image') return [...base, { key: 'name', label: '影像名称' }, { key: 'hazard', label: '识别结果' }, { key: 'confidence', label: '置信度' }];
  if (category.value === 'control') return [...base, { key: 'hazard', label: '防控对象' }, { key: 'measure', label: '防控措施' }, { key: 'recordStatus', label: '任务状态' }];
  return [...base, { key: 'hazard', label: '防控对象' }, { key: 'day', label: '复查阶段' }, { key: 'efficacy', label: '校正防效' }, { key: 'recordStatus', label: '评估状态' }];
});
const quality = computed(() => {
  const total = visibleRows.value.length;
  return ['正常', '缺测', '异常'].map((label, index) => {
    const count = visibleRows.value.filter(row => row.status === label).length;
    return { label, count, color: ['good', 'missing', 'bad'][index], percent: total ? count / total * 100 : 0 };
  });
});
const referenceLinks = computed(() => Array.from(new Map(records.value.filter(row => row.reference?.url).map(row => [row.reference.url, row.reference])).values()));
const publicVisible = computed(() => visibleRows.value.some(row => row.provenance === 'public'));
const publicOnly = computed(() => visibleRows.value.length > 0 && visibleRows.value.every(row => row.provenance === 'public'));
const demoVisible = computed(() => visibleRows.value.some(row => row.provenance !== 'public'));
const chartMeta = computed(() => {
  if (category.value === 'environment') {
    const definitions = { temp: ['温度', '℃', '#00d4f4'], humidity: ['空气湿度', '%', '#00d4f4'], leafWetness: ['叶面湿度', '%', '#4ee8a8'], precipitation: ['降水量', 'mm', '#59a7ff'] };
    const [label, unit, color] = definitions[metric.value] || definitions.temp;
    const selectedPlotLabel = plotOptions.value.find(item => item.value === plot.value)?.label || '全部地块';
    return { label, unit, color, rows: visibleRows.value, group: 'time', subtitle: selectedPlotLabel + ' · ' + label + (plot.value === 'all' ? '有效值均值' : '') + '（排除异常）' };
  }
  if (category.value === 'disease' || category.value === 'pest') return { label: '记录数', unit: '条', color: category.value === 'disease' ? '#35e3a3' : '#00d4f4', rows: visibleRows.value, group: 'date', count: true, subtitle: '按记录日期汇总' };
  if (category.value === 'evaluation') {
    const first = visibleRows.value.find(row => typeof row.values?.efficacy === 'number');
    const rows = first ? visibleRows.value.filter(row => row.plotLabel === first.plotLabel && row.values?.hazard === first.values?.hazard && row.provenance === first.provenance) : [];
    return { label: '校正防效', unit: '%', color: '#35e3a3', rows, group: 'day', subtitle: first ? first.plotLabel + ' · ' + first.values.hazard : '暂无可计算防效' };
  }
  return { label: '记录数', unit: category.value === 'image' ? '张' : '条', color: '#00d4f4', rows: visibleRows.value, group: 'date', count: true, subtitle: '按记录日期汇总' };
});
const chartPoints = computed(() => {
  const meta = chartMeta.value, groups = new Map();
  for (const row of meta.rows) {
    const key = meta.group === 'day' ? String(row.values.day) : meta.group === 'date' ? String(row.time || '').slice(0, 10) : String(row.time || '');
    if (!key) continue;
    const group = groups.get(key) || { total: 0, count: 0 };
    const value = meta.count ? 1 : category.value === 'evaluation' ? row.values.efficacy : row.values[metric.value];
    if (meta.count || (typeof value === 'number' && row.status !== '异常')) { group.total += value; group.count += 1; }
    groups.set(key, group);
  }
  return [...groups.entries()].sort(([a], [b]) => meta.group === 'day' ? Number(a) - Number(b) : a.localeCompare(b)).map(([key, group]) => ({ key, value: meta.count ? group.total : group.count ? Number((group.total / group.count).toFixed(2)) : null }));
});
const chartHasData = computed(() => chartPoints.value.some(point => typeof point.value === 'number'));
const chartOption = computed(() => ({
  animationDuration: 260, color: [chartMeta.value.color],
  tooltip: { trigger: 'axis', backgroundColor: '#072d43', borderColor: '#137395', textStyle: { color: '#e3f3ff', fontSize: 12 }, valueFormatter: value => value + ' ' + chartMeta.value.unit },
  legend: { top: 3, right: 10, textStyle: { color: '#c6dceb', fontSize: 11 }, itemWidth: 18, itemHeight: 8 },
  grid: { left: 46, right: 24, top: 36, bottom: chartPoints.value.length > 40 ? 42 : 28 },
  xAxis: { type: 'category', boundaryGap: !!chartMeta.value.count, data: chartPoints.value.map(point => chartMeta.value.group === 'day' ? '防控后' + point.key + '天' : point.key), axisLabel: { color: '#bbd2e2', fontSize: 10, hideOverlap: true, formatter: value => chartMeta.value.group === 'day' || new Set(chartPoints.value.map(point => point.key.slice(0, 4))).size > 1 ? value : value.slice(5) }, axisLine: { lineStyle: { color: '#799cb0' } }, axisTick: { show: false } },
  yAxis: { type: 'value', scale: category.value === 'environment' && metric.value === 'temp', name: chartMeta.value.unit, nameTextStyle: { color: '#aec9db', fontSize: 10, padding: [0, 23, 0, 0] }, axisLabel: { color: '#bbd2e2', fontSize: 10 }, splitLine: { lineStyle: { color: '#0b5272', type: 'dashed' } }, ...(metric.value === 'humidity' || metric.value === 'leafWetness' ? { min: 0, max: 100 } : {}) },
  ...(chartPoints.value.length > 40 ? { dataZoom: [{ type: 'inside', start: Math.max(0, 100 - 48 / chartPoints.value.length * 100), end: 100 }, { type: 'slider', height: 10, bottom: 3, borderColor: 'transparent', backgroundColor: '#073952', fillerColor: '#009acb45', handleSize: 8, textStyle: { color: '#8fb0c3' }, showDetail: false, start: Math.max(0, 100 - 48 / chartPoints.value.length * 100), end: 100 }] } : {}),
  series: [{ name: chartMeta.value.label + '（' + chartMeta.value.unit + '）', type: chartMeta.value.count ? 'bar' : 'line', data: chartPoints.value.map(point => point.value), symbol: 'circle', symbolSize: chartPoints.value.length > 30 ? 3 : 6, smooth: false, barMaxWidth: 26, connectNulls: false, lineStyle: { width: 2 }, areaStyle: chartMeta.value.count ? undefined : { color: chartMeta.value.color + '12' } }],
}));

const recentExports = ref(readExportHistory());
function readExportHistory() {
  try { const parsed = JSON.parse(localStorage.getItem('tea-data-center-exports') || '[]'); return Array.isArray(parsed) ? parsed.filter(item => typeof item.name === 'string' && typeof item.time === 'string').slice(0, 3) : []; } catch { return []; }
}
function showToast(message) { toast.value = message; clearTimeout(toastTimeout); toastTimeout = setTimeout(() => toast.value = '', 3500); }
function setDateRange() {
  const dates = sourceRows.value.map(row => String(row.time || '').slice(0, 10)).filter(value => /^\d{4}-\d{2}-\d{2}$/.test(value)).sort();
  if (source.value === 'public') { startDate.value = dates[0] || ''; endDate.value = dates.at(-1) || ''; }
  else { startDate.value = '2026-09-01'; endDate.value = '2026-09-10'; }
}
function resetFilters() { plot.value = 'all'; device.value = 'all'; metric.value = category.value === 'environment' ? 'temp' : 'all'; status.value = 'all'; keyword.value = ''; page.value = 1; selectedIds.value = []; setDateRange(); }
function changeCategory(value) { category.value = value; resetFilters(); }
function changeSource(value) { source.value = value; resetFilters(); }
function queryRows() {
  if (startDate.value && endDate.value && startDate.value > endDate.value) { showToast('开始日期不能晚于结束日期'); return; }
  page.value = 1; selectedIds.value = [];
}
function setPage(next) { page.value = Math.max(1, Math.min(totalPages.value, next)); }
function toggleRow(row) { selectedIds.value = selectedIds.value.includes(row.id) ? selectedIds.value.filter(id => id !== row.id) : [...selectedIds.value, row.id]; }
function togglePage() { const ids = pagedRows.value.map(row => row.id); selectedIds.value = pageSelected.value ? selectedIds.value.filter(id => !ids.includes(id)) : Array.from(new Set([...selectedIds.value, ...ids])); }
watch([plot, device, status, startDate, endDate, keyword, metric, pageSize], () => { page.value = 1; selectedIds.value = []; });
watch(totalPages, value => { if (page.value > value) page.value = value; });
function number(value, digits = 1) { return typeof value === 'number' && Number.isFinite(value) ? value.toFixed(digits) : '—'; }
function display(row, key, compact = false) {
  if (key === 'time') return row.time ? compact && row.provenance !== 'public' ? row.time.slice(5) : row.time : row.reference?.period || '未公开具体日期';
  if (key === 'plot') return row.plotLabel || (row.plotId ? row.plotId + '号地块' : '—');
  if (key === 'device') return row.deviceLabel || row.deviceId || '—';
  const value = row.values?.[key];
  if (['temp', 'precipitation'].includes(key)) return number(value);
  if (['humidity', 'leafWetness'].includes(key)) return number(value, 0);
  if (key === 'efficacy' || key === 'confidence') return typeof value === 'number' ? number(value, key === 'efficacy' ? 2 : 1) + '%' : '—';
  if (key === 'value') return value != null ? (typeof value === 'number' ? number(value, Number.isInteger(value) ? 0 : 2) : String(value)) + ' ' + (row.values?.unit || '') : '—';
  if (key === 'day') return value === 0 ? '防控前' : typeof value === 'number' ? '防控后' + value + '天' : '—';
  return value ?? '—';
}
function csvEscape(value) { const text = String(value ?? ''); return '"' + (/^[=+@-]/.test(text) ? "'" : '') + text.replaceAll('"', '""') + '"'; }
function exportRows(data, mode) {
  if (!data.length) return;
  const exportColumns = [...columns.value, { key: 'status', label: '数据状态' }, { key: 'source', label: '数据来源' }, { key: 'provenance', label: '数据性质' }, { key: 'reference', label: '原始数据或文献链接' }];
  const content = [exportColumns.map(column => csvEscape(column.label)).join(','), ...data.map(row => exportColumns.map(column => csvEscape(column.key === 'status' ? row.status : column.key === 'source' ? dataCenterSources.find(item => item.value === row.source)?.label : column.key === 'provenance' ? row.provenance === 'public' ? '真实公开参考数据，非茶园实测' : '平台演示数据' : column.key === 'reference' ? row.reference?.dataUrl || row.reference?.url || '' : display(row, column.key))).join(','))].join('\r\n');
  const blob = new Blob(['\ufeff' + content], { type: 'text/csv;charset=utf-8' });
  const url = URL.createObjectURL(blob), link = document.createElement('a'), filename = activeCategory.value.label + '-' + mode + '.csv';
  link.href = url; link.download = filename; link.click(); setTimeout(() => URL.revokeObjectURL(url), 1000);
  const time = new Intl.DateTimeFormat('sv-SE', { timeZone: 'Asia/Shanghai', year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit' }).format(new Date());
  recentExports.value = [{ name: filename, time, count: data.length }, ...recentExports.value].slice(0, 3);
  try { localStorage.setItem('tea-data-center-exports', JSON.stringify(recentExports.value)); } catch { /* Export stays available when browser storage is full. */ }
  showToast('已导出' + data.length + '条' + activeCategory.value.label + '记录');
}
async function openDetails(row) { restoreFocus = document.activeElement; previousOverflow = document.body.style.overflow; selectedRow.value = row; document.body.style.overflow = 'hidden'; await nextTick(); dialogElement.value?.querySelector('button')?.focus(); }
function closeDetails() { if (!selectedRow.value) return; selectedRow.value = null; document.body.style.overflow = previousOverflow; if (restoreFocus?.isConnected) restoreFocus.focus(); }
function onKey(event) {
  if (!selectedRow.value) return;
  if (event.key === 'Escape') { event.preventDefault(); closeDetails(); }
  if (event.key === 'Tab') {
    const controls = Array.from(dialogElement.value?.querySelectorAll('button,a[href]') || []);
    if (!controls.length) return;
    if (event.shiftKey && document.activeElement === controls[0]) { event.preventDefault(); controls.at(-1).focus(); }
    else if (!event.shiftKey && document.activeElement === controls.at(-1)) { event.preventDefault(); controls[0].focus(); }
  }
}
onMounted(() => document.addEventListener('keydown', onKey));
onDeactivated(closeDetails);
onBeforeUnmount(() => { closeDetails(); clearTimeout(toastTimeout); document.removeEventListener('keydown', onKey); });
</script>

<template>
  <main class="data-center-page">
    <div class="data-page-heading"><h2><span/>数据中心</h2><div class="data-page-meta"><p>监测数据、影像与防控记录统一查询</p><span>最近更新：{{dataCenterReferenceTime}}</span></div></div>
    <section class="data-summary" aria-label="数据概览"><article v-for="card in summaryCards" :key="card.label" class="data-stat"><span :class="['data-stat-icon', 'data-stat-' + card.color]"><component :is="card.icon"/></span><div><small>{{card.label}}</small><strong>{{card.count.toLocaleString()}} <em>{{card.unit}}</em></strong></div><Signal class="data-stat-signal"/></article></section>
    <section class="data-workspace">
      <aside class="data-sidebar">
        <div class="data-side-group"><h3>数据分类</h3><button v-for="item in categories" :key="item.value" :class="{active: category === item.value}" :data-category="item.value" :aria-pressed="category === item.value" @click="changeCategory(item.value)"><component :is="item.icon"/><strong>{{item.label}}</strong><span>{{categoryCounts[item.value].toLocaleString()}}</span><ChevronRight v-if="category === item.value" class="data-side-chevron"/></button></div>
        <div class="data-side-group data-sources"><h3>数据来源</h3><button v-for="item in dataCenterSources" :key="item.value" :class="{active: source === item.value}" :data-source="item.value" :aria-pressed="source === item.value" @click="changeSource(item.value)"><Settings v-if="item.value === 'device'"/><UserRound v-else-if="item.value === 'survey'"/><Camera v-else-if="item.value === 'image'"/><ChartNoAxesCombined v-else-if="item.value === 'public'"/><Activity v-else/><strong>{{item.label}}</strong></button></div>
        <div class="data-side-group data-recent"><h3>最近导出</h3><div v-for="(item,index) in recentExports" :key="item.time + '-' + index"><FileSpreadsheet/><span><strong :title="item.name">{{item.name}}</strong><small>{{item.time}} · {{item.count}}条</small></span></div><p v-if="!recentExports.length">暂无导出记录<small>导出后显示本机记录</small></p></div>
      </aside>
      <div class="data-main">
        <section class="data-filter-panel">
          <div class="data-filter-title"><h3>{{activeCategory.title}}</h3><span class="filter-source">{{currentSource}}<span v-if="source === 'public'" class="data-public-tag">真实公开参考</span></span></div>
          <div class="data-filter-grid">
            <label>地块<SelectMenu v-model="plot" :options="plotOptions" label="选择地块" id="data-plot" variant="map"/></label>
            <label>设备<SelectMenu v-model="device" :options="deviceOptions" label="选择设备" id="data-device" variant="map"/></label>
            <div class="data-date-field"><span>时间</span><div class="data-date-range"><CalendarDays/><input v-model="startDate" type="date" aria-label="开始日期" :max="endDate || undefined"/><span>至</span><input v-model="endDate" type="date" aria-label="结束日期" :min="startDate || undefined"/></div></div>
            <label>指标<SelectMenu v-model="metric" :options="metricOptions" label="选择指标" id="data-metric" variant="map"/></label>
            <label>数据状态<SelectMenu v-model="status" :options="statusOptions" label="选择数据状态" id="data-status" variant="map"/></label>
            <label class="data-keyword"><span>搜索</span><div class="data-search-input"><Search/><input v-model="keyword" aria-label="搜索数据记录" placeholder="地块、设备或防控对象" @keyup.enter="queryRows"/></div></label>
          </div>
          <div class="data-filter-actions"><button class="data-primary" @click="queryRows"><Search/>查询</button><button class="data-outline" @click="resetFilters"><RotateCcw/>重置</button><span v-if="source === 'public'" class="data-range-note">{{startDate ? '历史参考数据 · 按公开日期查询' : '具体日期未公开 · 沿用文献时期'}}</span><button class="data-outline data-export" :disabled="!selectedRecords.length" @click="exportRows(selectedRecords, '所选记录')"><FileSpreadsheet/>导出所选<span v-if="selectedRecords.length">（{{selectedRecords.length}}）</span></button><button class="data-primary" :disabled="!visibleRows.length" @click="exportRows(visibleRows, '全部查询结果')"><Download/>导出全部</button></div>
        </section>
        <section class="data-table-panel">
          <div class="data-panel-heading"><div><h3>数据明细</h3><span>当前查询共 {{visibleRows.length.toLocaleString()}} 条</span></div><span v-if="selectedRecords.length" class="data-selected-count">已选择 {{selectedRecords.length}} 条</span></div>
          <div class="data-table-scroll"><table><thead><tr><th class="data-check-cell"><input type="checkbox" aria-label="选择当前页全部记录" :checked="pageSelected" :indeterminate="somePageSelected" @change="togglePage"/></th><th v-for="column in columns" :key="column.key" :class="{'data-active-metric': category === 'environment' && metric === column.key}">{{column.label}}</th><th>数据状态</th><th>操作</th></tr></thead><tbody><tr v-for="row in pagedRows" :key="row.id" :data-record-id="row.id" :class="{selected: selectedIds.includes(row.id), 'data-public-row': row.provenance === 'public'}"><td class="data-check-cell"><input type="checkbox" :aria-label="'选择记录 ' + row.id" :checked="selectedIds.includes(row.id)" @change="toggleRow(row)"/></td><td v-for="column in columns" :key="column.key" :class="{'data-plot-cell': column.key === 'plot', 'data-active-metric': category === 'environment' && metric === column.key, 'data-measure-cell': column.key === 'measure'}" :title="column.key === 'time' ? row.time : undefined"><span>{{display(row, column.key, true)}}</span><small v-if="column.key === 'plot' && row.provenance === 'public'" class="data-public-caption">公开参考</small></td><td><span :class="['data-status', row.status === '正常' ? 'ok' : row.status === '异常' ? 'bad' : 'missing']"><i/>{{row.status}}</span></td><td><button class="data-view" :aria-label="'查看记录 ' + row.id" @click="openDetails(row)">查看</button></td></tr><tr v-if="!pagedRows.length"><td :colspan="columns.length + 3" class="data-empty"><Search/><p>没有匹配的记录</p><small>请调整分类、来源或查询条件</small></td></tr></tbody></table></div>
          <div class="data-pagination"><div class="data-page-size"><span>共 {{visibleRows.length.toLocaleString()}} 条</span><span>每页</span><SelectMenu v-model="pageSize" :options="pageSizeOptions" label="每页记录数" id="data-page-size" variant="map"/></div><div class="data-page-buttons"><button :disabled="page === 1" aria-label="上一页" @click="setPage(page - 1)"><ChevronLeft/></button><template v-for="(number,index) in pageNumbers" :key="number"><span v-if="index > 0 && number - pageNumbers[index-1] > 1">…</span><button :class="{active: page === number}" :aria-label="'第' + number + '页'" :aria-current="page === number ? 'page' : undefined" @click="setPage(number)">{{number}}</button></template><button :disabled="page === totalPages" aria-label="下一页" @click="setPage(page + 1)"><ChevronRight/></button></div></div>
        </section>
        <section class="data-content-grid">
          <section class="data-trend-panel"><div class="data-panel-heading"><div><h3>数据趋势预览</h3><span>{{chartMeta.subtitle}}</span></div></div><Chart v-if="chartHasData" :option="chartOption"/><div v-else class="data-chart-empty"><ChartNoAxesCombined/><span>当前范围暂无可绘制数据</span><small v-if="category === 'environment' && source === 'public' && metric === 'leafWetness'">公开气象参考未提供叶面湿度</small></div><p class="data-trend-note">{{publicOnly ? '公开历史参考数据' : publicVisible ? '公开参考与演示记录按时间展示' : '趋势由当前查询的演示记录汇总'}}<span v-if="category === 'environment' && plot === 'all'"> · 同时刻记录取均值</span></p></section>
          <section class="data-quality-panel"><div class="data-panel-heading"><h3>数据完整性</h3><span>基于当前查询范围</span></div><div class="quality-bars"><div v-for="item in quality" :key="item.label"><span>{{item.label}}数据</span><div class="quality-track"><i :class="item.color" :style="{width: item.percent + '%'}"/></div><strong :class="item.color">{{item.percent.toFixed(1)}}%</strong><small>{{item.count.toLocaleString()}}条</small></div></div><p class="quality-note"><Info/>{{category === 'environment' ? '缺测保留为空值，不以0替代；异常记录保留用于核查。' : '按记录完整状态统计，风险等级与防控效果分别展示。'}}</p></section>
        </section>
      </div>
    </section>
    <Teleport to="body"><div v-if="selectedRow" class="data-modal-backdrop" @click.self="closeDetails"><section ref="dialogElement" class="data-row-modal" role="dialog" aria-modal="true" aria-labelledby="data-details-title"><div class="data-panel-heading"><div><h3 id="data-details-title">{{activeCategory.label}}记录详情</h3><span>{{display(selectedRow, 'time')}} · {{display(selectedRow, 'plot')}}</span></div><button class="data-close" aria-label="关闭详情" @click="closeDetails"><X/></button></div><div class="data-modal-body"><img v-if="selectedRow.image" :src="selectedRow.image" :alt="selectedRow.values?.name || selectedRow.values?.hazard"/><p class="data-detail-summary">{{selectedRow.summary}}</p><dl><div v-for="column in columns" :key="column.key"><dt>{{column.label}}</dt><dd>{{display(selectedRow, column.key)}}</dd></div><div><dt>数据状态</dt><dd>{{selectedRow.status}}</dd></div><div><dt>数据来源</dt><dd>{{dataCenterSources.find(item => item.value === selectedRow.source)?.label}}</dd></div><div v-for="(value,key) in selectedRow.details" :key="key"><dt>{{key}}</dt><dd>{{value}}</dd></div></dl><div v-if="selectedRow.reference" class="data-detail-reference"><strong>{{selectedRow.reference.title}}</strong><p v-if="selectedRow.reference.location">地点：{{selectedRow.reference.location}}</p><p v-if="selectedRow.reference.period">时间：{{selectedRow.reference.period}}</p><p>{{selectedRow.reference.note}}</p><a :href="selectedRow.reference.url" target="_blank" rel="noreferrer">查看公开来源 ↗</a></div><p class="data-modal-note"><Info/>{{selectedRow.provenance === 'public' ? '真实公开参考数据，地点与时间沿用原始来源，非本平台茶园实测。' : '平台演示记录用于展示业务流程，未连接现场采集服务。'}}</p></div></section></div></Teleport>
    <div v-if="toast" class="data-toast" role="status"><CheckCircle2/>{{toast}}</div>
  </main>
</template>
