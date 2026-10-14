<script setup>
import { computed, ref } from 'vue';
import Chart from './Chart.vue';
import SelectMenu from './SelectMenu.vue';

const props = defineProps({
  referenceDate: { type: String, default: '2026-09-10' },
  id: { type: String, default: 'last-year' },
});

const mode = ref('disease');
const month = ref('9');
const modes = [
  { value: 'disease', label: '病害' },
  { value: 'pest', label: '虫害' },
];
const months = Array.from({ length: 12 }, (_, index) => ({
  value: String(index + 1), label: `${index + 1}月份`,
}));
const year = computed(() => {
  const referenceYear = Number(props.referenceDate.slice(0, 4));
  return (Number.isInteger(referenceYear) && referenceYear > 1 ? referenceYear : 2026) - 1;
});
const metric = computed(() => mode.value === 'disease' ? '发病率（%）' : '虫口密度（头/叶）');
const seriesName = computed(() => mode.value === 'disease' ? '发病率' : '虫口密度');
const daysInMonth = computed(() => new Date(year.value, Number(month.value), 0).getDate());
const labels = computed(() => Array.from({ length: daysInMonth.value }, (_, index) =>
  `${month.value.padStart(2, '0')}-${String(index + 1).padStart(2, '0')}`));

// A repeatable demonstration series keeps month and mode changes meaningful.
const values = computed(() => {
  const anchors = mode.value === 'disease'
    ? [12, 14, 21, 20, 26, 23, 32, 27]
    : [3.2, 4.1, 5.8, 4.8, 7.2, 6.3, 9.1, 7.6];
  const season = [0.45, 0.48, 0.62, 0.78, 0.94, 1.09, 1.14, 1.1, 1, 0.82, 0.65, 0.5][Number(month.value) - 1];
  return labels.value.map((_, index) => {
    const position = index / (daysInMonth.value - 1) * (anchors.length - 1);
    const start = Math.floor(position);
    const end = Math.min(start + 1, anchors.length - 1);
    const value = anchors[start] + (anchors[end] - anchors[start]) * (position - start);
    const variation = Math.sin((index + Number(month.value)) * 1.7) * (mode.value === 'disease' ? 0.7 : 0.2);
    return Number(Math.max(0, value * season + variation).toFixed(1));
  });
});

const option = computed(() => ({
  animationDuration: 350,
  color: ['#ff625e'],
  grid: { left: 54, right: 22, top: 12, bottom: 27 },
  tooltip: {
    trigger: 'axis',
    backgroundColor: '#102d40', borderColor: '#29536b', textStyle: { color: '#edf7ff', fontSize: 12 },
    valueFormatter: value => `${value}${mode.value === 'disease' ? '%' : '头/叶'}`,
  },
  xAxis: {
    type: 'category', data: labels.value, boundaryGap: false,
    axisLine: { lineStyle: { color: '#33566b' } }, axisTick: { show: false },
    axisLabel: {
      color: '#b9cddd', fontSize: 10, hideOverlap: true,
      interval: index => index === 0 || index === daysInMonth.value - 1 || (index + 1) % 5 === 0,
    },
  },
  yAxis: {
    type: 'value', name: metric.value, nameLocation: 'middle', nameRotate: 90, nameGap: 37,
    nameTextStyle: { color: '#b9cddd', fontSize: 10 },
    max: mode.value === 'disease' ? 40 : 12, splitNumber: 4,
    axisLabel: { color: '#b9cddd', fontSize: 10 },
    splitLine: { lineStyle: { color: '#1a3b50', type: 'dashed' } },
  },
  series: [{
    name: seriesName.value, type: 'line', data: values.value, smooth: 0.25,
    symbol: 'circle',
    symbolSize: (_, params) => params.dataIndex % 2 === 0 || params.dataIndex === daysInMonth.value - 1 ? 5 : 0,
    lineStyle: { color: '#ff625e', width: 2 },
    itemStyle: { color: '#ff625e', borderColor: '#ffe0db', borderWidth: 1.3 },
    emphasis: { scale: true },
  }],
}));
</script>

<template>
  <section class="panel last-year-panel" aria-label="去年同期病虫害状况">
    <div class="last-year-heading">
      <h2>去年同期状况</h2>
      <div class="last-year-controls">
        <SelectMenu v-model="mode" :options="modes" label="选择同期病虫害类型" :id="`${id}-mode`" variant="map" />
        <SelectMenu v-model="month" :options="months" label="选择同期月份" :id="`${id}-month`" variant="map" />
      </div>
    </div>
    <p class="last-year-note">{{ year }}年{{ month }}月 · 示例数据</p>
    <Chart :option="option" class="last-year-chart" :aria-label="`${year}年${month}月${seriesName}趋势，示例数据`" role="img" />
  </section>
</template>

<style scoped>
.last-year-panel {
  display: flex;
  flex-direction: column;
  height: 100%;
  min-height: 180px;
  min-width: 0;
}
.last-year-heading {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 10px;
  min-height: 40px;
  padding: 5px 12px;
}
.last-year-heading h2 { font-size: 17px; line-height: 1.4; }
.last-year-controls { display: flex; align-items: center; gap: 7px; }
.last-year-controls :deep(.select-trigger) {
  min-width: 76px;
  padding: 5px 9px;
  font-size: 11px;
  border-radius: 5px;
  border-color: #20536a;
  background: #092c40;
}
.last-year-controls :deep(.select-trigger:last-child) { min-width: 83px; }
.last-year-note {
  flex-shrink: 0;
  min-height: 17px;
  padding: 0 13px;
  color: #a9c0d0;
  text-align: right;
  font-size: 10px;
  line-height: 1.6;
}
.last-year-chart { flex: 1; height: auto; min-height: 123px; min-width: 0; }
@media (max-width: 700px) {
  .last-year-heading { gap: 7px; padding-left: 10px; padding-right: 10px; }
  .last-year-heading h2 { font-size: 15px; }
  .last-year-controls { gap: 5px; }
  .last-year-controls :deep(.select-trigger) { min-width: 65px; padding: 5px 7px; }
  .last-year-controls :deep(.select-trigger:last-child) { min-width: 77px; }
}
@media (max-width: 340px) {
  .last-year-heading { flex-wrap: wrap; }
  .last-year-controls { margin-left: auto; }
}
</style>
