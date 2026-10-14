<script setup>
import { computed, nextTick, onBeforeUnmount, ref, watch } from 'vue';
import { Camera, ClipboardCheck, Clock3, Hexagon, Bug, ClipboardList, BookOpen, Images, CircleHelp, Cloud, ArrowUp, X, Thermometer, Droplets, CloudRain, Leaf, CalendarDays, Sprout, Plane, FileCheck2, TriangleAlert, ChevronRight, ZoomIn, Download, Check, Search, ScanLine, ArrowLeft, MonitorCheck } from 'lucide-vue-next';
import Chart from './Chart.vue';
import { samples, getSample, exampleIds, initialHistory } from './diagnosis-data';

const props = defineProps({ mode: { type:String, default:'disease' } });
const emit = defineEmits(['mode-change']);
const view = ref(props.mode==='pest'?'pest':'image'), inputMode = ref('single'), input = ref(), uploads = ref([]), activeUpload = ref(0), dragging = ref(false), error = ref(''), resultState = ref('sample'), sampleId = ref(props.mode==='pest'?'leafhopper':'anthracnose');
const conditionsTab = ref('当前环境条件'), adviceTab = ref('生物防控方案'), dialog = ref(null), notice = ref(''), historyQuery = ref('');
const dialogClose = ref(); let previousFocus;
watch(dialog,async value=>{ if(value) { previousFocus=document.activeElement;await nextTick();dialogClose.value?.focus(); } else previousFocus?.focus(); });
function trapDialogFocus(event) {
 const buttons=Array.from(event.currentTarget.querySelectorAll('button'));
 if((event.shiftKey && document.activeElement===buttons[0]) || (!event.shiftKey && document.activeElement===buttons.at(-1))) { event.preventDefault();(event.shiftKey?buttons.at(-1):buttons[0])?.focus(); }
}
let notificationTimer;
const sample = computed(() => getSample(sampleId.value));
const candidates = computed(() => sample.value.candidates.map(([id,confidence]) => ({ ...getSample(id), confidence })));
const examples = computed(() => exampleIds.map(getSample));
const similar = computed(() => samples.filter(item => item.type===sample.value.type || item.id===sample.value.id).slice(0,3));
const sidebar = [['image','图像诊断',Camera],['batch','批量诊断',ClipboardCheck],['history','历史记录',Clock3],['models','诊断模型',Hexagon],['pest','虫害识别',Bug],['inspection','田间巡查记录',ClipboardList]];
const tools = [['atlas','病虫害图谱',BookOpen],['cases','典型案例',Images],['faq','常见问题',CircleHelp]];
const currentTitle = computed(() => [...sidebar,...tools].find(item=>item[0]===view.value)?.[1] || '图像诊断');
const diagnosticView = computed(() => ['image','batch','pest'].includes(view.value));
function readSaved(key, fallback) { try { const value=JSON.parse(localStorage.getItem(key)); return Array.isArray(value)?value:fallback; } catch { return fallback; } }
const history = ref(readSaved('tea-diagnosis-history', initialHistory));
const inspections = ref(readSaved('tea-inspection-records', []));
const inspection = ref({plot:'3号地块',date:'2026-10-09',status:'发现病斑',notes:''});
const filteredHistory = computed(() => history.value.filter(row => `${row.fileName} ${getSample(row.sampleId).name} ${row.time}`.includes(historyQuery.value)));
function persist(key,value) { try { localStorage.setItem(key,JSON.stringify(value)); } catch { notify('本机存储空间不足，本次记录保留在当前页面'); } }
function notify(text) { notice.value=text; clearTimeout(notificationTimer); notificationTimer=setTimeout(()=>notice.value='',3200); }
function timestamp() { return new Date().toLocaleString('zh-CN',{timeZone:'Asia/Shanghai',hour12:false}); }
function addRecord(fileName,source='示例') {
 history.value.unshift({id:crypto.randomUUID(),sampleId:sampleId.value,fileName,time:timestamp(),source,confidence:sample.value.confidence});
 history.value=history.value.slice(0,100); persist('tea-diagnosis-history',history.value);
}
function clearUploads() { uploads.value.forEach(file=>URL.revokeObjectURL(file.url)); uploads.value=[]; activeUpload.value=0; if(input.value) input.value.value=''; }
function chooseSample(id, save=true) { clearUploads(); sampleId.value=id; resultState.value='sample'; error.value=''; if(save) addRecord(`${getSample(id).name}_示例.png`); }
function selectView(id) {
 view.value=id;
 if(id==='batch') inputMode.value='batch';
 if(id==='image') inputMode.value='single';
 if(id==='pest') { emit('mode-change','pest'); chooseSample('leafhopper',false); inputMode.value='single'; }
}
function openExample(item) { view.value=item.type==='虫害'?'pest':'image'; inputMode.value='single'; chooseSample(item.id); }
watch(()=>props.mode,mode=>{ view.value=mode==='pest'?'pest':'image'; inputMode.value='single'; chooseSample(mode==='pest'?'leafhopper':'anthracnose',false); });
async function loadFiles(list) {
 error.value=''; dragging.value=false;
 const files=Array.from(list || []), accepted=[], problems=[];
 const limit=inputMode.value==='batch'?20:1;
 for(const file of files.slice(0,limit)) {
  if(!['image/jpeg','image/png'].includes(file.type)) { problems.push(`${file.name}：仅支持 JPG、PNG 图片`); continue; }
  if(file.size>20*1024*1024) { problems.push(`${file.name}：单张图片不能超过20MB`); continue; }
  const url=URL.createObjectURL(file);
  try {
   await new Promise((resolve,reject)=>{ const image=new Image(); image.onload=resolve; image.onerror=reject; image.src=url; });
   accepted.push({id:crypto.randomUUID(),name:file.name,url,size:file.size});
  } catch { URL.revokeObjectURL(url); problems.push(`${file.name}：图片无法读取，请重新选择`); }
 }
 if(files.length>limit) problems.push(inputMode.value==='batch'?'一次最多预览20张图片':'单张模式仅预览第一张图片');
 if(accepted.length) { clearUploads(); uploads.value=accepted; resultState.value='pending'; }
 if(input.value) input.value.value='';
 error.value=problems.join('；');
}
function removeUpload(index) {
 URL.revokeObjectURL(uploads.value[index].url); uploads.value.splice(index,1); activeUpload.value=Math.min(activeUpload.value,Math.max(0,uploads.value.length-1));
 if(!uploads.value.length) resultState.value='sample';
}
function setInputMode(mode) { inputMode.value=mode; if(mode==='batch') view.value='batch'; else if(view.value==='batch') view.value='image'; }
function showDemo() { resultState.value='upload-demo'; addRecord(uploads.value[activeUpload.value]?.name || '上传图像','上传演示'); notify('已展示参考示例，未对上传图片进行真实识别'); }
const adviceRows = computed(() => {
 const type=sample.value.type;
 if(adviceTab.value==='综合防控措施') return [
  ['田间调查','调查病叶比例与虫口密度，记录发生位置',ScanLine],['物理防控','结合色板诱捕、人工清除和病叶清理',Bug],['生态调控','保护天敌，避免重复使用单一防控措施',Leaf],['效果跟踪','防控后7天复查，记录变化并调整措施',FileCheck2],['注意事项','依据田间调查结果确定是否需要用药',TriangleAlert],
 ];
 if(adviceTab.value==='农事管理建议' || type==='健康') return [
  ['茶园通风','合理修剪，保持茶园通风透光',Leaf],['田间卫生','清理病残叶、杂草，保持沟渠畅通',Sprout],['水肥管理','适量施肥与灌溉，避免积水和过量施氮',Droplets],['巡查频次','每3–5天巡查一次，雨后重点检查',CalendarDays],['记录反馈','记录叶片状态与发生地块，持续跟踪',FileCheck2],
 ];
 return [
  ['推荐产品',type==='虫害'?'适用茶园的生物防控产品（示例）':'生物农药A（枯草芽孢杆菌制剂，示例）',Sprout],
  ['施用时间',sample.value.risk==='高'?'未来3–5天重点巡查，把握适宜防控时机':'结合巡查情况，确定是否需要防控',CalendarDays],
  ['施用方法','叶面喷施，均匀覆盖叶片正反面',Plane],
  ['推荐剂量','演示：200–300倍液，实际依产品标签确定',FileCheck2],
  ['注意事项','避开高温强光和降雨，按产品标签规范施用',TriangleAlert],
 ];
});
const forecast = computed(() => ({ color:['#35e3a3'],tooltip:{trigger:'axis',backgroundColor:'#102d40',borderColor:'#29536b',textStyle:{color:'#edf7ff'},valueFormatter:value=>`${value}%`},grid:{left:32,right:14,top:24,bottom:30},xAxis:{type:'category',data:['未来1天','未来2天','未来3天'],axisLine:{lineStyle:{color:'#33566b'}},axisTick:{show:false},axisLabel:{color:'#b9cddd',fontSize:11}},yAxis:{type:'value',max:100,axisLabel:{color:'#b9cddd',fontSize:10,formatter:'{value}%'},splitLine:{lineStyle:{color:'#1a3b50',type:'dashed'}}},series:[{type:'bar',barWidth:30,data:sample.value.scores,itemStyle:{borderRadius:[5,5,0,0]},label:{show:true,position:'top',color:'#68e8bc',formatter:'{c}%'}}] }));
function download(text,name,type='text/plain;charset=utf-8') { const url=URL.createObjectURL(new Blob([text],{type})); const anchor=document.createElement('a');anchor.href=url;anchor.download=name;anchor.click();setTimeout(()=>URL.revokeObjectURL(url),1000); }
function exportPlan() { download(`茶园病虫害防控方案（演示）\n生成时间：${timestamp()}\n参考示例：${sample.value.name}\n示例置信度：${sample.value.confidence}%\n\n${adviceRows.value.map(([label,value])=>`${label}：${value}`).join('\n')}\n\n本方案基于示例数据，上传图片未进行真实模型识别。`,'茶园防控方案.txt'); }
function exportHistory() { const quote=value=>`"${String(value).replaceAll('"','""')}"`; download('\ufeff'+[['时间','文件名','结果','置信度','来源'],...filteredHistory.value.map(row=>[row.time,row.fileName,getSample(row.sampleId).name,`${row.confidence}%`,row.source])].map(row=>row.map(quote).join(',')).join('\r\n'),'诊断历史.csv','text/csv;charset=utf-8'); }
function saveInspection() {
 if(!inspection.value.notes.trim()) { notify('请填写田间观察记录'); return; }
 inspections.value.unshift({...inspection.value,id:crypto.randomUUID(),created:timestamp()});persist('tea-inspection-records',inspections.value);inspection.value.notes='';notify('巡查记录已保存到本机');
}
onBeforeUnmount(()=>{ clearUploads();clearTimeout(notificationTimer); });
const faqs = [
 ['怎样拍摄适合诊断的茶叶图片？','在自然光下拍摄，保持叶片清晰完整，避免强反光。建议同时拍摄叶片正面、背面和受害嫩梢。'],
 ['支持哪些图片格式与大小？','支持 JPG、PNG，单张不超过20MB。批量预览一次最多20张，图片保留在当前浏览器中。'],
 ['上传后会进行真实病虫害识别吗？','当前为前端展示原型。上传支持本地预览，“查看演示结果”展示参考样例，不会对上传图像进行真实推理。'],
 ['如何理解置信度和候选结果？','这里的数值来自演示数据，用于展示诊断界面。实际诊断应结合真实模型结果、田间调查及专家判断。'],
 ['历史记录保存在哪里？','演示历史和巡查记录保存在当前浏览器本机存储中；上传图片仅在当前页面预览，不上传到服务器。'],
];
</script>

<template>
 <main class="diagnosis-page">
  <div class="diagnosis-main-heading"><h2><span aria-hidden="true"/>病情/虫情诊断</h2></div>
  <aside class="diagnosis-sidebar">
   <nav aria-label="诊断功能"><button v-for="[id,label,icon] in sidebar" :key="id" :class="{active:view===id}" @click="selectView(id)"><component :is="icon"/><span>{{label}}</span></button></nav>
   <div class="diagnosis-side-divider"/><h2>相关工具</h2>
   <nav aria-label="诊断相关工具"><button v-for="[id,label,icon] in tools" :key="id" :class="{active:view===id}" @click="selectView(id)"><component :is="icon"/><span>{{label}}</span></button></nav>
   <div class="diagnosis-side-note"><Leaf/><strong>茶园诊断工作台</strong><span>诊断服务：待接入</span></div>
  </aside>
  <div v-if="diagnosticView" class="diagnosis-content">
   <div class="diagnosis-top">
    <section class="diagnosis-card diagnosis-input">
     <div class="diagnosis-card-heading"><h2><b>1</b>图像输入</h2></div>
     <div class="diagnosis-tabs"><button v-for="[id,label] in [['single','单张图像诊断'],['batch','批量图像诊断'],['drone','无人机遥感影像']]" :class="{active:inputMode===id}" @click="setInputMode(id)">{{label}}</button></div>
     <input ref="input" class="diagnosis-file-input" type="file" accept="image/jpeg,image/png" :multiple="inputMode==='batch'" aria-label="上传诊断图片" @change="loadFiles($event.target.files)"/>
     <div class="diagnosis-upload-zone" :class="{dragging,filled:uploads.length}" @dragover.prevent="dragging=true" @dragleave.prevent="dragging=false" @drop.prevent="loadFiles($event.dataTransfer.files)">
      <button v-if="!uploads.length" class="diagnosis-upload-button" @click="input.click()"><span class="diagnosis-cloud"><Cloud/><ArrowUp/></span><strong>{{inputMode==='drone'?'点击上传茶园航拍影像':inputMode==='batch'?'点击或拖拽上传多张图片':'点击上传茶叶图像'}}</strong><span>支持 JPG、PNG 格式，单张不超过20MB</span><small>{{inputMode==='batch'?'一次最多20张图片':'也可以将图片拖入此区域'}}</small></button>
      <template v-else><img class="diagnosis-upload-preview" :src="uploads[activeUpload].url" :alt="uploads[activeUpload].name"/><div class="diagnosis-upload-toolbar"><span :title="uploads[activeUpload].name">{{uploads[activeUpload].name}}</span><button @click="input.click()">更换图片</button><button @click="removeUpload(activeUpload)" aria-label="移除上传图片"><X/></button></div></template>
     </div>
     <p v-if="error" role="alert" class="diagnosis-error">{{error}}</p>
     <div v-if="uploads.length>1" class="diagnosis-upload-list"><button v-for="(file,index) in uploads" :class="{active:index===activeUpload}" @click="activeUpload=index"><img :src="file.url" :alt="file.name"/><small>{{index+1}}</small></button></div>
     <div v-if="uploads.length" class="diagnosis-upload-action"><small>{{uploads.length}}张图片 · 本地预览</small><button class="diagnosis-green-button" @click="showDemo">查看演示结果</button></div>
     <div class="diagnosis-example-heading"><strong>示例图像：</strong><span>点击体验诊断</span></div>
     <div class="diagnosis-examples"><button v-for="item in examples" :key="item.id" :class="{selected:sampleId===item.id && resultState==='sample'}" @click="chooseSample(item.id)"><img :src="item.thumbnail || item.image" :alt="item.name"/><span>{{item.shortName || item.name}}</span></button></div>
    </section>
    <section class="diagnosis-card diagnosis-results">
     <div class="diagnosis-card-heading"><h2><b>2</b>诊断结果</h2><span class="diagnosis-demo-tag">{{resultState==='pending'?'待诊断':resultState==='upload-demo'?'参考示例结果':'示例诊断'}}</span></div>
     <div v-if="resultState==='pending'" class="diagnosis-pending"><ScanLine/><h3>图片已准备，等待诊断</h3><p>上传图片可在左侧预览。当前可查看参考示例结果。</p><button class="diagnosis-green-button" @click="showDemo">查看演示结果</button></div>
     <template v-else>
      <p v-if="resultState==='upload-demo'" class="diagnosis-demo-message">上传图片仅用于本地预览；下方展示{{sample.name}}参考样例，未对上传图片进行真实识别。</p>
      <div class="diagnosis-result-main"><button class="diagnosis-result-image" @click="dialog={type:'image',title:sample.name+' · 示例图像',src:sample.image}"><img :src="sample.image" :alt="sample.name+'诊断示例'"/><span><ZoomIn/>查看大图</span></button><div class="diagnosis-result-summary" :class="{healthy:sample.type==='健康',pest:sample.type==='虫害'}"><div class="diagnosis-result-label"><strong>识别结果</strong><span>{{sample.type}}</span></div><h3>{{sample.name}}</h3><p class="diagnosis-confidence">置信度：<strong>{{sample.confidence.toFixed(1)}}%</strong></p><p class="diagnosis-description">{{sample.description}}</p></div></div>
      <div class="diagnosis-analysis-tools">
       <button v-for="[name,img] in [['病斑定位','location'],['病斑分割','segmentation'],['特征热力图','heatmap']]" class="diagnosis-analysis-tile" @click="sample.analysis ? dialog={type:'image',title:name+' · 示例',src:`/images/diagnosis/${img}.png`} : notify('当前示例暂无该项标注图像')"><strong>{{name}}</strong><img v-if="sample.analysis" :src="`/images/diagnosis/${img}.png`" :alt="name+'示例'"/><span v-else class="diagnosis-no-analysis"><ScanLine/><small>暂无标注图像</small></span></button>
       <div class="diagnosis-similar"><strong>相似案例</strong><div><button v-for="(item,index) in similar" @click="chooseSample(item.id)"><img :src="item.thumbnail || item.image" :alt="item.name"/><span>案例{{index+1}}</span></button><button class="diagnosis-case-next" aria-label="查看更多相似案例" @click="selectView('cases')"><ChevronRight/></button></div></div>
      </div>
     </template>
    </section>
   </div>
   <div v-if="resultState!=='pending'" class="diagnosis-bottom">
    <section class="diagnosis-card diagnosis-candidates"><div class="diagnosis-card-heading"><h2><b>3</b>多病虫害候选结果</h2></div><div class="diagnosis-candidate-table"><div class="diagnosis-candidate-head"><span>排名</span><span>病虫害名称</span><span>置信度</span></div><div v-for="(item,index) in candidates" class="diagnosis-candidate-row"><span :class="['diagnosis-rank',`rank-${index+1}`]">{{index+1}}</span><span class="diagnosis-candidate-name"><img :src="item.thumbnail || item.image" :alt="item.name"/><strong>{{item.name}}</strong></span><span class="diagnosis-candidate-score" :class="{first:index===0}">{{item.confidence.toFixed(1)}}%<span class="diagnosis-progress"><i :style="{width:`${Math.max(item.confidence,2)}%`}"/></span></span></div></div></section>
    <section class="diagnosis-card diagnosis-conditions"><div class="diagnosis-card-heading"><h2><b>4</b>发生条件分析</h2></div><div class="diagnosis-tabs"><button v-for="t in ['当前环境条件','未来风险预测']" :class="{active:conditionsTab===t}" @click="conditionsTab=t">{{t}}</button></div><div v-if="conditionsTab==='当前环境条件'" class="diagnosis-environment-grid"><div v-for="[label,value,icon,color] in [['气温',sample.temperature,Thermometer,'red'],['相对湿度',sample.humidity,Droplets,'blue'],['降雨量',sample.rain,CloudRain,'blue'],['叶面湿度',sample.wetness,Leaf,'green']]"><span :class="['diagnosis-condition-icon',color]"><component :is="icon"/></span><div><small>{{label}}</small><strong>{{value}}</strong></div></div></div><div v-else class="diagnosis-forecast"><Chart :option="forecast"/><small>未来3天发生风险 · 演示数据</small></div><div class="diagnosis-risk-box" :class="{low:sample.risk==='低',medium:sample.risk==='中'}"><h3><TriangleAlert/>发生风险评估<span>{{sample.risk}}风险</span></h3><p>{{sample.riskText}}</p></div></section>
    <section class="diagnosis-card diagnosis-advice"><div class="diagnosis-card-heading"><h2><b>5</b>防控建议</h2><button class="diagnosis-green-button" @click="dialog={type:'plan',title:'防控方案 · 演示'}">生成防控方案</button></div><div class="diagnosis-tabs diagnosis-advice-tabs"><button v-for="t in ['生物防控方案','综合防控措施','农事管理建议']" :class="{active:adviceTab===t}" @click="adviceTab=t">{{t}}</button></div><div class="diagnosis-advice-rows"><div v-for="[label,value,icon] in adviceRows"><span class="diagnosis-advice-icon"><component :is="icon"/></span><span>{{label}}</span><strong>{{value}}</strong></div></div></section>
   </div>
  </div>

  <div v-else class="diagnosis-content diagnosis-secondary">
   <div class="diagnosis-page-heading"><div><span>茶园智慧防控 / 诊断工作台</span><h2>{{currentTitle}}</h2></div><button class="diagnosis-light-button" @click="selectView('image')"><ArrowLeft/>返回图像诊断</button></div>
   <template v-if="view==='history'"><div class="diagnosis-history-stats"><div><span>诊断记录</span><strong>{{history.length}}<small>条</small></strong></div><div><span>病害示例</span><strong>{{history.filter(row=>getSample(row.sampleId).type==='病害').length}}<small>条</small></strong></div><div><span>虫害示例</span><strong>{{history.filter(row=>getSample(row.sampleId).type==='虫害').length}}<small>条</small></strong></div></div><section class="diagnosis-card diagnosis-records"><div class="diagnosis-record-toolbar"><label><Search/><input v-model="historyQuery" placeholder="搜索文件、诊断结果或时间" aria-label="搜索诊断历史"/></label><button class="diagnosis-green-button" @click="exportHistory"><Download/>导出记录</button></div><div class="diagnosis-table-scroll"><table><thead><tr><th>诊断时间</th><th>图像文件</th><th>诊断结果</th><th>置信度</th><th>来源</th><th>操作</th></tr></thead><tbody><tr v-for="row in filteredHistory" :key="row.id"><td>{{row.time}}</td><td>{{row.fileName}}</td><td><img :src="getSample(row.sampleId).thumbnail || getSample(row.sampleId).image"/>{{getSample(row.sampleId).name}}</td><td>{{row.confidence}}%</td><td><span class="diagnosis-demo-tag">{{row.source}}</span></td><td><button @click="selectView('image');chooseSample(row.sampleId,false)">查看结果</button></td></tr></tbody></table><p v-if="!filteredHistory.length" class="diagnosis-empty">暂无匹配记录</p></div><p class="diagnosis-local-note">记录保存在本机浏览器，上传演示记录不包含原始图片。</p></section></template>
   <template v-else-if="view==='models'"><div class="diagnosis-model-grid"><section v-for="[title,icon,text] in [['病害诊断模型',Leaf,'炭疽病、茶轮斑病、茶云纹叶枯病'],['虫害识别模型',Bug,'茶小绿叶蝉、茶尺蠖等常见害虫'],['遥感分析模型',Plane,'茶园航拍影像、地块风险分析']]" class="diagnosis-card diagnosis-model"><component :is="icon"/><span class="diagnosis-demo-tag">待接入</span><h3>{{title}}</h3><p>{{text}}</p><div><span>运行状态</span><strong>使用前端演示数据</strong></div><button class="diagnosis-light-button" @click="selectView(title==='虫害识别模型'?'pest':'image')">查看诊断演示<ChevronRight/></button></section></div><section class="diagnosis-card diagnosis-service-note"><MonitorCheck/><div><h3>诊断服务状态</h3><p>真实识别服务尚未连接。当前可通过示例图像体验结果分析与方案生成。</p></div></section></template>
   <template v-else-if="view==='atlas' || view==='cases'"><div class="diagnosis-atlas-grid"><section v-for="item in (view==='cases'?samples.filter(s=>s.type!=='健康'):samples)" class="diagnosis-card diagnosis-atlas-card"><img :src="item.image" :alt="item.name"/><div><span class="diagnosis-type-tag" :class="item.type==='虫害'?'pest':item.type==='健康'?'healthy':''">{{item.type}}</span><h3>{{item.name}}</h3><p>{{item.description}}</p><button class="diagnosis-light-button" @click="openExample(item)">查看诊断示例<ChevronRight/></button></div></section></div></template>
   <template v-else-if="view==='faq'"><section class="diagnosis-card diagnosis-faq"><details v-for="([question,answer],index) in faqs" :open="index===0"><summary><CircleHelp/>{{question}}<ChevronRight/></summary><p>{{answer}}</p></details></section></template>
   <template v-else-if="view==='inspection'"><section class="diagnosis-card diagnosis-inspection-form"><h3>新增巡查记录</h3><form @submit.prevent="saveInspection"><label>巡查地块<select v-model="inspection.plot"><option v-for="p in 5">{{p}}号地块</option></select></label><label>巡查日期<input v-model="inspection.date" type="date" required/></label><label>叶片状态<select v-model="inspection.status"><option>发现病斑</option><option>发现虫害</option><option>叶片正常</option></select></label><label class="diagnosis-inspection-notes">田间观察<textarea v-model="inspection.notes" placeholder="记录病斑、虫口密度或茶树长势等观察结果" required/></label><button class="diagnosis-green-button" type="submit"><Check/>保存巡查记录</button></form></section><section class="diagnosis-card diagnosis-inspection-list"><h3>巡查记录 <small>{{inspections.length}}条</small></h3><article v-for="row in inspections" :key="row.id"><div><strong>{{row.plot}} · {{row.status}}</strong><span>{{row.date}}</span></div><p>{{row.notes}}</p></article><p v-if="!inspections.length" class="diagnosis-empty">暂无巡查记录，填写观察结果后保存到本机。</p></section></template>
  </div>
  <Transition name="select-menu"><div v-if="notice" class="diagnosis-toast" role="status"><Check/>{{notice}}</div></Transition>
  <div v-if="dialog" class="diagnosis-dialog-backdrop" @click.self="dialog=null" @keydown.esc="dialog=null"><section class="diagnosis-dialog" role="dialog" aria-modal="true" :aria-label="dialog.title" @keydown.tab="trapDialogFocus"><header><h2>{{dialog.title}}</h2><button ref="dialogClose" aria-label="关闭诊断弹窗" @click="dialog=null"><X/></button></header><template v-if="dialog.type==='image'"><img class="diagnosis-dialog-image" :src="dialog.src" :alt="dialog.title"/></template><template v-else><div class="diagnosis-plan-summary"><Check/><div><strong>{{sample.name}} · 防控建议</strong><p>基于参考示例生成，供展示与方案流程体验。</p></div></div><div v-for="[label,value] in adviceRows" class="diagnosis-plan-row"><span>{{label}}</span><strong>{{value}}</strong></div><button class="diagnosis-green-button" @click="exportPlan"><Download/>导出方案</button></template></section></div>
 </main>
</template>
