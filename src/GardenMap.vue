<script setup>
import { computed, nextTick, onBeforeUnmount, onMounted, ref, watch } from 'vue';
import { LocateFixed, Minus, Plus, X } from 'lucide-vue-next';
import SelectMenu from './SelectMenu.vue';
import { getPlotRisk, hazardOptions, plots } from './gardenPlots';
import { monitoringPointCount, onlineMonitoringPointCount } from './monitoringData';

const props = defineProps({
  selected: { type: Number, default: 4 },
  mode: { type: String, default: '病害风险' },
  hazard: { type: String, default: '茶饼病' },
  date: { type: String, default: '2026-09-10' },
  garden: { type: String, default: '示范茶园' },
});
const emit = defineEmits(['update:selected', 'update:mode', 'update:hazard', 'update:date']);
const mapRoot = ref(), popover = ref();
const zoom = ref(1), popupId = ref(null), popupPosition = ref({}), arrowLeft = ref('50%'), popupBelow = ref(false), popupArrowHidden = ref(false);
const width = 1436, height = 900;
const risks = ['低风险', '中风险', '高风险'];
const palette = { '低风险': '#19ed38', '中风险': '#f5ed22', '高风险': '#ff3f32' };
const activePlot = computed(() => plots.find(plot => plot.id === popupId.value));
const activeRisk = computed(() => getPlotRisk(popupId.value, props.mode));
const hazardChoices = computed(() => props.mode === '综合风险' ? hazardOptions
  : hazardOptions.filter(option => option.type === (props.mode === '虫害风险' ? 'pest' : 'disease')));
const legendPrefix = computed(() => props.mode === '综合风险' ? '综合' : props.hazard);
const riskCounts = computed(() => Object.fromEntries(risks.map(risk => [risk, plots.filter(plot => getPlotRisk(plot.id, props.mode) === risk).length])));

const pointString = plot => plot.points.map(point => point.join(',')).join(' ');
const labelPosition = plot => ({ left: `${plot.center[0] / width * 100}%`, top: `${plot.center[1] / height * 100}%`, '--plot-color': palette[getPlotRisk(plot.id, props.mode)] });

function repositionPopup() {
  if (!activePlot.value || !mapRoot.value || !popover.value) return;
  const rect = mapRoot.value.getBoundingClientRect();
  const popupRect = popover.value.getBoundingClientRect();
  const labelRect = mapRoot.value.querySelector(`.plot-${activePlot.value.id}`)?.getBoundingClientRect();
  const anchorX = labelRect ? labelRect.left + labelRect.width / 2 : rect.left + rect.width * (.5 + (activePlot.value.center[0] / width - .5) * zoom.value);
  const anchorY = labelRect ? labelRect.top + labelRect.height / 2 : rect.top + rect.height * (.5 + (activePlot.value.center[1] / height - .5) * zoom.value);
  const viewportLeft = 8, viewportTop = 8;
  const viewportRight = Math.max(viewportLeft, window.innerWidth - popupRect.width - 8);
  const viewportBottom = Math.max(viewportTop, window.innerHeight - popupRect.height - 8);
  const mapLeft = Math.max(viewportLeft, rect.left + 8);
  const mapRight = Math.min(viewportRight, rect.right - popupRect.width - 8);
  const xMin = mapLeft <= mapRight ? mapLeft : viewportLeft;
  const xMax = mapLeft <= mapRight ? mapRight : viewportRight;
  const left = Math.max(xMin, Math.min(anchorX - popupRect.width / 2, xMax));
  const tabsRect = mapRoot.value.querySelector('.nine-map-tabs')?.getBoundingClientRect();
  const tabsBottom = tabsRect?.bottom ?? rect.top + 43;
  const mapTop = Math.max(viewportTop, tabsBottom + 8);
  const mapBottom = Math.min(viewportBottom, rect.bottom - popupRect.height - 8);
  // Prefer the map area beneath its controls; viewport bounds take precedence
  // when scrolling leaves too little of the map visible to contain the popup.
  const belowTabsFits = mapTop <= viewportBottom;
  const yMin = belowTabsFits ? mapTop : viewportTop;
  const aboveTabsMax = Math.min(viewportBottom, (tabsRect?.top ?? rect.top) - popupRect.height - 8);
  const yMax = belowTabsFits ? (mapTop <= mapBottom ? mapBottom : viewportBottom)
    : (aboveTabsMax >= viewportTop ? aboveTabsMax : viewportBottom);
  const above = anchorY - popupRect.height - 26;
  const below = anchorY + 26;
  let top = above >= yMin ? above : below;
  top = Math.max(yMin, Math.min(top, yMax));
  // The final clamped position determines which side faces the plot.
  popupBelow.value = top + popupRect.height / 2 > anchorY;
  popupArrowHidden.value = anchorX < rect.left || anchorX > rect.right || anchorY < rect.top || anchorY > rect.bottom
    || anchorY < viewportTop || anchorY > window.innerHeight - 8;
  arrowLeft.value = `${Math.max(19, Math.min(anchorX - left, popupRect.width - 19))}px`;
  popupPosition.value = { left: `${left}px`, top: `${top}px`, '--plot-color': palette[activeRisk.value], '--arrow-left': arrowLeft.value };
}

async function showPlot(id) {
  const plot = plots.find(item => item.id === Number(id));
  if (!plot) return;
  emit('update:selected', plot.id);
  popupId.value = plot.id;
  await nextTick();
  repositionPopup();
}
function closePopup() { popupId.value = null; }
function outside(event) {
  if (!activePlot.value || popover.value?.contains(event.target)) return;
  if (event.target.closest?.('.nine-map-plot, .nine-plot-region')) return;
  closePopup();
}
function keydown(event) { if (event.key === 'Escape') closePopup(); }
function setZoom(value) { zoom.value = Math.max(1, Math.min(1.6, value)); }
function reset() { zoom.value = 1; closePopup(); }
watch(() => props.mode, () => { nextTick(repositionPopup); });
watch(zoom, () => { nextTick(repositionPopup); });
watch(() => props.garden, closePopup);
let resizeObserver;
onMounted(() => {
  document.addEventListener('pointerdown', outside);
  document.addEventListener('keydown', keydown);
  window.addEventListener('scroll', repositionPopup, true);
  window.addEventListener('resize', repositionPopup);
  resizeObserver = new ResizeObserver(repositionPopup);
  if (mapRoot.value) resizeObserver.observe(mapRoot.value);
});
onBeforeUnmount(() => {
  document.removeEventListener('pointerdown', outside);
  document.removeEventListener('keydown', keydown);
  window.removeEventListener('scroll', repositionPopup, true);
  window.removeEventListener('resize', repositionPopup);
  resizeObserver?.disconnect();
});
defineExpose({ showPlot });
</script>

<template>
  <section class="panel map-panel nine-map-panel">
    <div class="panel-heading nine-map-heading">
      <h2>茶园病虫害监测与预警</h2>
      <div class="map-selects nine-map-selects">
        <SelectMenu :model-value="hazard" :options="hazardChoices" :label="mode === '病害风险' ? '选择病害' : mode === '虫害风险' ? '选择虫害' : '选择病虫害'" id="map-disease" variant="map" @update:model-value="emit('update:hazard', $event)"/>
        <input :value="date" type="date" aria-label="监测日期" @input="emit('update:date', $event.target.value)"/>
      </div>
    </div>
    <div ref="mapRoot" class="map nine-map">
      <div class="nine-map-layer" :style="{ transform: `scale(${zoom})` }" @transitionend="repositionPopup">
        <img class="nine-map-photo" src="/images/garden-nine-clean.webp" alt="茶园九个地块航拍图" draggable="false"/>
        <svg class="nine-map-boundaries" :viewBox="`0 0 ${width} ${height}`" aria-hidden="true">
          <polygon v-for="plot in plots" :key="plot.id" :points="pointString(plot)" class="nine-plot-region"
            :class="{ 'nine-plot-region--selected': selected === plot.id }"
            :style="{ '--plot-color': palette[getPlotRisk(plot.id, mode)], '--plot-fill': getPlotRisk(plot.id, mode) === '高风险' ? .42 : getPlotRisk(plot.id, mode) === '中风险' ? .32 : .24 }" @click.stop="showPlot(plot.id)"/>
        </svg>
        <button v-for="plot in plots" :key="plot.id" type="button" :class="['nine-map-plot', `plot-${plot.id}`, { 'nine-map-plot--selected': selected === plot.id }]"
          :style="labelPosition(plot)" :aria-label="`${plot.id}号地块，${getPlotRisk(plot.id, mode)}，查看地块信息`" :aria-pressed="selected === plot.id"
          @click.stop="showPlot(plot.id)"><strong>{{plot.id}}号地块</strong><span>{{getPlotRisk(plot.id, mode)}}</span></button>
      </div>
      <div class="tabs map-tabs nine-map-tabs" aria-label="风险类型">
        <button v-for="value in ['病害风险', '虫害风险', '综合风险']" :key="value" type="button" :class="{ active: mode === value }"
          :aria-pressed="mode === value" @click="emit('update:mode', value)">{{value}}</button>
      </div>
      <div class="nine-map-legend" aria-label="地块风险统计">
        <span v-for="risk in risks" :key="risk"><i :style="{ background: palette[risk] }"/>{{legendPrefix}}{{risk}}（{{riskCounts[risk]}}）</span>
      </div>
      <div class="map-caption nine-map-caption"><i/>{{mode}} · {{date}}<span>{{monitoringPointCount}}个监测点 · {{onlineMonitoringPointCount}}个在线</span></div>
      <div class="map-controls nine-map-controls">
        <button type="button" title="放大地图" :disabled="zoom >= 1.6" @click="setZoom(zoom + .15)"><Plus/></button>
        <button type="button" title="缩小地图" :disabled="zoom <= 1" @click="setZoom(zoom - .15)"><Minus/></button>
        <button type="button" title="重置视图" @click="reset"><LocateFixed/></button>
      </div>
    </div>
    <Teleport to="body">
      <section v-if="activePlot" ref="popover" class="nine-plot-popover" :class="{ 'nine-plot-popover--below': popupBelow, 'nine-plot-popover--no-arrow': popupArrowHidden }" :style="popupPosition" role="dialog" :aria-label="`${activePlot.id}号地块信息`">
        <header><strong>{{activePlot.id}}号地块</strong><span class="nine-plot-risk"><i :style="{ background: palette[activeRisk] }"/>{{activeRisk}}</span><button type="button" title="关闭地块信息" @click="closePopup"><X/></button></header>
        <dl><dt>茶叶品种</dt><dd>{{activePlot.variety}}</dd><dt>经度</dt><dd>{{activePlot.longitude}}°E</dd><dt>纬度</dt><dd>{{activePlot.latitude}}°N</dd><dt>地块面积</dt><dd>{{activePlot.area}}亩</dd></dl>
      </section>
    </Teleport>
  </section>
</template>

<style scoped>
.nine-map-panel{min-width:0}
.nine-map-panel .nine-map-heading{height:48px;gap:8px}
.nine-map-heading h2{min-width:0}
.nine-map-selects{flex-shrink:0;gap:7px}
.nine-map-selects input{width:132px;padding:6px 7px;font-size:12px}
.nine-map.map{position:relative;aspect-ratio:1436 / 900;overflow:hidden;background:#183b1d;isolation:isolate}
.nine-map-layer{position:absolute;inset:0;transform-origin:center;transition:transform .2s ease}
.nine-map-photo{width:100%;height:100%;display:block;object-fit:fill;user-select:none}
.nine-map .nine-map-boundaries{position:absolute;inset:0;width:100%;height:100%;stroke-width:3.8;overflow:visible}
.nine-plot-region{fill:var(--plot-color);fill-opacity:var(--plot-fill);stroke:var(--plot-color);stroke-linejoin:round;cursor:pointer;transition:fill-opacity .12s;filter:drop-shadow(0 1px 1px #0009)}
.nine-plot-region:hover{fill-opacity:calc(var(--plot-fill) + .08)}
.nine-plot-region--selected{stroke-width:5}
.nine-map .nine-map-plot{position:absolute;z-index:1;transform:translate(-50%,-50%);border-radius:5px;background:#07160dcc;border:1px solid #ffffff12;box-shadow:0 2px 7px #0003;padding:5px 7px;min-width:60px;font-size:11px;line-height:1.35;text-align:center;filter:none;transition:background .12s,border-color .12s;color:#fff}
.nine-map-plot strong,.nine-map-plot span{display:block;font-weight:600}
.nine-map .nine-map-plot:hover{background:#08190dee;border-color:var(--plot-color);filter:none}
.nine-map .nine-map-plot--selected{border-color:var(--plot-color);box-shadow:0 0 0 1px #0003,0 3px 9px #0006}
.nine-map .nine-map-tabs{position:absolute;top:9px;left:10px;display:flex;gap:4px;padding:4px;border:1px solid #365167;border-radius:8px;background:#092735ee;box-shadow:0 3px 12px #0003;z-index:2}
.nine-map-tabs button{font-size:12px;padding:7px 16px;background:transparent;border:1px solid transparent;border-radius:5px;filter:none}
.nine-map-tabs button:hover{background:#24455e;filter:none}
.nine-map-tabs button.active{background:#4565ff;border-color:#5578ff}
.nine-map-legend{position:absolute;z-index:2;bottom:11px;left:11px;background:#071522e8;border:1px solid #a1b68780;border-radius:7px;display:flex;flex-direction:column;gap:7px;padding:9px 10px;color:#fff;box-shadow:0 3px 12px #0004;font-size:10px;font-weight:600}
.nine-map-legend span{display:flex;align-items:center;gap:7px;white-space:nowrap}
.nine-map-legend i{width:10px;height:10px;flex-shrink:0;border-radius:50%;box-shadow:0 0 6px #0005}
.nine-map .nine-map-caption{right:51px;bottom:11px;padding:5px 7px;font-size:9px;background:#082635d9;z-index:2}
.nine-map-caption span{color:#87c8a9}
.nine-map .nine-map-controls{right:11px;bottom:11px;z-index:2}
.nine-map-controls button{width:28px;height:28px;filter:none}
.nine-map-controls button:hover{background:#d8e8f2}
.nine-map-controls button:disabled{opacity:.5;cursor:default}
.nine-plot-popover{position:fixed;z-index:26;width:222px;border:1.5px solid var(--plot-color);border-radius:9px;background:linear-gradient(135deg,#11202ced,#08121cf5);box-shadow:0 8px 24px #0008;padding:11px 12px 12px;color:#eef5fb;font-family:'Microsoft YaHei','PingFang SC',Arial,sans-serif;font-size:12px;backdrop-filter:blur(7px)}
.nine-plot-popover::after{content:'';position:absolute;left:var(--arrow-left);bottom:-7px;width:12px;height:12px;transform:translateX(-50%) rotate(45deg);background:#091721;border-right:1.5px solid var(--plot-color);border-bottom:1.5px solid var(--plot-color)}
.nine-plot-popover--below::after{top:-7px;bottom:auto;transform:translateX(-50%) rotate(225deg)}
.nine-plot-popover--no-arrow::after{display:none}
.nine-plot-popover header{display:flex;align-items:center;gap:6px;border-bottom:1px solid #ffffff45;padding-bottom:8px;margin-bottom:9px}
.nine-plot-popover header>strong{font-size:15px;font-weight:700;color:var(--plot-color);margin-right:auto;white-space:nowrap}
.nine-plot-risk{display:flex;align-items:center;gap:5px;font-size:10px;padding:3px 5px;border:1px solid var(--plot-color);border-radius:999px;white-space:nowrap;background:#19252b}
.nine-plot-risk i{height:7px;width:7px;border-radius:50%;display:block}
.nine-plot-popover header>button{width:16px;height:20px;display:grid;place-items:center;padding:0;background:transparent;color:#9eafba;filter:none}
.nine-plot-popover header>button:hover{color:#fff;filter:none}
.nine-plot-popover header>button svg{width:13px;height:13px}
.nine-plot-popover dl{display:grid;grid-template-columns:61px minmax(0,1fr);gap:6px 8px;margin:0;line-height:1.4}
.nine-plot-popover dt{color:#9eafba;font-size:11px}
.nine-plot-popover dd{margin:0;color:#eff5fa;font-weight:500;font-size:11px;white-space:nowrap}
@media(max-width:1500px){.nine-map-panel .nine-map-heading{height:auto;min-height:72px;flex-wrap:wrap;padding-top:9px;padding-bottom:9px;gap:7px}.nine-map-heading h2{width:100%;font-size:17px}.nine-map-selects{margin-left:auto}.nine-map .nine-map-plot{font-size:10px;padding:4px 5px;min-width:53px}.nine-map-legend{font-size:9px;gap:5px;padding:7px 8px}.nine-map .nine-map-caption{display:none}.nine-map-tabs button{font-size:11px;padding:6px 13px}}
@media(max-width:700px){.nine-map-panel .nine-map-heading{min-height:70px;padding:9px 10px}.nine-map-heading h2{font-size:16px}.nine-map-selects input{font-size:11px;width:128px}.nine-map .nine-map-plot{font-size:8px;padding:3px 4px;min-width:43px;border-radius:4px;line-height:1.3}.nine-map .nine-map-tabs{top:7px;left:7px;padding:3px;gap:2px;border-radius:6px}.nine-map-tabs button{padding:5px 8px;font-size:9px}.nine-map-legend{left:7px;bottom:7px;gap:4px;font-size:8px;padding:6px 7px}.nine-map-legend i{width:7px;height:7px}.nine-map .nine-map-controls{right:7px;bottom:7px}.nine-map-controls button{width:24px;height:24px}.nine-map-controls svg{width:15px;height:15px}.nine-plot-popover{width:208px;padding:9px 10px}.nine-plot-popover header>strong{font-size:14px}}
</style>
