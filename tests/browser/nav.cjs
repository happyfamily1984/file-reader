const { chromium, devices } = require('playwright');
(async () => {
  const b = await chromium.launch();
  const c = await b.newContext({ ...devices['Pixel 7'] });
  await c.addInitScript(() => {
    const fake = { speaking: false, pending: false, getVoices: () => [{ name: 'Yuna', lang: 'ko-KR', voiceURI: 'yuna' }], cancel() {}, speak() { this.speaking = true; }, addEventListener() {} };
    Object.defineProperty(window, 'speechSynthesis', { value: fake });
    try { if (!localStorage.getItem('fr.voice')) localStorage.setItem('fr.voice', JSON.stringify(speechSynthesis.getVoices()[0].voiceURI === 'sam' ? 'yuna' : speechSynthesis.getVoices()[0].voiceURI)); } catch (e) {}
  window.SpeechSynthesisUtterance = class { constructor(t) { this.text = t; } };
  });
  const p = await c.newPage();
  p.on('pageerror', (e) => console.log('PAGEERROR', e.message));
  const where = async () => p.evaluate(() => (document.body.classList.contains('reading') ? 'reader' : 'menu:' + document.querySelector('.tabs [aria-selected=true]').dataset.tab) + ' len=' + history.length + ' y=' + Math.round(scrollY));
  await p.goto('http://localhost:3111/'); await p.waitForTimeout(400);
  console.log('start      ', await where(), '| reader hidden:', await p.isHidden('#reader'), '| now card hidden:', await p.isHidden('#now'));
  await p.click('[data-tab=bible]'); await p.waitForFunction(() => document.querySelectorAll('#v2 option').length > 0);
  console.log('tab bible  ', await where());
  await p.click('[data-tab=bible]'); console.log('same tab   ', await where());
  await p.fill('#q', '시 119편'); await p.click('#search-form button'); await p.waitForTimeout(500);
  console.log('read       ', await where(), '| panels hidden:', await p.isHidden('#tab-bible'), '| title:', await p.textContent('#title'));
  await p.screenshot({ path: process.argv[2] + '/n-reader.png' });
  await p.click('#next'); await p.click('#next'); await p.waitForTimeout(300);
  await p.goBack(); await p.waitForTimeout(300);
  console.log('back 1     ', await where(), '| now card:', await p.isVisible('#now'), await p.textContent('#now-title'), '| still playing:', await p.getAttribute('#play', 'aria-label'));
  await p.screenshot({ path: process.argv[2] + '/n-menu.png' });
  await p.click('#now'); await p.waitForTimeout(300);
  console.log('now card   ', await where(), '| current sentence visible:', await p.evaluate(() => { const r = document.querySelector('.s.cur').getBoundingClientRect(); return r.top > 0 && r.bottom < innerHeight; }));
  await p.click('[data-tab=inbox]'); await p.waitForTimeout(300); console.log('tab in read', await where());
  await p.goBack(); await p.waitForTimeout(200); console.log('back       ', await where());
  await p.click('#back'); await p.waitForTimeout(200); console.log('back button', await where());
  await p.goBack(); await p.waitForTimeout(200); console.log('back       ', await where());
  await p.reload(); await p.waitForTimeout(400); console.log('reload     ', await where(), '| now card:', await p.isVisible('#now'));
  console.log('overflow', await p.evaluate(() => document.documentElement.scrollWidth - innerWidth));
  // 글자가 큰 기기: 설정 버튼이 세로로 깨지지 않는지
  const big = await b.newContext({ viewport: { width: 330, height: 700 }, deviceScaleFactor: 2 }); const q = await big.newPage();
  await q.goto('http://localhost:3111/'); await q.addStyleTag({ content: 'html{font-size:125%} body{font-size:20px}' }); await q.waitForTimeout(300);
  console.log('opts-btn height:', await q.evaluate(() => Math.round(document.getElementById('opts-btn').getBoundingClientRect().height)), 'overflow', await q.evaluate(() => document.documentElement.scrollWidth - innerWidth));
  await b.close();
})();
