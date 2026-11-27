const { chromium, devices } = require('playwright');
const fs = require('fs');
(async () => {
  const mp3 = fs.readFileSync(__dirname + '/beep.mp3');
  const b = await chromium.launch({ args: ['--autoplay-policy=user-gesture-required'] });
  const c = await b.newContext({ ...devices['Pixel 7'] });
  let mode = 'ok'; const reqs = [];
  await c.route('**/api/tts*', (route) => {
    const u = new URL(route.request().url());
    reqs.push(u.searchParams.get('voice').split('-')[2] + ':' + u.searchParams.get('text'));
    if (mode === 'down') return route.fulfill({ status: 502, contentType: 'application/json', body: '{"error":"x"}' });
    route.fulfill({ status: 200, contentType: 'audio/mpeg', body: mp3, headers: { 'cache-control': 'public, max-age=3600' } });
  });
  await c.addInitScript(() => {
    window.spoken = [];
    const fake = { speaking: false, pending: false, getVoices: () => [{ name: 'Yuna', lang: 'ko-KR', voiceURI: 'yuna' }],
      cancel() { clearTimeout(this.t); this.speaking = false; },
      speak(u) { this.speaking = true; window.spoken.push(u.text + '@' + (u.voice ? u.voice.name : 'default:' + u.lang)); this.t = setTimeout(() => { this.speaking = false; u.onend && u.onend(); }, 20); }, addEventListener() {} };
    Object.defineProperty(window, 'speechSynthesis', { value: fake });
    window.SpeechSynthesisUtterance = class { constructor(t) { this.text = t; } };
  });
  const p = await c.newPage(); p.on('pageerror', (e) => console.log('PAGEERROR', e.message));
  await p.goto('http://localhost:3111/'); await p.waitForTimeout(400);
  console.log('voices:', (await p.locator('#voice option').allTextContents()).slice(0, 5), '| default:', await p.inputValue('#voice'));
  await p.fill('#rate', '1.5'); await p.dispatchEvent('#rate', 'input');
  await p.fill('#text', '첫 문장입니다. 둘째 문장입니다. 셋째 문장입니다.'); await p.click('#text-form button');
  await p.waitForFunction(() => document.getElementById('play').getAttribute('aria-label') === '재생', null, { timeout: 15000 });
  const uniq = [...new Set(reqs)];
  console.log('cloud read to end:', uniq, '| device used:', await p.evaluate(() => window.spoken.length), '| rate:', await p.evaluate(() => 0), await p.textContent('#pos'));
  // 연결이 안 될 때: 폰 목소리로 대신 읽고 안내
  mode = 'down'; reqs.length = 0;
  await p.goBack(); await p.waitForTimeout(200);
  await p.fill('#text', '연결이 끊긴 뒤 첫 문장. 둘째 문장.'); await p.click('#text-form button');
  await p.waitForFunction(() => document.getElementById('play').getAttribute('aria-label') === '재생', null, { timeout: 15000 });
  console.log('fallback:', await p.evaluate(() => window.spoken), '| cloud tries:', reqs.length, '| status:', await p.textContent('#status'));
  // 폰 목소리를 직접 고르면 서버를 쓰지 않는다
  mode = 'ok'; reqs.length = 0; await p.evaluate(() => (window.spoken = []));
  await p.selectOption('#voice', 'yuna');
  await p.goBack(); await p.waitForTimeout(200);
  await p.fill('#text', '폰 목소리로 읽기.'); await p.click('#text-form button'); await p.waitForTimeout(500);
  console.log('device voice:', await p.evaluate(() => window.spoken), '| cloud reqs:', reqs.length);
  await p.click('#opts-btn').catch(() => {}); await p.click('#opts-btn').catch(() => {});
  await p.screenshot({ path: process.argv[2] + '/cloud.png' });
  await b.close();
})();
