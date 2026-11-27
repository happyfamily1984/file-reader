import { createRequire } from 'node:module';
const { chromium } = createRequire(import.meta.url)('playwright');
const browser = await chromium.launch();
const ctx = await browser.newContext({ viewport: { width: 390, height: 800 }, deviceScaleFactor: 2 });
const page = await ctx.newPage();
page.on('pageerror', (e) => console.log('PAGEERROR', e.message));
page.on('console', (m) => { if (m.type() === 'error' || m.type() === 'warning') console.log('CONSOLE', m.text().slice(0, 300)); });
const [out, sample] = process.argv.slice(2);
await page.goto('http://localhost:3111/');
await page.evaluate(() => navigator.serviceWorker.ready);
await page.waitForFunction(() => navigator.serviceWorker.controller);
console.log('sw active; caches:', await page.evaluate(async () => (await caches.keys()).join(',')));
const man = await page.evaluate(async () => (await fetch(document.querySelector('link[rel=manifest]').href)).json());
console.log('manifest:', man.name, man.icons.map((i) => i.sizes + '/' + i.purpose).join(' '), man.share_target.method);
// 파일 공유(다른 앱 → 이 앱) 흉내
await page.setContent; 
await page.evaluate(() => {
  const f = document.createElement('form');
  f.method = 'post'; f.enctype = 'multipart/form-data'; f.action = 'share';
  f.innerHTML = '<input type=file name=file id=shf><input name=title value=t>';
  document.body.append(f);
});
await page.setInputFiles('#shf', sample);
await Promise.all([page.waitForURL((u) => !u.pathname.endsWith('/share')), page.evaluate(() => document.querySelector('form[action=share]').submit())]);
await page.waitForFunction(() => document.querySelectorAll('#body .s').length > 0, null, { timeout: 30000 });
console.log('shared file →', page.url(), '|', await page.textContent('#title'), '|', (await page.textContent('#body')).slice(0, 50));
// 글·링크 공유
await page.evaluate(() => {
  const f = document.createElement('form');
  f.method = 'post'; f.enctype = 'multipart/form-data'; f.action = 'share'; f.id = 'f2';
  f.innerHTML = '<input name=text value="공유한 글입니다. 두 번째 문장.">';
  document.body.append(f);
});
await Promise.all([page.waitForURL((u) => !u.pathname.endsWith('/share')), page.evaluate(() => document.getElementById('f2').submit())]);
await page.waitForTimeout(500);
console.log('shared text →', page.url(), '|', (await page.textContent('#body')).trim());
// 성경을 한 번 연 뒤 오프라인에서 다시 열기
await page.click('[data-tab=bible]'); await page.waitForFunction(() => document.querySelectorAll('#v2 option').length > 0);
await ctx.setOffline(true);
await page.reload(); await page.waitForTimeout(800);
await page.fill('#q', '시 23편'); await page.click('#search-form button'); await page.waitForTimeout(500);
console.log('offline:', await page.textContent('h1'), '|', await page.textContent('#title'), '|', await page.locator('#body .s').count(), '| status:', await page.textContent('#status'));
await ctx.setOffline(false);
await page.goto('http://localhost:3111/?tab=inbox'); await page.waitForTimeout(400);
console.log('shortcut tab inbox visible:', await page.isVisible('#tab-inbox'), page.url());
// 설치 안내 (아이폰)
const ip = await browser.newContext({ viewport: { width: 390, height: 800 }, deviceScaleFactor: 2, userAgent: 'Mozilla/5.0 (iPhone; CPU iPhone OS 17_0 like Mac OS X) AppleWebKit/605.1.15 Version/17.0 Mobile/15E148 Safari/604.1' });
const p2 = await ip.newPage(); await p2.goto('http://localhost:3111/'); await p2.waitForTimeout(300);
console.log('ios hint:', await p2.textContent('#install-msg'), await p2.isVisible('#install'), await p2.isVisible('#install-btn'));
await p2.screenshot({ path: out + '/7-install.png' });
await browser.close();
