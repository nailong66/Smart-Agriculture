<script setup>
import { computed, ref } from 'vue';
import { LocateFixed, MapPin, Minus, Plus } from 'lucide-vue-next';
import { getPlotRisk, plots } from './gardenPlots';

const props = defineProps({
  points: { type: Array, default: () => [] },
  selectedPoint: { type: String, default: 'M04' },
  mode: { type: String, default: '病害风险' },
});
const emit = defineEmits(['update:selectedPoint', 'update:mode']);
const zoom = ref(1), showPoints = ref(true), showRisks = ref(true);
const width = 1436, height = 900;
const palette = { '高风险': '#ff493a', '中风险': '#ffd231', '低风险': '#20df69' };
const modes = ['病害风险', '虫害风险', '综合风险'];
const selected = computed(() => props.points.find(point => point.id === props.selectedPoint));
const pointsOnMap = computed(() => props.points.map(point => ({ ...point, plot: plots.find(plot => plot.id === Number(point.plotId)) })).filter(point => point.plot));
// Keep plot captions separate from the five monitoring markers, while the
// marker itself stays at the same surveyed plot centre used on the home map.
const captionOffsets = { 1: [160, -75], 2: [30, 155], 3: [0, -155], 4: [40, 155], 5: [-160, -40] };
const pointString = plot => plot.points.map(point => point.join(',')).join(' ');
function position(center, offset = [0, 0]) {
  return { left: `${(center[0] + offset[0]) / width * 100}%`, top: `${(center[1] + offset[1]) / height * 100}%` };
}
function captionPosition(plot) {
  return position(plot.center, showPoints.value && pointsOnMap.value.some(point => Number(point.plotId) === plot.id) ? captionOffsets[plot.id] : [0, 0]);
}
function setZoom(value) { zoom.value = Math.max(1, Math.min(1.6, Number(value.toFixed(2)))); }
</script>

<template>
  <section class="panel monitoring-map-panel" aria-label="风险分布与监测点位">
    <div class="panel-heading"><h2>风险分布与监测点位</h2></div>
    <div class="monitoring-map-body">
      <div class="monitoring-risk-tabs" aria-label="地图风险类型">
        <button v-for="value in modes" :key="value" type="button" :class="{ active: mode === value }" :aria-pressed="mode === value" @click="emit('update:mode', value)">{{ value }}</button>
      </div>
      <div class="monitoring-map-frame">
        <div class="monitoring-map-layer" :style="{ transform: `scale(${zoom})` }">
          <img class="monitoring-map-photo" src="/images/garden-nine-clean.webp" alt="与首页一致的茶园九个地块航拍图" draggable="false" />
          <svg v-if="showRisks" class="monitoring-map-boundaries" :viewBox="`0 0 ${width} ${height}`" aria-hidden="true">
            <polygon v-for="plot in plots" :key="plot.id" :points="pointString(plot)" :class="{ selected: Number(selected?.plotId) === plot.id }" :style="{ '--risk-color': palette[getPlotRisk(plot.id, mode)], '--risk-opacity': getPlotRisk(plot.id, mode) === '高风险' ? .42 : getPlotRisk(plot.id, mode) === '中风险' ? .32 : .24 }" />
          </svg>
          <div v-for="plot in plots" :key="`label-${plot.id}`" class="monitoring-plot-label" :style="captionPosition(plot)">
            <strong>{{ plot.id }}号地块</strong><span v-if="showRisks">{{ getPlotRisk(plot.id, mode) }}</span>
          </div>
          <template v-if="showPoints">
            <button v-for="point in pointsOnMap" :key="point.id" type="button" class="monitoring-map-pin" :class="{ selected: selectedPoint === point.id, offline: !point.online }" :style="position(point.plot.center)" :aria-pressed="selectedPoint === point.id" :aria-label="`${point.id} ${point.name}，${point.plotId}号地块，${point.online ? '在线' : '离线'}`" @click="emit('update:selectedPoint', point.id)">
              <MapPin aria-hidden="true" /><strong>{{ point.id }}</strong>
            </button>
          </template>
        </div>
        <div class="monitoring-map-legend" aria-label="风险等级图例">
          <strong>风险等级</strong>
          <span v-for="risk in ['高风险', '中风险', '低风险']" :key="risk"><i :style="{ background: palette[risk] }" />{{ risk }}</span>
          <span><MapPin />监测点位</span>
        </div>
        <div class="monitoring-map-controls" aria-label="地图缩放">
          <button type="button" aria-label="放大地图" title="放大地图" :disabled="zoom >= 1.6" @click="setZoom(zoom + .15)"><Plus /></button>
          <button type="button" aria-label="缩小地图" title="缩小地图" :disabled="zoom <= 1" @click="setZoom(zoom - .15)"><Minus /></button>
          <button type="button" aria-label="重置地图" title="重置地图" @click="zoom = 1"><LocateFixed /></button>
        </div>
      </div>
      <div class="monitoring-map-layers" aria-label="地图图层">
        <label><input v-model="showPoints" type="checkbox" /><span>监测点位</span></label>
        <label><input v-model="showRisks" type="checkbox" /><span>风险分区</span></label>
      </div>
    </div>
  </section>
</template>

<style scoped>
.monitoring-map-panel{display:flex;flex-direction:column;min-width:0;height:100%}
.monitoring-map-panel>.panel-heading{flex:0 0 42px;height:42px}
.monitoring-map-body{position:relative;display:flex;flex:1;align-items:center;justify-content:center;flex-direction:column;min-width:0;min-height:0;background:#061d25;overflow:hidden}
.monitoring-map-frame{position:relative;width:100%;aspect-ratio:1436 / 900;overflow:hidden;isolation:isolate}
.monitoring-map-layer{position:absolute;inset:0;transform-origin:center;transition:transform .18s ease}
.monitoring-map-photo{display:block;width:100%;height:100%;object-fit:fill;user-select:none}
.monitoring-map-boundaries{position:absolute;inset:0;width:100%;height:100%;overflow:visible}
.monitoring-map-boundaries polygon{fill:var(--risk-color);fill-opacity:var(--risk-opacity);stroke:var(--risk-color);stroke-width:3.5;stroke-linejoin:round;filter:drop-shadow(0 1px 1px #0007)}
.monitoring-map-boundaries polygon.selected{stroke-width:5.5}
.monitoring-plot-label{position:absolute;transform:translate(-50%,-50%);padding:4px 6px;border-radius:5px;background:#071e17bf;box-shadow:0 1px 5px #0005;color:#fff;pointer-events:none;text-align:center;font-size:10px;line-height:1.25;white-space:nowrap}
.monitoring-plot-label strong,.monitoring-plot-label span{display:block}
.monitoring-map-pin{position:absolute;transform:translate(-50%,-50%);z-index:1;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:1px;background:transparent;color:#04e1ed;padding:3px;border-radius:8px;filter:drop-shadow(0 2px 2px #001a24);transition:color .15s,background .15s;min-width:36px}
.monitoring-map-pin>svg{display:block;width:25px;height:30px;fill:currentColor;stroke:#063e4d;stroke-width:1.7}
.monitoring-map-pin>strong{padding:1px 4px;background:#002536df;color:inherit;border-radius:3px;font-size:10px;line-height:1.2}
.monitoring-map-pin.offline{color:#bdc6d6}
.monitoring-map-pin.selected{background:#032937c9;box-shadow:0 0 0 1.5px #a9f6ff,0 0 12px #02ddec75}
.monitoring-map-pin:hover{background:#073341d9;filter:drop-shadow(0 2px 2px #001a24)}
.monitoring-map-pin:focus-visible{outline:2px solid #fff;outline-offset:2px}
.monitoring-risk-tabs{position:absolute;z-index:3;left:10px;top:9px;display:flex;gap:5px;padding:4px;border-radius:7px;background:#082b3ce6;border:1px solid #315669}
.monitoring-risk-tabs>button{padding:7px 12px;background:#1b4862;color:#d9eaf7;border:1px solid #346480;border-radius:4px;font-weight:600;font-size:12px;filter:none;white-space:nowrap}
.monitoring-risk-tabs>button.active{background:#0868fa;border-color:#149dfd;color:#fff}
.monitoring-risk-tabs>button:hover{background:#286581}
.monitoring-risk-tabs>button.active:hover{background:#1373ff}
.monitoring-map-legend{position:absolute;z-index:2;bottom:10px;left:10px;display:flex;flex-direction:column;gap:6px;padding:9px 11px;background:#042936e6;border:1px solid #40736c;border-radius:6px;color:#f2f8ff;font-size:10px}
.monitoring-map-legend>strong{font-size:11px;margin-bottom:1px}
.monitoring-map-legend>span{display:flex;align-items:center;gap:7px;white-space:nowrap}
.monitoring-map-legend i{display:inline-block;width:10px;height:10px;border-radius:50%}
.monitoring-map-legend svg{width:13px;height:15px;color:#04e1ed;fill:#04e1ed;stroke:#0d3c4d}
.monitoring-map-controls{position:absolute;z-index:3;bottom:10px;right:10px;display:flex;flex-direction:column;gap:3px}
.monitoring-map-controls>button{display:grid;place-items:center;width:29px;height:29px;padding:0;background:#f3fbff;border:1px solid #c3dee8;border-radius:4px;color:#1d46a0;filter:none}
.monitoring-map-controls>button:last-child{margin-top:3px}
.monitoring-map-controls>button:hover{background:#dbeeff}
.monitoring-map-controls>button:disabled{opacity:.6;cursor:default}
.monitoring-map-controls svg{width:19px;height:19px}
.monitoring-map-layers{position:relative;z-index:3;display:flex;justify-content:flex-end;align-items:center;align-self:stretch;gap:14px;min-height:35px;padding:7px 12px;background:#062d3ddd;border-top:1px solid #1c5061}
.monitoring-map-layers label{display:flex;align-items:center;gap:5px;font-size:11px;cursor:pointer;white-space:nowrap}
.monitoring-map-layers input{width:14px;height:14px;padding:0;margin:0;accent-color:#0b80ff;cursor:pointer}
@media(min-width:1600px){.monitoring-plot-label{font-size:12px;padding:5px 7px}.monitoring-map-pin>svg{width:29px;height:33px}.monitoring-map-pin>strong{font-size:11px}.monitoring-map-legend{font-size:11px}}
@media(max-width:700px){
  .monitoring-map-panel>.panel-heading{height:40px;flex-basis:40px}.monitoring-map-panel h2{font-size:15px}
  .monitoring-risk-tabs{position:relative;align-self:stretch;left:auto;top:auto;margin:6px 8px;justify-content:center;padding:3px;gap:4px}
  .monitoring-risk-tabs>button{flex:1;min-width:0;padding:6px 7px;font-size:11px}
  .monitoring-plot-label{font-size:8px;padding:2px 3px;line-height:1.2;border-radius:3px}
  .monitoring-map-pin{min-width:20px;padding:1px;gap:0;border-radius:5px}
  .monitoring-map-pin>svg{width:16px;height:18px}.monitoring-map-pin>strong{font-size:7px;padding:1px 2px}
  .monitoring-map-legend{left:6px;bottom:6px;padding:5px 6px;gap:3px;font-size:8px}.monitoring-map-legend>strong{font-size:9px}.monitoring-map-legend>span{gap:5px}.monitoring-map-legend i{width:7px;height:7px}.monitoring-map-legend svg{width:10px;height:11px}
  .monitoring-map-controls{right:6px;bottom:6px;gap:2px}.monitoring-map-controls>button{width:24px;height:24px}.monitoring-map-controls svg{width:16px;height:16px}
  .monitoring-map-layers{justify-content:center;gap:16px;padding:7px;min-height:32px}.monitoring-map-layers label{font-size:10px}
}
@media(prefers-reduced-motion:reduce){.monitoring-map-layer{transition:none}}
</style>
