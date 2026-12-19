// 사용법: node art/tools/generate.js  → art/ 아래에 PNG 생성
const { chromium } = require('playwright');
const fs = require('fs'), path = require('path'), http = require('http');
const ROOT = path.join(__dirname, '..', '..');
const server = http.createServer((req, res) => {
  if (req.url === '/') { res.setHeader('Content-Type', 'text/html'); return res.end('<html><body><script type="module" src="/art/tools/render.js"></script></body></html>'); }
  const f = path.join(ROOT, decodeURIComponent(req.url.split('?')[0]));
  if (!f.startsWith(ROOT) || !fs.existsSync(f)) { res.statusCode = 404; return res.end(); }
  res.setHeader('Content-Type', f.endsWith('.js') ? 'text/javascript' : 'application/octet-stream');
  fs.createReadStream(f).pipe(res);
});
server.listen(0, async () => {
  const browser = await chromium.launch();
  const page = await browser.newPage();
  page.on('pageerror', e => { console.error(e); process.exitCode = 1; });
  await page.goto(`http://localhost:${server.address().port}/`);
  await page.waitForFunction(() => window.generate);
  await page.evaluate(() => document.fonts.ready);
  const out = await page.evaluate(() => window.generate());
  for (const [name, url] of Object.entries(out)) {
    const f = path.join(ROOT, 'art', name);
    fs.mkdirSync(path.dirname(f), { recursive: true });
    fs.writeFileSync(f, Buffer.from(url.split(',')[1], 'base64'));
  }
  console.log('생성:', Object.keys(out).length, '개');
  await browser.close(); server.close();
});
