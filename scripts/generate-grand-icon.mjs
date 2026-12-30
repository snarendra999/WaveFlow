import { chromium } from '@playwright/test';
import { copyFileSync, existsSync } from 'node:fs';
import path from 'node:path';

const CHROME_PATH =
  process.env.PLAYWRIGHT_CHROME_PATH ||
  'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe';

const OUT_DIR = path.resolve('store-assets');
const OLD_ICON = path.join(OUT_DIR, 'icon-512.png');
const BACKUP_ICON = path.join(OUT_DIR, 'icon-512-simple.png');
if (existsSync(OLD_ICON) && !existsSync(BACKUP_ICON)) {
  copyFileSync(OLD_ICON, BACKUP_ICON);
}

const html = `<!doctype html>
<html>
<head><meta charset="utf-8"><style>*{margin:0;padding:0;box-sizing:border-box}body{width:512px;height:512px;overflow:hidden;background:#0F1035}</style></head>
<body>
<canvas id="c" width="1024" height="1024" style="width:512px;height:512px;display:block"></canvas>
<script>
const canvas = document.getElementById('c');
const ctx = canvas.getContext('2d');
const S = 1024;
const CX = S / 2;
const CY = S / 2;

// 1. Rich royal midnight-indigo velvet background (edge-to-edge 1:1 for clean store masking)
const bg = ctx.createRadialGradient(CX - 90, CY - 140, 60, CX, CY, 780);
bg.addColorStop(0, '#3730A3');
bg.addColorStop(0.38, '#1E1B4B');
bg.addColorStop(0.75, '#121036');
bg.addColorStop(1, '#090822');
ctx.fillStyle = bg;
ctx.fillRect(0, 0, S, S);

// Secondary ambient violet & cyan silk glows
const gGold = ctx.createRadialGradient(780, 230, 20, 780, 230, 420);
gGold.addColorStop(0, 'rgba(251, 191, 36, 0.28)');
gGold.addColorStop(1, 'rgba(251, 191, 36, 0)');
ctx.fillStyle = gGold;
ctx.fillRect(0, 0, S, S);

const gCyan = ctx.createRadialGradient(220, 780, 20, 220, 780, 460);
gCyan.addColorStop(0, 'rgba(6, 182, 212, 0.30)');
gCyan.addColorStop(1, 'rgba(6, 182, 212, 0)');
ctx.fillStyle = gCyan;
ctx.fillRect(0, 0, S, S);

const gMag = ctx.createRadialGradient(790, 800, 10, 790, 800, 380);
gMag.addColorStop(0, 'rgba(139, 92, 246, 0.32)');
gMag.addColorStop(1, 'rgba(139, 92, 246, 0)');
ctx.fillStyle = gMag;
ctx.fillRect(0, 0, S, S);

// 2. Subtle woven micro-silk fabric texture across background
ctx.save();
ctx.globalAlpha = 0.055;
for (let i = 0; i < S; i += 16) {
  ctx.fillStyle = i % 32 === 0 ? '#FFFFFF' : '#818CF8';
  ctx.fillRect(i, 0, 2, S);
  ctx.fillRect(0, i, S, 2);
}
ctx.restore();

// 3. Faint South Indian diamond kolam / temple zari frame lines
function drawDiamond(r, color, lw) {
  ctx.save();
  ctx.beginPath();
  ctx.moveTo(CX, CY - r);
  ctx.lineTo(CX + r, CY);
  ctx.lineTo(CX, CY + r);
  ctx.lineTo(CX - r, CY);
  ctx.closePath();
  ctx.strokeStyle = color;
  ctx.lineWidth = lw;
  ctx.stroke();
  ctx.restore();
}
drawDiamond(430, 'rgba(251, 191, 36, 0.14)', 3);
drawDiamond(398, 'rgba(251, 191, 36, 0.08)', 1.5);

// Soft inner circular aura behind loom crest
const halo = ctx.createRadialGradient(CX, CY, 40, CX, CY, 340);
halo.addColorStop(0, 'rgba(245, 158, 11, 0.22)');
halo.addColorStop(0.5, 'rgba(124, 58, 237, 0.18)');
halo.addColorStop(1, 'rgba(15, 16, 53, 0)');
ctx.fillStyle = halo;
ctx.beginPath();
ctx.arc(CX, CY, 360, 0, Math.PI * 2);
ctx.fill();

// 4. Grand ornamental metallic zari ring frame
ctx.save();
const ringGrad = ctx.createLinearGradient(150, 150, 874, 874);
ringGrad.addColorStop(0, '#FDE68A');
ringGrad.addColorStop(0.28, '#F59E0B');
ringGrad.addColorStop(0.52, '#B45309');
ringGrad.addColorStop(0.75, '#FCD34D');
ringGrad.addColorStop(1, '#D97706');
ctx.beginPath();
ctx.arc(CX, CY, 386, 0, Math.PI * 2);
ctx.strokeStyle = ringGrad;
ctx.lineWidth = 10;
ctx.shadowColor = 'rgba(245, 158, 11, 0.45)';
ctx.shadowBlur = 32;
ctx.stroke();
ctx.restore();

// Delicate dashed zari stitch ring inside
ctx.save();
ctx.beginPath();
ctx.arc(CX, CY, 362, 0, Math.PI * 2);
ctx.setLineDash([12, 16]);
ctx.strokeStyle = 'rgba(253, 230, 138, 0.38)';
ctx.lineWidth = 3;
ctx.stroke();
ctx.restore();

// Dark recessed medallion base for dramatic depth
ctx.save();
const disc = ctx.createRadialGradient(CX, CY - 90, 40, CX, CY, 355);
disc.addColorStop(0, '#27296D');
disc.addColorStop(0.65, '#171640');
disc.addColorStop(1, '#0C0B26');
ctx.beginPath();
ctx.arc(CX, CY, 352, 0, Math.PI * 2);
ctx.fillStyle = disc;
ctx.fill();
ctx.restore();

// Utility: draw glossy rounded silk ribbon segment with fine horizontal thread sheen
function drawRibbon(x, y, w, h, palette, vertical = false, shadow = true) {
  ctx.save();
  const r = Math.min(w, h) / 2;
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, r);

  if (shadow) {
    ctx.shadowColor = 'rgba(0, 0, 0, 0.58)';
    ctx.shadowBlur = 22;
    ctx.shadowOffsetX = vertical ? 8 : 0;
    ctx.shadowOffsetY = vertical ? 4 : 10;
  }

  const grad = vertical
    ? ctx.createLinearGradient(x, y, x + w, y)
    : ctx.createLinearGradient(x, y, x, y + h);
  grad.addColorStop(0, palette[0]);
  grad.addColorStop(0.28, palette[1]);
  grad.addColorStop(0.55, palette[2]);
  grad.addColorStop(0.85, palette[3]);
  grad.addColorStop(1, palette[4]);
  ctx.fillStyle = grad;
  ctx.fill();

  // Reset shadow and add crisp silk satin micro-lines + specular rim
  ctx.shadowColor = 'transparent';
  ctx.save();
  ctx.clip();
  ctx.strokeStyle = 'rgba(255,255,255,0.18)';
  ctx.lineWidth = 2;
  if (vertical) {
    for (let px = x + 12; px < x + w - 8; px += 10) {
      ctx.beginPath(); ctx.moveTo(px, y); ctx.lineTo(px, y + h); ctx.stroke();
    }
    const shine = ctx.createLinearGradient(x, y, x, y + h);
    shine.addColorStop(0, 'rgba(255,255,255,0.34)');
    shine.addColorStop(0.18, 'rgba(255,255,255,0.06)');
    shine.addColorStop(0.82, 'rgba(0,0,0,0.06)');
    shine.addColorStop(1, 'rgba(0,0,0,0.30)');
    ctx.fillStyle = shine;
    ctx.fillRect(x, y, w, h);
  } else {
    for (let py = y + 12; py < y + h - 8; py += 10) {
      ctx.beginPath(); ctx.moveTo(x, py); ctx.lineTo(x + w, py); ctx.stroke();
    }
    const shine = ctx.createLinearGradient(x, y, x + w, y);
    shine.addColorStop(0, 'rgba(0,0,0,0.22)');
    shine.addColorStop(0.18, 'rgba(255,255,255,0.08)');
    shine.addColorStop(0.5, 'rgba(255,255,255,0.32)');
    shine.addColorStop(0.82, 'rgba(255,255,255,0.06)');
    shine.addColorStop(1, 'rgba(0,0,0,0.25)');
    ctx.fillStyle = shine;
    ctx.fillRect(x, y, w, h);
  }
  ctx.restore();

  // Thin bright rim border
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.24)';
  ctx.lineWidth = 2.5;
  ctx.stroke();
  ctx.restore();
}

// 5. Real interlaced 4x3 power-loom warp & weft weave (gold zari + sapphire + electric cyan)
const GOLD = ['#FEF3C7', '#FCD34D', '#F59E0B', '#D97706', '#92400E'];
const CYAN = ['#CFFAFE', '#67E8F9', '#06B6D4', '#0891B2', '#164E63'];
const ROYAL = ['#E0E7FF', '#A5B4FC', '#6366F1', '#4338CA', '#1E1B4B'];
const MAG = ['#F5D0FE', '#E879F9', '#A855F7', '#7E22CE', '#3B0764'];

const warpX = [318, 422, 526, 630];
const warpW = 68;
const warpY = 232;
const warpH = 560;

const weftY = [322, 474, 626];
const weftH = 76;
const weftX = 232;
const weftW = 560;

// Draw full base warp ribbons (royal indigo/violet alternate)
warpX.forEach((x, i) => {
  drawRibbon(x, warpY, warpW, warpH, i % 2 === 0 ? ROYAL : MAG, true, true);
});

// Draw full base weft ribbons (gold, cyan, gold)
const weftPals = [GOLD, CYAN, GOLD];
weftY.forEach((y, r) => {
  drawRibbon(weftX, y, weftW, weftH, weftPals[r], false, true);
});

// Re-draw seamless "OVER" segments (clipped tightly with full-length gradient so zero seams appear!)
warpX.forEach((x, c) => {
  weftY.forEach((y, r) => {
    const warpOnTop = (r + c) % 2 === 0;
    if (warpOnTop) {
      // Soft dark contact shadows along the top/bottom edges where warp crosses over weft
      ctx.save();
      ctx.beginPath();
      ctx.rect(x - 16, y, warpW + 32, weftH);
      ctx.clip();
      drawRibbon(x, warpY, warpW, warpH, c % 2 === 0 ? ROYAL : MAG, true, true);
      ctx.restore();
    } else {
      ctx.save();
      ctx.beginPath();
      ctx.rect(x, y - 16, warpW, weftH + 32);
      ctx.clip();
      drawRibbon(weftX, y, weftW, weftH, weftPals[r], false, true);
      ctx.restore();
    }
  });
});

// 6. Subtle diamond zari sparkles at 4 cardinal points on the crest ring
function drawSparkle(x, y, r, color) {
  ctx.save();
  ctx.fillStyle = color;
  ctx.shadowColor = color;
  ctx.shadowBlur = 18;
  ctx.beginPath();
  ctx.moveTo(x, y - r);
  ctx.quadraticCurveTo(x, y, x + r, y);
  ctx.quadraticCurveTo(x, y, x, y + r);
  ctx.quadraticCurveTo(x, y, x - r, y);
  ctx.quadraticCurveTo(x, y, x, y - r);
  ctx.fill();
  ctx.restore();
}

drawSparkle(CX, 126, 22, '#FEF08A');
drawSparkle(CX, 898, 22, '#FEF08A');
drawSparkle(126, CY, 22, '#67E8F9');
drawSparkle(898, CY, 22, '#67E8F9');

// Accent micro-sparkles on gold weave
drawSparkle(352, 360, 12, '#FFFFFF');
drawSparkle(664, 664, 14, '#FEF9C3');
drawSparkle(560, 512, 11, '#E0F2FE');

window.__ICON_READY__ = true;
</script>
</body>
</html>`;

const browser = await chromium.launch({
  executablePath: CHROME_PATH,
  headless: true,
});

try {
  const ctx = await browser.newContext({
    viewport: { width: 512, height: 512 },
    deviceScaleFactor: 1,
  });
  const page = await ctx.newPage();
  await page.setContent(html);
  await page.waitForFunction(() => window.__ICON_READY__ === true);
  await page.waitForTimeout(100);
  await page.screenshot({
    path: path.join(OUT_DIR, 'icon-512.png'),
    type: 'png',
  });
  console.log('GRAND_ICON_GENERATED:', path.join(OUT_DIR, 'icon-512.png'));
} finally {
  await browser.close();
}
