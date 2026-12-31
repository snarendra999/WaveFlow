import { chromium } from '@playwright/test';
import { copyFileSync, mkdirSync } from 'node:fs';
import { spawn } from 'node:child_process';
import path from 'node:path';

const CHROME_PATH =
  process.env.PLAYWRIGHT_CHROME_PATH ||
  'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe';
const OUT_DIR = path.resolve('store-assets', 'microsoft-store');
const PORT = 4177;
const BASE_URL = `http://127.0.0.1:${PORT}`;

mkdirSync(OUT_DIR, { recursive: true });
copyFileSync(path.resolve('public/icons/icon-512.png'), path.join(OUT_DIR, 'icon-512.png'));

async function waitForServer(url, timeoutMs = 30000) {
  const start = Date.now();
  while (Date.now() - start < timeoutMs) {
    try {
      const res = await fetch(url);
      if (res.ok) return;
    } catch {
      // retry
    }
    await new Promise((r) => setTimeout(r, 300));
  }
  throw new Error('Vite server did not start in time');
}

const server = spawn('npx', ['vite', '--port', String(PORT), '--host', '127.0.0.1', '--strictPort'], {
  shell: true,
  env: { ...process.env, VITE_DEMO_MODE: 'true' },
  stdio: 'ignore',
});

try {
  await waitForServer(BASE_URL);
  const browser = await chromium.launch({
    executablePath: CHROME_PATH,
    headless: true,
  });

  // Exact 1366x768 desktop screenshots (Microsoft Store recommended desktop size)
  const ctx = await browser.newContext({
    viewport: { width: 1366, height: 768 },
    deviceScaleFactor: 1,
  });
  const page = await ctx.newPage();
  await page.goto(`${BASE_URL}/?demo=1`, { waitUntil: 'domcontentloaded' });
  await page.waitForSelector('nav[aria-label="Primary"]', { timeout: 15000 });
  await page.waitForTimeout(500);

  // 01 Home EN
  await page.screenshot({ path: path.join(OUT_DIR, '01-home-en-1366x768.png') });

  // 02 Daily Count EN
  await page.getByRole('button', { name: 'Daily', exact: true }).click();
  await page.waitForTimeout(350);
  await page.screenshot({ path: path.join(OUT_DIR, '02-daily-en-1366x768.png') });

  // 03 Buyer Passbook EN
  await page.getByRole('button', { name: 'Buyer', exact: true }).click();
  await page.waitForTimeout(350);
  await page.screenshot({ path: path.join(OUT_DIR, '03-buyer-en-1366x768.png') });

  // 04 Dashboards Overview EN
  await page.getByRole('button', { name: 'More', exact: true }).click();
  await page.getByRole('dialog').getByRole('button', { name: 'Dashboards', exact: true }).click();
  await page.waitForTimeout(450);
  await page.evaluate(() => window.scrollTo(0, 170));
  await page.waitForTimeout(250);
  await page.screenshot({ path: path.join(OUT_DIR, '04-dashboards-en-1366x768.png') });

  // 05 Bank Loans & EMIs EN
  await page.getByRole('tab', { name: 'Bank Loans', exact: true }).click();
  await page.waitForTimeout(450);
  await page.evaluate(() => window.scrollTo(0, 170));
  await page.waitForTimeout(250);
  await page.screenshot({ path: path.join(OUT_DIR, '05-bank-loans-en-1366x768.png') });

  await browser.close();
  console.log('MS_STORE_ASSETS_GENERATED');
} finally {
  server.kill('SIGTERM');
}
