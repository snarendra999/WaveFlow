import { chromium } from '@playwright/test';
import { copyFileSync, mkdirSync, writeFileSync } from 'node:fs';
import path from 'node:path';

const CHROME_PATH =
  process.env.PLAYWRIGHT_CHROME_PATH ||
  'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe';

const STORE_DIR = path.resolve('store-assets');
const PUBLIC_ICONS = path.resolve('public/icons');
mkdirSync(STORE_DIR, { recursive: true });
mkdirSync(PUBLIC_ICONS, { recursive: true });

// Exact clean vector/canvas recreation of the user's chosen 3x3 diagonal weave emblem
// ZERO AI watermark, ultra-crisp 2048x2048 supersampled rendering!
const drawFn = `
function drawWeaveLogo(ctx, S, opts = {}) {
  const withText = Boolean(opts.withText);
  const scaleMark = opts.scaleMark ?? (withText ? 0.72 : 1.0);
  const centerYOffset = withText ? -0.115 * S : 0;
  const k = S / 1024;

  ctx.save();
  // Smooth deep indigo -> midnight plum diagonal gradient matching user's chosen image
  const bg = ctx.createLinearGradient(0, 0, S, S);
  bg.addColorStop(0, '#2A2773');
  bg.addColorStop(0.45, '#1E1A57');
  bg.addColorStop(0.78, '#1E184E');
  bg.addColorStop(1, '#2E1E63');
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, S, S);

  // Subtle ambient glow directly behind weave lattice
  const glow = ctx.createRadialGradient(S * 0.5, S * 0.5 + centerYOffset, S * 0.04, S * 0.5, S * 0.5 + centerYOffset, S * 0.44);
  glow.addColorStop(0, 'rgba(56, 189, 248, 0.14)');
  glow.addColorStop(0.55, 'rgba(139, 92, 246, 0.08)');
  glow.addColorStop(1, 'rgba(30, 24, 78, 0)');
  ctx.fillStyle = glow;
  ctx.fillRect(0, 0, S, S);

  // Lattice geometry inside normalized 1024 space
  ctx.save();
  ctx.translate(S / 2, S / 2 + centerYOffset);
  ctx.scale(k * scaleMark, k * scaleMark);

  const SPACING = 128; // distance between parallel bar centers
  const BAR_LEN = 580; // rounded bar length
  const BAR_THICK = 64; // rounded bar thickness
  const HALF_L = BAR_LEN / 2;
  const offsets = [-SPACING, 0, SPACING]; // r=0 top-right..r=2 bottom-left, c=0 top-left..c=2 bottom-right

  // Colors faithfully matched to the user's selected image
  const TEAL = ['#3DF0DD', '#29DACB', '#18C4BC'];
  const BLUE = ['#45C2FA', '#31A3EA', '#278BD8'];
  const VIOLET = ['#9275FF', '#7E60F2', '#6F50E4'];

  const diagBackColors = [TEAL, BLUE, TEAL];      // "\" bars (r=0 top-right -> r=2 bottom-left)
  const diagSlashColors = [BLUE, VIOLET, VIOLET]; // "/" bars (c=0 top-left -> c=2 bottom-right)

  function drawBarInLocal(offset, colors, angleRad, withShadow = true) {
    ctx.save();
    ctx.rotate(angleRad);
    if (withShadow) {
      ctx.shadowColor = 'rgba(7, 5, 28, 0.55)';
      ctx.shadowBlur = 18;
      ctx.shadowOffsetX = 0;
      ctx.shadowOffsetY = 6;
    }
    const g = ctx.createLinearGradient(-HALF_L, offset, HALF_L, offset);
    g.addColorStop(0, colors[0]);
    g.addColorStop(0.5, colors[1]);
    g.addColorStop(1, colors[2]);
    ctx.beginPath();
    ctx.roundRect(-HALF_L, offset - BAR_THICK / 2, BAR_LEN, BAR_THICK, BAR_THICK / 2);
    ctx.fillStyle = g;
    ctx.fill();
    ctx.restore();
  }

  // Rotate frame +45deg so local X = "\" axis, local Y = "/" axis
  const ANG_BACK = Math.PI / 4;   // "\" direction (bottom-right)
  const ANG_SLASH = -Math.PI / 4; // "/" direction (top-right)

  // Step 1: Draw all 3 "/" bars as base layer
  offsets.forEach((off, c) => {
    drawBarInLocal(off, diagSlashColors[c], ANG_SLASH, true);
  });

  // Step 2: Draw all 3 "\" bars as mid layer
  // Note: along ANG_BACK's perpendicular normal, negative offset is top-right (r=0), positive offset is bottom-left (r=2)
  offsets.forEach((off, r) => {
    drawBarInLocal(off, diagBackColors[r], ANG_BACK, true);
  });

  // Step 3: Draw seamless alternating OVER crossings at every (r, c) intersection!
  // (r + c) % 2 === 0 -> "\" OVER "/"
  // (r + c) % 2 === 1 -> "/" OVER "\"
  // Working directly inside ANG_BACK space: a "/" bar sits at local x = -cOff (since rotating -45 vs +45 maps y->x)!
  ctx.save();
  ctx.rotate(ANG_BACK);
  const crossSpan = BAR_THICK + 18; // slightly wider than intersecting bar so contact shadow is lush!

  for (let r = 0; r < 3; r++) {
    for (let c = 0; c < 3; c++) {
      const yR = offsets[r];      // center of "\" bar along local Y
      const xC = offsets[c];      // center of "/" bar along local X (c=0 left/top-left -> c=2 right/bottom-right)
      const backOnTop = (r + c) % 2 === 0;

      if (backOnTop) {
        // Clip tightly across this crossing and re-draw "\" bar horizontally with crisp drop shadow onto "/" bar
        ctx.save();
        ctx.beginPath();
        ctx.rect(xC - crossSpan / 2, yR - BAR_THICK / 2 - 12, crossSpan, BAR_THICK + 24);
        ctx.clip();

        ctx.shadowColor = 'rgba(6, 4, 24, 0.58)';
        ctx.shadowBlur = 14;
        ctx.shadowOffsetX = 0;
        ctx.shadowOffsetY = 0;
        const g = ctx.createLinearGradient(-HALF_L, yR, HALF_L, yR);
        g.addColorStop(0, diagBackColors[r][0]);
        g.addColorStop(0.5, diagBackColors[r][1]);
        g.addColorStop(1, diagBackColors[r][2]);
        ctx.beginPath();
        ctx.roundRect(-HALF_L, yR - BAR_THICK / 2, BAR_LEN, BAR_THICK, BAR_THICK / 2);
        ctx.fillStyle = g;
        ctx.fill();
        ctx.restore();
      } else {
        // Clip tightly across this crossing and re-draw "/" bar vertically with crisp drop shadow onto "\" bar
        ctx.save();
        ctx.beginPath();
        ctx.rect(xC - BAR_THICK / 2 - 12, yR - crossSpan / 2, BAR_THICK + 24, crossSpan);
        ctx.clip();

        ctx.shadowColor = 'rgba(6, 4, 24, 0.58)';
        ctx.shadowBlur = 14;
        ctx.shadowOffsetX = 0;
        ctx.shadowOffsetY = 0;
        // "/" runs from bottom-left (positive Y in rotated frame) to top-right (negative Y)
        const g = ctx.createLinearGradient(xC, HALF_L, xC, -HALF_L);
        g.addColorStop(0, diagSlashColors[c][0]);
        g.addColorStop(0.5, diagSlashColors[c][1]);
        g.addColorStop(1, diagSlashColors[c][2]);
        ctx.beginPath();
        ctx.roundRect(xC - BAR_THICK / 2, -HALF_L, BAR_THICK, BAR_LEN, BAR_THICK / 2);
        ctx.fillStyle = g;
        ctx.fill();
        ctx.restore();
      }
    }
  }
  ctx.restore();
  ctx.restore();

  // Optional clean "Weave" wordmark matching user's preferred layout
  if (withText) {
    ctx.save();
    ctx.fillStyle = '#FFFFFF';
    ctx.font = \`600 \${Math.round(S * 0.145)}px 'Plus Jakarta Sans', 'Segoe UI', system-ui, sans-serif\`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.shadowColor = 'rgba(0,0,0,0.28)';
    ctx.shadowBlur = 16;
    ctx.fillText('Weave', S / 2, S * 0.79);
    ctx.restore();
  }

  ctx.restore();
}
`;

// Also create crisp scalable SVG for public/icons/icon.svg
const iconSvg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 512 512">
  <defs>
    <linearGradient id="bg" x1="0" y1="0" x2="1" y2="1">
      <stop offset="0%" stop-color="#2A2773"/>
      <stop offset="48%" stop-color="#1E1A57"/>
      <stop offset="100%" stop-color="#2E1E63"/>
    </linearGradient>
    <linearGradient id="teal" x1="0" y1="0" x2="1" y2="0">
      <stop offset="0%" stop-color="#3DF0DD"/>
      <stop offset="100%" stop-color="#18C4BC"/>
    </linearGradient>
    <linearGradient id="blue" x1="0" y1="0" x2="1" y2="0">
      <stop offset="0%" stop-color="#45C2FA"/>
      <stop offset="100%" stop-color="#278BD8"/>
    </linearGradient>
    <linearGradient id="violet" x1="0" y1="0" x2="1" y2="0">
      <stop offset="0%" stop-color="#9275FF"/>
      <stop offset="100%" stop-color="#6F50E4"/>
    </linearGradient>
  </defs>
  <rect width="512" height="512" fill="url(#bg)"/>
  <g transform="translate(256 256) scale(0.54) rotate(45)">
    <rect x="-96" y="-290" width="64" height="580" rx="32" fill="url(#blue)" transform="rotate(-90 -64 0)"/>
    <rect x="-32" y="-290" width="64" height="580" rx="32" fill="url(#violet)"/>
    <rect x="96" y="-290" width="64" height="580" rx="32" fill="url(#violet)"/>
    <rect x="-290" y="-160" width="580" height="64" rx="32" fill="url(#teal)"/>
    <rect x="-290" y="-32" width="580" height="64" rx="32" fill="url(#blue)"/>
    <rect x="-290" y="96" width="580" height="64" rx="32" fill="url(#teal)"/>
  </g>
</svg>
`;
writeFileSync(path.join(PUBLIC_ICONS, 'icon.svg'), iconSvg, 'utf8');

async function renderPng(page, size, outPath, opts = {}) {
  const html = `<!doctype html>
<html><head><meta charset="utf-8"><style>*{margin:0;padding:0}body{width:${size}px;height:${size}px;overflow:hidden}</style></head>
<body><canvas id="c" width="${size * 2}" height="${size * 2}" style="width:${size}px;height:${size}px;display:block"></canvas>
<script>${drawFn}
drawWeaveLogo(document.getElementById('c').getContext('2d'), ${size * 2}, ${JSON.stringify(opts)});
window.__READY__ = true;</script></body></html>`;
  await page.setViewportSize({ width: size, height: size });
  await page.setContent(html);
  await page.waitForFunction(() => window.__READY__ === true);
  await page.waitForTimeout(50);
  await page.screenshot({ path: outPath, type: 'png' });
}

const browser = await chromium.launch({
  executablePath: CHROME_PATH,
  headless: true,
});

try {
  const ctx = await browser.newContext({ viewport: { width: 512, height: 512 }, deviceScaleFactor: 1 });
  const page = await ctx.newPage();

  // 1. Official Store Icon (512x512, icon-only, clean safe zone for Circle/Squircle!)
  await renderPng(page, 512, path.join(STORE_DIR, 'icon-512.png'), { withText: false, scaleMark: 1.06 });

  // 2. Alternate with "Weave" wordmark (512x512, exact clean recreation of user's image!)
  await renderPng(page, 512, path.join(STORE_DIR, 'icon-512-with-text.png'), { withText: true, scaleMark: 0.78 });

  // 3. Matching PWA icons in public/icons/
  copyFileSync(path.join(STORE_DIR, 'icon-512.png'), path.join(PUBLIC_ICONS, 'icon-512.png'));
  await renderPng(page, 192, path.join(PUBLIC_ICONS, 'icon-192.png'), { withText: false, scaleMark: 1.06 });
  // Maskable icon has slightly smaller inner mark (80% safe zone per W3C spec!)
  await renderPng(page, 512, path.join(PUBLIC_ICONS, 'icon-maskable-512.png'), { withText: false, scaleMark: 0.84 });

  // 4. Updated cohesive 1024x500 store feature banner using the exact new weave logo!
  await page.setViewportSize({ width: 1024, height: 500 });
  const bannerHtml = `<!doctype html>
<html>
<head>
  <meta charset="UTF-8" />
  <style>
    * { box-sizing: border-box; margin: 0; padding: 0; }
    body {
      width: 1024px; height: 500px; overflow: hidden;
      font-family: 'Segoe UI', 'Nirmala UI', system-ui, sans-serif;
      background: linear-gradient(135deg, #211F61 0%, #1B174D 52%, #2F1F68 100%);
      color: #fff; position: relative;
      display: flex; align-items: center; padding: 54px 64px;
    }
    .glow1 {
      position: absolute; right: -60px; top: -80px; width: 460px; height: 460px; border-radius: 50%;
      background: radial-gradient(circle, rgba(45,212,191,0.28) 0%, transparent 70%);
    }
    .glow2 {
      position: absolute; left: 220px; bottom: -140px; width: 460px; height: 460px; border-radius: 50%;
      background: radial-gradient(circle, rgba(139,92,246,0.30) 0%, transparent 70%);
    }
    .logo-wrap {
      position: absolute; right: 56px; top: 50%; transform: translateY(-50%);
      width: 280px; height: 280px; border-radius: 62px; overflow: hidden;
      box-shadow: 0 28px 70px rgba(6,4,24,0.58), 0 0 0 2px rgba(255,255,255,0.14);
    }
    .badge {
      display: inline-block; padding: 8px 18px; border-radius: 999px;
      background: rgba(45,212,191,0.16); border: 1px solid rgba(45,212,191,0.45);
      color: #5EEAD4; font-size: 15px; font-weight: 700; letter-spacing: 0.4px; margin-bottom: 18px;
    }
    h1 { font-size: 74px; font-weight: 800; line-height: 1.05; letter-spacing: -1.5px; }
    h1 .dot { color: #38BDF8; }
    .sub { font-size: 25px; color: #E0E7FF; margin-top: 12px; font-weight: 600; }
    .pills { display: flex; flex-wrap: wrap; gap: 10px; margin-top: 28px; max-width: 590px; }
    .pill {
      background: rgba(255,255,255,0.11); border: 1px solid rgba(255,255,255,0.20);
      padding: 8px 15px; border-radius: 12px; font-size: 15px; font-weight: 700; color: #F8FAFC;
    }
    .left { position: relative; z-index: 2; max-width: 620px; }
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
  <div class="logo-wrap"><canvas id="lg" width="560" height="560" style="width:280px;height:280px;display:block"></canvas></div>
  <script>${drawFn}
  drawWeaveLogo(document.getElementById('lg').getContext('2d'), 560, { withText: false, scaleMark: 1.12 });
  window.__READY__ = true;</script>
</body></html>`;
  await page.setContent(bannerHtml);
  await page.waitForFunction(() => window.__READY__ === true);
  await page.waitForTimeout(60);
  await page.screenshot({ path: path.join(STORE_DIR, 'feature-graphic-1024x500.png'), type: 'png' });

  await ctx.close();
  console.log('SELECTED_WEAVE_BRAND_GENERATED');
} finally {
  await browser.close();
}
