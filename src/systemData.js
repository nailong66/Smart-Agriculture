import { reactive } from 'vue';

const STORAGE_KEY = 'tea-system-management-v1';
const STORAGE_VERSION = 1;
const BUILTIN_ADMIN_ID = 'user-admin';

export const roles = [
  { value: 'viewer', label: '用户', description: '仅查看授权数据', tone: 'blue' },
  { value: 'collector', label: '数据采集员', description: '上传图像与调查记录', tone: 'green' },
  { value: 'plantcare', label: '植保管理人员', description: '审核数据与管理防控任务', tone: 'orange' },
  { value: 'admin', label: '系统管理员', description: '管理账号、角色及系统设置', tone: 'purple' },
];

export const permissionRows = [
  { key: 'view', label: '查看监测与预警' },
  { key: 'upload', label: '上传病虫害图像' },
  { key: 'inspection', label: '填报调查与复查记录' },
  { key: 'review', label: '审核上传数据' },
  { key: 'tasks', label: '确认方案与管理防控任务' },
  { key: 'manage', label: '管理用户与系统配置' },
];

const roleValues = new Set(roles.map(role => role.value));
const permissionKeys = permissionRows.map(row => row.key);
const defaultPermissions = {
  viewer: ['view'],
  collector: ['view', 'upload', 'inspection'],
  plantcare: ['view', 'upload', 'inspection', 'review', 'tasks'],
  admin: [...permissionKeys],
};

const defaultUsers = [
  { id: 'user-viewer', username: 'viewer01', name: '陈明', role: 'viewer', scope: 'all', status: 'enabled', lastLogin: '2026-09-10 08:10' },
  { id: 'user-collector', username: 'collector01', name: '李华', role: 'collector', scope: [1, 2, 3, 4], status: 'enabled', lastLogin: '2026-09-10 08:25' },
  { id: 'user-plantcare', username: 'plantcare01', name: '王芳', role: 'plantcare', scope: 'all', status: 'enabled', lastLogin: '2026-09-10 08:30' },
  { id: BUILTIN_ADMIN_ID, username: 'admin', name: '管理员', role: 'admin', scope: 'all', status: 'enabled', lastLogin: '2026-09-10 08:00' },
];

const defaultReviews = [
  { id: 'review-demo-1', time: '2026-09-10 08:30', username: 'collector01', plotId: 4, type: '病害图像', description: '嫩叶出现圆形病斑，提交茶饼病疑似图像供复核', status: 'pending', note: '' },
  { id: 'review-demo-2', time: '2026-09-10 08:15', username: 'plantcare01', plotId: 9, type: '虫情调查', description: '茶小绿叶蝉虫口密度升高，提交田间抽样调查记录', status: 'pending', note: '' },
  { id: 'review-demo-3', time: '2026-09-09 16:40', username: 'collector01', plotId: 3, type: '巡查记录', description: '完成嫩梢与叶背巡查，补充现场照片及地块记录', status: 'approved', note: '记录完整，已审核' },
  { id: 'review-demo-4', time: '2026-09-09 14:20', username: 'collector01', plotId: 2, type: '病害图像', description: '叶片照片对焦不清晰，需重新拍摄上传', status: 'rejected', note: '请补充清晰的叶片正面、背面照片' },
];

const defaultSettings = {
  platformName: '欧标茶园病虫害智慧防控',
  gardenName: '示范茶园',
  alertRetention: 30,
  reviewRequired: true,
  notifications: true,
};

function clone(value) {
  return JSON.parse(JSON.stringify(value));
}

function requiredText(value, label, maxLength) {
  if (typeof value !== 'string' || !value.trim()) throw new Error(`请填写${label}`);
  const result = value.trim();
  if (result.length > maxLength) throw new Error(`${label}不能超过 ${maxLength} 个字符`);
  return result;
}

function validScope(scope) {
  if (scope === 'all') return 'all';
  if (!Array.isArray(scope) || !scope.length || scope.some(id => !Number.isInteger(id) || id < 1 || id > 9)) {
    throw new Error('请至少选择一个有效地块（1—9号），或选择全部地块');
  }
  return [...new Set(scope)].sort((a, b) => a - b);
}

function validatedUser(draft, id, lastLogin = '—') {
  if (!draft || typeof draft !== 'object') throw new Error('用户信息无效');
  const username = requiredText(draft.username, '用户名', 32);
  if (!/^[a-zA-Z][a-zA-Z0-9_-]{2,31}$/.test(username)) {
    throw new Error('用户名需以字母开头，由 3—32 位字母、数字、下划线或短横线组成');
  }
  const name = requiredText(draft.name, '姓名', 30);
  if (!roleValues.has(draft.role)) throw new Error('请选择有效角色');
  if (!['enabled', 'disabled'].includes(draft.status)) throw new Error('请选择有效用户状态');
  const scope = validScope(draft.scope);
  if (draft.role === 'admin' && scope !== 'all') throw new Error('系统管理员的授权范围必须为全部地块');
  return { id, username, name, role: draft.role, scope, status: draft.status, lastLogin };
}

function validatedPermissions(role, keys) {
  if (!roleValues.has(role)) throw new Error('请选择有效角色');
  if (!Array.isArray(keys) || keys.some(key => !permissionKeys.includes(key))) throw new Error('权限配置包含无效功能');
  if (role !== 'admin' && keys.includes('manage')) throw new Error('用户与系统配置管理仅开放给系统管理员');
  return permissionKeys.filter(key => key === 'view' || keys.includes(key));
}

function validatedSettings(values) {
  if (!values || typeof values !== 'object') throw new Error('系统设置无效');
  const platformName = requiredText(values.platformName, '平台名称', 60);
  const gardenName = requiredText(values.gardenName, '茶园名称', 40);
  const alertRetention = Number(values.alertRetention);
  if (!Number.isInteger(alertRetention) || alertRetention < 1 || alertRetention > 365) {
    throw new Error('预警保留天数需为 1—365 的整数');
  }
  if (typeof values.reviewRequired !== 'boolean' || typeof values.notifications !== 'boolean') throw new Error('开关设置无效');
  return { platformName, gardenName, alertRetention, reviewRequired: values.reviewRequired, notifications: values.notifications };
}

function createDefaultState() {
  return {
    users: clone(defaultUsers),
    permissions: clone(defaultPermissions),
    logs: [
      { id: 'log-demo-1', time: '2026-09-10 08:30', actor: 'plantcare01', action: '审核巡查记录', target: '3号地块 · 巡查记录' },
      { id: 'log-demo-2', time: '2026-09-10 08:25', actor: 'collector01', action: '上传病害图像', target: '4号地块 · 茶饼病疑似' },
      { id: 'log-demo-3', time: '2026-09-10 08:00', actor: 'admin', action: '登录系统', target: '系统管理' },
    ],
    reviews: clone(defaultReviews),
    settings: clone(defaultSettings),
  };
}

function loadState() {
  const result = createDefaultState();
  try {
    const raw = globalThis.localStorage?.getItem(STORAGE_KEY);
    if (!raw) return result;
    const saved = JSON.parse(raw);
    if (saved.version !== STORAGE_VERSION || !saved.state || typeof saved.state !== 'object') return result;
    const data = saved.state;

    if (Array.isArray(data.users)) {
      const seenIds = new Set();
      const seenNames = new Set();
      const users = [];
      for (const entry of data.users.slice(0, 200)) {
        try {
          const id = requiredText(entry.id, '用户编号', 80);
          const user = validatedUser(entry, id, typeof entry.lastLogin === 'string' ? entry.lastLogin.slice(0, 30) : '—');
          if (id === BUILTIN_ADMIN_ID || user.username.toLowerCase() === 'admin') {
            if (id !== BUILTIN_ADMIN_ID || user.username !== 'admin' || user.role !== 'admin' || user.status !== 'enabled') continue;
            user.scope = 'all';
          }
          const nameKey = user.username.toLowerCase();
          if (seenIds.has(id) || seenNames.has(nameKey)) continue;
          seenIds.add(id);
          seenNames.add(nameKey);
          users.push(user);
        } catch { /* Ignore invalid stored rows and retain a usable administrator. */ }
      }
      if (!users.some(user => user.id === BUILTIN_ADMIN_ID)) users.push(clone(defaultUsers.at(-1)));
      result.users = users;
    }

    for (const role of roleValues) {
      if (role === 'admin') continue;
      try { result.permissions[role] = validatedPermissions(role, data.permissions?.[role]); } catch { /* Retain this role's defaults. */ }
    }

    if (Array.isArray(data.logs)) {
      result.logs = data.logs.filter(entry => entry && ['id', 'time', 'actor', 'action', 'target'].every(key => typeof entry[key] === 'string'))
        .slice(0, 200).map(entry => ({ id: entry.id.slice(0, 80), time: entry.time.slice(0, 30), actor: entry.actor.slice(0, 50), action: entry.action.replaceAll('（展示样例）', '').slice(0, 80), target: entry.target === '展示平台' ? '智慧防控平台' : entry.target.slice(0, 160) }));
    }

    if (Array.isArray(data.reviews)) {
      const seenReviewIds = new Set();
      const reviews = [];
      for (const entry of data.reviews.slice(0, 100)) {
        if (!entry || !['id', 'time', 'username', 'type', 'description'].every(key => typeof entry[key] === 'string')) continue;
        if (!Number.isInteger(entry.plotId) || entry.plotId < 1 || entry.plotId > 9 || !['pending', 'approved', 'rejected'].includes(entry.status)) continue;
        const id = entry.id.slice(0, 80);
        if (!id || seenReviewIds.has(id)) continue;
        seenReviewIds.add(id);
        reviews.push({ id, time: entry.time.slice(0, 30), username: entry.username.slice(0, 32), plotId: entry.plotId, type: entry.type.slice(0, 30), description: entry.description.replaceAll('（展示样例）', '').slice(0, 300), status: entry.status, note: typeof entry.note === 'string' ? entry.note.replaceAll('（展示样例）', '').slice(0, 300) : '' });
      }
      result.reviews = reviews;
    }

    try { result.settings = validatedSettings(data.settings); } catch { /* Retain valid default settings. */ }
  } catch { /* Storage may be unavailable or a previous saved value may be corrupt. */ }
  return result;
}

export const systemState = reactive(loadState());

function persist() {
  // Only selected display fields are saved; demo passwords are never persisted.
  try {
    const state = {
      users: systemState.users.map(user => ({ id: user.id, username: user.username, name: user.name, role: user.role, scope: user.scope, status: user.status, lastLogin: user.lastLogin })),
      permissions: Object.fromEntries(roles.map(role => [role.value, [...systemState.permissions[role.value]]])),
      logs: systemState.logs.map(log => ({ id: log.id, time: log.time, actor: log.actor, action: log.action, target: log.target })),
      reviews: systemState.reviews.map(review => ({ id: review.id, time: review.time, username: review.username, plotId: review.plotId, type: review.type, description: review.description, status: review.status, note: review.note })),
      settings: { ...systemState.settings },
    };
    globalThis.localStorage?.setItem(STORAGE_KEY, JSON.stringify({ version: STORAGE_VERSION, state }));
  } catch { /* Keep the current demonstration usable if browser storage is unavailable. */ }
}

function newId(prefix) {
  return `${prefix}-${globalThis.crypto?.randomUUID?.() || `${Date.now()}-${Math.random().toString(36).slice(2, 10)}`}`;
}

function localTime() {
  const now = new Date();
  const pad = value => String(value).padStart(2, '0');
  return `${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(now.getDate())} ${pad(now.getHours())}:${pad(now.getMinutes())}:${pad(now.getSeconds())}`;
}

export function canRole(role, key) {
  return roleValues.has(role) && permissionKeys.includes(key) && (role === 'admin' || systemState.permissions[role]?.includes(key));
}

export function scopeLabel(user) {
  if (!user) return '—';
  if (user.scope === 'all') return user.role === 'admin' ? '全平台' : '全茶园';
  if (!Array.isArray(user.scope) || !user.scope.length) return '未授权地块';
  const plots = [...new Set(user.scope)].sort((a, b) => a - b);
  const groups = [];
  let start = plots[0];
  let end = start;
  for (let index = 1; index <= plots.length; index += 1) {
    if (index < plots.length && plots[index] === end + 1) end = plots[index];
    else {
      groups.push(start === end ? String(start) : `${start}—${end}`);
      start = plots[index];
      end = start;
    }
  }
  return `${groups.join('、')}号地块`;
}

export function recordLog(action, target, actor = 'admin') {
  const actorName = typeof actor === 'string' ? actor : actor?.username;
  const log = {
    id: newId('log'),
    time: localTime(),
    actor: typeof actorName === 'string' && actorName.trim() ? actorName.trim().slice(0, 50) : 'admin',
    action: requiredText(action, '操作内容', 80),
    target: requiredText(target, '操作对象', 160),
  };
  systemState.logs.unshift(log);
  systemState.logs.splice(200);
  persist();
  return log;
}

export function saveUser(draft, actor = 'admin') {
  const existing = draft?.id ? systemState.users.find(user => user.id === draft.id) : null;
  if (draft?.id && !existing) throw new Error('用户不存在，请刷新后重试');
  const user = validatedUser(draft, existing?.id || newId('user'), existing?.lastLogin || '—');
  if (systemState.users.some(entry => entry.id !== user.id && entry.username.toLowerCase() === user.username.toLowerCase())) {
    throw new Error('用户名已存在，请使用其他用户名');
  }
  if (existing?.id === BUILTIN_ADMIN_ID && (user.username !== 'admin' || user.role !== 'admin' || user.status !== 'enabled' || user.scope !== 'all')) {
    throw new Error('内置管理员的用户名、角色、状态与授权范围不可修改');
  }
  if (existing) Object.assign(existing, user);
  else {
    if (systemState.users.length >= 200) throw new Error('用户数量已达上限');
    systemState.users.push(user);
  }
  recordLog(existing ? '编辑用户' : '新增用户', `${user.username} · ${user.name}`, actor);
  return existing || systemState.users.at(-1);
}

export function savePermissions(role, keys, actor = 'admin') {
  const permissions = validatedPermissions(role, keys);
  if (role === 'admin') throw new Error('系统管理员拥有全部权限，无需修改');
  systemState.permissions[role] = permissions;
  recordLog('保存角色权限', roles.find(entry => entry.value === role).label, actor);
  return [...permissions];
}

export function reviewRecord(id, status, note = '', actor = 'admin') {
  const review = systemState.reviews.find(entry => entry.id === id);
  if (!review) throw new Error('审核记录不存在');
  if (!['approved', 'rejected'].includes(status)) throw new Error('请选择通过或退回');
  if (review.status !== 'pending') throw new Error('该记录已处理，无需重复审核');
  if (typeof note !== 'string' || note.trim().length > 300) throw new Error('审核意见不能超过 300 个字符');
  review.status = status;
  review.note = note.trim() || (status === 'approved' ? '审核通过' : '请补充资料后重新提交');
  recordLog(status === 'approved' ? '审核通过' : '退回数据', `${review.plotId}号地块 · ${review.type}`, actor);
  return review;
}

export function saveSettings(values, actor = 'admin') {
  const settings = validatedSettings(values);
  Object.assign(systemState.settings, settings);
  recordLog('保存基础设置', settings.platformName, actor);
  return systemState.settings;
}

export function authenticateDemo(username, password, role) {
  if (typeof username !== 'string' || !username.trim()) throw new Error('请输入账号');
  if (password !== 'admin') throw new Error('账号或密码不正确');
  if (!roleValues.has(role)) throw new Error('请选择登录角色');
  const user = systemState.users.find(entry => entry.username === username.trim());
  if (!user) throw new Error('账号或密码不正确');
  if (user.status !== 'enabled') throw new Error('该账号已停用，请使用其他账号');
  if (user.username !== 'admin' && user.role !== role) throw new Error('所选角色与账号角色不匹配');
  const session = {
    username: user.username,
    name: user.name,
    role,
    scope: user.username === 'admin' ? (role === 'collector' ? [1, 2, 3, 4] : 'all') : clone(user.scope),
  };
  user.lastLogin = localTime();
  recordLog('登录系统', roles.find(entry => entry.value === role).label, user.username);
  return session;
}
