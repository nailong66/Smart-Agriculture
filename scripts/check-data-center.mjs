import { ensureDemoLogin } from './demo-login.mjs';
import { chromium } from 'playwright';
import assert from 'node:assert/strict';
import { mkdir, readFile } from 'node:fs/promises';
import { createServer } from 'vite';

const vite = await createServer({ server: { middlewareMode: true }, appType: 'custom' });
let data, monitoring;
try { data = await vite.ssrLoadModule('/src/dataCenterData.js'); monitoring = await vite.ssrLoadModule('/src/monitoringData.js'); }
finally { await vite.close(); }
const weatherSnapshot = JSON.parse(await readFile(new URL('../src/dataCenterWeather.json', import.meta.url), 'utf8'));
const archive = data.dataCenterRecords;
const publicWeather = archive.filter(row => row.category === 'environment' && row.provenance === 'public');
assert.equal(publicWeather.length, 240);
const publicById = new Map(publicWeather.map(row => [row.id, row]));
for (let index = 0; index < weatherSnapshot.apiResponse.hourly.time.length; index++) {
  const time = weatherSnapshot.apiResponse.hourly.time[index], row = publicById.get('weather-era5-' + time);
  assert.ok(row, `Missing hour ${time}`); assert.equal(row.time, time.replace('T', ' '));
  assert.equal(row.values.temp, weatherSnapshot.apiResponse.hourly.temperature_2m[index]);
  assert.equal(row.values.humidity, weatherSnapshot.apiResponse.hourly.relative_humidity_2m[index]);
  assert.equal(row.values.precipitation, weatherSnapshot.apiResponse.hourly.precipitation[index]);
  assert.equal(row.values.leafWetness, null); assert.equal(row.plotId, null);
  assert.equal(row.reference.dataUrl, weatherSnapshot.source.sourceUrl);
}
const latest = archive.filter(row => row.category === 'environment' && row.id.endsWith('-latest'));
assert.equal(latest.length, 4);
for (const point of monitoring.monitoringPoints.filter(point => point.online)) {
  const row = latest.find(row => row.deviceId === point.id); assert.ok(row);
  assert.equal(row.time, monitoring.latestMonitoringTime);
  assert.deepEqual([row.values.temp,row.values.humidity,row.values.leafWetness], [point.readings.temperature,point.readings.humidity,point.readings.leafWetness]);
}
assert.ok(!latest.some(row => row.deviceId === 'M05'));
const missing = archive.filter(row => row.category === 'environment' && row.status === '缺测');
assert.ok(missing.length > 0); assert.ok(missing.every(row => [row.values.temp,row.values.humidity,row.values.leafWetness].some(value => value === null)));
assert.ok(archive.some(row => row.status === '异常' && row.values.temp === 61.4));
assert.ok(archive.some(row => row.status === '异常' && row.values.humidity === 104));
const publicTrials = archive.filter(row => row.category === 'evaluation' && row.provenance === 'public');
for (const [day,efficacy] of [[3,49.16],[7,58.87]]) {
  const trial = publicTrials.find(row => row.values.day === day); assert.ok(trial);
  assert.equal(trial.values.efficacy, efficacy); assert.equal(trial.time, null); assert.match(trial.period, /2015/); assert.match(trial.reference.url, /^https:\/\//);
}
if (process.argv.includes('--data-only')) { console.log('Data-center original public weather/provenance, online latest values, offline gaps, raw quality flags and published trial values/dates passed.'); process.exit(0); }

await mkdir('artifacts', { recursive: true });
const browser = await chromium.launch({ headless: true });
const page = await browser.newPage({ viewport: { width: 1580, height: 1045 } });
const errors = []; page.on('pageerror', error => errors.push(error.message));
const nav = page.getByRole('navigation', { name: '平台导航' }), module = page.locator('.data-center-page');
const rows = page.locator('.data-table-scroll tbody tr[data-record-id]');
const plot = page.getByRole('combobox', { name: '选择地块', exact: true });
const device = page.getByRole('combobox', { name: '选择设备', exact: true });
const metric = page.getByRole('combobox', { name: '选择指标', exact: true });
const status = page.getByRole('combobox', { name: '选择数据状态', exact: true });
const pageSize = page.getByRole('combobox', { name: '每页记录数', exact: true });
const controls = [plot,device,metric,status,pageSize];
const start = page.getByLabel('开始日期', { exact: true }), end = page.getByLabel('结束日期', { exact: true });
const keyword = page.getByRole('textbox', { name: '搜索数据记录', exact: true });
const reset = module.getByRole('button', { name: '重置', exact: true }), query = module.getByRole('button', { name: '查询', exact: true });
const selectedExport = module.getByRole('button', { name: /^导出所选/ }), allExport = module.getByRole('button', { name: '导出全部', exact: true });
const dialog = page.getByRole('dialog'), categoryButton = value => module.locator(`[data-category="${value}"]`), sourceButton = value => module.locator(`[data-source="${value}"]`);
const ids = () => rows.evaluateAll(elements => elements.map(element => element.dataset.recordId));
const headers = () => page.locator('.data-table-scroll thead th').allTextContents();
async function totalCount() { return Number((await page.locator('.data-table-panel .data-panel-heading').innerText()).match(/当前查询共\s*([\d,]+)\s*条/)[1].replaceAll(',', '')); }
async function selectMenu(control, label) { await control.click(); const listId = await control.getAttribute('aria-controls'); assert.ok(listId); await page.locator(`#${listId}`).getByRole('option', { name: label, exact: true }).click(); assert.equal(await control.getAttribute('aria-expanded'), 'false'); }
async function changeCategory(value) { await categoryButton(value).click(); assert.equal(await categoryButton(value).getAttribute('aria-pressed'), 'true'); }
async function changeSource(value) { await sourceButton(value).click(); assert.equal(await sourceButton(value).getAttribute('aria-pressed'), 'true'); }
async function setDates(first,last) { await start.fill(first); await end.fill(last); await query.click(); }
async function checkMenuBounds(control,width,height) {
  await control.click(); const popup = page.locator(`#${await control.getAttribute('aria-controls')}`).locator('..'), bounds = await popup.boundingBox();
  assert.ok(bounds.x >= 0 && bounds.x + bounds.width <= width + 1, `Dropdown outside viewport ${width}`);
  assert.ok(bounds.y >= 0 && bounds.y + bounds.height <= height + 1, `Dropdown vertically clipped ${width}`); await page.keyboard.press('Escape');
}
async function chartSnapshot() {
  return page.evaluate(async () => {
    const element = document.querySelector('.data-trend-panel .chart'); if (!element) return null;
    const source = await fetch('/src/Chart.vue').then(response => response.text()), url = source.match(/import \* as echarts from ["']([^"']+)["']/)?.[1];
    const echarts = await import(url), chart = echarts.getInstanceByDom(element); if (!chart) throw new Error('Chart not initialized');
    const option = chart.getOption(); return { labels: option.xAxis[0].data, unit: option.yAxis[0].name, series: option.series.map(series => ({ name:series.name,type:series.type,data:series.data,connectNulls:series.connectNulls })) };
  });
}
async function waitForChart(predicate) { for (let attempt = 0; attempt < 30; attempt++) { const snapshot = await chartSnapshot(); if (predicate(snapshot)) return snapshot; await page.waitForTimeout(50); } assert.fail('Query or metric did not reach chart'); }
function parseCsv(content) {
  const records = []; let record = [], value = '', quoted = false; const text = content.replace(/^\uFEFF/, '');
  for (let index = 0; index < text.length; index++) {
    const character = text[index];
    if (character === '"') { if (quoted && text[index+1] === '"') { value += '"'; index++; } else quoted = !quoted; }
    else if (!quoted && character === ',') { record.push(value); value = ''; }
    else if (!quoted && character === '\n') { record.push(value.replace(/\r$/, '')); records.push(record); record=[]; value=''; }
    else value += character;
  }
  if (value || record.length) { record.push(value.replace(/\r$/, '')); records.push(record); } return records;
}
async function download(button) { const pending = page.waitForEvent('download'); await button.click(); const artifact = await pending, text = await readFile(await artifact.path(), 'utf8'); return {name:artifact.suggestedFilename(),text,records:parseCsv(text)}; }
async function checkFocusTrap() {
  const selector = 'button,a[href]'; await dialog.evaluate((element,selector) => [...element.querySelectorAll(selector)].at(-1).focus(),selector);
  await page.keyboard.press('Tab'); assert.equal(await dialog.evaluate((element,selector) => document.activeElement === element.querySelector(selector),selector),true);
  await page.keyboard.press('Shift+Tab'); assert.equal(await dialog.evaluate((element,selector) => document.activeElement === [...element.querySelectorAll(selector)].at(-1),selector),true);
}

try {
  await page.goto('http://localhost:5173/');
  await ensureDemoLogin(page);
  await page.locator('.dashboard').waitFor();
  await page.locator('.entry-grid').getByRole('button',{name:'数据中心',exact:true}).click(); await module.waitFor(); assert.match(page.url(),/#\/data-center$/);
  assert.equal(await nav.locator('.active').innerText(),'数据中心');
  await nav.getByRole('button',{name:'首页',exact:true}).click(); await page.locator('.dashboard').waitFor(); await page.goBack(); await module.waitFor(); await page.goForward(); await page.locator('.dashboard').waitFor();
  await nav.getByRole('button',{name:'数据中心',exact:true}).click(); await module.waitFor(); await page.reload(); await module.waitFor();
  assert.equal(await page.locator('.dashboard,.monitoring-page,.decision-page,.evaluation-page,.diagnosis-page').count(),0);
  assert.equal(await page.locator('.data-stat').count(),4); assert.equal(await categoryButton('environment').getAttribute('aria-pressed'),'true');
  const defaultCount = archive.filter(row => row.category === 'environment' && row.time.startsWith('2026-09')).length;
  assert.equal(await totalCount(),defaultCount); assert.equal(await rows.count(),6); assert.ok(await selectedExport.isDisabled());
  for (const control of controls) assert.equal(await control.evaluate(element => element.tagName),'BUTTON');
  await plot.focus(); await page.keyboard.press('ArrowDown'); assert.equal(await plot.getAttribute('aria-expanded'),'true'); await page.keyboard.press('Escape'); assert.equal(await plot.evaluate(element => element === document.activeElement),true);
  const baselineIds = await ids(); await module.getByRole('button',{name:'下一页',exact:true}).click(); assert.notDeepEqual(await ids(),baselineIds); await module.getByRole('button',{name:'上一页',exact:true}).click(); assert.deepEqual(await ids(),baselineIds);
  await selectMenu(pageSize,'10条'); assert.equal(await rows.count(),10); await selectMenu(pageSize,'6条');
  await selectMenu(plot,'1号地块'); assert.ok((await ids()).every(id => archive.find(row => row.id === id).plotId === 1)); assert.ok(await totalCount() < defaultCount);
  await reset.click(); await selectMenu(device,'土壤墒情监测 M02'); assert.ok((await ids()).every(id => archive.find(row => row.id === id).deviceId === 'M02'));
  await reset.click(); await setDates('2026-09-10','2026-09-10'); assert.equal(await totalCount(),49); assert.ok((await ids()).every(id => archive.find(row => row.id === id).time.startsWith('2026-09-10'))); await reset.click(); assert.equal(await totalCount(),defaultCount);

  await selectMenu(status,'异常'); assert.equal(await totalCount(),2); assert.match((await rows.allTextContents()).join(''),/61\.4/); assert.match((await rows.allTextContents()).join(''),/104/);
  let trend = await waitForChart(value => value === null || value.series[0].data.every(point => point === null)); assert.ok(!trend || !trend.series[0].data.includes(61.4));
  await selectMenu(status,'缺测'); assert.ok(await totalCount() > 0); assert.match((await rows.allTextContents()).join('\n'),/—/);
  await reset.click(); await selectMenu(device,'光谱监测点 M05'); await setDates('2026-09-10','2026-09-10'); trend = await waitForChart(value => value?.labels.length === 9); assert.deepEqual(trend.series[0].data.slice(-3),[null,null,null]); assert.equal(trend.series[0].connectNulls,false);
  await reset.click(); await keyword.fill('不存在的设备'); await query.click(); assert.equal(await rows.count(),0); assert.ok(await allExport.isDisabled()); await reset.click(); assert.equal(await keyword.inputValue(),''); assert.deepEqual(await ids(),baselineIds);

  await changeSource('public'); assert.equal(await start.inputValue(),'2025-09-01'); assert.equal(await end.inputValue(),'2025-09-10'); assert.equal(await totalCount(),240); assert.ok((await ids()).every(id => publicById.has(id))); assert.equal(await page.locator('.data-public-row').count(),await rows.count()); assert.match(await rows.first().innerText(),/武汉地区网格.*ERA5/s);
  await setDates('2025-09-03','2025-09-04'); assert.equal(await totalCount(),48);
  const queriedWeather = [...publicWeather].filter(row => row.time >= '2025-09-03' && row.time < '2025-09-05').sort((a,b) => a.time.localeCompare(b.time));
  trend = await waitForChart(value => value?.unit === '℃' && value.labels.length === 48); assert.deepEqual(trend.series[0].data,queriedWeather.map(row => row.values.temp));
  await selectMenu(metric,'空气湿度'); trend = await waitForChart(value => value?.unit === '%' && /空气湿度/.test(value.series[0].name)); assert.deepEqual(trend.series[0].data,queriedWeather.map(row => row.values.humidity));
  await selectMenu(metric,'降水量'); trend = await waitForChart(value => value?.unit === 'mm'); assert.ok((await headers()).includes('降水量（mm）')); assert.deepEqual(trend.series[0].data,queriedWeather.map(row => row.values.precipitation));
  await selectMenu(metric,'叶面湿度'); await page.locator('.data-chart-empty').waitFor(); assert.match(await page.locator('.data-chart-empty').innerText(),/未提供叶面湿度/); assert.equal(await chartSnapshot(),null); await selectMenu(metric,'温度');

  const chosenIds = (await ids()).slice(0,2); for (const id of chosenIds) await page.getByRole('checkbox',{name:'选择记录 ' + id,exact:true}).check();
  const chosenDownload = await download(selectedExport); assert.equal(chosenDownload.records.length,3); assert.match(chosenDownload.text,/真实公开参考数据/); assert.ok(chosenDownload.text.includes(weatherSnapshot.source.sourceUrl));
  const fullDownload = await download(allExport); assert.equal(fullDownload.records.length,49);
  await page.getByRole('checkbox',{name:'选择当前页全部记录',exact:true}).check(); assert.match(await selectedExport.innerText(),/6/); await page.getByRole('checkbox',{name:'选择当前页全部记录',exact:true}).uncheck(); assert.ok(await selectedExport.isDisabled());
  assert.match(await page.locator('.data-recent').innerText(),/全部查询结果/);
  await rows.first().getByRole('button',{name:/^查看记录 /}).click(); await dialog.waitFor(); assert.equal(await dialog.getAttribute('aria-modal'),'true'); assert.match(await dialog.innerText(),/2025.*真实公开参考/s); assert.ok(await dialog.locator(`a[href="${weatherSnapshot.source.documentationUrl}"]`).count() > 0); await checkFocusTrap(); await page.keyboard.press('Escape'); await dialog.waitFor({state:'hidden'}); assert.notEqual(await page.evaluate(() => document.body.style.overflow),'hidden');

  await changeSource('all');
  for (const [category,header] of [['disease','调查指标'],['pest','调查指标'],['image','影像名称'],['control','防控措施'],['evaluation','校正防效']]) { await changeCategory(category); assert.ok((await headers()).includes(header)); assert.ok(await rows.count() > 0); assert.ok((await ids()).every(id => archive.find(row => row.id === id).category === category)); assert.ok(!(await headers()).includes('温度（℃）')); }
  await changeCategory('disease'); await selectMenu(metric,'识别置信度'); assert.ok((await ids()).every(id => archive.find(row => row.id === id).values.metric === '识别置信度')); await selectMenu(metric,'风险等级'); assert.ok((await ids()).every(id => archive.find(row => row.id === id).values.metric === '风险等级')); assert.ok((await rows.allTextContents()).join('').includes('高'));
  await changeCategory('evaluation'); await changeSource('public'); assert.ok((await ids()).every(id => publicTrials.some(row => row.id === id))); assert.match((await rows.allTextContents()).join(''),/49\.16%/); assert.match((await rows.allTextContents()).join(''),/58\.87%/); assert.match((await rows.allTextContents()).join(''),/2015/);
  trend = await waitForChart(value => value?.unit === '%' && value.series[0].data.includes(49.16)); assert.equal(trend.series[0].data[trend.labels.indexOf('防控后3天')],49.16); assert.equal(trend.series[0].data[trend.labels.indexOf('防控后7天')],58.87);
  await changeSource('all'); trend = await waitForChart(value => value?.unit === '%'); assert.ok(!trend.series[0].data.includes((80 + 58.87)/2));
  await changeCategory('environment'); await changeSource('all'); await reset.click();
  for (const width of [1920,1580,1280,1024,768,390,320]) {
    const height = width <= 390 ? 844 : 1045; await page.setViewportSize({width,height}); await page.goto('http://localhost:5173/#/data-center'); await module.waitFor(); await page.waitForTimeout(180);
    assert.equal(await page.evaluate(() => document.documentElement.scrollWidth > innerWidth),false,`Page overflow ${width}`); for (const control of controls) await checkMenuBounds(control,width,height);
    if (width <= 390) assert.ok(await page.locator('.data-table-scroll').evaluate(element => element.scrollWidth > element.clientWidth));
    await page.screenshot({path:`artifacts/data-center-${width}-verified.png`,fullPage:true}); await page.locator('.data-table-scroll').evaluate(element => element.scrollLeft = element.scrollWidth);
    await rows.first().getByRole('button',{name:/^查看记录 /}).click(); await dialog.waitFor(); const bounds = await dialog.boundingBox(); assert.ok(bounds.x >= 0 && bounds.x+bounds.width <= width+1 && bounds.y >= 0 && bounds.y+bounds.height <= height+1,`Dialog clipped ${width}`); await checkFocusTrap(); await page.keyboard.press('Escape'); await dialog.waitFor({state:'hidden'});
  }
  assert.deepEqual(errors,[]); console.log('Data-center original data/provenance, navigation, real source/date/plot/device/status/metric/category filters, pagination, missing/abnormal trends, selected/all CSV and source URLs, trial separation, keyboard details, shared dropdowns and seven responsive widths passed.');
} finally { await browser.close(); }
