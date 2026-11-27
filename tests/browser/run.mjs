import { createRequire } from 'node:module';
const { chromium } = createRequire(import.meta.url)('playwright');
import { readdirSync, statSync } from 'node:fs';
import { join } from 'node:path';
const dir = process.argv[2];
const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 400, height: 800 } });
page.on('pageerror', (e) => console.log('PAGEERROR', e.message));
page.on('console', (m) => { if (m.type() === 'error') console.log('CONSOLE', m.text().slice(0, 300)); });
await page.addInitScript(() => {
  // 가짜 음성합성: 말한 내용을 기록하고 곧바로 끝난 것으로 처리
  window.spoken = [];
  const fake = { speaking: false, pending: false, getVoices: () => [{ name: 'Yuna', lang: 'ko-KR', voiceURI: 'yuna' }, { name: 'Sam', lang: 'en-US', voiceURI: 'sam' }],
    cancel() { this.t && clearTimeout(this.t); this.speaking = false; },
    speak(u) { this.speaking = true; window.spoken.push(u.text + '@' + u.rate); this.t = setTimeout(() => { this.speaking = false; u.onend?.(); }, 15); },
    addEventListener() {} };
  Object.defineProperty(window, 'speechSynthesis', { value: fake });
  try { if (!localStorage.getItem('fr.voice')) localStorage.setItem('fr.voice', JSON.stringify(speechSynthesis.getVoices()[0].voiceURI === 'sam' ? 'yuna' : speechSynthesis.getVoices()[0].voiceURI)); } catch (e) {}
  window.SpeechSynthesisUtterance = class { constructor(t) { this.text = t; } };
});
await page.goto('http://localhost:3111/');
// 한국어 이미지 만들기
const p2 = await browser.newPage({ viewport: { width: 700, height: 200 }, deviceScaleFactor: 2 });
await p2.setContent('<body style="font:32px sans-serif;padding:20px;background:#fff">태초에 하나님이 천지를 창조하시니라<br>Hello world 2026</body>');
await p2.screenshot({ path: join(dir, 'ko.jpg'), type: 'jpeg' });
await p2.close();
const files = readdirSync(dir).flatMap((f) => statSync(join(dir, f)).isDirectory() ? (f.startsWith('ko_') ? readdirSync(join(dir, f)).map((g) => join(f, g)) : []) : [f]);
for (const f of files) {
  if (statSync(join(dir, f)).size < 100 && !f.startsWith('ko')) continue;
  await page.evaluate(() => { document.getElementById('body').textContent = ''; document.getElementById('status').textContent = ''; });
  await page.setInputFiles('#file', join(dir, f));
  await page.waitForFunction(() => document.getElementById('body').textContent.trim() || document.getElementById('status').classList.contains('err'), null, { timeout: 90000 }).catch(() => {});
  const r = await page.evaluate(() => ({ n: document.querySelectorAll('#body .s').length, body: document.getElementById('body').textContent.trim().replace(/\s+/g, ' ').slice(0, 130), st: document.getElementById('status').textContent }));
  console.log(`${f.padEnd(28)} [${r.n}] ${r.body || 'ERR: ' + r.st}`);
  await page.click('#stop');
}
await browser.close();
