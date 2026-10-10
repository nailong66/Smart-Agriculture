<script setup>
import { computed, onBeforeUnmount, onMounted, ref } from 'vue';
import { Leaf, House, Radar, Bug, Sprout, ShieldCheck, ChartNoAxesCombined, Database, Settings, CloudSun, UserRound, MapPin, ArrowUpRight, ChevronRight, Plus, Minus, LocateFixed, Timer, Plane as Drone, ClipboardCheck, TriangleAlert, Camera, Thermometer, Radio, Wind, X, Download, Check } from 'lucide-vue-next';
import Chart from './Chart.vue';
import SelectMenu from './SelectMenu.vue';
import { cities } from './cities';
import DiagnosisPage from './DiagnosisPage.vue';
const readRoute = () => window.location.hash.startsWith('#/diagnosis') ? (window.location.hash.includes('pests') ? 'pests' : 'diagnosis') : 'home';
const route = ref(readRoute());
const isDiagnosis = computed(() => route.value !== 'home');
const risk = ref('病害风险'), env = ref('虫害指数'), recognition = ref('病害识别'), trend = ref('虫害'), period = ref('近7天'), alertTab = ref('病害预警'), selected = ref(3), stage = ref(0), zoom = ref(1), garden = ref('示范茶园'), disease = ref('炭疽病'), date = ref('2026-09-10'), modal = ref(null), generated = ref(false);
const city = ref('武汉市');
const weather = computed(() => cities.find(item => item.value === city.value));
const gardens = [
 { value:'示范茶园', label:'示范茶园', subtitle:'1,250亩 · 24个监测点' },
 { value:'生态茶园', label:'生态茶园', subtitle:'860亩 · 18个监测点' },
];
const diseaseOptions = [
 { value:'炭疽病', label:'炭疽病' },
 { value:'茶轮斑病', label:'茶轮斑病' },
 { value:'茶尺蠖', label:'茶尺蠖' },
];
const navs = [['首页',House],['监测预警',Radar],['病情/虫情诊断',Leaf],['防控决策',ShieldCheck],['防效评估',ChartNoAxesCombined],['数据中心',Database],['系统管理',Settings]];
const entries = [['实时监测',Radar,'green'],['病情诊断',Leaf,'green'],['虫情诊断',Bug,'blue'],['防控决策',ShieldCheck,'orange'],['防效评估',ChartNoAxesCombined,'green'],['数据分析',Database,'purple']];
const photos = computed(() => recognition.value === '病害识别' ? [['healthy','正常叶片',''],['disease','炭疽病','92%'],['blight','茶轮斑病','88%'],['insect','小绿叶蝉','90%'],['worm','茶尺蠖','86%']] : [['insect','小绿叶蝉','90%'],['worm','茶尺蠖','86%'],['healthy','正常叶片','98%'],['disease','受害叶片','92%'],['blight','疑似虫害','88%']]);
const alerts = computed(() => alertTab.value === '病害预警' ? [['disease','高','茶炭疽病发生风险高','2026-09-10 08:30',3],['insect','中','茶小绿叶蝉虫口密度上升','2026-09-09 14:20',5],['blight','中','茶轮斑病发生风险中','2026-09-08 10:05',2],['worm','低','茶尺蠖发生风险较低','2026-09-07 16:40',4]] : [['insect','高','小绿叶蝉密度超过阈值','2026-09-10 09:10',3],['worm','中','茶尺蠖活动频率上升','2026-09-09 15:20',5],['insect','低','诱捕数量保持稳定','2026-09-08 10:05',2]]);
const level = computed(() => selected.value === 3 ? '高风险' : [2,5].includes(selected.value) ? '中风险' : '低风险');
const colors = ['#ffb62b','#4887ff','#3cdbdc','#45e997'];
const days = computed(() => period.value === '近30天' ? ['08-11','08-16','08-21','08-26','08-31','09-05','09-10'] : period.value === '本季度' ? ['7月初','7月中','8月初','8月中','9月初','9月中','9月末'] : ['09-10','09-11','09-12','09-13','09-14','09-15','09-16']);
function chartOption(labels, series, max = 40) {
 return { animationDuration: 450, color: colors, tooltip: { trigger:'axis', backgroundColor:'#102d40', borderColor:'#29536b', textStyle:{color:'#edf7ff'} }, legend:{ top:5, textStyle:{color:'#bfcedc',fontSize:10}, itemWidth:13,itemHeight:6 }, grid:{left:36,right:20,top:48,bottom:27}, xAxis:{type:'category',data:labels,axisLabel:{color:'#b9cddd',fontSize:10},axisLine:{lineStyle:{color:'#33566b'}},axisTick:{show:false}}, yAxis:{type:'value',max,splitNumber:4,axisLabel:{color:'#b9cddd',fontSize:10},splitLine:{lineStyle:{color:'#1a3b50',type:'dashed'}}},series:series.map((s,i)=>({type:'line',smooth:true,symbol:'circle',symbolSize:6,lineStyle:{width:2},...s})) };
}
const environmentOption = computed(() => chartOption(['09-10','09-11','09-12','09-13','09-14','09-15','09-16'], env.value === '环境因子' ? [{name:'温度(℃)',data:[29,27,28,33,30,25,29]},{name:'湿度(%)',data:[65,87,72,57,71,62,59]},{name:'叶面湿度(%)',data:[45,69,41,36,40,31,35]}] : env.value === '病害指数' ? [{name:'炭疽病',data:[21,28,24,32,27,25,31]},{name:'茶轮斑病',data:[14,19,17,21,19,16,15]},{name:'叶枯病',data:[8,12,10,14,11,9,10]}] : [{name:'温度(℃)',data:[29,27,28,33,30,25,29]},{name:'湿度(%)',data:[21,30,25,18,24,20,18]},{name:'虫口密度(头/叶)',data:[13,23,16,13,14,11,12]}],env.value === '环境因子' ? 100 : 40));
const trendOption = computed(() => chartOption(days.value,[{name:trend.value === '虫害' ? '虫口密度实测' : '病害指数实测',type:'bar',barWidth:14,itemStyle:{color:'#53e9b9'},data:[6,7,6.5,7,8,8,6.5]},{name:'密度预测',data:[5,7,7.5,6,7,6.8,6],lineStyle:{type:'dashed',color:'#48de82'},itemStyle:{color:'#48de82'}},{name:'平均气温',data:[8,12,11,11,14,10,11],itemStyle:{color:'#ffb62b'}},{name:'相对湿度',data:[6.5,8,8.5,9,10,12,15],itemStyle:{color:'#4887ff'}}],20));
const effectOption = computed(() => chartOption(['施药前','7天','14天','21天','28天'],[{name:'病害发生率',data:[70,55,43,35,31],itemStyle:{color:'#ff685b'}},{name:'虫口密度',data:[58,40,28,22,18],itemStyle:{color:'#48e39b'}}],80));
const advice = computed(() => [['最佳防控时间',level.value === '高风险' ? '未来3–5天（9月11日–9月15日）' : '未来5–7天，持续监测',Timer],['推荐生物农药','生物农药A（枯草芽孢杆菌制剂）',Sprout],['施用方式','无人机变量喷施，均匀覆盖',Drone],['推荐剂量','200–300倍液，间隔7–10天',ClipboardCheck],['预计防效','70%–85%',ChartNoAxesCombined],['注意事项','避免强降雨，选择晴朗或多云天气施用',TriangleAlert]]);
function navigate(view) { route.value=view; modal.value=null;window.location.hash=view==='home'?'/':view==='pests'?'/diagnosis/pests':'/diagnosis';window.scrollTo({top:0}); }
function syncRoute() { route.value=readRoute(); modal.value=null; }
onMounted(()=>window.addEventListener('hashchange',syncRoute));
onBeforeUnmount(()=>window.removeEventListener('hashchange',syncRoute));
function open(title) {
 if(title==='首页') navigate('home');
 else if(title==='病情诊断' || title==='病情/虫情诊断') navigate('diagnosis');
 else if(title==='虫情诊断') navigate('pests');
 else modal.value = title;
}
function download() { const blob = new Blob([JSON.stringify({garden:garden.value,date:date.value,plot:selected.value,risk:level.value,advice:advice.value.map(x=>({label:x[0],value:x[1]}))},null,2)],{type:'application/json'}); const url=URL.createObjectURL(blob); const a=document.createElement('a');a.href=url;a.download='tea-garden-plan.json';a.click();URL.revokeObjectURL(url); }
</script>

<template>
 <header class="topbar" :class="{'topbar--diagnosis':isDiagnosis}">
  <div class="brand"><Sprout/><h1>欧标茶园病虫害智慧防控</h1></div>
  <nav class="platform-nav" aria-label="平台导航"><button v-for="[name,icon] in navs" :key="name" :class="{active:isDiagnosis?name==='病情/虫情诊断':name==='首页'}" @click="open(name)"><component :is="icon"/><span>{{name}}</span></button></nav>
  <div class="weather"><CloudSun class="weather-icon"/><SelectMenu v-model="city" :options="cities" label="选择城市" id="city" variant="city" searchable note="天气为演示数据"/><strong>{{weather.temperature}}°C</strong></div><div class="header-date">2026年9月10日<small>星期四</small></div><button class="user icon-button" title="用户信息" @click="open('系统管理')"><UserRound/></button>
 </header>
 <main v-if="!isDiagnosis" class="dashboard">
  <aside class="left-column">
   <section class="panel overview"><div class="panel-heading"><h2>茶园概况</h2><SelectMenu v-model="garden" :options="gardens" label="选择茶园" id="garden"><template #icon><Leaf/></template></SelectMenu></div>
    <div class="stats"><div><span class="round green"><Leaf/></span><div><small>茶园面积</small><strong>{{garden==='示范茶园' ? '1,250' : '860'}} <em>亩</em></strong></div></div><div><span class="round green"><MapPin/></span><div><small>监测点位</small><strong>{{garden==='示范茶园' ? '24' : '18'}} <em>个</em></strong></div></div><div><span class="round orange"><Sprout/></span><div><small>当前病害风险</small><strong class="yellow">中等</strong></div></div><div><span class="round blue"><Bug/></span><div><small>当前虫害风险</small><strong class="yellow">偏高</strong></div></div></div>
   </section>
   <section class="panel shortcuts"><div class="panel-heading"><h2>快速入口</h2></div><div class="entry-grid"><button v-for="[name,icon,color] in entries" @click="open(name)"><span :class="['round',color]"><component :is="icon"/></span><span>{{name}}</span><ArrowUpRight class="entry-arrow"/></button></div></section>
   <section class="panel alerts"><div class="panel-heading"><h2>预警信息</h2><button class="more" @click="open('全部预警')">更多<ChevronRight/></button></div><div class="tabs"><button v-for="t in ['病害预警','虫害预警']" :class="{active:alertTab===t,red:alertTab===t}" @click="alertTab=t">{{t}}</button></div><div class="alert-list"><button v-for="a in alerts" @click="selected=a[4];open('预警详情')"><img :src="`/images/${a[0]}.png`"/><span :class="['badge',a[1]==='高'?'high':a[1]==='中'?'medium':'low']">{{a[1]}}</span><div><strong :class="a[1]==='高'?'red-text':a[1]==='中'?'yellow':'cyan'">{{a[2]}}</strong><small>{{a[3]}}<span>{{a[4]}}号地块</span></small></div></button></div></section>
   <section class="panel devices"><div class="panel-heading"><h2>设备状态</h2><button class="more" @click="open('设备状态')">更多<ChevronRight/></button></div><div class="device-list"><button v-for="[name,icon] in [['便携式光谱仪',Radio],['气象站',Wind],['田间相机',Camera],['虫情测报灯',Radar],['土壤墒情监测',Thermometer]]" @click="open(name)"><component :is="icon"/><span>{{name}}</span><em><i/>在线</em><small v-if="name==='便携式光谱仪'">电量 85%</small></button></div></section>
  </aside>
  <div class="center-column">
   <section class="panel map-panel"><div class="panel-heading"><h2>茶园病虫害监测与预警</h2><div class="map-selects"><SelectMenu v-model="disease" :options="diseaseOptions" label="选择病虫害" id="map-disease" variant="map"/><input v-model="date" type="date"/></div></div>
    <div class="map"><div class="map-image" :style="{transform:`scale(${zoom})`}"><img src="/images/garden-clean.png" alt="茶园航拍及五个地块风险分布"/>
     <button v-for="p in [1,2,3,4,5]" :class="['plot',`plot-${p}`,{selected:selected===p}]" :aria-pressed="selected===p" @click="selected=p"><strong>{{p}}号地块</strong><span>{{p===3?'高风险':[2,5].includes(p)?'中风险':'低风险'}}</span></button>
    </div><div class="tabs map-tabs"><button v-for="t in ['病害风险','虫害风险','综合风险']" :class="{active:risk===t}" @click="risk=t">{{t}}</button></div>
     <div class="map-legend"><strong>风险等级</strong><span><i class="risk-high"/>高风险</span><span><i class="risk-medium"/>中风险</span><span><i class="risk-low"/>低风险</span></div>
     <div class="map-caption"><i/>{{risk}} · {{date}}<span>{{garden==='示范茶园'?24:18}}个监测点在线</span></div><div class="map-controls"><button title="放大地图" :disabled="zoom>=1.6" @click="zoom=Math.min(zoom+.15,1.6)"><Plus/></button><button title="缩小地图" :disabled="zoom<=1" @click="zoom=Math.max(zoom-.15,1)"><Minus/></button><button title="重置视图" @click="zoom=1;selected=3"><LocateFixed/></button></div>
    </div>
   </section>
   <section class="panel trend"><div class="panel-heading"><h2>病虫害发生发展趋势</h2><div class="tabs compact"><button v-for="t in ['病害','虫害']" :class="{active:trend===t}" @click="trend=t">{{t}}</button></div><div class="tabs compact"><button v-for="t in ['近7天','近30天','本季度']" :class="{active:period===t}" @click="period=t">{{t}}</button></div></div><Chart :option="trendOption"/></section>
  </div>
  <div class="right-column">
   <section class="panel environment"><div class="panel-heading"><h2>实时环境与病虫害监测</h2><span class="live-dot" title="监测点在线"/></div><div class="tabs"><button v-for="t in ['环境因子','病害指数','虫害指数']" :class="{active:env===t}" @click="env=t">{{t}}</button></div><Chart :option="environmentOption"/></section>
   <section class="panel recognition"><div class="panel-heading"><h2>近期影像与识别结果</h2><button class="more" @click="open('影像识别记录')">更多<ChevronRight/></button></div><div class="tabs"><button v-for="t in ['病害识别','虫害识别']" :class="{active:recognition===t}" @click="recognition=t">{{t}}</button></div><div class="photo-grid"><button v-for="[img,label,confidence] in photos" @click="open(label+' · 识别结果')"><img :src="`/images/${img}.png`" :alt="label"/><strong>{{label}}</strong><small>{{confidence ? '置信度：'+confidence : '健康状态良好'}}</small></button></div></section>
   <section class="panel advice"><div class="panel-heading"><h2><Sprout class="leaf-mark"/>智能防控决策建议</h2><button class="more" @click="open('防控方案详情')">查看详情<ChevronRight/></button></div><div class="advice-body"><div class="advice-title"><strong>当前地块：{{selected}}号地块（{{level}}）</strong><button class="primary" @click="generated=true;open('防控方案详情')">{{generated?'查看生成方案':'一键生成方案'}}</button></div><div class="advice-grid"><div v-for="[label,value,icon] in advice"><span class="advice-icon"><component :is="icon"/></span><div><small>{{label}}</small><strong>{{value}}</strong></div></div></div></div></section>
  </div>
  <section class="panel feedback"><div class="feedback-photos"><div class="panel-heading"><h2>防控效果评估与反馈</h2><div class="steps"><button v-for="(s,i) in ['防控前','防控中','防控后']" :class="{current:stage===i}" @click="stage=i"><b>{{i+1}}</b>{{s}}</button></div></div><div class="comparison"><button v-for="[img,label] in [['before','施药前（9月10日）'],['day7','施药后7天（9月17日）'],['day14','施药后14天（9月24日）'],['day28','施药后28天（10月08日）']]" @click="open(label+' · 田间影像')"><img :src="`/images/${img}.png`" :alt="label"/><span>{{label}}</span></button></div></div><div class="metrics"><h3>病虫害防控评估结果</h3><div><p>病害发生率下降<strong>{{stage===0?'68':stage===1?'52':'76'}}% ↓</strong></p><p>虫口密度下降<strong>{{stage===0?'72':stage===1?'61':'82'}}% ↓</strong></p></div><button class="primary" @click="open('反馈并优化模型')">反馈并优化模型</button></div><div class="effect"><h3>历史防效对比</h3><Chart :option="effectOption"/></div></section>
 </main>
 <KeepAlive><DiagnosisPage v-if="isDiagnosis" :mode="route==='pests'?'pest':'disease'" @mode-change="navigate($event==='pest'?'pests':'diagnosis')"/></KeepAlive>
 <div v-if="modal" class="modal-backdrop" @click.self="modal=null"><section class="modal"><div class="panel-heading"><h2>{{modal}}</h2><button class="icon-button" title="关闭" @click="modal=null"><X/></button></div><template v-if="modal.includes('方案') || modal==='防控决策'"><div class="modal-status"><Check/>{{garden}} · {{selected}}号地块 · {{level}}</div><div class="plan-row" v-for="[label,value] in advice"><span>{{label}}</span><strong>{{value}}</strong></div><button class="primary" @click="download"><Download/>导出防控方案</button></template><template v-else-if="modal.includes('预警')"><div class="plan-row" v-for="a in alerts"><img :src="`/images/${a[0]}.png`"/><div><strong>{{a[2]}}</strong><p>{{a[3]}} · {{a[4]}}号地块</p></div><button @click="selected=a[4];modal=null">定位地块</button></div></template><template v-else-if="modal.includes('识别') || modal.includes('影像')"><div class="modal-photos"><img v-for="[img,label] in photos" :src="`/images/${img}.png`" :alt="label"/></div><p>最近识别时间：{{date}} 08:30</p><div class="plan-row"><span>识别结果</span><strong>茶炭疽病 · 置信度 92.3%</strong></div><div class="plan-row"><span>关联地块</span><strong>{{selected}}号地块</strong></div></template><template v-else-if="modal==='反馈并优化模型'"><label class="field">防控效果评价<select><option>效果良好</option><option>效果一般</option><option>需要调整方案</option></select></label><label class="field">田间反馈<textarea placeholder="填写田间观察结果"/></label><button class="primary" @click="modal='反馈已提交'">提交反馈</button></template><template v-else><div class="modal-status"><Radio/>{{garden}} · {{date}}</div><div class="plan-row"><span>监测设备</span><strong>24台在线 / 24台</strong></div><div class="plan-row"><span>当前气温 / 湿度</span><strong>26.8°C / 87%</strong></div><div class="plan-row"><span>重点关注地块</span><strong>{{selected}}号地块 · {{level}}</strong></div><Chart :option="environmentOption"/><p class="demo-note">演示数据，尚未连接实时设备与诊断服务。</p></template></section></div>
</template>
