import { ensureDemoLogin } from './demo-login.mjs';
import { chromium } from 'playwright';
import assert from 'node:assert/strict';
import { mkdir, readFile } from 'node:fs/promises';
import { decisionRisks } from '../src/decisionData.js';

await mkdir('artifacts', { recursive: true });
const browser = await chromium.launch({ headless: true });
const page = await browser.newPage({ viewport: { width: 1580, height: 1045 } });
const errors = [];
page.on('pageerror', error => errors.push(error.message));
const nav = page.getByRole('navigation', { name: '平台导航' });
const dialog = page.getByRole('dialog');
const expectedRisks = [
  [4, '茶饼病', '高风险'], [6, '茶小绿叶蝉', '高风险'], [8, '茶炭疽病', '高风险'],
  [2, '茶饼病', '中风险'], [5, '茶小绿叶蝉', '中风险'], [9, '茶尺蠖', '中风险'],
];

async function closeDialog() {
  await page.keyboard.press('Escape');
  await dialog.waitFor({ state: 'hidden' });
}

async function checkFocusTrap() {
  const selector = 'button:not([disabled]), input:not([disabled]), textarea:not([disabled]), select:not([disabled]), a[href]';
  await dialog.evaluate((element, selector) => {
    const controls = [...element.querySelectorAll(selector)].filter(control => control.getClientRects().length > 0 && control.tabIndex !== -1);
    controls.at(-1).focus();
  }, selector);
  await page.keyboard.press('Tab');
  assert.equal(await dialog.evaluate((element, selector) => {
    const controls = [...element.querySelectorAll(selector)].filter(control => control.getClientRects().length > 0 && control.tabIndex !== -1);
    return document.activeElement === controls[0];
  }, selector), true, 'Tab must cycle from last dialog control to first');
  await page.keyboard.press('Shift+Tab');
  assert.equal(await dialog.evaluate((element, selector) => {
    const controls = [...element.querySelectorAll(selector)].filter(control => control.getClientRects().length > 0 && control.tabIndex !== -1);
    return document.activeElement === controls.at(-1);
  }, selector), true, 'Shift+Tab must cycle from first dialog control to last');
}

const rows = page.locator('.decision-risk-table tbody tr');
const taskRows = page.locator('.decision-task-table tbody tr');
const riskTabs = page.locator('.decision-tabs');
const riskSelect = page.getByRole('combobox', { name: '筛选风险等级' });
const search = page.getByRole('textbox', { name: '搜索地块或病虫害' });
const rowForRisk = risk => page.locator(`.decision-risk-table tr[data-risk-id="${risk.id}"]`);
const taskRow = id => page.locator(`.decision-task-table tr[data-task-id="${id}"]`);
const storageKey = 'tea-decision-tasks';
const getSavedTasks = () => page.evaluate(key => JSON.parse(localStorage.getItem(key) || '[]'), storageKey);
const openPlan = async risk => {
  await rowForRisk(risk).getByRole('button', { name: `查看${risk.plotId}号地块${risk.hazard}防控方案`, exact: true }).click();
  await dialog.waitFor();
  assert.match(await dialog.locator('.decision-dialog-subject').innerText(), new RegExp(`${risk.plotId}号地块.*${risk.hazard}.*${risk.severity}风险`, 's'));
};

try {
  await page.goto('http://localhost:5173/');
  await ensureDemoLogin(page);
  await page.locator('.dashboard').waitFor();
  assert.match(await page.locator('.stats').innerText(), /监测点位\s*5\s*个/);
  const mapModes = ['病害风险', '虫害风险', '综合风险'];
  const originalMapRisk = [];
  for (const mode of mapModes) {
    await page.getByRole('button', { name: mode, exact: true }).click();
    const labels = await page.locator('.nine-map-plot').evaluateAll(elements => elements.map(element => element.getAttribute('aria-label')));
    assert.equal(labels.length, 9);
    originalMapRisk.push(labels);
  }
  await page.locator('.entry-grid').getByRole('button', { name: '防控决策', exact: true }).click();
  await page.locator('.decision-page').waitFor();
  assert.match(page.url(), /#\/decision$/);
  assert.equal(await nav.locator('.active').innerText(), '防控决策');
  await nav.getByRole('button', { name: '首页', exact: true }).click();
  await page.locator('.dashboard').waitFor();
  await page.goBack();
  await page.locator('.decision-page').waitFor();
  await page.goForward();
  await page.locator('.dashboard').waitFor();
  await nav.getByRole('button', { name: '防控决策', exact: true }).click();
  await page.locator('.decision-page').waitFor();
  await page.reload();
  await page.locator('.decision-page').waitFor();
  assert.equal(await nav.locator('.active').innerText(), '防控决策');
  assert.equal(await page.locator('.dashboard, .monitoring-page, .diagnosis-page').count(), 0);
  assert.equal(await rows.count(), 6);
  assert.deepEqual(await page.locator('.decision-stat strong').allTextContents(), ['3项', '3项', '3项', '3项']);
  assert.deepEqual(await rows.evaluateAll(elements => elements.map(element => [...element.querySelectorAll('td')].slice(0, 3).map(cell => cell.textContent.trim()))), expectedRisks.map(([plot, hazard, severity]) => [`${plot}号地块`, hazard, severity]));
  assert.deepEqual(await taskRows.locator('.decision-task-status').allTextContents(), ['待执行', '已完成']);
  assert.ok(await page.getByRole('button', { name: '上一页', exact: true }).isDisabled());
  assert.ok(await page.getByRole('button', { name: '下一页', exact: true }).isDisabled());

  await riskTabs.getByRole('button', { name: '病害风险', exact: true }).click();
  assert.deepEqual(await rows.locator('.decision-plot-cell').allTextContents(), ['4号地块', '8号地块', '2号地块']);
  await riskSelect.selectOption('high');
  assert.equal(await rows.count(), 2);
  await riskSelect.selectOption('medium');
  assert.equal(await rows.count(), 1);
  assert.match(await rows.innerText(), /2号地块.*茶饼病/s);
  await riskTabs.getByRole('button', { name: '虫害风险', exact: true }).click();
  assert.deepEqual(await rows.locator('.decision-plot-cell').allTextContents(), ['5号地块', '9号地块']);
  await search.fill('茶尺蠖');
  assert.equal(await rows.count(), 1);
  assert.match(await rows.innerText(), /9号地块/);
  await page.getByRole('button', { name: '清空搜索', exact: true }).click();
  await riskSelect.selectOption('high-medium');
  await riskTabs.getByRole('button', { name: '全部风险', exact: true }).click();
  await search.fill('6号地块');
  assert.equal(await rows.count(), 1);
  assert.match(await rows.innerText(), /茶小绿叶蝉.*高风险/s);
  await search.fill('不存在的风险');
  assert.equal(await rows.count(), 0);
  assert.ok(await page.getByText('暂无符合条件的风险', { exact: true }).isVisible());
  await page.getByRole('button', { name: '清除筛选', exact: true }).click();
  assert.equal(await rows.count(), 6);

  for (const risk of decisionRisks) {
    const button = rowForRisk(risk).getByRole('button');
    await openPlan(risk);
    assert.equal(await dialog.getAttribute('aria-modal'), 'true');
    assert.ok((await dialog.innerText()).includes(risk.plan.basis));
    assert.deepEqual(await dialog.locator('.decision-dialog-steps p').allTextContents(), risk.plan.steps);
    await checkFocusTrap();
    await closeDialog();
    assert.equal(await button.evaluate(element => document.activeElement === element), true, 'Closing a plan must restore focus to its button');
  }

  const exportRisk = decisionRisks.find(risk => risk.plotId === 9);
  await openPlan(exportRisk);
  await page.getByLabel('执行备注', { exact: false }).fill('验收：九号地块巡查幼虫位置。');
  const downloadPromise = page.waitForEvent('download');
  await dialog.getByRole('button', { name: '下载方案', exact: true }).click();
  const download = await downloadPromise;
  assert.equal(download.suggestedFilename(), '9号地块-茶尺蠖-防控方案.txt');
  const exportedText = await readFile(await download.path(), 'utf8');
  assert.ok(exportedText.includes('9号地块 · 茶尺蠖 · 中风险'));
  assert.ok(exportedText.includes(exportRisk.plan.basis));
  assert.ok(exportedText.includes('验收：九号地块巡查幼虫位置。'));
  assert.ok(!exportedText.includes('茶小绿叶蝉'));
  await closeDialog();

  const newRisk = decisionRisks.find(risk => risk.plotId === 4);
  await openPlan(newRisk);
  const planDate = dialog.locator('#decision-planned-at');
  await planDate.fill('2026-09-09T16:00');
  await dialog.getByRole('button', { name: '确认方案', exact: true }).click();
  assert.equal(await dialog.locator('#decision-plan-form').evaluate(form => form.checkValidity()), false);
  assert.equal(await taskRows.count(), 2, 'Invalid dates must not create tasks');
  await planDate.fill('2026-09-11T14:30');
  await dialog.locator('#decision-plan-notes').fill('验收：安排四号地块现场核查。');
  await dialog.getByRole('button', { name: '确认方案', exact: true }).click();
  await dialog.waitFor({ state: 'hidden' });
  assert.equal(await taskRows.count(), 3);
  let saved = await getSavedTasks();
  const created = saved.find(task => task.riskId === newRisk.id);
  assert.ok(created);
  assert.equal(created.plannedAt, '2026-09-11 14:30');
  assert.equal(created.status, '待执行');
  assert.equal(created.notes, '验收：安排四号地块现场核查。');
  await openPlan(newRisk);
  assert.ok(await dialog.getByRole('button', { name: '已创建任务', exact: true }).isDisabled());
  assert.match(await dialog.locator('.decision-dialog-existing').innerText(), /2026-09-11 14:30/);
  await closeDialog();
  assert.equal(await taskRows.count(), 3, 'Viewing an existing pending plan must not duplicate its task');
  await page.reload();
  await page.locator('.decision-page').waitFor();
  assert.equal(await taskRows.count(), 3);
  assert.match(await taskRow(created.id).innerText(), /4号地块.*茶饼病.*09-11 14:30.*待执行/s);

  await taskRow('task-demo-5').getByRole('button').click();
  await dialog.waitFor();
  assert.match(await dialog.locator('.decision-dialog-subject').innerText(), /5号地块.*茶小绿叶蝉/s);
  await dialog.getByRole('button', { name: '标记完成', exact: true }).click();
  assert.equal(await dialog.locator('#decision-task-form').evaluate(form => form.checkValidity()), false);
  assert.equal((await getSavedTasks()).find(task => task.id === 'task-demo-5').status, '待执行');
  await dialog.locator('#decision-execution-notes').fill('验收：完成嫩梢调查，更新诱捕设施，安排复查。');
  await dialog.getByRole('button', { name: '标记完成', exact: true }).click();
  await dialog.waitFor({ state: 'hidden' });
  assert.match(await taskRow('task-demo-5').innerText(), /已完成/);
  saved = await getSavedTasks();
  const completed = saved.find(task => task.id === 'task-demo-5');
  assert.equal(completed.status, '已完成');
  assert.ok(completed.completedAt);
  assert.equal(completed.executionNotes, '验收：完成嫩梢调查，更新诱捕设施，安排复查。');

  await taskRow('task-demo-2').getByRole('button').click();
  await dialog.waitFor();
  assert.match(await dialog.locator('.decision-dialog-subject').innerText(), /2号地块.*茶饼病/s);
  await dialog.getByRole('button', { name: '保存反馈', exact: true }).click();
  assert.equal(await dialog.locator('#decision-feedback-form').evaluate(form => form.checkValidity()), false);
  assert.equal((await getSavedTasks()).find(task => task.id === 'task-demo-2').feedback, '');
  await dialog.getByRole('radio', { name: '一般', exact: true }).check();
  await dialog.locator('#decision-feedback-notes').fill('验收：病叶已清理，仍需跟踪新发病斑。');
  await dialog.getByRole('button', { name: '保存反馈', exact: true }).click();
  await dialog.waitFor({ state: 'hidden' });
  assert.match(await taskRow('task-demo-2').getByRole('button').innerText(), /查看反馈/);
  await page.reload();
  await page.locator('.decision-page').waitFor();
  saved = await getSavedTasks();
  assert.equal(saved.find(task => task.id === created.id).notes, created.notes);
  assert.equal(saved.find(task => task.id === 'task-demo-5').executionNotes, completed.executionNotes);
  assert.equal(saved.find(task => task.id === 'task-demo-2').feedback, '验收：病叶已清理，仍需跟踪新发病斑。');
  await taskRow('task-demo-2').getByRole('button').click();
  await dialog.waitFor();
  assert.equal(await dialog.locator('#decision-feedback-notes').inputValue(), '验收：病叶已清理，仍需跟踪新发病斑。');
  assert.ok(await dialog.getByRole('radio', { name: '一般', exact: true }).isChecked());
  await closeDialog();

  // Creating decisions must not alter the existing home map risk layers.
  await nav.getByRole('button', { name: '首页', exact: true }).click();
  await page.locator('.dashboard').waitFor();
  for (const [index, mode] of mapModes.entries()) {
    await page.getByRole('button', { name: mode, exact: true }).click();
    assert.deepEqual(await page.locator('.nine-map-plot').evaluateAll(elements => elements.map(element => element.getAttribute('aria-label'))), originalMapRisk[index]);
  }

  for (const width of [1920, 1580, 1280, 1024, 768, 390, 320]) {
    await page.setViewportSize({ width, height: width <= 390 ? 844 : 1045 });
    await page.goto('http://localhost:5173/#/decision');
    await page.locator('.decision-page').waitFor();
    await page.waitForTimeout(180);
    assert.equal(await page.evaluate(() => document.documentElement.scrollWidth > innerWidth), false, `Page overflow at ${width}`);
    assert.equal(await rows.count(), 6);
    if (width <= 390) {
      for (const region of await page.locator('.decision-table-scroll').all()) {
        const size = await region.evaluate(element => ({ width: element.clientWidth, content: element.scrollWidth }));
        assert.ok(size.content > size.width, `Records must scroll inside their card at ${width}`);
      }
    }
    await page.locator('.decision-table-scroll').evaluateAll(elements => elements.forEach(element => { element.scrollLeft = 0; }));
    await page.screenshot({ path: `artifacts/decision-${width}-verified.png`, fullPage: true });
    await openPlan(newRisk);
    const bounds = await dialog.boundingBox();
    assert.ok(bounds.x >= 0 && bounds.x + bounds.width <= width + 1, `Dialog outside viewport at ${width}`);
    assert.ok(bounds.y >= 0 && bounds.y + bounds.height <= (width <= 390 ? 844 : 1045) + 1, `Dialog vertically clipped at ${width}`);
    if (width === 320 || width === 1580) {
      await page.screenshot({ path: `artifacts/decision-plan-${width}-verified.png`, fullPage: true });
    }
    await checkFocusTrap();
    await closeDialog();
  }
  assert.deepEqual(errors, []);
  console.log('Decision navigation and history, six risk-specific plans, risk filters/search/order, valid plan confirmation and duplicate prevention, execution and feedback validation/persistence, TXT export, keyboard dialogs, unchanged home risks and seven responsive widths passed.');
} finally {
  await browser.close();
}
