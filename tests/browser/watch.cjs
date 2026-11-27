const { chromium, devices } = require('playwright');
(async () => {
  const b = await chromium.launch();
  const c = await b.newContext({ ...devices['Pixel 7'] });
  await c.addInitScript(() => {
    // 앱의 재생 서비스 흉내. sessionStorage 에 상태를 두어 "앱을 다시 열어도" 서비스는 살아 있는 것처럼 한다.
    const load = () => JSON.parse(sessionStorage.getItem('svc') || '{"state":"idle","i":0,"round":1,"texts":[],"title":"","watching":false,"played":[]}');
    const save = (s) => sessionStorage.setItem('svc', JSON.stringify(s));
    const calls = (window.calls = []);
    window.svc = { load, save };
    window.ReadForMeNative = {
      load(j) { const o = JSON.parse(j), s = load(); calls.push('load:' + o.title);
        if (s.state !== 'idle' && JSON.stringify(o.texts) === JSON.stringify(s.texts)) return;
        save({ ...s, texts: o.texts, title: o.title, i: o.index, state: 'idle', item: undefined, np: undefined }); },
      configure() {}, play() { calls.push('play'); save({ ...load(), state: 'playing' }); }, pause() {}, stop() {}, seek() {},
      state() { const s = load(); return JSON.stringify({ state: s.state, i: s.i, round: s.round, n: s.texts.length }); },
      current() { const s = load(); return JSON.stringify({ ...s, n: s.texts.length }); },
      voices: () => '[]', takeShared: () => '', openVoiceSettings() {},
      watchInbox(j) { calls.push('watch:' + j.replace(/"id":"[^"]+"/, '"id":"…"')); save({ ...load(), watching: JSON.parse(j).enabled }); },
    };
  });
  const p = await c.newPage(); p.on('pageerror', (e) => console.log('PAGEERROR', e.message));
  const calls = () => p.evaluate(() => { const x = window.calls.slice(); window.calls.length = 0; return x; });
  await p.goto('http://localhost:3111/'); await p.waitForTimeout(400);
  console.log('startup        ', await calls());
  await p.click('[data-tab=inbox]'); await p.waitForTimeout(200);
  console.log('label          ', (await p.textContent('#auto-read >> xpath=..')).trim());
  await p.check('#auto-read'); console.log('turn on        ', await calls());
  // 앱이 스스로 새 글을 읽기 시작함 (화면이 열려 있는 경우)
  await p.evaluate(() => { svc.save({ ...svc.load(), state: 'playing', i: 1, title: '주간 보고서', texts: ['주간 보고서', '매출이 늘었습니다.', '다음 주 계획입니다.'], np: [true, true, false], item: '2-b-new.json', played: ['2-b-new.json'] }); window.dispatchEvent(new Event('rfmdoc')); });
  await p.waitForTimeout(300);
  console.log('auto doc shown ', await p.textContent('#title'), '|', (await p.textContent('#body')).trim(), '|', await p.textContent('#pos'), await p.getAttribute('#play', 'aria-label'), '| reader view:', await p.evaluate(() => document.body.classList.contains('reading')), '| paragraphs:', await p.locator('#body p').count(), '| native calls:', await calls());
  await p.evaluate(() => window.dispatchEvent(new Event('rfmdoc'))); await p.waitForTimeout(100);
  console.log('same doc again ', await calls());
  // 앱을 닫았다 다시 열었는데 서비스는 다른 새 글을 읽는 중
  await p.evaluate(() => svc.save({ ...svc.load(), state: 'playing', i: 0, title: '두 번째 보고', texts: ['두 번째 보고 내용.'], np: [true], item: '3-c.json', played: ['2-b-new.json', '3-c.json'] }));
  await p.reload(); await p.waitForTimeout(500);
  console.log('reopen         ', await p.textContent('#now-title'), '|', await p.getAttribute('#play', 'aria-label'), '| auto-read kept:', await p.isChecked('#auto-read'), await calls());
  // 알림창에서 "그만 기다리기"
  await p.evaluate(() => { svc.save({ ...svc.load(), watching: false, state: 'idle' }); window.dispatchEvent(new Event('rfmdoc')); }); await p.waitForTimeout(200);
  console.log('stopped waiting', '| checkbox:', await p.isChecked('#auto-read'));
  await b.close();
})();
