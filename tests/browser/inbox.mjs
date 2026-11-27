import { createRequire } from 'node:module';
const { chromium } = createRequire(import.meta.url)('playwright');
const browser = await chromium.launch();
const ctx = await browser.newContext({ viewport: { width: 390, height: 800 }, deviceScaleFactor: 2 });
const page = await ctx.newPage();
page.on('pageerror', (e) => console.log('PAGEERROR', e.message));
page.on('console', (m) => { if (m.type() === 'error') console.log('CONSOLE', m.text().slice(0, 300)); });
await ctx.addInitScript(() => {
  window.spoken = [];
  const fake = { speaking: false, pending: false, getVoices: () => [{ name: 'Yuna', lang: 'ko-KR', voiceURI: 'yuna' }],
    cancel() { clearTimeout(this.t); this.speaking = false; },
    speak(u) { this.speaking = true; window.spoken.push(u.text); this.t = setTimeout(() => { this.speaking = false; u.onend?.(); }, 15); }, addEventListener() {} };
  Object.defineProperty(window, 'speechSynthesis', { value: fake });
  try { if (!localStorage.getItem('fr.voice')) localStorage.setItem('fr.voice', JSON.stringify(speechSynthesis.getVoices()[0].voiceURI === 'sam' ? 'yuna' : speechSynthesis.getVoices()[0].voiceURI)); } catch (e) {}
  window.SpeechSynthesisUtterance = class { constructor(t) { this.text = t; } };
  if (!localStorage.getItem('fr.inbox')) localStorage.setItem('fr.inbox', '"testinbox1234567890"');
});
const out = process.argv[2];
const menu = async () => { if (await page.evaluate(() => document.body.classList.contains('reading'))) { await page.goBack(); await page.waitForTimeout(150); } };
await page.goto('http://localhost:3111/'); await page.waitForTimeout(500);
console.log('badge:', await page.textContent('#badge'), await page.isHidden('#badge'));
await page.click('[data-tab=inbox]'); await page.waitForTimeout(400);
console.log('addr:', await page.textContent('#addr'), '|', await page.textContent('#inbox-count'));
console.log('titles:', await page.locator('#inbox-list b').allTextContents());
await page.click('#inbox-list .open >> text=주간 보고서'); await page.waitForTimeout(500);
console.log('spoken:', await page.evaluate(() => window.spoken));
// 새 글 도착 → 바로 읽기
await menu(); await page.check('#auto-read');
await page.evaluate(() => (window.spoken = []));
await fetch('http://localhost:3111/api/inbox?id=testinbox1234567890&title=' + encodeURIComponent('방금 온 글'), { method: 'POST', headers: { 'content-type': 'text/markdown' }, body: '## 새 보고\n\n방금 도착한 **보고서**입니다.' });
await page.click('#refresh').catch(() => {});
await page.evaluate(() => document.dispatchEvent(new Event('visibilitychange'))); await page.waitForTimeout(700);
console.log('auto read:', await page.textContent('#title'), await page.evaluate(() => window.spoken));
await page.screenshot({ path: out + '/6-inbox.png' });
await menu(); const n = await page.locator('#inbox-list li').count();
await page.click('#inbox-list .del >> nth=0'); await page.waitForTimeout(400);
console.log('delete:', n, '→', await page.locator('#inbox-list li').count(), 'overflow', await page.evaluate(() => document.documentElement.scrollWidth - innerWidth));
await browser.close();
