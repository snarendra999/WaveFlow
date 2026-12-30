import { chromium } from '@playwright/test';
import { copyFileSync, mkdirSync } from 'node:fs';
import { spawn } from 'node:child_process';
import path from 'node:path';

const CHROME_PATH =
  process.env.PLAYWRIGHT_CHROME_PATH ||
  'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe';
const OUT_DIR = path.resolve('store-assets');
const PORT = 4176;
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
  throw new Error('Vite preview server did not start in time');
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

  // 1. Feature Graphic (exact 1024x500 PNG)
  const bannerCtx = await browser.newContext({
    viewport: { width: 1024, height: 500 },
    deviceScaleFactor: 1,
  });
  const bannerPage = await bannerCtx.newPage();
  await bannerPage.setContent(`<!doctype html>
<html>
<head>
  <meta charset="UTF-8" />
  <style>
    * { box-sizing: border-box; margin: 0; padding: 0; }
    body {
      width: 1024px;
      height: 500px;
      overflow: hidden;
      font-family: 'Segoe UI', 'Nirmala UI', system-ui, sans-serif;
      background: linear-gradient(135deg, #13143B 0%, #27296D 52%, #6D28D9 100%);
      color: #fff;
      position: relative;
      display: flex;
      align-items: center;
      padding: 56px 64px;
    }
    .glow1 {
      position: absolute; right: -80px; top: -100px;
      width: 420px; height: 420px; border-radius: 50%;
      background: radial-gradient(circle, rgba(245,158,11,0.38) 0%, transparent 70%);
    }
    .glow2 {
      position: absolute; left: 260px; bottom: -140px;
      width: 440px; height: 440px; border-radius: 50%;
      background: radial-gradient(circle, rgba(6,182,212,0.30) 0%, transparent 70%);
    }
    .stripes {
      position: absolute; right: 56px; top: 50%; transform: translateY(-50%);
      width: 240px; height: 240px; border-radius: 44px;
      background: rgba(16,18,52,0.65);
      border: 3px solid rgba(255,255,255,0.16);
      display: flex; flex-direction: column; justify-content: center; align-items: center;
      box-shadow: 0 24px 60px rgba(0,0,0,0.45);
      overflow: hidden;
    }
    .warp {
      position: absolute; inset: 24px 36px;
      display: flex; justify-content: space-between;
    }
    .warp span { width: 12px; height: 100%; border-radius: 99px; background: rgba(129,140,248,0.45); }
    .weft {
      position: relative; width: 184px; height: 20px; border-radius: 99px; margin: 14px 0;
    }
    .badge {
      display: inline-block;
      padding: 8px 18px;
      border-radius: 999px;
      background: rgba(245,158,11,0.22);
      border: 1px solid rgba(251,191,36,0.55);
      color: #FCD34D;
      font-size: 16px;
      font-weight: 700;
      letter-spacing: 0.4px;
      margin-bottom: 18px;
    }
    h1 { font-size: 72px; font-weight: 800; line-height: 1.05; letter-spacing: -1.5px; }
    h1 .dot { color: #F59E0B; }
    .sub { font-size: 26px; color: #E0E7FF; margin-top: 12px; font-weight: 600; }
    .pills { display: flex; flex-wrap: wrap; gap: 10px; margin-top: 28px; max-width: 610px; }
    .pill {
      background: rgba(255,255,255,0.13);
      border: 1px solid rgba(255,255,255,0.22);
      padding: 8px 15px; border-radius: 12px;
      font-size: 15px; font-weight: 700; color: #F8FAFC;
    }
    .left { position: relative; z-index: 2; max-width: 650px; }
  </style>
</head>
<body>
  <div class="glow1"></div>
  <div class="glow2"></div>
  <div class="left">
    <div class="badge">ENGLISH &amp; తెలుగు • WORKS OFFLINE</div>
    <h1>Weave <span class="dot">•</span> వీవ్</h1>
    <div class="sub">Simple Power Loom Notebook &amp; Dashboards</div>
    <div class="pills">
      <span class="pill">Daily Counts &amp; Warps</span>
      <span class="pill">Buyer Balance</span>
      <span class="pill">Weaver Wages</span>
      <span class="pill">Bank Loans &amp; EMIs</span>
      <span class="pill">Monthly Profit</span>
    </div>
  </div>
  <div class="stripes">
    <div class="warp"><span></span><span></span><span></span><span></span></div>
    <div class="weft" style="background:#F59E0B;"></div>
    <div class="weft" style="background:#06B6D4;"></div>
    <div class="weft" style="background:#F59E0B;"></div>
  </div>
</body>
</html>`);
  await bannerPage.screenshot({
    path: path.join(OUT_DIR, 'feature-graphic-1024x500.png'),
  });
  await bannerCtx.close();

  // 2. 6 Real Phone Screenshots (360x640 @ 3x = exact 1080x1920!)
  const phoneCtx = await browser.newContext({
    viewport: { width: 360, height: 640 },
    deviceScaleFactor: 3,
  });
  const page = await phoneCtx.newPage();
  await page.goto(`${BASE_URL}/?demo=1`, { waitUntil: 'domcontentloaded' });
  await page.waitForSelector('nav[aria-label="Primary"]', { timeout: 15000 });
  await page.waitForTimeout(500);

  // 01 Home EN
  await page.screenshot({ path: path.join(OUT_DIR, '01-home-en.png') });

  // 02 Daily Count EN
  await page.getByRole('button', { name: 'Daily', exact: true }).click();
  await page.waitForTimeout(300);
  await page.screenshot({ path: path.join(OUT_DIR, '02-daily-en.png') });

  // 03 Buyer Passbook EN
  await page.getByRole('button', { name: 'Buyer', exact: true }).click();
  await page.waitForTimeout(300);
  await page.screenshot({ path: path.join(OUT_DIR, '03-buyer-en.png') });

  // 04 Grand Dashboards Overview EN (scroll past hero to showcase KPI tiles + Donut chart)
  await page.getByRole('button', { name: 'More', exact: true }).click();
  await page.getByRole('dialog').getByRole('button', { name: 'Dashboards', exact: true }).click();
  await page.waitForTimeout(450);
  await page.evaluate(() => window.scrollTo(0, 420));
  await page.waitForTimeout(250);
  await page.screenshot({ path: path.join(OUT_DIR, '04-dashboards-overview-en.png') });

  // 05 Bank Loans & EMIs EN (scroll to showcase Loan Portfolio hero + Repayment Ring)
  await page.evaluate(() => window.scrollTo(0, 320));
  await page.getByRole('tab', { name: 'Bank Loans', exact: true }).click();
  await page.waitForTimeout(450);
  await page.evaluate(() => window.scrollTo(0, 470));
  await page.waitForTimeout(250);
  await page.screenshot({ path: path.join(OUT_DIR, '05-bank-loans-en.png') });

  // 06 Telugu Home Screen
  await page.evaluate(() => window.scrollTo(0, 0));
  await page.getByRole('button', { name: 'Home', exact: true }).click();
  await page.getByRole('button', { name: 'EN / తె' }).click();
  await page.waitForTimeout(400);
  await page.evaluate(() => window.scrollTo(0, 0));
  await page.screenshot({ path: path.join(OUT_DIR, '06-home-te.png') });

  await browser.close();
  console.log('STORE_ASSETS_GENERATED');
} finally {
  server.kill('SIGTERM');
}
