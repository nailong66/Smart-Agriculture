import { roles, systemState } from './systemData';

const sessionKey = 'tea-demo-session-v1';

export function readDemoSession() {
  try {
    const value = JSON.parse(sessionStorage.getItem(sessionKey) || 'null');
    if (!value || !roles.some(role => role.value === value.role)) return null;
    const user = systemState.users.find(item => item.username === value.username && item.status === 'enabled');
    if (!user || (user.username !== 'admin' && user.role !== value.role)) return null;
    return { username:user.username, name:user.name, role:value.role, scope:user.username === 'admin' && value.role === 'collector' ? [1,2,3,4] : user.scope };
  } catch { return null; }
}

export function saveDemoSession(value) {
  try { sessionStorage.setItem(sessionKey, JSON.stringify({username:value.username,name:value.name,role:value.role,scope:value.scope})); } catch { /* The current page can still display the demo when storage is unavailable. */ }
}

export function clearDemoSession() {
  try { sessionStorage.removeItem(sessionKey); } catch { /* No server session exists in this frontend demo. */ }
}
