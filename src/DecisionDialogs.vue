<script setup>
import { computed, nextTick, onBeforeUnmount, ref, watch } from 'vue';
import { Bug, Check, ClipboardCheck, Clock3, Download, FileText, Leaf, X } from 'lucide-vue-next';

const props = defineProps({
  open: Boolean,
  kind: { type: String, default: 'plan' },
  risk: { type: Object, default: null },
  task: { type: Object, default: null },
  referenceDate: { type: String, default: '2026-09-10' },
});
const emit = defineEmits(['close', 'confirm-plan', 'complete-task', 'save-feedback', 'open-feedback']);
const dialog = ref(null);
const plannedAt = ref('');
const notes = ref('');
const executionNotes = ref('');
const feedback = ref('');
const rating = ref('良好');
const error = ref('');
const saving = ref(false);
const validReference = computed(() => /^\d{4}-\d{2}-\d{2}$/.test(props.referenceDate) ? props.referenceDate : '2026-09-10');
const minimumTime = computed(() => `${validReference.value}T08:30`);
const alreadyPending = computed(() => props.task?.status === '待执行');
const title = computed(() => props.kind === 'feedback' ? '防控效果反馈' : props.kind === 'task' ? '执行任务详情' : '地块防控方案');
const severityClass = computed(() => props.risk?.severity === '高' ? 'high' : 'medium');
const currentPlot = computed(() => props.risk?.plotId || props.task?.plotId);
const currentHazard = computed(() => props.risk?.hazard || props.task?.hazard);
const currentType = computed(() => props.risk?.type || props.task?.type);
let previousFocus;
let previousOverflow;
let locked = false;

function resetForm() {
  plannedAt.value = `${validReference.value}T16:00`;
  notes.value = '';
  executionNotes.value = props.task?.executionNotes || '';
  feedback.value = props.task?.feedback || '';
  rating.value = ['良好', '一般', '需调整'].includes(props.task?.rating) ? props.task.rating : '良好';
  error.value = '';
  saving.value = false;
}

function releaseLock(restoreFocus = true) {
  if (!locked) return;
  document.body.style.overflow = previousOverflow;
  locked = false;
  if (restoreFocus && previousFocus?.isConnected) previousFocus.focus({ preventScroll: true });
}

watch(() => props.open, async open => {
  if (open) {
    previousFocus = document.activeElement;
    previousOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    locked = true;
    resetForm();
    await nextTick();
    if (props.open) dialog.value?.focus({ preventScroll: true });
  } else releaseLock();
}, { immediate: true });

watch(() => [props.kind, props.risk?.id, props.task?.id], async () => {
  if (!props.open) return;
  resetForm();
  await nextTick();
  dialog.value?.focus({ preventScroll: true });
});

function close() { emit('close'); }

function onKey(event) {
  if (event.key === 'Escape') { event.preventDefault(); close(); return; }
  if (event.key !== 'Tab') return;
  const controls = [...dialog.value.querySelectorAll('button:not([disabled]), input:not([disabled]), textarea:not([disabled]), select:not([disabled]), a[href]')]
    .filter(element => element.getClientRects().length > 0 && element.tabIndex !== -1);
  if (!controls.length) { event.preventDefault(); dialog.value.focus(); return; }
  const first = controls[0], last = controls.at(-1);
  const active = document.activeElement;
  if (event.shiftKey && (active === first || active === dialog.value || !dialog.value.contains(active))) {
    event.preventDefault(); last.focus();
  } else if (!event.shiftKey && (active === last || active === dialog.value || !dialog.value.contains(active))) {
    event.preventDefault(); first.focus();
  }
}

function confirmPlan() {
  if (!props.risk || alreadyPending.value || saving.value) return;
  if (!/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$/.test(plannedAt.value) || !Number.isFinite(new Date(plannedAt.value).getTime())) {
    error.value = '请选择有效的计划时间。'; return;
  }
  if (plannedAt.value < minimumTime.value) {
    error.value = `计划时间不能早于 ${validReference.value} 08:30。`; return;
  }
  error.value = '';
  saving.value = true;
  emit('confirm-plan', { plannedAt: plannedAt.value.replace('T', ' '), notes: notes.value.trim() });
}

function completeTask() {
  if (!props.task || props.task.status !== '待执行' || saving.value) return;
  if (!executionNotes.value.trim()) { error.value = '请填写现场核查情况与实际执行措施。'; return; }
  error.value = '';
  saving.value = true;
  emit('complete-task', { notes: executionNotes.value.trim() });
}

function saveFeedback() {
  if (!props.task || saving.value) return;
  if (!feedback.value.trim()) { error.value = '请填写复查观察结果或后续调整建议。'; return; }
  error.value = '';
  saving.value = true;
  emit('save-feedback', { feedback: feedback.value.trim(), rating: rating.value });
}

function downloadPlan() {
  if (!props.risk) return;
  const risk = props.risk, plan = risk.plan || {};
  const content = [
    '欧标茶园病虫害智慧防控 · 地块防控方案',
    `${risk.plotId}号地块 · ${risk.hazard} · ${risk.severity}风险`,
    `风险类型：${risk.type === 'pest' ? '虫害风险' : '病害风险'}`,
    `风险依据：${plan.basis || '结合监测信息进行现场核查。'}`,
    `防控目标：${plan.objective || '控制局部风险，持续观察变化。'}`,
    '', '建议措施',
    ...(plan.steps || risk.measures || []).map((step, index) => `${index + 1}. ${step}`),
    '', `复查安排：${plan.monitoring || '持续跟踪地块监测与现场巡查结果。'}`,
    '', '注意事项', ...(plan.precautions || []).map(item => `- ${item}`),
    '', `计划时间：${alreadyPending.value ? props.task.plannedAt : plannedAt.value.replace('T', ' ')}`,
    `执行备注：${alreadyPending.value ? (props.task.notes || '无') : (notes.value.trim() || '无')}`,
    '', '界面方案为示例，请结合现场核查结果制定实际措施。',
  ].join('\n');
  const url = URL.createObjectURL(new Blob(['\uFEFF', content], { type: 'text/plain;charset=utf-8' }));
  const anchor = document.createElement('a');
  anchor.href = url;
  anchor.download = `${risk.plotId}号地块-${risk.hazard}-防控方案.txt`.replace(/[<>:"/\\|?*]/g, '-');
  document.body.appendChild(anchor);
  anchor.click();
  anchor.remove();
  window.setTimeout(() => URL.revokeObjectURL(url), 1000);
}

onBeforeUnmount(() => releaseLock());
</script>

<template>
  <Teleport to="body">
    <div v-if="open" class="decision-dialog-backdrop" @click.self="close">
      <section ref="dialog" class="decision-dialog" role="dialog" aria-modal="true" aria-labelledby="decision-dialog-title" tabindex="-1" @keydown="onKey">
        <header class="decision-dialog-header">
          <div class="decision-dialog-heading"><FileText v-if="kind === 'plan'"/><ClipboardCheck v-else/><h2 id="decision-dialog-title">{{ title }}</h2></div>
          <button type="button" class="decision-dialog-close" aria-label="关闭防控详情" @click="close"><X/></button>
        </header>

        <div class="decision-dialog-body">
          <div v-if="currentPlot" class="decision-dialog-subject">
            <div><span class="decision-dialog-plot">{{ currentPlot }}号地块</span><span class="decision-dialog-target"><Bug v-if="currentType === 'pest'"/><Leaf v-else/>{{ currentHazard }}</span></div>
            <span v-if="risk" class="decision-dialog-risk" :class="severityClass">{{ risk.severity }}风险</span>
          </div>

          <template v-if="kind === 'plan' && risk">
            <div class="decision-dialog-plan-intro"><span>{{ currentType === 'pest' ? '虫害风险' : '病害风险' }}</span><span>{{ risk.arrangement }}</span></div>
            <section class="decision-dialog-block"><h3>风险依据</h3><p>{{ risk.plan?.basis }}</p></section>
            <section class="decision-dialog-block"><h3>防控目标</h3><p>{{ risk.plan?.objective }}</p></section>
            <section class="decision-dialog-block"><h3>建议措施</h3><ol class="decision-dialog-steps"><li v-for="(step, index) in (risk.plan?.steps || risk.measures)" :key="index"><span>{{ index + 1 }}</span><p>{{ step }}</p></li></ol></section>
            <section class="decision-dialog-block"><h3>复查与监测</h3><p>{{ risk.plan?.monitoring }}</p></section>
            <section v-if="risk.plan?.precautions?.length" class="decision-dialog-block"><h3>注意事项</h3><ul class="decision-dialog-precautions"><li v-for="(item, index) in risk.plan.precautions" :key="index">{{ item }}</li></ul></section>
            <div v-if="alreadyPending" class="decision-dialog-existing"><Clock3/><div><strong>该风险已有待执行任务</strong><span>计划时间：{{ task.plannedAt }}</span><small>可在下方执行记录中查看任务。</small></div></div>
            <form v-else id="decision-plan-form" class="decision-dialog-form" @submit.prevent="confirmPlan">
              <label for="decision-planned-at">计划时间<span>必填</span></label>
              <input id="decision-planned-at" v-model="plannedAt" type="datetime-local" :min="minimumTime" required @input="error=''"/>
              <label for="decision-plan-notes">执行备注<span>选填</span></label>
              <textarea id="decision-plan-notes" v-model="notes" maxlength="500" rows="2" placeholder="如核查人员、巡查范围与现场准备事项"/>
              <p class="decision-dialog-local-note">确认后，任务保存至当前浏览器的执行记录。</p>
            </form>
          </template>

          <template v-else-if="kind === 'task' && task">
            <dl class="decision-dialog-task-meta"><div><dt>计划时间</dt><dd>{{ task.plannedAt }}</dd></div><div><dt>任务状态</dt><dd><span class="decision-dialog-task-state" :class="{ completed: task.status === '已完成' }">{{ task.status }}</span></dd></div><div v-if="task.completedAt"><dt>完成时间</dt><dd>{{ task.completedAt }}</dd></div></dl>
            <section v-if="task.notes" class="decision-dialog-block"><h3>计划备注</h3><p>{{ task.notes }}</p></section>
            <section v-if="risk" class="decision-dialog-block"><h3>执行要点</h3><ul class="decision-dialog-precautions"><li v-for="(step, index) in (risk.plan?.steps || risk.measures)" :key="index">{{ step }}</li></ul></section>
            <form v-if="task.status === '待执行'" id="decision-task-form" class="decision-dialog-form" @submit.prevent="completeTask">
              <label for="decision-execution-notes">现场核查与执行记录<span>必填</span></label>
              <textarea id="decision-execution-notes" v-model="executionNotes" rows="4" maxlength="1000" required placeholder="记录核查结果、实际采取的措施，以及需要继续观察的情况" @input="error=''"/>
              <p class="decision-dialog-local-note">标记完成后保存执行记录，可继续补充防控效果反馈。</p>
            </form>
            <template v-else>
              <section class="decision-dialog-block"><h3>执行记录</h3><p>{{ task.executionNotes || '暂无执行记录。' }}</p></section>
              <section v-if="task.feedback" class="decision-dialog-block"><h3>效果反馈<span class="decision-dialog-rating-text">{{ task.rating }}</span></h3><p>{{ task.feedback }}</p></section>
            </template>
          </template>

          <form v-else-if="kind === 'feedback' && task" id="decision-feedback-form" class="decision-dialog-form" @submit.prevent="saveFeedback">
            <div class="decision-dialog-feedback-context"><Check/><span>{{ task.status }}<template v-if="task.completedAt"> · {{ task.completedAt }}</template></span></div>
            <section v-if="task.executionNotes" class="decision-dialog-block decision-dialog-feedback-record"><h3>执行记录</h3><p>{{ task.executionNotes }}</p></section>
            <fieldset class="decision-dialog-ratings"><legend>效果评价</legend><label v-for="option in ['良好', '一般', '需调整']" :key="option" :class="{ selected: rating === option }"><input v-model="rating" type="radio" name="decision-feedback-rating" :value="option"/><span>{{ option }}</span></label></fieldset>
            <label for="decision-feedback-notes">复查结果与反馈<span>必填</span></label>
            <textarea id="decision-feedback-notes" v-model="feedback" maxlength="1000" rows="5" required placeholder="填写叶片状况、虫情变化、现场复查结果或后续调整建议" @input="error=''"/>
            <p class="decision-dialog-local-note">反馈保存至当前浏览器，可再次查看或修改。</p>
          </form>
          <p v-else class="decision-dialog-empty">暂无可查看的方案或任务。</p>
          <p v-if="error" class="decision-dialog-error" role="alert">{{ error }}</p>
        </div>

        <footer class="decision-dialog-footer">
          <template v-if="kind === 'plan' && risk"><button type="button" class="decision-dialog-secondary" @click="downloadPlan"><Download/>下载方案</button><button type="submit" form="decision-plan-form" class="decision-dialog-primary" :disabled="alreadyPending || saving">{{ alreadyPending ? '已创建任务' : '确认方案' }}</button></template>
          <template v-else-if="kind === 'task' && task"><button type="button" class="decision-dialog-secondary" @click="close">关闭</button><button v-if="task.status === '待执行'" type="submit" form="decision-task-form" class="decision-dialog-primary" :disabled="saving"><Check/>标记完成</button><button v-else type="button" class="decision-dialog-primary" @click="emit('open-feedback')">{{ task.feedback ? '修改反馈' : '记录反馈' }}</button></template>
          <template v-else-if="kind === 'feedback' && task"><button type="button" class="decision-dialog-secondary" @click="close">取消</button><button type="submit" form="decision-feedback-form" class="decision-dialog-primary" :disabled="saving">保存反馈</button></template>
          <button v-else type="button" class="decision-dialog-secondary" @click="close">关闭</button>
        </footer>
      </section>
    </div>
  </Teleport>
</template>

<style scoped>
.decision-dialog-backdrop{position:fixed;inset:0;z-index:90;display:flex;align-items:center;justify-content:center;padding:20px;background:#00101dd9;backdrop-filter:blur(4px)}
.decision-dialog{display:flex;flex-direction:column;width:680px;max-width:100%;max-height:calc(100dvh - 40px);color:#deeffa;border:1px solid #166b91;border-radius:12px;background:linear-gradient(145deg,#062d44,#031e30);box-shadow:0 20px 70px #0009;outline:none;font-size:14px;line-height:1.55}
.decision-dialog-header{display:flex;align-items:center;justify-content:space-between;gap:12px;padding:17px 22px;border-bottom:1px solid #15516c;flex:none}
.decision-dialog-heading{display:flex;align-items:center;gap:10px;min-width:0}.decision-dialog-heading>svg{width:21px;height:21px;color:#04cfff;flex:none}.decision-dialog-heading h2{margin:0;font-size:19px;font-weight:600}
.decision-dialog button{font:inherit;filter:none;cursor:pointer;transition:background .15s,border-color .15s}.decision-dialog button:disabled{opacity:.55;cursor:default}.decision-dialog button:focus-visible,.decision-dialog input:focus-visible,.decision-dialog textarea:focus-visible{outline:2px solid #65e0ff;outline-offset:3px}
.decision-dialog-close{display:grid;place-items:center;width:32px;height:32px;border:1px solid transparent;border-radius:6px;background:transparent;color:#a2c5d7;flex:none}.decision-dialog-close:hover{background:#0b3f59;border-color:#206382}.decision-dialog-close svg{width:19px;height:19px}
.decision-dialog-body{padding:19px 22px 22px;overflow-y:auto;overscroll-behavior:contain;min-height:0;scrollbar-width:thin;scrollbar-color:#216079 #06283c;overflow-wrap:anywhere}
.decision-dialog-subject{display:flex;align-items:center;justify-content:space-between;gap:12px;margin-bottom:9px}.decision-dialog-subject>div{display:flex;align-items:center;gap:15px;flex-wrap:wrap}.decision-dialog-plot{font-size:19px;font-weight:700}.decision-dialog-target{display:flex;align-items:center;gap:7px;font-size:16px;font-weight:600}.decision-dialog-target svg{width:22px;height:22px;color:#22dca1}.decision-dialog-target svg.lucide-bug{color:#12bffc}
.decision-dialog-risk{flex:none;border-radius:5px;padding:4px 12px;font-size:12px;font-weight:700}.decision-dialog-risk.high{background:#fa3949;color:#fff}.decision-dialog-risk.medium{background:#ffbb29;color:#172e3d}.decision-dialog-plan-intro{display:flex;gap:14px;color:#92b4c8;font-size:12px;margin-bottom:21px}
.decision-dialog-block{margin-top:19px}.decision-dialog-block h3{display:flex;align-items:center;justify-content:space-between;gap:10px;margin:0 0 7px;color:#a7d7ee;font-size:13px;font-weight:600}.decision-dialog-block p{margin:0;white-space:pre-wrap;line-height:1.75;color:#d5e6f0}
.decision-dialog-steps{display:flex;flex-direction:column;gap:10px;list-style:none;margin:9px 0 0;padding:0}.decision-dialog-steps li{display:flex;align-items:flex-start;gap:10px}.decision-dialog-steps li>span{display:grid;place-items:center;width:22px;height:22px;flex:none;margin-top:2px;font-size:11px;font-weight:700;color:#60d7ff;background:#0b4660;border-radius:50%}.decision-dialog-precautions{margin:0;padding-left:18px;line-height:1.8;color:#c4dbe9}.decision-dialog-precautions li+li{margin-top:5px}
.decision-dialog-existing{display:flex;align-items:flex-start;gap:11px;margin-top:23px;padding:14px;background:#103b4d;border:1px solid #23687e;border-radius:7px}.decision-dialog-existing>svg{width:20px;height:20px;color:#ffcb55;flex:none;margin-top:3px}.decision-dialog-existing>div{display:flex;flex-direction:column;gap:4px}.decision-dialog-existing strong{font-weight:500;color:#ffce67}.decision-dialog-existing span{font-size:13px}.decision-dialog-existing small{font-size:11px;color:#97bbce}
.decision-dialog-form{display:flex;flex-direction:column;gap:9px;margin-top:21px}.decision-dialog-form>label{display:flex;align-items:center;gap:8px;color:#bbd9e8;font-size:13px}.decision-dialog-form>label>span{font-size:10px;color:#709cae;font-weight:400}.decision-dialog-form input[type="datetime-local"],.decision-dialog-form textarea{width:100%;box-sizing:border-box;min-width:0;border:1px solid #205b78;border-radius:6px;background:#032033;color:#e0f0f8;padding:10px 12px;font:inherit;line-height:1.55;color-scheme:dark}.decision-dialog-form input[type="datetime-local"]{max-width:260px;margin-bottom:6px}.decision-dialog-form textarea{resize:vertical;min-height:76px;max-height:210px}.decision-dialog-form textarea::placeholder{color:#6e94a9;font-size:12px}.decision-dialog-local-note{margin:1px 0 0;color:#719db1;font-size:11px;line-height:1.65}
.decision-dialog-task-meta{display:grid;grid-template-columns:1fr 1fr;gap:15px;margin:20px 0;padding:15px;border-radius:7px;background:#032437;border:1px solid #12485f}.decision-dialog-task-meta>div{display:flex;flex-direction:column;gap:5px;min-width:0}.decision-dialog-task-meta dt{color:#86adbf;font-size:12px}.decision-dialog-task-meta dd{margin:0;font-size:13px}.decision-dialog-task-state{display:inline-block;border-radius:4px;padding:2px 10px;background:#513e12;color:#ffd163;font-size:12px}.decision-dialog-task-state.completed{background:#07593f;color:#7cf2c2}.decision-dialog-rating-text{color:#71ddb0;font-size:11px;font-weight:400}
.decision-dialog-feedback-context{display:flex;align-items:center;gap:7px;margin-bottom:8px;font-size:12px;color:#89b5c8}.decision-dialog-feedback-context>svg{width:17px;height:17px;color:#42d89f}.decision-dialog-ratings{display:flex;align-items:center;gap:9px;padding:0;border:0;margin:0 0 13px;min-width:0}.decision-dialog-ratings legend{padding:0;margin-bottom:10px;color:#bbd9e8;font-size:13px}.decision-dialog-ratings>label{display:flex;align-items:center;gap:8px;flex:1;justify-content:center;min-width:0;border:1px solid #21556c;border-radius:6px;background:#072d42;padding:9px 5px;cursor:pointer;color:#a9c7d8;font-size:13px}.decision-dialog-ratings>label.selected{background:#075049;border-color:#28ab90;color:#a6f6d3}.decision-dialog-ratings input{accent-color:#1fd4a4;margin:0;width:13px;height:13px;flex:none}
.decision-dialog-feedback-record{margin:0 0 12px;padding:12px;background:#032437;border:1px solid #12485f;border-radius:7px}
.decision-dialog-error{margin:12px 0 0;color:#ff969c;font-size:12px}.decision-dialog-empty{color:#96b8ca;margin:0}
.decision-dialog-footer{display:flex;justify-content:flex-end;gap:11px;padding:15px 22px;border-top:1px solid #15516c;background:#032338;border-radius:0 0 12px 12px;flex:none}.decision-dialog-footer button{display:flex;align-items:center;justify-content:center;gap:7px;border:1px solid #117cad;border-radius:6px;min-height:38px;min-width:116px;padding:7px 16px;font-size:13px;font-weight:600}.decision-dialog-footer button svg{width:15px;height:15px}.decision-dialog-secondary{background:#04283f;color:#33cdff}.decision-dialog-secondary:hover{background:#07405b;border-color:#21b9ed}.decision-dialog-primary{background:#006afa;color:#fff;border-color:#1485ff!important}.decision-dialog-primary:hover:not(:disabled){background:#1680ff}
@media(max-width:700px){.decision-dialog-backdrop{padding:12px}.decision-dialog{max-height:calc(100dvh - 24px)}.decision-dialog-header{padding:14px 15px}.decision-dialog-heading h2{font-size:17px}.decision-dialog-body{padding:16px 15px 18px;font-size:13px}.decision-dialog-plot{font-size:17px}.decision-dialog-target{font-size:14px}.decision-dialog-subject{gap:8px}.decision-dialog-subject>div{gap:7px 12px}.decision-dialog-risk{padding:4px 9px;font-size:11px}.decision-dialog-footer{padding:12px 15px;gap:9px}.decision-dialog-footer button{flex:1;min-width:0;font-size:12px;padding:8px 9px}.decision-dialog-ratings{gap:6px}.decision-dialog-ratings>label{gap:5px;font-size:12px}.decision-dialog-task-meta{padding:12px;gap:12px}.decision-dialog-task-meta dd{font-size:12px}}
@media(max-width:350px){.decision-dialog-backdrop{padding:8px}.decision-dialog{max-height:calc(100dvh - 16px)}.decision-dialog-header{padding:12px}.decision-dialog-body{padding:14px 12px 16px}.decision-dialog-subject{align-items:flex-start}.decision-dialog-subject>div{flex-direction:column;align-items:flex-start;gap:3px}.decision-dialog-risk{margin-top:2px}.decision-dialog-task-meta{grid-template-columns:1fr}.decision-dialog-footer{padding:11px 12px}.decision-dialog-ratings>label{gap:4px;padding:8px 3px}.decision-dialog-form input[type="datetime-local"]{max-width:100%}}
</style>
