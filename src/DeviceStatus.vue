<script setup>
import { computed, nextTick, onBeforeUnmount, onMounted, ref } from 'vue';
import { Radio, Wind, Camera, Radar, Thermometer, ChevronRight, ChevronLeft, MapPin, X } from 'lucide-vue-next';
import { devices } from './deviceData';

const emit = defineEmits(['locate']);
const icons = { Radio, Wind, Camera, Radar, Thermometer };
const selectedId = ref(null), expanded = ref(false), details = ref(false), panel = ref(null), position = ref({});
const selected = computed(() => devices.find(device => device.id === selectedId.value));
const onlineCount = devices.filter(device => device.online !== false).length;
let anchor;

function reposition() {
  if (!expanded.value || !anchor || !panel.value) return;
  const rect = anchor.getBoundingClientRect();
  const margin = 12, width = Math.min(332, window.innerWidth - margin * 2);
  const height = Math.min(panel.value.scrollHeight, window.innerHeight - margin * 2);
  let left = rect.right + 10;
  if (left + width > window.innerWidth - margin) left = rect.left - width - 10;
  if (left < margin || window.innerWidth <= 700) left = (window.innerWidth - width) / 2;
  const top = Math.max(margin, Math.min(rect.top - 12, window.innerHeight - height - margin));
  position.value = { left: `${left}px`, top: `${top}px`, width: `${width}px`, maxHeight: `${window.innerHeight - margin * 2}px` };
}

async function show(device, event) {
  if (expanded.value && selectedId.value === (device?.id || null) && anchor === event.currentTarget) {
    close(true); return;
  }
  anchor = event.currentTarget;
  selectedId.value = device?.id || null;
  details.value = false;
  expanded.value = true;
  await nextTick();
  reposition();
  panel.value?.focus({ preventScroll: true });
}

function close(restoreFocus = false) {
  expanded.value = false;
  if (restoreFocus && anchor?.isConnected) anchor.focus({ preventScroll: true });
}

async function selectDevice(device) {
  selectedId.value = device.id;
  details.value = false;
  await nextTick();
  reposition();
  panel.value?.focus({ preventScroll: true });
}

async function toggleDetails() {
  details.value = !details.value;
  await nextTick();
  reposition();
}

function locate() {
  emit('locate', selected.value.plotId);
  close(true);
}

function onKey(event) {
  if (event.key === 'Escape') { event.preventDefault(); close(true); }
  if (event.key !== 'Tab') return;
  const buttons = [...panel.value.querySelectorAll('button:not([disabled])')];
  if (!buttons.length) return;
  const first = buttons[0], last = buttons.at(-1);
  if (event.shiftKey && (document.activeElement === first || document.activeElement === panel.value)) {
    event.preventDefault(); last.focus();
  } else if (!event.shiftKey && (document.activeElement === last || document.activeElement === panel.value)) {
    event.preventDefault(); first.focus();
  }
}

function outside(event) {
  if (expanded.value && !anchor?.contains(event.target) && !panel.value?.contains(event.target)) close();
}
onMounted(() => {
  document.addEventListener('pointerdown', outside);
  window.addEventListener('resize', reposition);
  window.addEventListener('scroll', reposition, true);
});
onBeforeUnmount(() => {
  document.removeEventListener('pointerdown', outside);
  window.removeEventListener('resize', reposition);
  window.removeEventListener('scroll', reposition, true);
});
</script>

<template>
  <section class="panel devices">
    <div class="panel-heading"><h2>设备状态</h2><button class="more" aria-haspopup="dialog" :aria-expanded="expanded && !selected" @click="show(null, $event)">更多<ChevronRight/></button></div>
    <div class="device-list">
      <button v-for="device in devices" :key="device.id" :class="{ 'device-selected': expanded && selectedId === device.id }" aria-haspopup="dialog" :aria-expanded="expanded && selectedId === device.id" @click="show(device, $event)">
        <component :is="icons[device.icon]"/><span>{{device.name}}</span><em :class="{'device-offline':device.online===false}"><i/>{{device.online===false?'离线':'在线'}}</em><small v-if="device.id === 'GP-001'">电量 {{device.battery}}%</small>
      </button>
    </div>
  </section>
  <Teleport to="body">
    <section v-if="expanded" ref="panel" class="device-popover" :style="position" role="dialog" :aria-label="selected ? `${selected.name}设备信息` : '设备监测总览'" tabindex="-1" @keydown="onKey">
      <header class="device-popover-heading">
        <h3>{{selected?.name || '设备监测总览'}}</h3><span class="device-online" :class="{'device-offline':selected?.online===false}"><i/>{{selected ? (selected.online===false?'离线':'在线') : `${onlineCount}台在线 / ${devices.length}台`}}</span>
        <button class="device-close" aria-label="关闭设备信息" @click="close(true)"><X/></button>
      </header>
      <template v-if="selected">
        <p class="device-code">设备编号：{{selected.id}}</p>
        <div class="device-profile">
          <img :src="selected.image" :alt="`${selected.name}设备图示`"/>
          <dl><div><dt>设备型号</dt><dd>{{selected.model}}</dd></div><div><dt>安装位置</dt><dd>{{selected.location}}</dd></div></dl>
        </div>
        <div class="device-battery"><span>剩余电量</span><div><strong>{{selected.battery}}%</strong><span class="device-battery-track" role="meter" aria-label="剩余电量" :aria-valuenow="selected.battery" aria-valuemin="0" aria-valuemax="100"><span :style="{width:`${selected.battery}%`}"/></span></div></div>
        <div class="device-collected"><span>最近采集</span><strong>{{selected.collectedAt}}</strong></div>
        <div v-if="details" id="device-readings" class="device-details">
          <h4>{{selected.online===false?'最近采集读数':'当前监测读数'}}</h4><dl><div v-for="reading in selected.readings" :key="reading.label"><dt>{{reading.label}}</dt><dd>{{reading.value}}</dd></div></dl>
          <h4>设备维护信息</h4><dl><div><dt>连接方式</dt><dd>{{selected.connection}}</dd></div><div><dt>采样频率</dt><dd>{{selected.interval}}</dd></div><div><dt>设备序列号</dt><dd>{{selected.serial}}</dd></div><div><dt>上次维护</dt><dd>{{selected.maintainedAt}}</dd></div></dl>
        </div>
        <footer class="device-actions"><button class="device-locate" @click="locate"><MapPin/>地图定位</button><button class="device-detail-button" :aria-expanded="details" aria-controls="device-readings" @click="toggleDetails">{{details ? '收起详情' : '查看详情'}}</button></footer>
      </template>
      <template v-else>
        <p class="device-code">{{devices.length}}台设备 · {{devices.length-onlineCount}}台离线 · 最近更新 08:35</p>
        <div class="device-overview-list"><button v-for="device in devices" :key="device.id" @click="selectDevice(device)"><img :src="device.image" alt=""/><span><strong>{{device.name}}</strong><small>{{device.readings[0].label}} {{device.readings[0].value}}</small><small>{{device.location}}</small></span><ChevronRight/></button></div>
      </template>
      <button v-if="selected" class="device-back" @click="selectDevice({ id: null })"><ChevronLeft/>全部设备</button>
    </section>
  </Teleport>
</template>

<style scoped>
.device-list button.device-selected{border-color:#39c6ee;background:#113950}
.device-list>button:hover{filter:none;background:#123247;border-color:#29637e}
.device-popover{position:fixed;z-index:40;width:332px;max-width:calc(100vw - 24px);max-height:calc(100vh - 24px);padding:12px;background:linear-gradient(135deg,#0d2638,#071c2b);border:1px solid #43caff;border-radius:7px;box-shadow:0 14px 40px #0009;color:#eaf4ff;overflow:auto;overscroll-behavior:contain;outline:none;scrollbar-width:thin;scrollbar-color:#31586f #0c2333}
.device-popover-heading{display:flex;align-items:center;gap:9px;min-width:0}
.device-popover-heading h3{font-size:14px;min-width:0;line-height:1.5;overflow-wrap:anywhere}
.device-online{display:flex;align-items:center;gap:5px;color:#51e497;font-size:11px;white-space:nowrap}
.device-online i{background:#4be496;width:6px;height:6px;flex:none}
.device-list em.device-offline,.device-online.device-offline{color:#a6b5cd}
.device-offline i{background:#96a8c0}
.device-close{margin-left:auto;flex:none;background:transparent;width:24px;height:24px;padding:3px;color:#b6ccdc;border-radius:4px;display:grid;place-items:center}
.device-close svg{width:16px;height:16px}
.device-code{font-size:10px;color:#9cb6c8;line-height:1.6;margin:4px 0 8px}
.device-profile{display:grid;grid-template-columns:92px minmax(0,1fr);gap:12px;padding:1px 0 11px;border-bottom:1px solid #25465a}
.device-profile>img{width:92px;height:102px;object-fit:contain;background:linear-gradient(125deg,#eaf6fc,#c6dce7);border-radius:5px}
.device-popover dl{margin:0}
.device-profile dl{display:flex;flex-direction:column;gap:14px;justify-content:center}
.device-popover dt{color:#a5bacb;font-size:10px;line-height:1.5}
.device-popover dd{margin:2px 0 0;font-size:12px;line-height:1.6;overflow-wrap:anywhere}
.device-battery{padding:9px 0;border-bottom:1px solid #25465a}
.device-battery>span,.device-collected>span{display:block;font-size:10px;color:#a5bacb;margin-bottom:4px}
.device-battery>div{display:flex;align-items:center;gap:14px}
.device-battery strong{font-size:12px;min-width:37px}
.device-battery-track{display:block;height:9px;flex:1;background:#17394d;border-radius:6px;overflow:hidden}
.device-battery-track>span{display:block;height:100%;background:linear-gradient(90deg,#37c979,#52f2a4)}
.device-collected{padding:9px 0 10px}
.device-collected strong{font-size:12px}
.device-actions{display:grid;grid-template-columns:1fr 1fr;gap:9px}
.device-actions button{min-height:34px;border-radius:4px;font-size:12px;font-weight:600;padding:7px 8px;display:flex;align-items:center;justify-content:center;gap:5px}
.device-locate{border:1px solid #41b7df;background:#0b2a3e;color:#8bdefa}
.device-locate svg{width:15px;height:15px}
.device-detail-button{background:#3f60ff;color:#fff;border:1px solid #426bff}
.device-back{display:flex;align-items:center;gap:3px;padding:8px 0 0;background:transparent;color:#9bbed2;font-size:10px}
.device-back svg{width:12px;height:12px}
.device-details{padding-top:3px;margin-bottom:11px}
.device-details h4{font-size:11px;margin:0 0 6px;color:#74d4f6;font-weight:600}
.device-details h4:not(:first-child){margin-top:12px}
.device-details dl{display:flex;flex-direction:column;gap:6px}
.device-details dl>div{display:flex;justify-content:space-between;gap:15px;align-items:start}
.device-details dd{margin:0;text-align:right;font-size:11px;min-width:0}
.device-details dt{flex:none}
.device-overview-list{display:flex;flex-direction:column;gap:7px}
.device-overview-list>button{display:flex;align-items:center;gap:9px;padding:8px;background:#102d40;border:1px solid #244b61;border-radius:5px;text-align:left}
.device-overview-list img{height:51px;width:47px;object-fit:contain;background:#d8e8f0;border-radius:4px;flex:none}
.device-overview-list>button>span{flex:1;min-width:0}
.device-overview-list strong{font-size:12px;display:block;line-height:1.6}
.device-overview-list small{font-size:10px;display:block;line-height:1.6;color:#a8c3d5}
.device-overview-list svg{width:14px;height:14px;flex:none;color:#70ccea}
.device-popover button:hover{filter:none;background-color:#234962}
.device-popover .device-detail-button:hover{background:#526dff}
.device-popover button:focus-visible{outline:2px solid #58dcff;outline-offset:2px}
@media(max-width:380px){.device-popover{padding:10px}.device-profile{grid-template-columns:80px minmax(0,1fr);gap:10px}.device-profile>img{width:80px;height:94px}.device-popover-heading{gap:6px}.device-popover-heading h3{font-size:13px}}
</style>
