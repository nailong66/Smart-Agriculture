/** Sign in through the demo's visible form when a fresh browser session is used. */
export async function ensureDemoLogin(page) {
  await page.waitForFunction(() => document.querySelector('.login-page') || document.querySelector('.topbar nav'));
  if (!await page.locator('.login-page').isVisible()) return;
  await page.getByLabel('账号', { exact: true }).fill('admin');
  await page.getByLabel('密码', { exact: true }).fill('admin');
  await page.getByRole('button', { name: '登录平台', exact: true }).click();
  await page.locator('.login-page').waitFor({ state: 'hidden' });
  await page.getByRole('navigation', { name: '平台导航' }).waitFor();
}
