<script setup>
import { computed, ref } from 'vue';
import { MapPin, Router, TriangleAlert, ClipboardList, Search, Wind, Thermometer, Camera, Radar, Radio, Droplets, Leaf, Bug, Check, Clock3, FileText, Lightbulb, Info, ChevronRight } from 'lucide-vue-next';
import Chart from './Chart.vue';
import MonitoringMap from './MonitoringMap.vue';
import { monitoringPoints, monitoringAlerts, latestMonitoringTime } from './monitoringData';
import { getPlotRisk, plots } from './gardenPlots';

defineProps({ garden: String, date: String });
const emit = defineEmits(['advice']);
const pointFilter = ref('全部');
const pointQuery = ref('');
const selectedPointId = ref('M04');
const riskMode = ref('病害风险');
const alertType = ref('全部');
const severityFilter = ref('全部');
const statusFilter = ref('全部');
const alerts = ref(monitoringAlerts.map(alert => ({ ...alert })));
const selectedAlertId = ref(alerts.value.find(alert => alert.plotId === 4)?.id || alerts.value[0]?.id);
const deviceIcons = { Wind, Thermometer, Camera, Radar, Radio };
const selectedPoint = computed(() => monitoringPoints.find(point => point.id === selectedPointId.value) || monitoringPoints[0]);
const onlineCount = computed(() => monitoringPoints.filter(point => point.online).length);
const highRiskCount = computed(() => plots.filter(plot => getPlotRisk(plot.id, riskMode.value) === '高风险').length);
const pendingCount = computed(() => alerts.value.filter(alert => alert.status === '待确认').length);
const filteredPoints = computed(() => {
  const query = pointQuery.value.trim().toLowerCase();
  return monitoringPoints.filter(point =>
    (pointFilter.value === '全部' || (pointFilter.value === '在线' ? point.online : !point.online))
    && (!query || `${point.id} ${point.name} ${point.plotId}号地块`.toLowerCase().includes(query)));
});
const filteredAlerts = computed(() => alerts.value.filter(alert =>
  (alertType.value === '全部' || alert.type === (alertType.value === '病害' ? 'disease' : 'pest'))
  && (severityFilter.value === '全部' || alert.severity === severityFilter.value)
  && (statusFilter.value === '全部' || alert.status === statusFilter.value)));
const selectedAlert = computed(() => alerts.value.find(alert => alert.id === selectedAlertId.value));
const pointReadings = computed(() => selectedPoint.value.readings);
const selectedPointTime = computed(() => selectedPoint.value.updatedAt || selectedPoint.value.time);
const trendDates = computed(() => {
  const latest = new Date(`${latestMonitoringTime.replace(' ', 'T')}:00`);
  latest.setMinutes(0, 0, 0);
  return selectedPoint.value.trend.labels.map((_, index) => {
    const time = new Date(latest.getTime() - (23 - index) * 60 * 60 * 1000);
    return `${time.getMonth() + 1}/${time.getDate()}`;
  });
});
const severityClass = severity => severity === '高' ? 'high' : severity === '中' ? 'medium' : 'low';
const shortTime = value => String(value || '').replace(/^\d{4}-/, '');
const sampleTime = value => String(value || '').slice(-5);

function selectAlert(alert) {
  selectedAlertId.value = alert.id;
  const point = monitoringPoints.find(point => point.plotId === alert.plotId);
  if (point) selectedPointId.value = point.id;
  riskMode.value = alert.type === 'pest' ? '虫害风险' : '病害风险';
}
function confirmAlert() {
  if (selectedAlert.value?.status === '待确认') selectedAlert.value.status = '已确认';
}
function showAdvice() {
  if (!selectedAlert.value) return;
  const { plotId, hazard, type } = selectedAlert.value;
  emit('advice', { plotId, hazard, type });
}

const trendOption = computed(() => {
  const trend = selectedPoint.value.trend;
  return {
    animationDuration: 300,
    color: ['#ffb635', '#00d6f5'],
    legend: { top: 4, right: 2, itemWidth: 15, itemHeight: 7, itemGap: 15, textStyle: { color: '#c3d9e7', fontSize: 11 } },
    tooltip: {
      trigger: 'axis', confine: true, backgroundColor: '#082b42', borderColor: '#176284', padding: [9, 11],
      textStyle: { color: '#e9f6ff', fontSize: 12 },
      axisPointer: { type: 'line', lineStyle: { color: '#6394a9', type: 'dashed' } },
      formatter: items => `<div style="margin-bottom:5px;color:#b8d2e1">${trendDates.value[items[0]?.dataIndex] || ''} ${items[0]?.axisValue || ''}</div>` + items.map(item => `${item.marker} ${item.seriesName}<strong style="float:right;margin-left:18px">${item.value == null ? '暂无采集' : Number(item.value).toFixed(item.seriesIndex === 0 ? 1 : 0) + (item.seriesIndex === 0 ? ' ℃' : ' %')}</strong>`).join('<br/>'),
    },
    grid: { left: 37, right: 37, top: 46, bottom: 35 },
    xAxis: {
      type: 'category', boundaryGap: false, data: trend.labels,
      axisTick: { show: false }, axisLine: { lineStyle: { color: '#27536a' } },
      axisLabel: { color: '#adc6d5', fontSize: 10, interval: index => [0, 6, 12, 15, trend.labels.length - 1].includes(index), showMaxLabel: true, hideOverlap: true, formatter: (value, index) => value === '00:00' ? `${trendDates.value[index]}\n${value}` : value },
    },
    yAxis: [
      { type: 'value', name: '温度（℃）', nameGap: 14, min: 0, max: 40, interval: 10, nameTextStyle: { color: '#adc6d5', fontSize: 10, align: 'left' }, axisLabel: { color: '#adc6d5', fontSize: 10 }, splitLine: { lineStyle: { color: '#184055', type: 'dashed' } } },
      { type: 'value', name: '湿度（%）', nameGap: 14, min: 0, max: 100, interval: 25, nameTextStyle: { color: '#adc6d5', fontSize: 10, align: 'right' }, axisLabel: { color: '#adc6d5', fontSize: 10 }, splitLine: { show: false } },
    ],
    series: [
      { name: '温度', type: 'line', yAxisIndex: 0, data: trend.temperature, smooth: .2, showSymbol: false, symbol: 'circle', symbolSize: 5, lineStyle: { width: 2.3 }, emphasis: { focus: 'series' }, areaStyle: { color: 'rgba(255,182,53,.06)' } },
      { name: '相对湿度', type: 'line', yAxisIndex: 1, data: trend.humidity, smooth: .2, showSymbol: false, symbol: 'circle', symbolSize: 5, lineStyle: { width: 2.3 }, emphasis: { focus: 'series' }, areaStyle: { color: 'rgba(0,214,245,.055)' } },
    ],
  };
});
</script>

<template>
  <main class="monitoring-page">
    <div class="monitoring-page-heading">
      <h2><span/>监测预警</h2><div class="monitoring-update"><span>最近更新：{{ latestMonitoringTime }}</span><i/><strong><b/>在线监测</strong></div>
    </div>

    <div class="monitoring-summary">
      <section class="monitoring-stat"><span class="monitoring-stat-icon green"><MapPin/></span><div><small>监测点位</small><strong>{{ monitoringPoints.length }}<em>个</em></strong></div></section>
      <section class="monitoring-stat"><span class="monitoring-stat-icon green"><Router/></span><div><small>在线设备</small><strong>{{ onlineCount }}<span>/{{ monitoringPoints.length }}</span></strong></div></section>
      <section class="monitoring-stat"><span class="monitoring-stat-icon red"><TriangleAlert/></span><div><small>高风险地块</small><strong>{{ highRiskCount }}<em>个</em></strong></div></section>
      <section class="monitoring-stat"><span class="monitoring-stat-icon amber"><ClipboardList/></span><div><small>待确认预警</small><strong>{{ pendingCount }}<em>条</em></strong></div></section>
    </div>

    <div class="monitoring-main-grid">
      <section class="monitoring-panel monitoring-points-panel">
        <div class="monitoring-panel-heading"><h3>监测点位</h3><span class="monitoring-count">{{ monitoringPoints.length }} 个</span></div>
        <div class="monitoring-point-tools">
          <div class="monitoring-tabs monitoring-point-tabs" aria-label="点位在线状态"><button v-for="filter in ['全部', '在线', '离线']" :key="filter" :class="{ active: pointFilter === filter }" :aria-pressed="pointFilter === filter" @click="pointFilter = filter">{{ filter }}</button></div>
          <label class="monitoring-search"><Search/><input v-model="pointQuery" aria-label="搜索点位或设备" placeholder="搜索点位或设备"/></label>
        </div>
        <div class="monitoring-point-list">
          <button v-for="point in filteredPoints" :key="point.id" class="monitoring-point" :class="{ selected: selectedPointId === point.id }" :aria-pressed="selectedPointId === point.id" @click="selectedPointId = point.id">
            <component :is="deviceIcons[point.icon] || Radio" class="monitoring-point-icon"/>
            <span class="monitoring-point-copy"><strong><b>{{ point.id }}</b>{{ point.name }}</strong><small>{{ point.plotId }}号地块</small></span>
            <span class="monitoring-online" :class="{ offline: !point.online }"><b/>{{ point.online ? '在线' : '离线' }}</span>
          </button>
          <div v-if="!filteredPoints.length" class="monitoring-empty"><Search/><strong>未找到匹配点位</strong><span>试试其他名称或在线状态</span></div>
        </div>
        <p class="monitoring-point-note"><Info/>选择点位查看实时数据与趋势</p>
      </section>

      <MonitoringMap :points="monitoringPoints" v-model:selected-point="selectedPointId" v-model:mode="riskMode"/>

      <section class="monitoring-panel monitoring-realtime-panel">
        <div class="monitoring-panel-heading"><h3>实时监测数据</h3><span class="monitoring-feed-dot" :class="{ offline: !selectedPoint.online }" :title="selectedPoint.online ? '设备在线' : '设备离线'"/></div>
        <div class="monitoring-current-point"><strong><MapPin/>{{ selectedPoint.plotId }}号地块 · {{ selectedPoint.id }}</strong><span>{{ sampleTime(selectedPointTime) }}{{ selectedPoint.online ? '更新' : '最近采集' }}</span></div>
        <div class="monitoring-metrics">
          <div class="monitoring-metric"><span class="monitoring-metric-icon temperature"><Thermometer/></span><div><small>温度</small><strong>{{ Number(pointReadings.temperature).toFixed(1) }}<em>℃</em></strong></div></div>
          <div class="monitoring-metric"><span class="monitoring-metric-icon humidity"><Droplets/></span><div><small>相对湿度</small><strong>{{ pointReadings.humidity }}<em>%</em></strong></div></div>
          <div class="monitoring-metric"><span class="monitoring-metric-icon leaf"><Leaf/></span><div><small>叶面湿度</small><strong>{{ pointReadings.leafWetness }}<em>%</em></strong></div></div>
          <div class="monitoring-metric"><span class="monitoring-metric-icon pest"><Bug/></span><div><small>虫口密度</small><strong>{{ pointReadings.pestDensity }}<em>头/叶</em></strong></div></div>
        </div>
        <div class="monitoring-trend-card"><div class="monitoring-trend-heading"><h4>近24小时监测趋势</h4><small>每小时采集</small></div><Chart :option="trendOption" role="img" :aria-label="`${selectedPoint.id}近24小时温度和相对湿度趋势，双轴分别为摄氏度和百分比`"/><p class="monitoring-trend-range">{{ trendDates[0] }} {{ selectedPoint.trend.labels[0] }} — {{ trendDates.at(-1) }} {{ selectedPoint.trend.labels.at(-1) }}</p></div>
        <p class="monitoring-data-status" :class="{ offline: !selectedPoint.online }"><Check v-if="selectedPoint.online"/><Info v-else/><span>{{ selectedPoint.online ? '数据更新正常' : '设备离线，当前显示最近一次采集数据' }}</span></p>
      </section>
    </div>

    <div class="monitoring-bottom-grid">
      <section class="monitoring-panel monitoring-alerts-panel">
        <div class="monitoring-record-heading">
          <h3>预警记录</h3><div class="monitoring-tabs" aria-label="预警类型"><button v-for="type in ['全部', '病害', '虫害']" :key="type" :class="{ active: alertType === type }" :aria-pressed="alertType === type" @click="alertType = type">{{ type }}</button></div>
          <div class="monitoring-alert-filters"><label><span>风险等级</span><select v-model="severityFilter" aria-label="筛选风险等级"><option value="全部">全部</option><option value="高">高风险</option><option value="中">中风险</option><option value="低">低风险</option></select></label><label><span>处理状态</span><select v-model="statusFilter" aria-label="筛选处理状态"><option value="全部">全部</option><option>待确认</option><option>已确认</option></select></label></div>
        </div>
        <div class="monitoring-table-scroll"><table class="monitoring-alert-table"><thead><tr><th>预警时间</th><th>地块</th><th>预警内容</th><th>风险等级</th><th>状态</th></tr></thead><tbody><tr v-for="alert in filteredAlerts" :key="alert.id" :class="{ selected: selectedAlertId === alert.id }" tabindex="0" role="button" :aria-pressed="selectedAlertId === alert.id" :aria-label="`${shortTime(alert.time)}，${alert.plotId}号地块，${alert.content}，${alert.severity}风险，${alert.status}，选择查看详情`" @click="selectAlert(alert)" @keydown.enter.prevent="selectAlert(alert)" @keydown.space.prevent="selectAlert(alert)"><td>{{ shortTime(alert.time) }}</td><td>{{ alert.plotId }}号地块</td><td class="monitoring-alert-content">{{ alert.content }}</td><td><span class="monitoring-risk-badge" :class="severityClass(alert.severity)">{{ alert.severity }}风险</span></td><td><span class="monitoring-status-badge" :class="{ confirmed: alert.status === '已确认' }">{{ alert.status }}</span></td></tr></tbody></table></div>
        <div v-if="!filteredAlerts.length" class="monitoring-empty monitoring-alert-empty"><ClipboardList/><strong>暂无符合条件的预警</strong><span>调整预警类型、风险等级或处理状态</span></div>
        <p class="monitoring-record-note"><Info/><span>点击预警记录查看详情</span><span class="monitoring-record-scroll-note">横向滑动查看完整记录</span></p>
      </section>

      <section class="monitoring-panel monitoring-detail-panel">
        <div class="monitoring-panel-heading"><h3>预警详情</h3><span v-if="selectedAlert" class="monitoring-risk-badge" :class="severityClass(selectedAlert.severity)">{{ selectedAlert.severity }}风险</span></div>
        <template v-if="selectedAlert">
          <h4 class="monitoring-detail-title" :class="severityClass(selectedAlert.severity)">{{ selectedAlert.plotId }}号地块 · {{ selectedAlert.hazard }}</h4>
          <dl class="monitoring-detail-list"><div><Clock3/><dt>发布时间</dt><dd>{{ selectedAlert.time }}</dd></div><div><FileText/><dt>预警依据</dt><dd>{{ selectedAlert.basis }}</dd></div><div><Lightbulb/><dt>建议</dt><dd>{{ selectedAlert.suggestion }}</dd></div></dl>
          <div class="monitoring-detail-actions"><button class="monitoring-confirm" :disabled="selectedAlert.status === '已确认'" @click="confirmAlert"><Check v-if="selectedAlert.status === '已确认'"/>{{ selectedAlert.status === '已确认' ? '已确认预警' : '确认预警' }}</button><button class="monitoring-advice" @click="showAdvice">查看防控建议<ChevronRight/></button></div>
        </template>
        <div v-else class="monitoring-empty"><ClipboardList/><strong>选择一条预警查看详情</strong></div>
      </section>
    </div>
  </main>
</template>
