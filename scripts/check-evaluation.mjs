import { ensureDemoLogin } from './demo-login.mjs';
import { chromium } from 'playwright';
import assert from 'node:assert/strict';
import { mkdir, readFile } from 'node:fs/promises';
import { calculateEvaluation, evaluationSeedRecords, evaluationSourceRecords, evaluationPublicStudies } from '../src/evaluationData.js';

// A decrease in the treated plot is not equivalent to corrected efficacy:
// the contemporaneous control can improve, worsen, or be unavailable.
const disease = evaluationSeedRecords.find(record => record.id === 'eval-4-blister');
assert.equal(calculateEvaluation(disease, 7).efficacy, 80);
assert.equal(calculateEvaluation(disease, 0).efficacy, null, 'The before-control baseline is not a completed efficacy assessment');
assert.equal(calculateEvaluation({ measures: [{ day: 0, treatment: 30, control: 30 }, { day: 7, treatment: 15, control: 15 }] }, 7).efficacy, 0);
assert.ok(Math.abs(calculateEvaluation({ measures: [{ day: 0, treatment: 30, control: 30 }, { day: 7, treatment: 36, control: 30 }] }, 7).efficacy + 20) < 1e-8, 'Negative efficacy must describe worsening instead of being clamped to zero');
for (const measures of [
  [{ day: 0, treatment: 30, control: null }, { day: 7, treatment: 6, control: null }],
  [{ day: 0, treatment: 0, control: 30 }, { day: 7, treatment: 6, control: 30 }],
  [{ day: 0, treatment: 30, control: 0 }, { day: 7, treatment: 6, control: 30 }],
  [{ day: 0, treatment: 30, control: 30 }, { day: 7, treatment: 6, control: 0 }],
]) assert.equal(calculateEvaluation({ measures }, 7).efficacy, null, 'Insufficient control or zero baselines must not produce efficacy');
const literature = evaluationSourceRecords.find(record => record.id === 'eval-literature-tea-saponin');
if (literature) {
  for (const [day, expected, expectedSE] of [[3, 49.16, 6.40], [7, 58.87, 4.44]]) {
    const result = calculateEvaluation(literature, day);
    assert.equal(Number(result.efficacy.toFixed(2)), expected);
    assert.equal(Number(result.efficacySE.toFixed(2)), expectedSE);
    assert.equal(result.replicateCount, 3);
  }
  const meansOnly = calculateEvaluation({ measures: literature.measures }, 7).efficacy;
  assert.ok(Math.abs(meansOnly - calculateEvaluation(literature, 7).efficacy) > 0.9, 'Published paired-replicate efficacy must not be replaced by a formula applied to group means');
  assert.equal(calculateEvaluation(literature, 0).efficacy, null);
  assert.equal(calculateEvaluation(literature, 14).efficacy, null);
}

await mkdir('artifacts', { recursive: true });
const browser = await chromium.launch({ headless: true });
const page = await browser.newPage({ viewport: { width: 1580, height: 1045 } });
const errors = [];
page.on('pageerror', error => errors.push(error.message));
const nav = page.getByRole('navigation', { name: '平台导航' });
const module = page.locator('.evaluation-page');
const dialog = page.getByRole('dialog');
const typeTabs = page.getByLabel('病虫害评估类型', { exact: true });
const plotSelect = page.getByRole('combobox', { name: '选择评估地块', exact: true });
const taskSelect = page.getByRole('combobox', { name: '选择防控任务', exact: true });
const statusSelect = page.getByRole('combobox', { name: '筛选评估记录状态', exact: true });
const rows = page.locator('.eval-record-table tbody tr[data-record-id]');
const row = id => page.locator(`.eval-record-table tr[data-record-id="${id}"]`);
const stage = day => page.locator(`.eval-stage-select[data-stage-day="${day}"]`);
const efficacy = page.locator('.eval-efficacy > strong');
const storageKey = 'tea-evaluation-records';
const getSaved = () => page.evaluate(key => JSON.parse(localStorage.getItem(key) || '[]'), storageKey);

// Evaluation filters use the same accessible SelectMenu as the other pages.
async function selectMenu(control, label) {
  await control.click();
  const listId = await control.getAttribute('aria-controls');
  assert.ok(listId, `Custom select ${label} must expose its listbox through aria-controls`);
  const list = page.locator(`#${listId}`);
  await list.getByRole('option', { name: label, exact: true }).click();
}

async function selectedMenuLabel(control) {
  return (await control.innerText()).trim();
}

async function checkMenuBounds(control, width, height) {
  await control.click();
  const listId = await control.getAttribute('aria-controls');
  const popup = page.locator(`#${listId}`).locator('..');
  await popup.waitFor();
  const bounds = await popup.boundingBox();
  assert.ok(bounds.x >= 0 && bounds.x + bounds.width <= width + 1, `Dropdown outside viewport at ${width}`);
  assert.ok(bounds.y >= 0 && bounds.y + bounds.height <= height + 1, `Dropdown vertically clipped at ${width}`);
  await page.keyboard.press('Escape');
  assert.equal(await control.getAttribute('aria-expanded'), 'false');
}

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
  }, selector), true, 'Tab must cycle inside the dialog');
  await page.keyboard.press('Shift+Tab');
  assert.equal(await dialog.evaluate((element, selector) => {
    const controls = [...element.querySelectorAll(selector)].filter(control => control.getClientRects().length > 0 && control.tabIndex !== -1);
    return document.activeElement === controls.at(-1);
  }, selector), true, 'Shift+Tab must cycle inside the dialog');
}

async function chartSnapshot() {
  return page.evaluate(async () => {
    const source = await fetch('/src/Chart.vue').then(response => response.text());
    const url = source.match(/import \* as echarts from ["']([^"']+)["']/)?.[1];
    if (!url) throw new Error('Could not locate the running chart module');
    const echarts = await import(url);
    const chart = echarts.getInstanceByDom(document.querySelector('.evaluation-page .chart'));
    if (!chart) throw new Error('Evaluation trend was not initialized');
    const option = chart.getOption();
    return { labels: option.xAxis[0].data, series: option.series.map(series => ({ name: series.name, data: series.data, connectNulls: series.connectNulls })) };
  });
}

async function waitForTrend(predicate) {
  for (let attempt = 0; attempt < 30; attempt++) {
    const snapshot = await chartSnapshot();
    if (predicate(snapshot)) return snapshot;
    await page.waitForTimeout(50);
  }
  assert.fail('Selected data did not reach the chart');
}

try {
  await page.goto('http://localhost:5173/');
  await ensureDemoLogin(page);
  await page.locator('.dashboard').waitFor();
  await page.locator('.entry-grid').getByRole('button', { name: '防效评估', exact: true }).click();
  await module.waitFor();
  assert.match(page.url(), /#\/evaluation$/);
  assert.equal(await nav.locator('.active').innerText(), '防效评估');
  await nav.getByRole('button', { name: '首页', exact: true }).click();
  await page.locator('.dashboard').waitFor();
  await page.goBack();
  await module.waitFor();
  await page.goForward();
  await page.locator('.dashboard').waitFor();
  await nav.getByRole('button', { name: '防效评估', exact: true }).click();
  await module.waitFor();
  await page.reload();
  await module.waitFor();
  assert.equal(await nav.locator('.active').innerText(), '防效评估');
  assert.equal(await page.locator('.dashboard, .decision-page, .monitoring-page, .diagnosis-page').count(), 0);

  assert.equal(await selectedMenuLabel(plotSelect), '4号地块');
  assert.equal(await selectedMenuLabel(taskSelect), disease.taskLabel);
  assert.equal(await plotSelect.evaluate(element => element.tagName), 'BUTTON', 'Plot selector must use the shared dropdown');
  assert.equal(await taskSelect.evaluate(element => element.tagName), 'BUTTON', 'Task selector must use the shared dropdown');
  await plotSelect.focus();
  await page.keyboard.press('ArrowDown');
  assert.equal(await plotSelect.getAttribute('aria-expanded'), 'true');
  await page.keyboard.press('End');
  await page.keyboard.press('Enter');
  assert.equal(await selectedMenuLabel(plotSelect), '2号地块');
  assert.equal(await plotSelect.evaluate(element => document.activeElement === element), true, 'Selection must restore trigger focus');
  await page.keyboard.press('ArrowDown');
  await page.keyboard.press('Home');
  await page.keyboard.press('Enter');
  assert.equal(await selectedMenuLabel(plotSelect), '4号地块');
  await taskSelect.click();
  assert.equal(await taskSelect.getAttribute('aria-expanded'), 'true');
  const taskListId = await taskSelect.getAttribute('aria-controls');
  assert.equal(await page.locator(`#${taskListId}`).getByRole('option', { name: disease.taskLabel, exact: true }).getAttribute('aria-selected'), 'true');
  await page.keyboard.press('Escape');
  assert.equal(await taskSelect.getAttribute('aria-expanded'), 'false');
  assert.equal(await taskSelect.evaluate(element => document.activeElement === element), true, 'Escape must restore trigger focus');
  await taskSelect.click();
  await page.locator('.eval-summary').click({ position: { x: 10, y: 10 } });
  assert.equal(await taskSelect.getAttribute('aria-expanded'), 'false', 'Clicking outside must close the task list');
  assert.equal(await efficacy.innerText(), '80%');
  assert.equal(await stage(7).getAttribute('aria-pressed'), 'true');
  assert.match(await page.locator('.eval-summary').innerText(), /茶饼病.*2026-09-03.*防控后7天.*已完成复查/s);
  assert.equal(await page.locator('.eval-stage-grid img').count(), 0, 'Unrelated photos must not be presented as a before/after field trial');
  assert.equal(await page.getByText('未提供现场影像', { exact: true }).count(), 4);
  assert.equal(await rows.count(), 3 + evaluationSourceRecords.length);
  assert.match(await row('eval-4-blister').innerText(), /4号地块.*茶饼病.*80%.*已评估/s);
  assert.match(await row('eval-5-leafhopper').innerText(), /5号地块.*茶小绿叶蝉.*待补充数据/s);
  assert.match(await row('eval-2-anthracnose').innerText(), /2号地块.*茶炭疽病.*待复查/s);
  let trend = await chartSnapshot();
  assert.deepEqual(trend.labels, ['防控前', '3天', '7天', '14天']);
  assert.deepEqual(trend.series.map(series => series.data), [[30, 18, 6, null], [30, 30, 30, null]]);
  assert.ok(trend.series.every(series => series.connectNulls === false), 'Missing followups must remain gaps');

  await stage(3).click();
  assert.equal(await efficacy.innerText(), '40%');
  await stage(14).click();
  assert.equal(await efficacy.innerText(), '—');
  assert.match(await page.locator('.eval-method-note').innerText(), /复查数据尚未完整/);
  await stage(0).click();
  assert.equal(await efficacy.innerText(), '—');
  assert.match(await page.locator('.eval-summary').innerText(), /防控前基线/);
  await stage(7).click();

  for (const [status, id] of [['已评估', 'eval-4-blister'], ['待补充数据', 'eval-5-leafhopper'], ['待复查', 'eval-2-anthracnose']]) {
    await selectMenu(statusSelect, status);
    const expectedCount = status === '已评估' ? 1 + evaluationSourceRecords.length : 1;
    assert.equal(await rows.count(), expectedCount);
    assert.ok(await row(id).isVisible());
  }
  await selectMenu(statusSelect, '全部状态');
  await typeTabs.getByRole('button', { name: '虫害评估', exact: true }).click();
  assert.equal(await selectedMenuLabel(plotSelect), '5号地块');
  assert.match(await page.locator('.eval-summary').innerText(), /茶小绿叶蝉.*防控后3天.*待补充数据/s);
  assert.equal(await efficacy.innerText(), '—', 'Missing control must not fabricate corrected efficacy');
  assert.match(await page.locator('.eval-method-note').innerText(), /缺少同期对照/);
  assert.match(await page.locator('.eval-trend-summary').innerText(), /24.*16.*下降率 33.33%/s);
  trend = await chartSnapshot();
  assert.deepEqual(trend.series[1].data, [null, null, null, null]);
  await typeTabs.getByRole('button', { name: '病害评估', exact: true }).click();
  assert.equal(await selectedMenuLabel(taskSelect), disease.taskLabel);
  await selectMenu(plotSelect, '2号地块');
  assert.equal(await selectedMenuLabel(taskSelect), '茶炭疽病 · 09-08作业');
  assert.equal(await efficacy.innerText(), '—');

  const measureButton = page.getByRole('button', { name: '补充复查记录', exact: true });
  await measureButton.click();
  await dialog.waitFor();
  assert.equal(await dialog.getAttribute('aria-modal'), 'true');
  await checkFocusTrap();
  await closeDialog();
  assert.equal(await measureButton.evaluate(element => document.activeElement === element), true, 'Closing the dialog restores the trigger focus');
  await measureButton.click();
  await dialog.locator('#eval-measure-day').selectOption('7');
  await dialog.getByRole('button', { name: '保存复查记录', exact: true }).click();
  assert.ok(await dialog.getByRole('alert').isVisible());
  assert.equal(await efficacy.innerText(), '—');
  await dialog.locator('#eval-treatment').fill('101');
  await dialog.locator('#eval-control').fill('10');
  await dialog.locator('#eval-measure-notes').fill('验收：固定样点调查，按相同病叶分级方法计算。');
  await dialog.getByRole('button', { name: '保存复查记录', exact: true }).click();
  assert.match(await dialog.getByRole('alert').innerText(), /0 至 100/);
  await dialog.locator('#eval-treatment').fill('11');
  await dialog.locator('#eval-observed-at').fill('2026-09-07');
  await dialog.getByRole('button', { name: '保存复查记录', exact: true }).click();
  assert.match(await dialog.getByRole('alert').innerText(), /不能早于作业日期/);
  await dialog.locator('#eval-observed-at').fill('2026-09-15');
  await dialog.getByRole('button', { name: '保存复查记录', exact: true }).click();
  await dialog.waitFor({ state: 'hidden' });
  assert.equal(await efficacy.innerText(), '0%', 'Treatment and control halve together, so corrected efficacy is zero');
  assert.match(await page.locator('.eval-trend-summary').innerText(), /下降率 50%/);
  let saved = await getSaved();
  const sample = saved.find(record => record.id === 'eval-2-anthracnose').measures.find(measure => measure.day === 7);
  assert.deepEqual([sample.treatment, sample.control, sample.observedAt], [11, 10, '2026-09-15']);
  assert.equal(sample.manuallyRecorded, true);
  await page.getByRole('button', { name: '提交评估反馈', exact: true }).click();
  await dialog.getByRole('button', { name: '保存反馈', exact: true }).click();
  assert.ok(await dialog.getByRole('alert').isVisible());
  await dialog.getByRole('radio', { name: '需调整', exact: true }).check();
  await dialog.locator('#eval-feedback-notes').fill('验收：对照区也同步下降，不能只用处理区变化判断防效。');
  await dialog.getByRole('button', { name: '保存反馈', exact: true }).click();
  await dialog.waitFor({ state: 'hidden' });
  await page.reload();
  await module.waitFor();
  await selectMenu(plotSelect, '2号地块');
  assert.equal(await efficacy.innerText(), '0%');
  saved = await getSaved();
  const storedRecord = saved.find(record => record.id === 'eval-2-anthracnose');
  assert.equal(storedRecord.feedbackRating, '需调整');
  assert.equal(storedRecord.feedback, '验收：对照区也同步下降，不能只用处理区变化判断防效。');
  await page.getByRole('button', { name: '查看评估反馈', exact: true }).click();
  assert.equal(await dialog.locator('#eval-feedback-notes').inputValue(), storedRecord.feedback);
  assert.ok(await dialog.getByRole('radio', { name: '需调整', exact: true }).isChecked());
  await closeDialog();
  const downloadPromise = page.waitForEvent('download');
  await page.getByRole('button', { name: '导出评估报告', exact: true }).click();
  const download = await downloadPromise;
  const report = await readFile(await download.path(), 'utf8');
  assert.equal(download.suggestedFilename(), '防效评估-茶炭疽病-7天.txt');
  assert.match(report, /2号地块/);
  assert.match(report, /校正防效：0%/);
  assert.match(report, /处理区指标下降率：50%/);
  assert.match(report, /手工补录/);
  assert.ok(report.includes(sample.notes));
  assert.ok(report.includes(storedRecord.feedback));
  assert.match(report, /Henderson–Tilton/);

  // Public trials must have explicit citations and stay separate from local plots.
  if (evaluationPublicStudies.length) {
    const study = evaluationPublicStudies[0];
    const publicPanel = page.locator('.eval-public-study');
    await publicPanel.waitFor();
    const text = await publicPanel.innerText();
    for (const point of study.results.filter(point => [3, 7].includes(point.day))) {
      assert.ok(text.includes(point.efficacy.toFixed(2)), `Published day${point.day} efficacy must preserve the original value`);
    }
    assert.match(text, /非本茶园|不代表.*地块|公开试验/);
    assert.ok(await publicPanel.locator(`a[href="${study.url}"]`).count() >= 1);
    assert.equal(await rows.count(), 3 + evaluationSourceRecords.length);
    if (literature) {
      await publicPanel.getByRole('button', { name: '载入真实试验', exact: true }).click();
      assert.equal(await selectedMenuLabel(taskSelect), literature.taskLabel);
      assert.equal(await efficacy.innerText(), '58.87%');
      assert.match(await page.locator('.eval-source-note').innerText(), /非本茶园现场实测/);
      assert.match(await page.locator('.eval-summary').innerText(), /2015年6—7月/);
      assert.equal(await module.getByRole('button', { name: '补充复查记录', exact: true }).count(), 0, 'Published source records must be read-only');
      assert.equal(await module.getByRole('button', { name: /上传.*影像/ }).count(), 0);
      assert.equal(await page.locator('.eval-stage-grid img').count(), 0);
      assert.equal(await page.locator('.eval-replicate-table tbody tr').count(), 3);
      assert.equal(await page.locator('.eval-replicate-table tbody tr').first().innerText(), '1\t10 / 10\t4 / 9\t4 / 8');
      trend = await waitForTrend(snapshot => snapshot.labels.includes('1天'));
      assert.deepEqual(trend.labels, ['防控前', '1天', '3天', '5天', '7天', '14天']);
      assert.deepEqual([trend.series[0].data[0], trend.series[0].data[2], trend.series[0].data[4]], [37 / 3, 17 / 3, 13 / 3]);
      assert.deepEqual([trend.series[1].data[0], trend.series[1].data[2], trend.series[1].data[4]], [32 / 3, 29 / 3, 28 / 3]);
      await stage(3).click();
      assert.equal(await efficacy.innerText(), '49.16%');
      await stage(0).click();
      assert.equal(await efficacy.innerText(), '—');
      await stage(14).click();
      assert.equal(await efficacy.innerText(), '—');
      await stage(7).click();
      const sourceDownloadPromise = page.waitForEvent('download');
      await page.getByRole('button', { name: '导出评估报告', exact: true }).click();
      const sourceDownload = await sourceDownloadPromise;
      const sourceReport = await readFile(await sourceDownload.path(), 'utf8');
      assert.match(sourceReport, /校正防效：58.87%/);
      assert.ok(sourceReport.includes(literature.source.url));
      assert.match(sourceReport, /非本茶园现场实测/);
      assert.match(sourceReport, /原始重复数据/);
      assert.match(sourceReport, /不能以组均值直接代入/);
      for (const width of [1580, 320]) {
        await page.setViewportSize({ width, height: width === 320 ? 844 : 1045 });
        await page.waitForTimeout(180);
        assert.equal(await page.evaluate(() => document.documentElement.scrollWidth > innerWidth), false, `Loaded real-study overflow at ${width}`);
        const resultBounds = await page.locator('.eval-result-panel').boundingBox();
        for (const label of await page.locator('.eval-efficacy > div > *').all()) {
          const bounds = await label.boundingBox();
          assert.ok(bounds.x + bounds.width <= resultBounds.x + resultBounds.width - 4, `Real-study result label clipped at ${width}`);
        }
        await page.screenshot({ path: `artifacts/evaluation-source-${width}-verified.png`, fullPage: true });
      }
      await page.setViewportSize({ width: 1580, height: 1045 });
      await typeTabs.getByRole('button', { name: '病害评估', exact: true }).click();
    }
  }

  // Upload a known small test image; each stage must retain its own image and
  // return to missing images after reload, matching the session-only notice.
  await selectMenu(plotSelect, '4号地块');
  const png = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+/vN8AAAAASUVORK5CYII=', 'base64');
  let chooserPromise = page.waitForEvent('filechooser');
  await page.getByRole('button', { name: '上传防控前影像', exact: true }).click();
  let chooser = await chooserPromise;
  await chooser.setFiles({ name: 'validation-before.png', mimeType: 'image/png', buffer: png });
  await stage(0).locator('img').waitFor();
  assert.equal(await stage(3).locator('img').count(), 0);
  await selectMenu(plotSelect, '2号地块');
  assert.equal(await stage(0).locator('img').count(), 0, 'Uploads must belong to their selected plot and phase');
  await selectMenu(plotSelect, '4号地块');
  assert.equal(await stage(0).locator('img').count(), 1);
  await page.reload();
  await module.waitFor();
  assert.equal(await page.locator('.eval-stage-grid img').count(), 0, 'Session-only uploads must not persist misleadingly after reload');

  for (const width of [1920, 1580, 1280, 1024, 768, 390, 320]) {
    await page.setViewportSize({ width, height: width <= 390 ? 844 : 1045 });
    await page.goto('http://localhost:5173/#/evaluation');
    await module.waitFor();
    await page.waitForTimeout(180);
    assert.equal(await page.evaluate(() => document.documentElement.scrollWidth > innerWidth), false, `Page overflow at ${width}`);
    for (const control of [plotSelect, taskSelect, statusSelect]) await checkMenuBounds(control, width, width <= 390 ? 844 : 1045);
    if (width <= 390) {
      assert.ok(await page.locator('.eval-table-scroll').evaluate(element => element.scrollWidth > element.clientWidth), `Records must scroll inside their card at ${width}`);
    }
    await page.screenshot({ path: `artifacts/evaluation-${width}-verified.png`, fullPage: true });
    await measureButton.click();
    await dialog.waitFor();
    const bounds = await dialog.boundingBox();
    assert.ok(bounds.x >= 0 && bounds.x + bounds.width <= width + 1, `Dialog outside viewport at ${width}`);
    assert.ok(bounds.y >= 0 && bounds.y + bounds.height <= (width <= 390 ? 844 : 1045) + 1, `Dialog vertically clipped at ${width}`);
    await checkFocusTrap();
    if (width === 320 || width === 1580) await page.screenshot({ path: `artifacts/evaluation-dialog-${width}-verified.png`, fullPage: true });
    await closeDialog();
  }

  await measureButton.click();
  await dialog.waitFor();
  await page.evaluate(() => { location.hash = '/'; });
  await page.locator('.dashboard').waitFor();
  await dialog.waitFor({ state: 'hidden' });
  assert.notEqual(await page.evaluate(() => document.body.style.overflow), 'hidden', 'Navigating away must release dialog scroll lock');
  assert.deepEqual(errors, []);
  console.log('Evaluation navigation/history, shared dropdown keyboard/outside-click behavior and responsive bounds, corrected efficacy and unavailable controls, phase/record/type filters, real-study provenance, measured data/feedback validation and persistence, TXT export, scoped session photos, keyboard dialog cleanup, and seven responsive widths passed.');
} finally {
  await browser.close();
}
