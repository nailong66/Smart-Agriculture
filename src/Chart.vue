<script setup>
import { ref, onMounted, onBeforeUnmount, watch } from 'vue';
import * as echarts from 'echarts';
const props = defineProps({ option: Object });
const root = ref(); let chart; let observer;
onMounted(() => { chart = echarts.init(root.value); chart.setOption(props.option); observer = new ResizeObserver(() => chart.resize()); observer.observe(root.value); });
watch(() => props.option, value => chart?.setOption(value, true), { deep: true });
onBeforeUnmount(() => { observer?.disconnect(); chart?.dispose(); });
</script>
<template><div ref="root" class="chart"></div></template>
