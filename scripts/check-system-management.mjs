import { chromium } from 'playwright';
import assert from 'node:assert/strict';
import { mkdir } from 'node:fs/promises';
import { ensureDemoLogin } from './demo-login.mjs';

await mkdir('artifacts', { recursive: true });
const browser = await chromium.launch({ headless: true });
const context = await browser.newContext({ viewport: { width: 1580, height: 1045 } });
const page = await context.newPage();
const errors = [];
page.on('pageerror', error => errors.push(error.message));
page.on('console', message => { if (message.type() === 'error') errors.push(message.text()); });
const loginPage = page.locator('.login-page');
const module = page.locator('.system-management-page');
const nav = page.getByRole('navigation', { name: '平台导航' });
const roleNames = ['用户', '数据采集员', '植保管理人员', '系统管理员'];

async function select(control, label) {
  await control.click();
  const listId = await control.getAttribute('aria-controls');
  assert.ok(listId, 'Role selectors must expose their listbox');
  await page.locator(`#${listId}`).getByRole('option', { name: label, exact: true }).click();
}
async function login(role = '系统管理员', username = 'admin') {
  await loginPage.waitFor();
  await page.getByLabel('账号', { exact: true }).fill(username);
  await page.getByLabel('密码', { exact: true }).fill('admin');
  await select(page.getByRole('combobox', { name: '登录角色', exact: true }), role);
  await page.getByRole('button', { name: '登录平台', exact: true }).click();
  await loginPage.waitFor({ state: 'hidden' });
  await nav.waitFor();
}
async function logout() {
  await page.getByRole('button', { name: '账户菜单', exact: true }).click();
  await page.getByRole('button', { name: '退出登录', exact: true }).click();
  await loginPage.waitFor();
  assert.equal(await page.evaluate(() => sessionStorage.getItem('tea-demo-session-v1')), null);
}
async function noPageOverflow(width) {
  assert.equal(await page.evaluate(() => document.documentElement.scrollWidth > innerWidth), false, `Page overflow at ${width}px`);
}
async function noStoredPasswords() {
  const storage = await page.evaluate(() => ({ session: { ...sessionStorage }, local: { ...localStorage } }));
  assert.doesNotMatch(JSON.stringify(storage), /"(?:password|passwordHash|密码)"\s*:/i, 'Demo passwords must not be persisted');
}
async function menu(label) {
  await page.getByRole('navigation', { name: '系统管理菜单' }).getByRole('button', { name: new RegExp(`^${label}`) }).click();
}
const dialog = page.getByRole('dialog');
const userRows = () => module.locator('.system-table tbody tr');
const userRow = username => userRows().filter({ hasText: username });
async function saveDialog() {
  await dialog.getByRole('button', { name: '保存用户', exact: true }).click();
  await dialog.waitFor({ state: 'hidden' });
}
async function checkDialogFocus() {
  const selector = 'button:not([disabled]),input:not([disabled]),[tabindex="0"]';
  await dialog.evaluate((element, selector) => [...element.querySelectorAll(selector)].filter(control => control.getClientRects().length).at(-1).focus(), selector);
  await page.keyboard.press('Tab');
  assert.equal(await dialog.evaluate((element, selector) => document.activeElement === [...element.querySelectorAll(selector)].filter(control => control.getClientRects().length)[0], selector), true);
  await page.keyboard.press('Shift+Tab');
  assert.equal(await dialog.evaluate((element, selector) => document.activeElement === [...element.querySelectorAll(selector)].filter(control => control.getClientRects().length).at(-1), selector), true);
}

try {
  // A protected hash is retained so signing in opens the user's intended page.
  await page.goto('http://localhost:5173/#/system');
  await loginPage.waitFor();
  assert.equal(await module.count(), 0);
  assert.equal(await page.getByLabel('账号', { exact: true }).inputValue(), 'admin');
  assert.equal(await page.getByLabel('密码', { exact: true }).inputValue(), 'admin');
  assert.match(await page.getByRole('combobox', { name: '登录角色' }).innerText(), /系统管理员/);
  await page.getByRole('button', { name: '显示密码', exact: true }).click();
  assert.equal(await page.getByLabel('密码', { exact: true }).getAttribute('type'), 'text');
  await page.getByRole('button', { name: '隐藏密码', exact: true }).click();
  assert.equal(await page.getByLabel('密码', { exact: true }).getAttribute('type'), 'password');
  await page.getByLabel('密码', { exact: true }).fill('wrong-password');
  await page.getByRole('button', { name: '登录平台', exact: true }).click();
  await page.getByRole('alert').waitFor();
  assert.equal(await nav.count(), 0);
  assert.equal(await page.evaluate(() => sessionStorage.getItem('tea-demo-session-v1')), null);
  for (const width of [1580, 768, 390]) {
    await page.setViewportSize({ width, height: width === 390 ? 844 : 1045 });
    await noPageOverflow(width);
    await page.screenshot({ path: `artifacts/login-${width}.png`, fullPage: true });
    const control = page.getByRole('combobox', { name: '登录角色' });
    await control.click();
    const bounds = await page.locator(`#${await control.getAttribute('aria-controls')}`).locator('..').boundingBox();
    assert.ok(bounds.x >= 0 && bounds.x + bounds.width <= width + 1, `Login role menu outside ${width}px viewport`);
    await page.keyboard.press('Escape');
  }
  await page.setViewportSize({ width: 1580, height: 1045 });
  await ensureDemoLogin(page);
  await module.waitFor();
  assert.match(page.url(), /#\/system$/);
  await page.reload();
  await module.waitFor();
  await noStoredPasswords();

  assert.equal(await userRows().count(), 4);
  assert.match(await userRow('collector01').innerText(), /1—4号地块/);
  await userRow('collector01').getByRole('button', { name: '编辑', exact: true }).click();
  for (const id of [1, 2, 3, 4]) assert.equal(await dialog.getByRole('checkbox', { name: `${id}号地块`, exact: true }).isChecked(), true);
  await dialog.getByLabel('姓名', { exact: true }).fill('李华（演示）');
  await saveDialog();
  assert.match(await userRow('collector01').innerText(), /1—4号地块/);
  await userRow('admin').getByRole('button', { name: '编辑', exact: true }).click();
  assert.equal(await dialog.getByLabel('用户名', { exact: true }).isDisabled(), true);
  for (const name of ['用户角色', '用户状态', '授权范围']) assert.equal(await dialog.getByRole('combobox', { name, exact: true }).isDisabled(), true);
  await page.keyboard.press('Escape'); await dialog.waitFor({ state: 'hidden' });
  await module.getByRole('button', { name: '新增用户', exact: true }).click();
  await dialog.waitFor();
  await dialog.getByLabel('用户名', { exact: true }).fill('demo_test');
  await dialog.getByLabel('姓名', { exact: true }).fill('演示测试用户');
  await select(dialog.getByRole('combobox', { name: '用户角色', exact: true }), '数据采集员');
  await select(dialog.getByRole('combobox', { name: '授权范围', exact: true }), '指定地块');
  await dialog.getByRole('checkbox', { name: '2号地块', exact: true }).check();
  await dialog.getByRole('checkbox', { name: '3号地块', exact: true }).check();
  await saveDialog();
  assert.match(await userRow('demo_test').innerText(), /演示测试用户.*数据采集员.*2—3号地块.*启用/s);
  await page.getByRole('textbox', { name: '搜索用户名或姓名', exact: true }).fill('演示测试');
  assert.equal(await userRows().count(), 1);
  await page.getByRole('textbox', { name: '搜索用户名或姓名', exact: true }).fill('');
  await select(page.getByRole('combobox', { name: '筛选角色', exact: true }), '数据采集员');
  assert.equal(await userRows().count(), 2);
  await select(page.getByRole('combobox', { name: '筛选角色', exact: true }), '全部角色');
  await userRow('demo_test').getByRole('button', { name: '编辑', exact: true }).click();
  assert.equal(await dialog.getByRole('checkbox', { name: '2号地块', exact: true }).isChecked(), true);
  assert.equal(await dialog.getByRole('checkbox', { name: '3号地块', exact: true }).isChecked(), true);
  await dialog.getByLabel('姓名', { exact: true }).fill('演示测试用户已编辑');
  await saveDialog();
  assert.match(await userRow('demo_test').innerText(), /演示测试用户已编辑/);
  await page.reload(); await module.waitFor();
  assert.match(await userRow('demo_test').innerText(), /演示测试用户已编辑/);

  // Permissions control navigation and remain saved after a refresh.
  await menu('角色与权限');
  await select(page.getByRole('combobox', { name: '权限角色', exact: true }), '数据采集员');
  const taskPermission = module.getByRole('button', { name: '数据采集员 确认方案与管理防控任务', exact: true });
  assert.equal(await taskPermission.locator('svg').count(), 0);
  await taskPermission.click();
  const savePermissionButton = module.getByRole('button', { name: '保存配置', exact: true });
  if (await savePermissionButton.count()) await savePermissionButton.click();
  await page.reload(); await module.waitFor(); await menu('角色与权限');
  await select(page.getByRole('combobox', { name: '权限角色', exact: true }), '数据采集员');
  assert.equal(await taskPermission.locator('svg').count(), 1);

  await menu('地块与设备');
  assert.equal(await module.locator('.resource-card').count(), 9);
  assert.equal(await module.locator('.device-card').count(), 5);
  assert.match(await module.locator('.resource-card').first().innerText(), /114\./);
  assert.ok(await module.locator('.device-card').filter({ hasText: '离线' }).count() > 0, 'Offline device must remain offline');
  await menu('数据审核');
  const pendingReview = module.locator('.review-card').filter({ hasText: '待审核' }).first();
  await pendingReview.getByRole('textbox', { name: '审核意见', exact: true }).fill('演示审核通过');
  await pendingReview.getByRole('button', { name: '通过', exact: true }).click();
  assert.match(await module.locator('.review-list').innerText(), /演示审核通过/);
  await menu('基础设置');
  await module.getByLabel('预警保留天数', { exact: true }).fill('45');
  await module.getByRole('button', { name: '保存设置', exact: true }).click();
  await page.reload(); await module.waitFor(); await menu('基础设置');
  assert.equal(await module.getByLabel('预警保留天数', { exact: true }).inputValue(), '45');
  await menu('操作日志');
  assert.match(await module.locator('.log-table').innerText(), /新增用户.*demo_test/s);
  assert.match(await module.locator('.log-table').innerText(), /编辑用户.*demo_test/s);
  assert.match(await module.locator('.log-table').innerText(), /保存角色权限/);
  assert.match(await module.locator('.log-table').innerText(), /审核通过/);
  assert.match(await module.locator('.log-table').innerText(), /保存基础设置/);
  await noStoredPasswords();

  // Default admin/admin can demonstrate all four roles; permissions affect routes.
  await logout();
  for (const role of roleNames) {
    await login(role);
    assert.match(await page.getByRole('button', { name: '账户菜单', exact: true }).innerText(), new RegExp(role));
    await page.goto('http://localhost:5173/#/system');
    await module.waitFor();
    await menu('用户管理');
    assert.equal(await module.getByRole('button', { name: '新增用户', exact: true }).isDisabled(), role !== '系统管理员');
    if (role === '用户') {
      assert.equal(await nav.getByRole('button', { name: '病情/虫情诊断', exact: true }).count(), 0);
      await page.goto('http://localhost:5173/#/diagnosis');
      await page.locator('.dashboard').waitFor();
      assert.equal(await page.locator('.diagnosis-page').count(), 0);
    }
    if (role === '数据采集员') {
      await page.goto('http://localhost:5173/#/decision');
      await page.locator('.decision-page').waitFor();
    }
    if (role === '植保管理人员') {
      await menu('数据审核');
      assert.equal(await module.getByRole('button', { name: '通过', exact: true }).first().isDisabled(), false);
    }
    await page.reload(); await nav.waitFor();
    await logout();
  }

  // A created enabled account can sign in; a disabled account is rejected.
  await login('数据采集员', 'demo_test');
  assert.match(await page.getByRole('button', { name: '账户菜单', exact: true }).innerText(), /数据采集员/);
  await page.goto('http://localhost:5173/#/system'); await module.waitFor();
  assert.equal(await userRows().count(), 1);
  assert.match(await userRows().innerText(), /demo_test.*2—3号地块/s);
  await menu('地块与设备');
  assert.equal(await module.locator('.resource-card').count(), 2);
  await logout(); await login();
  await page.goto('http://localhost:5173/#/system'); await module.waitFor();
  await menu('用户管理');
  await userRow('demo_test').getByRole('button', { name: '编辑', exact: true }).click();
  await select(dialog.getByRole('combobox', { name: '用户状态', exact: true }), '停用');
  await saveDialog();
  await select(page.getByRole('combobox', { name: '筛选状态', exact: true }), '停用');
  assert.equal(await userRows().count(), 1);
  assert.match(await userRows().innerText(), /demo_test.*停用/s);
  await logout();
  await select(page.getByRole('combobox', { name: '登录角色', exact: true }), '数据采集员');
  await page.getByLabel('账号', { exact: true }).fill('demo_test');
  await page.getByRole('button', { name: '登录平台', exact: true }).click();
  await page.getByRole('alert').waitFor();
  assert.match(await page.getByRole('alert').innerText(), /停用/);
  assert.equal(await nav.count(), 0);
  await login();

  // Check the management screens and editor at desktop/tablet/phone sizes.
  await page.goto('http://localhost:5173/#/system'); await module.waitFor();
  for (const width of [1580, 768, 390]) {
    await page.setViewportSize({ width, height: width === 390 ? 844 : 1045 });
    await menu('用户管理'); await noPageOverflow(width);
    await page.screenshot({ path: `artifacts/system-management-${width}.png`, fullPage: true });
    await module.getByRole('button', { name: '新增用户', exact: true }).click();
    await checkDialogFocus();
    const bounds = await dialog.boundingBox(), height = page.viewportSize().height;
    assert.ok(bounds && bounds.x >= 0 && bounds.y >= 0 && bounds.x + bounds.width <= width + 1 && bounds.y + bounds.height <= height + 1, `User editor clipped at ${width}px`);
    await page.screenshot({ path: `artifacts/system-user-editor-${width}.png`, fullPage: true });
    await page.keyboard.press('Escape'); await dialog.waitFor({ state: 'hidden' });
    assert.equal(await module.getByRole('button', { name: '新增用户', exact: true }).evaluate(button => document.activeElement === button), true, 'Editor must restore focus to its trigger');
    for (const item of ['角色与权限', '地块与设备', '数据审核', '操作日志', '基础设置']) {
      await menu(item); await noPageOverflow(width);
    }
  }
  await page.setViewportSize({ width: 1580, height: 1045 });
  await nav.getByRole('button', { name: '首页', exact: true }).click();
  await page.locator('.dashboard').waitFor();
  await nav.getByRole('button', { name: '监测预警', exact: true }).click();
  await page.locator('.monitoring-page').waitFor();
  await noStoredPasswords();

  assert.deepEqual(errors, [], 'Browser errors');
  console.log('System management, demo sign-in, roles, users, permissions, review, settings and responsive checks passed.');
} finally {
  await context.close();
  await browser.close();
}
