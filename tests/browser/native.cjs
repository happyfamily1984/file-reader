const { chromium, devices } = require('playwright');
(async () => {
  const b = await chromium.launch();
  const c = await b.newContext({ ...devices['Pixel 7'] });
  await c.addInitScript(() => {
    // 앱의 재생 서비스를 흉내 낸다: 상태를 갖고 있다가 화면에 알려 준다.
    const st = { state: 'idle', i: 0, round: 1, texts: [] };
    const calls = (window.calls = []);
    const push = (ev) => setTimeout(() => window.__rfmState && window.__rfmState({ state: st.state, i: st.i, round: st.round, n: st.texts.length, ev }), 5);
    window.fake = { st, push };
    window.ReadForMeNative = {
      load(j) { const o = JSON.parse(j); calls.push('load:' + o.title + ':' + o.index + ':' + o.texts.length);
        if (st.state !== 'idle' && JSON.stringify(o.texts) === JSON.stringify(st.texts)) return; st.texts = o.texts; st.i = o.index; st.state = 'idle'; },
      configure(j) { calls.push('cfg:' + j); },
      play() { calls.push('play'); st.state = 'playing'; push(); },
      pause() { calls.push('pause'); st.state = 'paused'; push(); },
      stop() { calls.push('stop'); st.state = 'idle'; st.i = 0; push(); },
      seek(i) { calls.push('seek:' + i); st.i = i; push(); },
      state() { return JSON.stringify({ state: st.state, i: st.i, round: st.round, n: st.texts.length }); },
      voices() { return JSON.stringify([{ name: 'en-us-x-sfg-local', lang: 'en-US', voiceURI: 'en-us-x-sfg-local' }, { name: 'ko-kr-x-ism-local', lang: 'ko-KR', voiceURI: 'ko-kr-x-ism-local' }, { name: 'ko-kr-x-kob-local', lang: 'ko-KR', voiceURI: 'ko-kr-x-kob-local' }]); },
      takeShared() { const s = window.pendingShare || ''; window.pendingShare = ''; return s; },
    };
  });
  const p = await c.newPage();
  p.on('pageerror', (e) => console.log('PAGEERROR', e.message));
  await p.goto('http://localhost:3111/'); await p.waitForTimeout(400);
  const calls = () => p.evaluate(() => { const x = window.calls.slice(); window.calls.length = 0; return x; });
  console.log('install banner hidden:', await p.isHidden('#install'), '| voices:', await p.locator('#voice option').allTextContents(), await p.inputValue('#voice'));
  await p.fill('#text', '첫 문장입니다. 둘째 문장입니다. 셋째 문장입니다.'); await p.click('#text-form button'); await p.waitForTimeout(200);
  console.log('load+play:', await calls(), await p.getAttribute('#play', 'aria-label'), await p.textContent('#pos'));
  // 서비스가 다음 문장으로 넘어감 (화면이 꺼진 동안에도)
  await p.evaluate(() => { fake.st.i = 2; fake.push(); }); await p.waitForTimeout(100);
  console.log('progress from service:', await p.textContent('#pos'), '| highlighted:', await p.textContent('.s.cur'));
  // 알림창에서 일시정지 / 다른 앱이 재생을 시작해 멈춤
  await p.evaluate(() => { fake.st.state = 'paused'; fake.push(); }); await p.waitForTimeout(100);
  console.log('paused by service:', await p.getAttribute('#play', 'aria-label'), await p.textContent('#pos'));
  await p.click('#play'); await p.click('#prev'); await p.waitForTimeout(100);
  await p.fill('#rate', '1.5'); await p.dispatchEvent('#rate', 'input'); await p.selectOption('#repeat', '3'); await p.check('#loop-one'); await p.waitForTimeout(500);
  console.log('controls:', await calls());
  // 앱을 다시 열었을 때: 같은 글이면 읽던 상태 유지
  await p.reload(); await p.waitForTimeout(500);
  console.log('after reopen:', await calls(), await p.getAttribute('#play', 'aria-label'), await p.textContent('#pos'));
  // 끝남
  await p.evaluate(() => { fake.st.state = 'idle'; fake.st.i = 0; fake.push('end'); }); await p.waitForTimeout(100);
  console.log('ended:', await p.getAttribute('#play', 'aria-label'), await p.textContent('#pos'));
  // 다른 앱에서 공유받은 글·파일
  await p.evaluate(() => { window.pendingShare = JSON.stringify({ text: '공유받은 글입니다.', title: '공유' }); window.dispatchEvent(new Event('rfmshare')); }); await p.waitForTimeout(300);
  console.log('shared text:', (await p.textContent('#body')).trim());
  await p.evaluate(() => { window.pendingShare = JSON.stringify({ name: '메모.txt', type: 'text/plain', data: btoa(unescape(encodeURIComponent('파일로 공유한 글.'))) }); window.dispatchEvent(new Event('rfmshare')); }); await p.waitForTimeout(400);
  console.log('shared file:', await p.textContent('#title'), '|', (await p.textContent('#body')).trim());
  await b.close();
})();
