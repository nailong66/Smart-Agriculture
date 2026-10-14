import { ensureDemoLogin } from './demo-login.mjs';
import { chromium } from 'playwright';
import assert from 'node:assert/strict';
import { mkdir } from 'node:fs/promises';

await mkdir('artifacts', { recursive: true });
const browser = await chromium.launch({ headless: true });
const page = await browser.newPage({ viewport: { width: 1580, height: 1045 } });
const errors = [];
page.on('pageerror', error => errors.push(error.message));
const nav = page.getByRole('navigation', { name: '平台导航' });
const points = page.locator('.monitoring-point-list .monitoring-point');
const rows = page.locator('.monitoring-alert-table tbody tr');
const pointTabs = page.locator('.monitoring-point-tabs');
const typeTabs = page.locator('.monitoring-record-heading .monitoring-tabs');
const riskTabs = page.locator('.monitoring-risk-tabs');
const currentPoint = page.locator('.monitoring-current-point');
const pendingStat = page.locator('.monitoring-stat').filter({ hasText: '待确认预警' });
const riskStat = page.locator('.monitoring-stat').filter({ hasText: '高风险地块' });

async function enterMonitoring() {
  await nav.getByRole('button', { name: '监测预警', exact: true }).click();
  await page.locator('.monitoring-page').waitFor();
  assert.match(page.url(), /#\/monitoring$/);
  assert.equal(await nav.locator('.active').innerText(), '监测预警');
}

// Use the same Vite module URL as Chart.vue, including its dependency version.
// Importing an unversioned ECharts URL creates a different instance registry.
async function chartSnapshot() {
  return page.evaluate(async () => {
    const source = await fetch('/src/Chart.vue').then(response => response.text());
    const url = source.match(/import \* as echarts from ["']([^"']+)["']/)?.[1];
    if (!url) throw new Error('Could not locate the running chart module');
    const echarts = await import(url);
    const chart = echarts.getInstanceByDom(document.querySelector('.monitoring-trend-card .chart'));
    if (!chart) throw new Error('Monitoring chart was not initialized');
    const option = chart.getOption();
    return {
      labels: option.xAxis[0].data,
      axes: option.yAxis.map(axis => ({ name: axis.name, min: axis.min, max: axis.max })),
      series: option.series.map(series => ({ name: series.name, axis: series.yAxisIndex, data: series.data, connectNulls: series.connectNulls, smooth: series.smooth })),
    };
  });
}

async function pointSelection(id, temperature, humidity) {
  assert.match(await currentPoint.innerText(), new RegExp(id));
  assert.equal(await points.filter({ hasText: id }).getAttribute('aria-pressed'), 'true');
  assert.equal(await page.locator('.monitoring-map-pin').filter({ hasText: id }).getAttribute('aria-pressed'), 'true');
  const values = await page.locator('.monitoring-metric strong').allTextContents();
  assert.match(values[0], new RegExp(`${temperature}.*℃`));
  assert.match(values[1], new RegExp(`${humidity}.*%`));
}

try {
  await page.goto('http://localhost:5173/');
  await ensureDemoLogin(page);
  await page.locator('.stats').waitFor();
  assert.match(await page.locator('.stats').innerText(), /监测点位\s*5\s*个/);
  assert.match(await page.locator('.map-caption').innerText(), /5个监测点/);
  await page.getByRole('combobox', { name: '选择茶园' }).click();
  await page.getByRole('option', { name: '生态茶园 860亩 · 5个监测点', exact: true }).click();
  assert.match(await page.locator('.stats').innerText(), /860/);
  assert.match(await page.locator('.stats').innerText(), /监测点位\s*5\s*个/);
  assert.match(await page.locator('.map-caption').innerText(), /5个监测点/);

  await page.locator('.entry-grid').getByRole('button', { name: '监测预警', exact: true }).click();
  await page.locator('.monitoring-page').waitFor();
  assert.match(page.url(), /#\/monitoring$/);
  assert.equal(await nav.locator('.active').innerText(), '监测预警');
  await nav.getByRole('button', { name: '首页', exact: true }).click();
  await enterMonitoring();
  await page.reload();
  await page.locator('.monitoring-page').waitFor();
  assert.equal(await nav.locator('.active').innerText(), '监测预警');
  assert.equal(await page.locator('.dashboard, .diagnosis-page').count(), 0);
  assert.equal(await points.count(), 5);
  assert.equal(await page.locator('.monitoring-map-pin').count(), 5);
  assert.match(await page.locator('.monitoring-stat').filter({ hasText: '监测点位' }).innerText(), /5\s*个/);
  assert.match(await page.locator('.monitoring-stat').filter({ hasText: '在线设备' }).innerText(), /4\s*\/5/);
  assert.match(await pendingStat.innerText(), /3\s*条/);

  await pointTabs.getByRole('button', { name: '在线', exact: true }).click();
  assert.equal(await points.count(), 4);
  await pointTabs.getByRole('button', { name: '离线', exact: true }).click();
  assert.equal(await points.count(), 1);
  assert.match(await points.innerText(), /M05/);
  await pointTabs.getByRole('button', { name: '全部', exact: true }).click();
  const search = page.getByRole('textbox', { name: '搜索点位或设备' });
  await search.fill('m02');
  assert.equal(await points.count(), 1);
  assert.match(await points.innerText(), /土壤墒情监测/);
  await search.fill('不存在的设备');
  assert.equal(await points.count(), 0);
  assert.ok(await page.getByText('未找到匹配点位', { exact: true }).isVisible());
  await search.fill('');

  await points.filter({ hasText: 'M01' }).click();
  await pointSelection('M01', '25.2', '80');
  await page.locator('.monitoring-map-pin').filter({ hasText: 'M03' }).click();
  await pointSelection('M03', '25.8', '81');
  await points.filter({ hasText: 'M05' }).click();
  await pointSelection('M05', '22.8', '92');
  assert.match(await currentPoint.innerText(), /05:00最近采集/);
  assert.match(await page.locator('.monitoring-data-status').innerText(), /设备离线.*最近一次采集/);
  let chart = await chartSnapshot();
  for (const series of chart.series) {
    assert.deepEqual(series.data.slice(-3), [null, null, null]);
    assert.ok(series.data.slice(0, -3).every(value => Number.isFinite(value)));
    assert.equal(series.connectNulls, false, 'Offline gaps must not be bridged');
  }
  assert.equal(chart.series[0].data.at(-4), 22.8);
  assert.equal(chart.series[1].data.at(-4), 92);

  await points.filter({ hasText: 'M04' }).click();
  await pointSelection('M04', '25.6', '82');
  chart = await chartSnapshot();
  assert.equal(chart.labels.length, 24);
  assert.equal(chart.labels[0], '09:00');
  assert.equal(chart.labels.at(-1), '08:00');
  assert.equal(new Set(chart.labels).size, 24);
  chart.labels.forEach((label, index) => {
    assert.equal(Number(label.slice(0, 2)), (9 + index) % 24, 'Hourly samples must remain chronological across midnight');
  });
  assert.deepEqual(chart.axes.map(axis => axis.name), ['温度（℃）', '湿度（%）']);
  assert.equal(chart.axes[1].min, 0);
  assert.equal(chart.axes[1].max, 100);
  assert.deepEqual(chart.series.map(series => series.axis), [0, 1]);
  assert.equal(chart.series[0].data.at(-1), 25.6);
  assert.equal(chart.series[1].data.at(-1), 82);
  const temperatures = chart.series[0].data;
  const humidity = chart.series[1].data;
  assert.equal(temperatures.length, 24);
  assert.equal(humidity.length, 24);
  assert.ok(temperatures.every(value => value >= 15 && value <= 40));
  assert.ok(humidity.every(value => value >= 0 && value <= 100));
  assert.ok(temperatures.slice(4, 8).every(value => value > temperatures[19]), 'Daytime temperatures should exceed the overnight low');
  assert.ok(humidity[19] > humidity[5], 'Humidity should rise as nighttime temperatures fall');
  assert.ok(temperatures.slice(1).every((value, index) => Math.abs(value - temperatures[index]) < 2.5), 'Hourly temperature should not jump erratically');
  assert.match(await page.locator('.monitoring-trend-range').innerText(), /9\/9 09:00.*9\/10 08:00/);
  await page.locator('.monitoring-trend-card .chart').scrollIntoViewIfNeeded();
  await page.evaluate(async () => {
    const source = await fetch('/src/Chart.vue').then(response => response.text());
    const url = source.match(/import \* as echarts from ["']([^"']+)["']/)[1];
    const echarts = await import(url);
    const chart = echarts.getInstanceByDom(document.querySelector('.monitoring-trend-card .chart'));
    chart.dispatchAction({ type: 'showTip', seriesIndex: 0, dataIndex: 15 });
  });
  await page.waitForFunction(() => document.querySelector('.monitoring-trend-card .chart')?.innerText.includes('9/10 00:00'));
  const tooltip = await page.locator('.monitoring-trend-card .chart').innerText();
  assert.ok(tooltip.includes(`${Number(chart.series[0].data[15]).toFixed(1)} ℃`), 'Temperature tooltip must preserve its value and Celsius unit');
  assert.ok(tooltip.includes(`${chart.series[1].data[15]} %`), 'Humidity tooltip must preserve its value and percentage unit');
  await page.mouse.move(1, 1);

  for (const [mode, count] of [['病害风险', 1], ['虫害风险', 1], ['综合风险', 2]]) {
    await riskTabs.getByRole('button', { name: mode, exact: true }).click();
    assert.match(await riskStat.innerText(), new RegExp(`${count}\\s*个`));
    assert.equal(await page.locator('.monitoring-plot-label').filter({ hasText: '高风险' }).count(), count);
  }
  const pointLayer = page.getByRole('checkbox', { name: '监测点位', exact: true });
  const riskLayer = page.getByRole('checkbox', { name: '风险分区', exact: true });
  await pointLayer.uncheck();
  assert.equal(await page.locator('.monitoring-map-pin').count(), 0);
  await pointLayer.check();
  assert.equal(await page.locator('.monitoring-map-pin').count(), 5);
  await riskLayer.uncheck();
  assert.equal(await page.locator('.monitoring-map-boundaries polygon').count(), 0);
  assert.equal(await page.locator('.monitoring-plot-label span').count(), 0);
  await riskLayer.check();
  assert.equal(await page.locator('.monitoring-map-boundaries polygon').count(), 9);
  await page.getByRole('button', { name: '放大地图', exact: true }).click();
  assert.match(await page.locator('.monitoring-map-layer').getAttribute('style'), /scale\(1\.15\)/);
  await page.getByRole('button', { name: '重置地图', exact: true }).click();
  assert.match(await page.locator('.monitoring-map-layer').getAttribute('style'), /scale\(1\)/);
  assert.ok(await page.getByRole('button', { name: '缩小地图', exact: true }).isDisabled());

  assert.deepEqual(await page.locator('.monitoring-alert-table th').allTextContents(), ['预警时间', '地块', '预警内容', '风险等级', '状态']);
  assert.equal(await page.locator('.monitoring-alert-table button').count(), 0);
  assert.equal(await rows.count(), 4);
  await typeTabs.getByRole('button', { name: '病害', exact: true }).click();
  assert.equal(await rows.count(), 2);
  await page.getByRole('combobox', { name: '筛选风险等级' }).selectOption('高');
  assert.equal(await rows.count(), 1);
  await page.getByRole('combobox', { name: '筛选处理状态' }).selectOption('已确认');
  assert.equal(await rows.count(), 0);
  assert.ok(await page.getByText('暂无符合条件的预警', { exact: true }).isVisible());
  await page.getByRole('combobox', { name: '筛选处理状态' }).selectOption('全部');
  await page.getByRole('combobox', { name: '筛选风险等级' }).selectOption('全部');
  await typeTabs.getByRole('button', { name: '虫害', exact: true }).click();
  assert.equal(await rows.count(), 2);
  await page.getByRole('combobox', { name: '筛选处理状态' }).selectOption('已确认');
  assert.equal(await rows.count(), 1);
  assert.match(await rows.innerText(), /2号地块/);
  await rows.focus();
  await rows.press('Enter');
  assert.match(await page.locator('.monitoring-detail-title').innerText(), /2号地块.*茶小绿叶蝉/);
  assert.ok(await page.getByRole('button', { name: '已确认预警', exact: true }).isDisabled());
  await page.getByRole('combobox', { name: '筛选处理状态' }).selectOption('全部');
  await typeTabs.getByRole('button', { name: '全部', exact: true }).click();
  const highDisease = rows.filter({ hasText: '4号地块' });
  await highDisease.click();
  assert.match(await page.locator('.monitoring-detail-title').innerText(), /4号地块.*茶饼病/);
  assert.match(await currentPoint.innerText(), /M04/);
  assert.equal(await riskTabs.getByRole('button', { name: '病害风险', exact: true }).getAttribute('aria-pressed'), 'true');
  const pendingBefore = Number((await pendingStat.locator('strong').innerText()).replace(/\D/g, ''));
  await page.getByRole('button', { name: '确认预警', exact: true }).click();
  assert.equal(Number((await pendingStat.locator('strong').innerText()).replace(/\D/g, '')), pendingBefore - 1);
  assert.match(await highDisease.innerText(), /已确认/);
  assert.ok(await page.getByRole('button', { name: '已确认预警', exact: true }).isDisabled());
  await nav.getByRole('button', { name: '首页', exact: true }).click();
  await enterMonitoring();
  assert.equal(Number((await pendingStat.locator('strong').innerText()).replace(/\D/g, '')), pendingBefore - 1);
  assert.ok(await page.getByRole('button', { name: '已确认预警', exact: true }).isDisabled());
  assert.match(await page.locator('.monitoring-detail-title').innerText(), /4号地块/);
  const mediumDisease = rows.filter({ hasText: '6号地块' });
  await mediumDisease.focus();
  await mediumDisease.press('Space');
  assert.match(await page.locator('.monitoring-detail-title').innerText(), /6号地块.*茶饼病/);
  await page.getByRole('button', { name: '查看防控建议', exact: true }).click();
  assert.match(await page.locator('.modal-status').innerText(), /6号地块.*中风险/);
  assert.equal(await page.locator('.modal .plan-row').count(), 6);
  await page.getByRole('button', { name: '关闭', exact: true }).click();

  for (const width of [1920, 1580, 1280, 1024, 768, 390, 320]) {
    await page.setViewportSize({ width, height: width <= 390 ? 844 : 1045 });
    await page.goto('http://localhost:5173/#/monitoring');
    await page.reload();
    await page.locator('.monitoring-trend-card canvas').waitFor();
    await page.waitForTimeout(450);
    assert.equal(await page.evaluate(() => document.documentElement.scrollWidth > innerWidth), false, `Page overflow at ${width}`);
    assert.equal(await points.count(), 5);
    assert.equal(await page.locator('.monitoring-map-pin').count(), 5);
    assert.ok(await page.locator('.monitoring-map-photo').evaluate(image => image.complete && image.naturalWidth > 0), `Missing aerial photograph at ${width}`);
    const filled = await page.locator('.monitoring-trend-card canvas').evaluate(canvas => {
      const context = canvas.getContext('2d');
      const { data } = context.getImageData(0, 0, canvas.width, canvas.height);
      let pixels = 0;
      for (let index = 3; index < data.length; index += 4) if (data[index]) pixels++;
      return pixels;
    });
    assert.ok(filled > 100, `Blank trend chart at ${width}`);
    const chartBox = await page.locator('.monitoring-trend-card .chart').boundingBox();
    assert.ok(chartBox.width >= 200 && chartBox.height >= 120, `Unusable trend chart at ${width}`);
    if (width <= 390) {
      const tableScroll = await page.locator('.monitoring-table-scroll').evaluate(element => ({ client: element.clientWidth, content: element.scrollWidth }));
      assert.ok(tableScroll.content > tableScroll.client, 'Small screens must allow the records table to scroll within its card');
    }
    await page.screenshot({ path: `artifacts/monitoring-${width}-verified.png`, fullPage: true });
  }
  assert.deepEqual(errors, []);
  console.log('Five points, monitoring routes, online/offline search, map selection/layers/zoom, hourly dual-axis chart, alert filters/confirmation/advice, retained state and seven responsive widths passed.');
} finally {
  await browser.close();
}
