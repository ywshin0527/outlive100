// 사용법: node art/tools/generate.js  → art/ 아래에 PNG 생성
const { chromium } = require('playwright');
const fs = require('fs'), path = require('path');
(async () => {
  const browser = await chromium.launch();
  const page = await browser.newPage();
  page.on('pageerror', e => { console.error(e); process.exitCode = 1; });
  await page.setContent('<html><body></body></html>');
  await page.addScriptTag({ path: path.join(__dirname, 'sprites.js') });
  await page.evaluate(() => document.fonts.ready);
  const out = await page.evaluate(() => window.generate());
  const root = path.join(__dirname, '..');
  for (const [name, url] of Object.entries(out)) {
    const f = path.join(root, name);
    fs.mkdirSync(path.dirname(f), { recursive: true });
    fs.writeFileSync(f, Buffer.from(url.split(',')[1], 'base64'));
  }
  console.log('생성:', Object.keys(out).length, '개');
  await browser.close();
})();
