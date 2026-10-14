<script setup>
import { computed, nextTick, onBeforeUnmount, ref, watch } from 'vue';
import { Activity, Check, ChevronRight, ClipboardCheck, FileText, Info, KeyRound, Leaf, MapPinned, Pencil, Plus, Save, Search, Settings as Gear, Settings2, ShieldCheck, SlidersHorizontal, Users, X } from 'lucide-vue-next';
import SelectMenu from './SelectMenu.vue';
import { devices } from './deviceData.js';
import { plots } from './gardenPlots.js';
import { canRole, permissionRows, recordLog, reviewRecord, roles, savePermissions, saveSettings, saveUser, scopeLabel, systemState } from './systemData.js';

const props = defineProps({ session: { type: Object, default: () => ({ username: 'admin', name: '管理员', role: 'admin', scope: 'all' }) } });
const emit = defineEmits(['logout']);
const active = ref('users');
const query = ref('');
const roleFilter = ref('all');
const statusFilter = ref('all');
const selectedRole = ref('collector');
const toast = ref('');
const dialog = ref(null);
const dialogEl = ref(null);
const draft = ref(null);
const reviewNotes = ref({});
const settingDraft = ref({ ...systemState.settings });
const permissionDraft = ref([...systemState.permissions.collector]);
const dialogError = ref('');
let toastTimer, returnFocus, previousOverflow = '';

const actor = computed(() => props.session?.username || 'admin');
const canManage = computed(() => canRole(props.session?.role || 'admin', 'manage'));
const canReview = computed(() => canRole(props.session?.role || 'admin', 'review'));
const visibleUsers = computed(() => {
  const needle = query.value.trim().toLowerCase();
  return systemState.users.filter(user => (canManage.value || user.username === props.session?.username) && (!needle || `${user.username} ${user.name}`.toLowerCase().includes(needle))
    && (roleFilter.value === 'all' || user.role === roleFilter.value)
    && (statusFilter.value === 'all' || user.status === statusFilter.value));
});
const roleOptions = [{ value: 'all', label: '全部角色' }, ...roles];
const statusOptions = [{ value: 'all', label: '全部状态' }, { value: 'enabled', label: '启用' }, { value: 'disabled', label: '停用' }];
const userRoleOptions = roles.map(role => ({ value: role.value, label: role.label }));
const scopeOptions = [{ value: 'all', label: '全部地块' }, { value: 'selected', label: '指定地块' }];
const activeRole = computed(() => roles.find(role => role.value === selectedRole.value) || roles[0]);
const allowedPlots = computed(() => props.session?.scope === 'all' || !props.session?.scope ? plots : plots.filter(plot => props.session.scope.includes(plot.id)));
const allowedDevices = computed(() => devices.filter(device => allowedPlots.value.some(plot => plot.id === device.plotId)));
const shownReviews = computed(() => systemState.reviews.filter(review => allowedPlots.value.some(plot => plot.id === review.plotId) && (canReview.value || review.username === actor.value)));
const shownLogs = computed(() => systemState.logs.filter(log => canManage.value || log.actor === actor.value));
const pendingReviews = computed(() => shownReviews.value.filter(review => review.status === 'pending').length);
const builtinAdmin = computed(() => draft.value?.id === 'user-admin');
const menu = [
  { key: 'users', label: '用户管理', icon: Users, note: '账号与授权' },
  { key: 'roles', label: '角色与权限', icon: KeyRound, note: '功能权限矩阵' },
  { key: 'plots', label: '地块与设备', icon: MapPinned, note: '资源与设备' },
  { key: 'reviews', label: '数据审核', icon: ClipboardCheck, note: '待审核记录' },
  { key: 'logs', label: '操作日志', icon: FileText, note: '操作留痕' },
  { key: 'settings', label: '基础设置', icon: Settings2, note: '平台参数' },
];
const roleCards = roles;

function notify(message) {
  toast.value = message;
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => { toast.value = ''; }, 2600);
}
function roleLabel(value) { return roles.find(role => role.value === value)?.label || value; }
function openUser(user = null) {
  if (!canManage.value) return notify('当前角色没有用户管理权限');
  returnFocus = document.activeElement;
  dialogError.value = '';
  draft.value = user ? { ...user, scopeMode: user.scope === 'all' ? 'all' : 'selected', plotIds: user.scope === 'all' ? [] : [...user.scope] } : { username: '', name: '', role: 'viewer', scopeMode: 'all', plotIds: [], status: 'enabled' };
  dialog.value = 'user';
  nextTick(() => dialogEl.value?.querySelector('input:not(:disabled)')?.focus());
}
function closeDialog() { dialog.value = null; draft.value = null; dialogError.value = ''; nextTick(() => returnFocus?.focus()); }
function saveUserDraft() {
  try {
    if (!canManage.value) return;
    const scope = draft.value.role === 'admin' || draft.value.scopeMode === 'all' ? 'all' : [...draft.value.plotIds];
    saveUser({ ...draft.value, scope }, actor.value);
    closeDialog();
    notify('用户信息已保存');
  } catch (error) { dialogError.value = error.message; }
}
function togglePermission(key) {
  if (!canManage.value || selectedRole.value === 'admin' || key === 'view' || key === 'manage') return;
  const current = new Set(permissionDraft.value);
  if (current.has(key)) current.delete(key); else current.add(key);
  permissionDraft.value = [...current];
}
function saveRoleDraft() {
  if (!canManage.value || selectedRole.value === 'admin') return;
  try { savePermissions(selectedRole.value, permissionDraft.value, actor.value); notify('权限配置已保存'); } catch (error) { notify(error.message); }
}
function hasPermission(role, key) {
  return role === selectedRole.value ? permissionDraft.value.includes(key) : canRole(role, key);
}
function togglePlot(id) {
  if (builtinAdmin.value) return;
  draft.value.plotIds = draft.value.plotIds.includes(id) ? draft.value.plotIds.filter(value => value !== id) : [...draft.value.plotIds, id];
}
function review(item, status) {
  if (!canReview.value) return notify('当前角色没有数据审核权限');
  try { reviewRecord(item.id, status, reviewNotes.value[item.id] || '', actor.value); delete reviewNotes.value[item.id]; notify(status === 'approved' ? '记录已通过' : '记录已退回'); } catch (error) { notify(error.message); }
}
function saveSettingDraft() {
  if (!canManage.value) return;
  try { saveSettings(settingDraft.value, actor.value); notify('基础设置已保存'); } catch (error) { notify(error.message); }
}
function plotLabel(id) { return `${id}号地块`; }
function onKeydown(event) {
  if (document.querySelector('.select-popover')) return;
  if (event.key === 'Escape' && dialog.value) { event.preventDefault(); closeDialog(); }
  if (event.key !== 'Tab' || !dialog.value || document.querySelector('.select-popover')) return;
  const focusable = [...dialogEl.value.querySelectorAll('button:not(:disabled),input:not(:disabled),[tabindex="0"]')].filter(node => node.getClientRects().length);
  const first = focusable[0], last = focusable.at(-1);
  if (event.shiftKey && document.activeElement === first) { event.preventDefault(); last?.focus(); }
  else if (!event.shiftKey && document.activeElement === last) { event.preventDefault(); first?.focus(); }
}
watch(selectedRole, value => { permissionDraft.value = [...(systemState.permissions[value] || [])]; });
watch(() => draft.value?.role, value => { if (value === 'admin' && draft.value) draft.value.scopeMode = 'all'; });
watch(() => dialog.value, value => {
  if (value) { previousOverflow = document.body.style.overflow; document.body.style.overflow = 'hidden'; }
  else document.body.style.overflow = previousOverflow;
  if (value) document.addEventListener('keydown', onKeydown);
  else document.removeEventListener('keydown', onKeydown);
});
onBeforeUnmount(() => { if (dialog.value) document.body.style.overflow = previousOverflow; document.removeEventListener('keydown', onKeydown); clearTimeout(toastTimer); });
</script>

<template>
  <main class="system-management-page">
    <aside class="system-sidebar">
      <div class="system-side-title"><ShieldCheck/><div><strong>管理菜单</strong><small>系统管理中心</small></div></div>
      <nav class="system-side-nav" aria-label="系统管理菜单">
        <button v-for="item in menu" :key="item.key" :class="{ active: active === item.key }" @click="active = item.key">
          <component :is="item.icon"/><span><strong>{{ item.label }}</strong><small>{{ item.note }}</small></span><ChevronRight class="side-arrow"/>
          <b v-if="item.key === 'reviews' && pendingReviews" class="menu-count">{{ pendingReviews }}</b>
        </button>
      </nav>
    </aside>

    <section class="system-content">
      <header class="system-heading">
        <div><span class="heading-mark"/><div><h1>系统管理</h1><p>用户、角色与数据权限管理</p></div></div>
        <div class="system-current-user"><span>当前登录</span><strong>{{ props.session?.name || '管理员' }}</strong></div>
      </header>

      <div class="system-role-cards">
        <button v-for="role in roleCards" :key="role.value" class="system-role-card" :class="`tone-${role.tone}`" @click="active = 'roles'; selectedRole = role.value">
          <span class="role-card-icon"><Users v-if="role.value === 'viewer'"/><Leaf v-else-if="role.value === 'collector'"/><ClipboardCheck v-else-if="role.value === 'plantcare'"/><Gear v-else/></span>
          <span><strong>{{ role.label }}</strong><small>{{ role.description }}</small></span><ChevronRight/>
        </button>
      </div>

      <section v-if="active === 'users'" class="system-panel">
        <div class="panel-title"><div><span class="heading-mark"/><h2>用户管理</h2><small>共 {{ visibleUsers.length }} 个账号</small></div><button class="system-primary" :disabled="!canManage" @click="openUser()"><Plus/>新增用户</button></div>
        <div class="user-filters">
          <label class="search-field"><Search/><input v-model="query" aria-label="搜索用户名或姓名" placeholder="搜索用户名或姓名"/></label>
          <label>角色<SelectMenu v-model="roleFilter" :options="roleOptions" label="筛选角色" id="system-user-role" variant="map"/></label>
          <label>状态<SelectMenu v-model="statusFilter" :options="statusOptions" label="筛选状态" id="system-user-status" variant="map"/></label>
          <button class="system-secondary" @click="query = ''; roleFilter = 'all'; statusFilter = 'all'"><SlidersHorizontal/>重置</button>
        </div>
        <div class="system-table-wrap"><table class="system-table"><thead><tr><th>用户名</th><th>姓名</th><th>角色</th><th>授权范围</th><th>状态</th><th>最近登录</th><th>操作</th></tr></thead><tbody>
          <tr v-for="user in visibleUsers" :key="user.id"><td><strong>{{ user.username }}</strong><small v-if="user.username === 'admin'" class="builtin">内置</small></td><td>{{ user.name }}</td><td><span class="role-badge" :class="`badge-${user.role}`">{{ roleLabel(user.role) }}</span></td><td>{{ scopeLabel(user) }}</td><td><span class="status-dot" :class="user.status">{{ user.status === 'enabled' ? '启用' : '停用' }}</span></td><td>{{ user.lastLogin }}</td><td><button class="table-action" :disabled="!canManage" @click="openUser(user)"><Pencil/>编辑</button></td></tr>
          <tr v-if="!visibleUsers.length"><td colspan="7" class="empty-cell">没有匹配的用户</td></tr>
        </tbody></table></div>
        <div class="inline-permissions"><div class="subsection-title"><h3><KeyRound/>角色权限配置</h3><button class="system-primary" :disabled="!canManage || selectedRole === 'admin'" @click="saveRoleDraft"><Save/>保存配置</button></div><div class="role-selector"><span>选择角色</span><SelectMenu v-model="selectedRole" :options="userRoleOptions" label="权限角色" id="system-user-permission-role" variant="map"/><em>{{ activeRole.description }}</em></div><div class="permission-table-wrap"><table class="permission-table"><thead><tr><th>功能权限</th><th v-for="role in roles" :key="role.value" :class="{ 'selected-role-column': role.value === selectedRole }">{{ role.label }}</th></tr></thead><tbody><tr v-for="permission in permissionRows" :key="permission.key"><td>{{ permission.label }}</td><td v-for="role in roles" :key="role.value" :class="{ 'selected-role-column': role.value === selectedRole }"><button class="permission-check" :class="{ checked: hasPermission(role.value, permission.key), locked: role.value === 'admin' || role.value !== selectedRole }" :aria-label="`${role.label} ${permission.label}`" :aria-pressed="hasPermission(role.value, permission.key)" :disabled="role.value !== selectedRole || role.value === 'admin' || !canManage || permission.key === 'view' || permission.key === 'manage'" @click="togglePermission(permission.key)"><Check v-if="hasPermission(role.value, permission.key)"/></button></td></tr></tbody></table></div></div>
      </section>

      <section v-else-if="active === 'roles'" class="system-panel">
        <div class="panel-title"><div><span class="heading-mark"/><h2>角色与权限</h2></div></div>
        <div class="role-selector"><span>选择角色</span><SelectMenu v-model="selectedRole" :options="userRoleOptions" label="权限角色" id="system-permission-role" variant="map"/><em>{{ activeRole.description }}</em></div>
        <div class="permission-table-wrap"><table class="permission-table"><thead><tr><th>功能权限</th><th v-for="role in roles" :key="role.value" :class="{ 'selected-role-column': role.value === selectedRole }">{{ role.label }}</th></tr></thead><tbody><tr v-for="permission in permissionRows" :key="permission.key"><td>{{ permission.label }}</td><td v-for="role in roles" :key="role.value" :class="{ 'selected-role-column': role.value === selectedRole }"><button class="permission-check" :class="{ checked: hasPermission(role.value, permission.key), locked: role.value === 'admin' || role.value !== selectedRole }" :aria-label="`${role.label} ${permission.label}`" :aria-pressed="hasPermission(role.value, permission.key)" :disabled="role.value !== selectedRole || role.value === 'admin' || !canManage || permission.key === 'view' || permission.key === 'manage'" @click="togglePermission(permission.key)"><Check v-if="hasPermission(role.value, permission.key)"/></button></td></tr></tbody></table></div>
        <div class="role-save-row"><button class="system-primary" :disabled="!canManage || selectedRole === 'admin'" @click="saveRoleDraft"><Save/>保存配置</button></div>
      </section>

      <section v-else-if="active === 'plots'" class="system-panel">
        <div class="panel-title"><div><span class="heading-mark"/><h2>地块与设备</h2><small>{{ allowedPlots.length }} 个授权地块 · {{ allowedDevices.length }} 台设备</small></div></div>
        <div class="resource-grid"><article v-for="plot in allowedPlots" :key="plot.id" class="resource-card"><div class="resource-card-title"><MapPinned/><strong>{{ plotLabel(plot.id) }}</strong><span>{{ plot.area }} 亩</span></div><p>{{ plot.variety }}</p><small>{{ plot.longitude }} · {{ plot.latitude }}</small><div class="resource-progress"><i :style="{ width: `${Math.min(100, 35 + plot.area * 2)}%` }"/></div></article></div>
        <div class="subsection-title"><h3><Activity/>设备状态</h3><small>{{ allowedDevices.length }} 台授权设备</small></div><div class="device-grid"><article v-for="device in allowedDevices" :key="device.id" class="device-card"><div class="device-icon"><Activity/></div><div><strong>{{ device.name }}</strong><small>{{ device.id }} · {{ plotLabel(device.plotId) }}</small></div><span class="device-status" :class="{ offline: device.online === false }"><i/>{{ device.online === false ? '离线' : '在线' }}</span></article></div>
      </section>

      <section v-else-if="active === 'reviews'" class="system-panel"><div class="panel-title"><div><span class="heading-mark"/><h2>数据审核</h2><small>审核采集员提交的病虫害和巡查记录</small></div><span class="review-summary">待审核 {{ pendingReviews }} 条</span></div><div class="review-list"><article v-for="item in shownReviews" :key="item.id" class="review-card"><div class="review-card-head"><span class="role-badge badge-collector">{{ item.type }}</span><time>{{ item.time }}</time><span class="review-status" :class="item.status">{{ item.status === 'pending' ? '待审核' : item.status === 'approved' ? '已通过' : '已退回' }}</span></div><h3>{{ item.description }}</h3><p>{{ item.username }} · {{ plotLabel(item.plotId) }}</p><div v-if="item.status === 'pending'" class="review-actions"><input v-model="reviewNotes[item.id]" aria-label="审核意见" placeholder="填写审核意见（可选）"/><button class="review-approve" :disabled="!canReview" @click="review(item, 'approved')"><Check/>通过</button><button class="review-reject" :disabled="!canReview" @click="review(item, 'rejected')"><X/>退回</button></div><small v-else class="review-note">{{ item.note }}</small></article></div></section>

      <section v-else-if="active === 'logs'" class="system-panel"><div class="panel-title"><div><span class="heading-mark"/><h2>操作日志</h2></div></div><div class="system-table-wrap"><table class="system-table log-table"><thead><tr><th>时间</th><th>操作人</th><th>操作内容</th><th>操作对象</th></tr></thead><tbody><tr v-for="log in shownLogs" :key="log.id"><td>{{ log.time }}</td><td>{{ log.actor }}</td><td>{{ log.action }}</td><td>{{ log.target }}</td></tr></tbody></table></div></section>

      <section v-else class="system-panel settings-panel"><div class="panel-title"><div><span class="heading-mark"/><h2>基础设置</h2><small>平台名称、预警留存与审核策略</small></div><button class="system-primary" :disabled="!canManage" @click="saveSettingDraft"><Check/>保存设置</button></div><div class="settings-form"><label>平台名称<input v-model="settingDraft.platformName" :disabled="!canManage"/></label><label>茶园名称<input v-model="settingDraft.gardenName" :disabled="!canManage"/></label><label>预警保留天数<input v-model.number="settingDraft.alertRetention" type="number" min="1" max="365" :disabled="!canManage"/></label><label class="setting-toggle"><span>上传数据需要审核<small>采集记录提交后进入审核队列</small></span><input v-model="settingDraft.reviewRequired" type="checkbox" :disabled="!canManage"/><i/></label><label class="setting-toggle"><span>启用管理通知<small>展示待审核与状态变化提醒</small></span><input v-model="settingDraft.notifications" type="checkbox" :disabled="!canManage"/><i/></label></div></section>
    </section>

    <div v-if="dialog === 'user'" class="system-dialog-backdrop" @click.self="closeDialog"><section ref="dialogEl" class="system-dialog" role="dialog" aria-modal="true" aria-labelledby="user-dialog-title"><div class="dialog-title"><div><h2 id="user-dialog-title">{{ draft?.id ? '编辑用户' : '新增用户' }}</h2></div><button class="dialog-close" aria-label="关闭" @click="closeDialog"><X/></button></div><div class="dialog-form"><label>用户名<input v-model="draft.username" :disabled="builtinAdmin" autocomplete="off"/></label><label>姓名<input v-model="draft.name"/></label><label>角色<button v-if="builtinAdmin" class="select-trigger select-trigger--map" role="combobox" aria-label="用户角色" disabled>系统管理员</button><SelectMenu v-else v-model="draft.role" :options="userRoleOptions" label="用户角色" id="user-dialog-role" variant="map"/></label><label>授权范围<button v-if="builtinAdmin || draft.role === 'admin'" class="select-trigger select-trigger--map" role="combobox" aria-label="授权范围" disabled>全部地块</button><SelectMenu v-else v-model="draft.scopeMode" :options="scopeOptions" label="授权范围" id="user-dialog-scope" variant="map"/></label><div v-if="draft.scopeMode === 'selected'" class="plot-check-grid"><label v-for="plot in plots" :key="plot.id" class="plot-check"><input v-model="draft.plotIds" type="checkbox" :value="plot.id" :disabled="builtinAdmin"/><span>{{ plot.id }}号地块</span></label></div><label>状态<button v-if="builtinAdmin" class="select-trigger select-trigger--map" role="combobox" aria-label="用户状态" disabled>启用</button><SelectMenu v-else v-model="draft.status" :options="statusOptions.slice(1)" label="用户状态" id="user-dialog-status" variant="map"/></label></div><p v-if="dialogError" class="dialog-error"><Info/>{{ dialogError }}</p><div class="dialog-actions"><button class="system-secondary" @click="closeDialog">取消</button><button class="system-primary" @click="saveUserDraft"><Check/>保存用户</button></div></section></div>
    <Transition name="system-toast"><div v-if="toast" class="system-toast"><Check/>{{ toast }}</div></Transition>
  </main>
</template>
