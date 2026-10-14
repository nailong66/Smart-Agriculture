<script setup>
import { computed, nextTick, onBeforeUnmount, onMounted, ref, watch } from 'vue';
import { Leaf, House, Radar, Bug, Sprout, ShieldCheck, ChartNoAxesCombined, Database, Settings, CloudSun, UserRound, MapPin, ArrowUpRight, ChevronRight, ChevronDown, LogOut, Timer, Plane as Drone, ClipboardCheck, TriangleAlert, Radio, X, Download, Check } from 'lucide-vue-next';
import Chart from './Chart.vue';
import SelectMenu from './SelectMenu.vue';
import { cities } from './cities';
import DiagnosisPage from './DiagnosisPage.vue';
import LastYearPanel from './LastYearPanel.vue';
import GardenMap from './GardenMap.vue';
import DeviceStatus from './DeviceStatus.vue';
import MonitoringPage from './MonitoringPage.vue';
import DecisionPage from './DecisionPage.vue';
import EvaluationPage from './EvaluationPage.vue';
import DataCenterPage from './DataCenterPage.vue';
import SystemManagementPage from './SystemManagementPage.vue';
import LoginPage from './LoginPage.vue';
import { roles, systemState, canRole, recordLog } from './systemData';
import { readDemoSession, saveDemoSession, clearDemoSession } from './demoAuth';
import { monitoringPointCount, onlineMonitoringPointCount } from './monitoringData';
import { getPlotRisk, hazardOptions } from './gardenPlots';
import { diseaseAlerts, pestAlerts } from './alerts';
import { teaImages } from './images';
const readRoute = () => window.location.hash.startsWith('#/system') ? 'system' : window.location.hash.startsWith('#/data-center') ? 'data-center' : window.location.hash.startsWith('#/evaluation') ? 'evaluation' : window.location.hash.startsWith('#/decision') ? 'decision' : window.location.hash.startsWith('#/monitoring') ? 'monitoring' : window.location.hash.startsWith('#/diagnosis') ? (window.location.hash.includes('pests') ? 'pests' : 'diagnosis') : 'home';
const session = ref(readDemoSession()), accountOpen = ref(false), accountRef = ref();
const sessionRole = computed(() => roles.find(item => item.value === session.value?.role));
const routeByNav = {'首页':'home','监测预警':'monitoring','病情/虫情诊断':'diagnosis','防控决策':'decision','防效评估':'evaluation','数据中心':'data-center','系统管理':'system'};
function canNavigate(view) {
 if(!session.value) return false;
 const key = ['diagnosis','pests'].includes(view) ? 'upload' : ['decision','evaluation'].includes(view) ? 'tasks' : 'view';
 return canRole(session.value.role,key);
}
function login(value) { session.value=value;saveDemoSession(value);if(!canNavigate(route.value)) navigate('home'); }
function logout() { recordLog('退出登录','智慧防控平台',session.value?.username);session.value=null;clearDemoSession();accountOpen.value=false;modal.value=null;decisionContext.value=null;route.value='home';window.location.hash='/';window.scrollTo({top:0}); }
function dismissAccount(event) { if(event.type==='keydown') { if(event.key==='Escape') accountOpen.value=false; } else if(!accountRef.value?.contains(event.target)) accountOpen.value=false; }
watch(()=>systemState.users,()=>{
 if(!session.value) return;
 const user=systemState.users.find(item=>item.username===session.value.username);
 if(!user || user.status!=='enabled') { logout();return; }
 session.value={...session.value,name:user.name,role:user.username==='admin'?session.value.role:user.role,scope:user.username==='admin' && session.value.role==='collector'?[1,2,3,4]:user.scope};saveDemoSession(session.value);
 if(!canNavigate(route.value)) navigate('home');
},{deep:true});
const route = ref(readRoute());
const isDiagnosis = computed(() => ['diagnosis', 'pests'].includes(route.value));
const activeNav = computed(() => isDiagnosis.value ? '病情/虫情诊断' : route.value === 'system' ? '系统管理' : route.value === 'monitoring' ? '监测预警' : route.value === 'decision' ? '防控决策' : route.value === 'evaluation' ? '防效评估' : route.value === 'data-center' ? '数据中心' : '首页');
const risk = ref('病害风险'), env = ref('虫害指数'), recognition = ref('病害识别'), trend = ref('虫害'), period = ref('近7天'), alertTab = ref('病害预警'), selected = ref(4), garden = ref('示范茶园'), disease = ref('茶饼病'), date = ref('2026-09-10'), modal = ref(null);
const mapRef = ref();
const decisionContext = ref(null);
const city = ref('武汉市');
const weather = computed(() => cities.find(item => item.value === city.value));
const gardens = [
 { value:'示范茶园', label:'示范茶园', subtitle:`1,250亩 · ${monitoringPointCount}个监测点` },
 { value:'生态茶园', label:'生态茶园', subtitle:`860亩 · ${monitoringPointCount}个监测点` },
];
const navs = [['首页',House],['监测预警',Radar],['病情/虫情诊断',Leaf],['防控决策',ShieldCheck],['防效评估',ChartNoAxesCombined],['数据中心',Database],['系统管理',Settings]];
const entries = [['监测预警',Radar,'green'],['病情/虫情诊断',Leaf,'green'],['防控决策',ShieldCheck,'orange'],['防效评估',ChartNoAxesCombined,'green'],['数据中心',Database,'purple']];
const visibleNavs = computed(()=>navs.filter(([name])=>canNavigate(routeByNav[name])));
const visibleEntries = computed(()=>entries.filter(([name])=>canNavigate(routeByNav[name])));
const recognitionImages = {
 '病害识别': [
  { image:teaImages.normalLeaf, label:'正常叶片', confidence:'98%' },
  { image:teaImages.teaBlister, label:'茶饼病', confidence:'94%' },
  { image:teaImages.teaRingSpot, label:'茶轮斑病', confidence:'88%' },
  { image:teaImages.teaAnthracnose, label:'茶炭疽病', confidence:'92%' },
 ],
 '虫害识别': [
  { image:teaImages.normalLeaf, label:'正常叶片', confidence:'98%' },
  { image:teaImages.teaLeafhopper, label:'小绿叶蝉', confidence:'90%' },
  { image:teaImages.teaGeometrid, label:'茶尺蠖', confidence:'86%' },
  { image:teaImages.blackSpinyWhitefly, label:'黑刺粉虱', confidence:'91%' },
 ],
};
const photos = computed(() => recognitionImages[recognition.value]);
const activeRecognition = ref(null);
const modalPhotos = computed(() => activeRecognition.value ? [activeRecognition.value] : photos.value);
const alerts = computed(() => alertTab.value === '病害预警' ? diseaseAlerts : pestAlerts);
const level = computed(() => getPlotRisk(selected.value, risk.value));
function setRisk(mode) {
 risk.value = mode;
 if(mode==='综合风险') return;
 const type = mode==='虫害风险' ? 'pest' : 'disease';
 if(hazardOptions.find(item=>item.value===disease.value)?.type!==type) disease.value=type==='pest'?'茶小绿叶蝉':'茶饼病';
}
function setHazard(hazard) {
 disease.value=hazard;
 if(risk.value!=='综合风险') risk.value=hazardOptions.find(item=>item.value===hazard)?.type==='pest'?'虫害风险':'病害风险';
}
async function locatePlot(id, mode, hazard) {
 if(mode) setRisk(mode);
 if(hazard) setHazard(hazard);
 selected.value=id;
 modal.value=null;
 await nextTick();
 mapRef.value?.showPlot(id);
 document.querySelector('.map-panel')?.scrollIntoView({behavior:'smooth',block:'center'});
}
const colors = ['#ffb62b','#4887ff','#3cdbdc','#45e997'];
const days = computed(() => period.value === '近30天' ? ['08-11','08-16','08-21','08-26','08-31','09-05','09-10'] : period.value === '本季度' ? ['7月初','7月中','8月初','8月中','9月初','9月中','9月末'] : ['09-10','09-11','09-12','09-13','09-14','09-15','09-16']);
function chartOption(labels, series, max = 40) {
 return { animationDuration: 450, color: colors, tooltip: { trigger:'axis', backgroundColor:'#102d40', borderColor:'#29536b', textStyle:{color:'#edf7ff'} }, legend:{ top:5, textStyle:{color:'#bfcedc',fontSize:10}, itemWidth:13,itemHeight:6 }, grid:{left:36,right:20,top:48,bottom:27}, xAxis:{type:'category',data:labels,axisLabel:{color:'#b9cddd',fontSize:10},axisLine:{lineStyle:{color:'#33566b'}},axisTick:{show:false}}, yAxis:{type:'value',max,splitNumber:4,axisLabel:{color:'#b9cddd',fontSize:10},splitLine:{lineStyle:{color:'#1a3b50',type:'dashed'}}},series:series.map((s,i)=>({type:'line',smooth:true,symbol:'circle',symbolSize:6,lineStyle:{width:2},...s})) };
}
const environmentOption = computed(() => chartOption(['09-10','09-11','09-12','09-13','09-14','09-15','09-16'], env.value === '环境因子' ? [{name:'温度(℃)',data:[29,27,28,33,30,25,29]},{name:'湿度(%)',data:[65,87,72,57,71,62,59]},{name:'叶面湿度(%)',data:[45,69,41,36,40,31,35]}] : env.value === '病害指数' ? [{name:'炭疽病',data:[21,28,24,32,27,25,31]},{name:'茶轮斑病',data:[14,19,17,21,19,16,15]},{name:'叶枯病',data:[8,12,10,14,11,9,10]}] : [{name:'温度(℃)',data:[29,27,28,33,30,25,29]},{name:'湿度(%)',data:[21,30,25,18,24,20,18]},{name:'虫口密度(头/叶)',data:[13,23,16,13,14,11,12]}],env.value === '环境因子' ? 100 : 40));
const trendOption = computed(() => chartOption(days.value,[{name:trend.value === '虫害' ? '虫口密度实测' : '病害指数实测',type:'bar',barWidth:14,itemStyle:{color:'#53e9b9'},data:[6,7,6.5,7,8,8,6.5]},{name:'密度预测',data:[5,7,7.5,6,7,6.8,6],lineStyle:{type:'dashed',color:'#48de82'},itemStyle:{color:'#48de82'}},{name:'平均气温',data:[8,12,11,11,14,10,11],itemStyle:{color:'#ffb62b'}},{name:'相对湿度',data:[6.5,8,8.5,9,10,12,15],itemStyle:{color:'#4887ff'}}],20));
const advice = computed(() => [['最佳防控时间',level.value === '高风险' ? '未来3–5天（9月11日–9月15日）' : '未来5–7天，持续监测',Timer],['推荐生物农药','生物农药A（枯草芽孢杆菌制剂）',Sprout],['施用方式','无人机变量喷施，均匀覆盖',Drone],['推荐剂量','200–300倍液，间隔7–10天',ClipboardCheck],['预计防效','70%–85%',ChartNoAxesCombined],['注意事项','避免强降雨，选择晴朗或多云天气施用',TriangleAlert]]);
function navigate(view) { if(!canNavigate(view)) view='home';route.value=view;modal.value=null;accountOpen.value=false;window.location.hash=view==='home'?'/':view==='system'?'/system':view==='evaluation'?'/evaluation':view==='decision'?'/decision':view==='monitoring'?'/monitoring':view==='data-center'?'/data-center':view==='pests'?'/diagnosis/pests':'/diagnosis';window.scrollTo({top:0}); }
function syncRoute() { route.value=readRoute();modal.value=null;accountOpen.value=false;if(session.value&&!canNavigate(route.value)) navigate('home'); }
onMounted(()=>{ window.addEventListener('hashchange',syncRoute);document.addEventListener('pointerdown',dismissAccount);document.addEventListener('keydown',dismissAccount);syncRoute(); });
onBeforeUnmount(()=>{ window.removeEventListener('hashchange',syncRoute);document.removeEventListener('pointerdown',dismissAccount);document.removeEventListener('keydown',dismissAccount); });
function open(title) {
 activeRecognition.value=null;
 if(title==='首页') navigate('home');
 else if(title==='监测预警') navigate('monitoring');
 else if(title==='防控决策') navigate('decision');
 else if(title==='防效评估') navigate('evaluation');
 else if(title==='数据中心') navigate('data-center');
 else if(title==='系统管理') navigate('system');
 else if(title==='病情诊断' || title==='病情/虫情诊断') navigate('diagnosis');
 else if(title==='虫情诊断') navigate('pests');
 else modal.value = title;
}
function openRecognition(photo) {
 open(photo ? `${photo.label} · 识别结果` : '影像识别记录');
 activeRecognition.value=photo || null;
}
function openMonitoringAdvice(alert) {
 selected.value = alert.plotId;
 setRisk(alert.type === 'pest' ? '虫害风险' : '病害风险');
 setHazard(alert.hazard);
 modal.value = '防控方案详情';
}
function openEvaluationTask(record) {
 decisionContext.value = record?.plotId ? { plotId:record.plotId, hazard:record.hazard, type:record.type } : null;
 navigate('decision');
}
function download() { const blob = new Blob([JSON.stringify({garden:garden.value,date:date.value,plot:selected.value,risk:level.value,advice:advice.value.map(x=>({label:x[0],value:x[1]}))},null,2)],{type:'application/json'}); const url=URL.createObjectURL(blob); const a=document.createElement('a');a.href=url;a.download='tea-garden-plan.json';a.click();URL.revokeObjectURL(url); }
</script>

<template>
 <LoginPage v-if="!session" :platform-name="systemState.settings.platformName" @login="login"/>
 <template v-else>
 <header class="topbar" :class="{'topbar--diagnosis':isDiagnosis}">
  <div class="brand"><Sprout/><h1>{{systemState.settings.platformName}}</h1></div>
  <nav class="platform-nav" aria-label="平台导航"><button v-for="[name,icon] in visibleNavs" :key="name" :class="{active:name===activeNav}" @click="open(name)"><component :is="icon"/><span>{{name}}</span></button></nav>
  <div class="weather"><CloudSun class="weather-icon"/><SelectMenu v-model="city" :options="cities" label="选择城市" id="city" variant="city" searchable note="天气为演示数据"/><strong>{{weather.temperature}}°C</strong></div><div class="header-date">2026年9月10日<small>星期四</small></div>
  <div ref="accountRef" class="header-account"><button class="account-trigger" aria-label="账户菜单" :aria-expanded="accountOpen" :title="sessionRole.label" @click="accountOpen=!accountOpen"><UserRound/><span>{{sessionRole.label}}</span><ChevronDown class="account-chevron"/></button><div v-if="accountOpen" class="account-menu"><strong>{{session.name}} · {{session.username}}</strong><button @click="navigate('system')"><Settings/>系统管理</button><button class="account-logout" @click="logout"><LogOut/>退出登录</button></div></div>
 </header>
 <main v-if="route==='home'" class="dashboard">
  <aside class="left-column">
   <section class="panel overview"><div class="panel-heading"><h2>茶园概况</h2><SelectMenu v-model="garden" :options="gardens" label="选择茶园" id="garden"><template #icon><Leaf/></template></SelectMenu></div>
    <div class="stats"><div><span class="round green"><Leaf/></span><div><small>茶园面积</small><strong>{{garden==='示范茶园' ? '1,250' : '860'}} <em>亩</em></strong></div></div><div><span class="round green"><MapPin/></span><div><small>监测点位</small><strong>{{monitoringPointCount}} <em>个</em></strong></div></div><div><span class="round orange"><Sprout/></span><div><small>当前病害风险</small><strong class="yellow">中等</strong></div></div><div><span class="round blue"><Bug/></span><div><small>当前虫害风险</small><strong class="yellow">偏高</strong></div></div></div>
   </section>
   <section class="panel shortcuts"><div class="panel-heading"><h2>快速入口</h2></div><div class="entry-grid"><button v-for="[name,icon,color] in visibleEntries" :key="name" @click="open(name)"><span :class="['round',color]"><component :is="icon"/></span><span>{{name}}</span><ArrowUpRight class="entry-arrow"/></button></div></section>
   <section class="panel alerts"><div class="panel-heading"><h2>预警信息</h2><button class="more" @click="open('全部预警')">更多<ChevronRight/></button></div><div class="tabs"><button v-for="t in ['病害预警','虫害预警']" :class="{active:alertTab===t,red:alertTab===t}" @click="alertTab=t">{{t}}</button></div><div class="alert-list"><button v-for="a in alerts" :key="a.id" @click="locatePlot(a.plot,a.mode,a.hazard)"><img :src="a.image" :alt="a.hazard"/><span :class="['badge',a.severity==='高'?'high':a.severity==='中'?'medium':'low']">{{a.severity}}</span><div><strong :class="a.severity==='高'?'red-text':a.severity==='中'?'yellow':'cyan'">{{a.title}}</strong><small>{{a.time}}<span>{{a.plot}}号地块</span></small></div></button></div></section>
   <DeviceStatus @locate="locatePlot($event)"/>
  </aside>
  <div class="home-overview">
   <GardenMap ref="mapRef" v-model:selected="selected" :mode="risk" :hazard="disease" v-model:date="date" :garden="garden" @update:mode="setRisk" @update:hazard="setHazard"/>
  <div class="right-column">
   <section class="panel environment"><div class="panel-heading"><h2>实时环境与病虫害监测</h2><span class="live-dot" title="监测点在线"/></div><div class="tabs"><button v-for="t in ['病害指数','虫害指数']" :class="{active:env===t}" @click="env=t">{{t}}</button></div><Chart :option="environmentOption"/></section>
   <section class="panel recognition">
    <div class="panel-heading"><h2>近期影像与识别结果</h2><button class="more" @click="openRecognition()">更多<ChevronRight/></button></div>
    <div class="tabs"><button v-for="t in ['病害识别','虫害识别']" :key="t" :class="{active:recognition===t}" @click="recognition=t">{{t}}</button></div>
    <div class="photo-grid">
     <button v-for="photo in photos" :key="photo.label" @click="openRecognition(photo)">
      <img :src="photo.image" :alt="photo.label"/><strong>{{photo.label}}</strong><small>置信度：{{photo.confidence}}</small>
     </button>
    </div>
   </section>
  </div>
  </div>
  <div class="home-decision">
   <section class="panel trend"><div class="panel-heading"><h2>病虫害发生发展趋势</h2><div class="tabs compact"><button v-for="t in ['病害','虫害']" :class="{active:trend===t}" @click="trend=t">{{t}}</button></div><div class="tabs compact"><button v-for="t in ['近7天','近30天','本季度']" :class="{active:period===t}" @click="period=t">{{t}}</button></div></div><Chart :option="trendOption"/></section>
   <section class="panel advice"><div class="panel-heading"><h2><Sprout class="leaf-mark"/>智能防控决策建议</h2><button class="more" @click="open('防控方案详情')">查看详情<ChevronRight/></button></div><div class="advice-body"><div class="advice-title" :class="{'advice-title--medium':level==='中风险','advice-title--low':level==='低风险'}"><strong>当前地块：<span>{{selected}}号地块{{disease}}{{level}}</span></strong></div><div class="advice-grid"><div v-for="[label,value,icon] in advice" :key="label"><span class="advice-icon"><component :is="icon"/></span><div><small>{{label}}</small><strong>{{value}}</strong></div></div></div></div></section>
  </div>
  <div class="home-feedback">
   <section class="panel feedback-photos"><div class="panel-heading"><h2>防控效果评估与反馈</h2></div><div class="comparison"><button v-for="[img,label] in [['before','施药前（9月10日）'],['day7','施药后7天（9月17日）'],['day14','施药后14天（9月24日）'],['day28','施药后28天（10月08日）']]" @click="open(label+' · 田间影像')"><img :src="`/images/${img}.png`" :alt="label"/><span>{{label}}</span></button></div></section>
   <LastYearPanel :reference-date="date"/>
  </div>
 </main>
 <KeepAlive><DiagnosisPage v-if="isDiagnosis" :mode="route==='pests'?'pest':'disease'" @mode-change="navigate($event==='pest'?'pests':'diagnosis')"/></KeepAlive>
 <KeepAlive><MonitoringPage v-if="route==='monitoring'" @advice="openMonitoringAdvice"/></KeepAlive>
 <KeepAlive><DecisionPage v-if="route==='decision'" :context="decisionContext"/></KeepAlive>
 <KeepAlive><EvaluationPage v-if="route==='evaluation'" @navigate-decision="openEvaluationTask"/></KeepAlive>
 <KeepAlive><DataCenterPage v-if="route==='data-center'"/></KeepAlive>
 <SystemManagementPage v-if="route==='system'" :session="session" @logout="logout"/>
 <div v-if="modal" class="modal-backdrop" @click.self="modal=null"><section class="modal"><div class="panel-heading"><h2>{{modal}}</h2><button class="icon-button" title="关闭" @click="modal=null"><X/></button></div><template v-if="modal.includes('方案') || modal==='防控决策'"><div class="modal-status"><Check/>{{garden}} · {{selected}}号地块 · {{level}}</div><div class="plan-row" v-for="[label,value] in advice"><span>{{label}}</span><strong>{{value}}</strong></div><button class="primary" @click="download"><Download/>导出防控方案</button></template><template v-else-if="modal.includes('预警')"><div class="plan-row" v-for="a in alerts" :key="a.id"><img :src="a.image" :alt="a.hazard"/><div><strong>{{a.title}}</strong><p>{{a.time}} · {{a.plot}}号地块</p></div><button @click="locatePlot(a.plot,a.mode,a.hazard)">定位地块</button></div></template><template v-else-if="modal.includes('识别') || modal.includes('影像')"><div class="modal-photos" :class="{'modal-photos--single':activeRecognition}"><figure v-for="photo in modalPhotos" :key="photo.label"><img :src="photo.image" :alt="photo.label"/><figcaption>{{photo.label}}<small>置信度：{{photo.confidence}}</small></figcaption></figure></div><p>最近识别时间：{{date}} 08:30</p><div class="plan-row"><span>识别结果</span><strong>{{activeRecognition ? activeRecognition.label + ' · 置信度 ' + activeRecognition.confidence : recognition}}</strong></div><div class="plan-row"><span>关联地块</span><strong>{{selected}}号地块</strong></div></template><template v-else-if="modal==='反馈并优化模型'"><label class="field">防控效果评价<select><option>效果良好</option><option>效果一般</option><option>需要调整方案</option></select></label><label class="field">田间反馈<textarea placeholder="填写田间观察结果"/></label><button class="primary" @click="modal='反馈已提交'">提交反馈</button></template><template v-else><div class="modal-status"><Radio/>{{garden}} · {{date}}</div><div class="plan-row"><span>监测设备</span><strong>{{onlineMonitoringPointCount}}台在线 / {{monitoringPointCount}}台</strong></div><div class="plan-row"><span>当前气温 / 湿度</span><strong>26.8°C / 87%</strong></div><div class="plan-row"><span>重点关注地块</span><strong>{{selected}}号地块 · {{level}}</strong></div><Chart :option="environmentOption"/><p class="demo-note">演示数据，尚未连接实时设备与诊断服务。</p></template></section></div>
 </template>
</template>
