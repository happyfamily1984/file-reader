const { chromium, devices } = require('playwright');
(async () => {
  const b = await chromium.launch();
  for (const mode of ['new', 'old', 'web']) {
    const c = await b.newContext({ ...devices['Pixel 7'] });
    await c.addInitScript((mode) => {
      if (mode === 'web') return;
      window.opened = 0;
      const n = { load() {}, configure() {}, play() {}, pause() {}, stop() {}, seek() {}, state: () => '{"state":"idle","i":0,"round":1,"n":0}', voices: () => '[{"name":"a","lang":"ko-KR","voiceURI":"a","online":false}]', takeShared: () => '' };
      if (mode === 'new') n.openVoiceSettings = () => window.opened++;
      window.ReadForMeNative = n;
    }, mode);
    const p = await c.newPage(); p.on('pageerror', (e) => console.log('PAGEERROR', e.message));
    await p.goto('http://localhost:3111/'); await p.waitForTimeout(400);
    const vis = await p.isVisible('#more-voices');
    if (vis) await p.click('#more-voices');
    console.log(mode, '| button visible:', vis, '| opened:', await p.evaluate(() => window.opened), '| status:', (await p.textContent('#status')).slice(0, 40), '| overflow', await p.evaluate(() => document.documentElement.scrollWidth - innerWidth));
    if (mode === 'new') await p.screenshot({ path: process.argv[2] + '/mv.png' });
    await c.close();
  }
  await b.close();
})();
