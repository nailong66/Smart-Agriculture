import { ensureDemoLogin } from './demo-login.mjs';
import { chromium } from 'playwright';
import assert from 'node:assert/strict';
import { mkdir } from 'node:fs/promises';

await mkdir('artifacts', { recursive: true });
const browser = await chromium.launch({ headless: true });
const page = await browser.newPage({ viewport: { width: 1580, height: 1045 } });
const errors = [];
page.on('pageerror', error => errors.push(error.message));
const mapPopup = page.getByRole('dialog', { name: /\d号地块信息/ });
const devicePopup = page.locator('.device-popover');
async function assertInViewport(locator) {
  const box = await locator.boundingBox();
  const size = page.viewportSize();
  assert.ok(box && box.x >= 0 && box.y >= 0 && box.x + box.width <= size.width + 1 && box.y + box.height <= size.height + 1, 'Floating panel left the viewport');
}
try {
  await page.goto('http://localhost:5173/');
  await ensureDemoLogin(page);
  await page.locator('.nine-map-plot').first().waitFor();
  assert.equal(await page.locator('.nine-map-plot').count(), 9);
  for (const [mode, high, medium] of [
    ['病害风险', [4], [6, 7]],
    ['虫害风险', [9], [2, 8]],
    ['综合风险', [4, 9], [2, 6, 7, 8]],
  ]) {
    await page.getByRole('button', { name: mode, exact: true }).click();
    for (let id = 1; id <= 9; id++) {
      const risk = high.includes(id) ? '高风险' : medium.includes(id) ? '中风险' : '低风险';
      const plot = page.locator(`.plot-${id}`);
      assert.match(await plot.innerText(), new RegExp(risk));
      await plot.click();
      assert.match(await mapPopup.innerText(), new RegExp(`${id}号地块`));
      assert.match(await mapPopup.innerText(), new RegExp(risk));
      assert.ok(!(await mapPopup.innerText()).includes('示例数据'));
      await assertInViewport(mapPopup);
      await page.keyboard.press('Escape');
    }
    assert.match(await page.locator('.nine-map-legend').innerText(), new RegExp(`高风险（${high.length}）`));
  }
  await page.getByRole('button', { name: '病害风险', exact: true }).click();
  await page.locator('.plot-3').click();
  assert.match(await mapPopup.innerText(), /鄂茶1号/);
  assert.match(await mapPopup.innerText(), /114\.326518°E/);
  assert.match(await mapPopup.innerText(), /30\.584269°N/);
  assert.match(await mapPopup.innerText(), /12\.6亩/);
  await page.keyboard.press('Escape');

  for (const [tab, names, highPlot] of [
    ['病害预警', ['茶饼病发生高风险', '茶饼病发生中风险', '茶轮斑病发生低风险', '茶炭疽病发生低风险'], 4],
    ['虫害预警', ['茶小绿叶蝉发生高风险', '茶小绿叶蝉发生中风险', '茶尺蠖发生低风险', '黑刺粉虱发生低风险'], 9],
  ]) {
    await page.getByRole('button', { name: tab, exact: true }).click();
    assert.deepEqual(await page.locator('.alert-list strong').allTextContents(), names);
    await page.locator('.alert-list button').first().click();
    await page.waitForTimeout(450);
    assert.match(await mapPopup.innerText(), new RegExp(`${highPlot}号地块`));
    assert.match(await mapPopup.innerText(), /高风险/);
    assert.match(await page.locator('.advice-title').innerText(), new RegExp(`${highPlot}号地块.*高风险`));
    await page.keyboard.press('Escape');
  }

  for (const [name, id, plot] of [
    ['便携式光谱仪', 'GP-001', 3], ['气象站', 'QX-002', 5], ['田间相机', 'CAM-003', 4],
    ['虫情测报灯', 'CQ-004', 9], ['土壤墒情监测', 'TR-005', 7],
  ]) {
    const button = page.locator('.device-list').getByRole('button', { name: new RegExp(name) });
    await button.click();
    assert.match(await devicePopup.innerText(), new RegExp(id));
    await devicePopup.locator('img').evaluate(image => image.decode());
    assert.ok(await devicePopup.locator('img').evaluate(image => image.complete && image.naturalWidth > 0));
    await assertInViewport(devicePopup);
    await devicePopup.getByRole('button', { name: '查看详情', exact: true }).click();
    assert.equal(await devicePopup.locator('.device-details dl').first().locator('div').count(), 3);
    await assertInViewport(devicePopup);
    await devicePopup.getByRole('button', { name: '地图定位', exact: true }).click();
    await page.waitForTimeout(500);
    await devicePopup.waitFor({ state: 'hidden' });
    assert.match(await mapPopup.innerText(), new RegExp(`${plot}号地块`));
    await page.keyboard.press('Escape');
    await button.click();
    await page.keyboard.press('Escape');
    assert.ok(await button.evaluate(element => element === document.activeElement));
  }
  await page.locator('.devices').getByRole('button', { name: '更多', exact: true }).click();
  assert.equal(await devicePopup.locator('.device-overview-list button').count(), 5);
  await page.keyboard.press('Escape');

  for (const width of [1920, 1280, 1024, 390, 320]) {
    await page.setViewportSize({ width, height: 900 });
    await page.goto('http://localhost:5173/');
    for (const id of [1, 3, 4, 9]) {
      await page.locator(`.plot-${id}`).click();
      await assertInViewport(mapPopup);
      await page.keyboard.press('Escape');
    }
    await page.locator('.device-list').getByRole('button', { name: /便携式光谱仪/ }).click();
    await assertInViewport(devicePopup);
    await devicePopup.getByRole('button', { name: '查看详情', exact: true }).click();
    await assertInViewport(devicePopup);
    await page.keyboard.press('Escape');
    assert.equal(await page.evaluate(() => document.documentElement.scrollWidth > innerWidth), false, `Page overflow at ${width}`);
    if (width === 390) {
      await page.locator('.plot-3').click();
      await page.screenshot({ path: 'artifacts/nine-map-mobile-verified.png' });
    }
  }
  assert.deepEqual(errors, []);
  console.log('Nine plots, three risk modes, metadata, alerts, five devices, location, focus and responsive popup checks passed.');
} finally {
  await browser.close();
}
