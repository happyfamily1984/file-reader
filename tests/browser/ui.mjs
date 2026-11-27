import { createRequire } from 'node:module';
const { chromium } = createRequire(import.meta.url)('playwright');
const browser = await chromium.launch();
const ctx = await browser.newContext({ viewport: { width: 390, height: 800 }, deviceScaleFactor: 2 });
const page = await ctx.newPage();
page.on('pageerror', (e) => console.log('PAGEERROR', e.message));
page.on('console', (m) => { if (m.type() === 'error') console.log('CONSOLE', m.text().slice(0, 300)); });
await ctx.addInitScript(() => {
  window.spoken = [];
  const fake = { speaking: false, pending: false, getVoices: () => [{ name: 'Sam', lang: 'en-US', voiceURI: 'sam' }, { name: 'Yuna', lang: 'ko-KR', voiceURI: 'yuna' }],
    cancel() { clearTimeout(this.t); this.speaking = false; },
    speak(u) { this.speaking = true; window.spoken.push(u.text + '@' + u.rate + '@' + u.lang); this.t = setTimeout(() => { this.speaking = false; u.onend?.(); }, window.slow ? 100000 : 15); },
    addEventListener() {} };
  Object.defineProperty(window, 'speechSynthesis', { value: fake });
  try { if (!localStorage.getItem('fr.voice')) localStorage.setItem('fr.voice', JSON.stringify(speechSynthesis.getVoices()[0].voiceURI === 'sam' ? 'yuna' : speechSynthesis.getVoices()[0].voiceURI)); } catch (e) {}
  window.SpeechSynthesisUtterance = class { constructor(t) { this.text = t; } };
});
const out = process.argv[2];
const menu = async () => { if (await page.evaluate(() => document.body.classList.contains('reading'))) { await page.goBack(); await page.waitForTimeout(150); } };
const spoken = () => page.evaluate(() => { const s = window.spoken; window.spoken = []; return s; });
const pos = () => page.textContent('#pos');
await page.goto('http://localhost:3111/');
await page.screenshot({ path: out + '/1-home.png' });
console.log('voice:', await page.inputValue('#voice'));

// 글 읽기 + 반복 2번
await page.selectOption('#repeat', '2');
await page.fill('#text', '첫 문장입니다. 둘째 문장입니다!\n셋째 줄 3.14 숫자 포함.');
await page.click('#text-form button');
await page.waitForTimeout(600);
console.log('repeat x2:', await spoken(), await pos());
// 한 문장 반복
await page.check('#loop-one');
await page.evaluate(() => (window.slow = false));
await page.click('#body .s >> nth=1');
await page.waitForTimeout(200);
const loop = await spoken();
console.log('loop one:', loop.length, [...new Set(loop)], await pos());
await page.uncheck('#loop-one');
await page.click('#stop');
// 속도 변경, 일시정지/재개, 이전/다음
await page.evaluate(() => (window.slow = true));
await page.fill('#rate', '1.5'); await page.dispatchEvent('#rate', 'input');
await page.click('#play'); await page.waitForTimeout(150);
await page.click('#next'); await page.waitForTimeout(250);
await page.click('#play'); await page.waitForTimeout(100); // pause
const paused = await pos();
await page.click('#play'); await page.waitForTimeout(150);
console.log('rate/next/pause/resume:', await spoken(), paused, await page.getAttribute('#play', 'aria-label'));
await page.screenshot({ path: out + '/2-reading.png' });
await page.click('#stop');
await page.evaluate(() => (window.slow = false));

// 성경
await page.click('[data-tab=bible]');
await page.waitForFunction(() => document.querySelectorAll('#v2 option').length > 0);
console.log('range default:', await page.inputValue('#book'), await page.inputValue('#c2'), await page.inputValue('#v2'));
await page.selectOption('#repeat', '1');
await page.evaluate(() => (window.slow = true));
for (const q of ['요 3:16', '시 23편', '창세기 1장 1-3절', '유 3', '고전 13:4~7']) {
  await menu(); await page.fill('#q', q); await page.click('#search-form button'); await page.waitForTimeout(250);
  console.log(q, '→', await page.textContent('#title'), '|', await page.locator('#body .s').count(), '|', (await page.textContent('#body')).slice(0, 60));
  await page.click('#stop');
}
await menu(); await page.fill('#q', '여호와 목자'); await page.click('#search-form button'); await page.waitForTimeout(300);
console.log('search:', await page.textContent('#count'), '|', (await page.textContent('#hits li >> nth=0')).slice(0, 70));
await page.check('#hits input >> nth=0'); await page.check('#hits input >> nth=2');
await page.check('#say-num');
await page.screenshot({ path: out + '/3-bible-search.png' });
await page.evaluate(() => (window.slow = false));
await page.click('#read-sel'); await page.waitForTimeout(500);
console.log('selected read:', await page.textContent('#title'), await spoken());
await menu(); await page.fill('#q', '사랑'); await page.selectOption('#scope', 'nt'); await page.click('#search-form button'); await page.waitForTimeout(300);
console.log('사랑 NT:', await page.textContent('#count'), await page.locator('#hits li').count());
await page.click('#more'); console.log('after more:', await page.locator('#hits li').count());
await page.click('#sel-all'); console.log(await page.textContent('#read-sel'));
// 범위 읽기: 룻기 1:20 ~ 2:2
await page.evaluate(() => (window.slow = true));
await menu(); await page.selectOption('#book', { value: '7' }); await page.selectOption('#c2', { value: '1' }); await page.selectOption('#v1', { value: '19' }); await page.selectOption('#v2', { value: '1' });
await page.click('#range-form button'); await page.waitForTimeout(250);
console.log('range:', await page.textContent('#title'), await page.locator('#body .s').count(), (await page.textContent('#body')).slice(0, 80));
await page.waitForTimeout(1200); console.log('scrollY', await page.evaluate(() => [scrollY, document.documentElement.scrollHeight, document.querySelector('.s.cur')?.getBoundingClientRect().top])); await page.screenshot({ path: out + '/4-bible-read.png' });
// 새로고침 후 이어 읽기 복원
await page.click('#next'); await page.click('#next'); await page.waitForTimeout(100);
await page.reload(); await page.waitForTimeout(500);
console.log('restored:', await page.textContent('#title'), await pos(), await page.inputValue('#rate'));
// 공유로 받은 글
await page.goto('http://localhost:3111/?text=' + encodeURIComponent('공유로 받은 글입니다. 잘 되나요?')); await page.waitForTimeout(300);
console.log('shared:', await page.textContent('#body'));
// 넓은 화면
const wide = await browser.newPage({ viewport: { width: 1200, height: 800 } });
await wide.goto('http://localhost:3111/'); await wide.waitForTimeout(300);
await wide.screenshot({ path: out + '/5-wide.png' });
console.log('overflow-x:', await page.evaluate(() => document.documentElement.scrollWidth - innerWidth));
await browser.close();
