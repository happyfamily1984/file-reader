// 가짜 Edge 음성 서버를 띄우고 /api/tts 가 요청을 만들고 응답을 조립하는지 확인한다.
import { createRequire } from 'node:module';
import { createServer } from 'node:http';
import { readFileSync } from 'node:fs';
const require = createRequire(new URL('../../package.json', import.meta.url));
const { WebSocketServer } = require('ws');
const edge = require('msedge-tts');
const mp3 = readFileSync(process.argv[2]);
const seen = [];
let failNext = 0;
const wss = new WebSocketServer({ port: 3190 });
wss.on('connection', (ws, req) => {
  seen.push('connect ' + req.url.replace(/Sec-MS-GEC=[0-9A-F]+/, 'Sec-MS-GEC=…').replace(/ConnectionId=\w+/, 'ConnectionId=…').slice(0, 120));
  ws.on('message', (m) => {
    const msg = m.toString();
    if (!msg.includes('Path:ssml')) return;
    const id = /X-RequestId:(.*?)\r\n/.exec(msg)[1];
    seen.push('ssml voice=' + /voice name="([^"]+)"/.exec(msg)[1] + ' body=' + /<prosody[^>]*>\s*([\s\S]*?)\s*<\/prosody>/.exec(msg)[1]);
    if (failNext-- > 0) return ws.close();
    ws.send(`X-RequestId:${id}\r\nPath:turn.start\r\n\r\n{}`);
    for (const part of [mp3.subarray(0, 1000), mp3.subarray(1000)]) {
      const head = Buffer.from(`X-RequestId:${id}\r\nContent-Type:audio/mpeg\r\nPath:audio\r\n`);
      const len = Buffer.alloc(2); len.writeUInt16BE(head.length);
      ws.send(Buffer.concat([len, head, part]), { binary: true });
    }
    ws.send(`X-RequestId:${id}\r\nPath:turn.end\r\n\r\n{}`);
  });
});
edge.MsEdgeTTS.WSS_URL = 'ws://localhost:3190/tts';
const { default: handler } = await import(new URL('../../api/tts.js', import.meta.url));
const srv = createServer(handler).listen(3191);
const get = async (qs) => { const r = await fetch('http://localhost:3191/api/tts?' + qs); const b = Buffer.from(await r.arrayBuffer()); return `${r.status} ${r.headers.get('content-type')} ${b.length}B same=${b.equals(mp3)} cache=${(r.headers.get('cache-control') || '').slice(0, 24)} ${r.status !== 200 ? b.toString() : ''}`; };
console.log('ok      ', await get('voice=ko-KR-SunHiNeural&text=' + encodeURIComponent('안녕하세요 <b> & "따옴표"')));
failNext = 1; console.log('retry   ', await get('voice=ko-KR-InJoonNeural&text=' + encodeURIComponent('한 번 끊겨도 다시 시도')));
failNext = 2; console.log('down    ', await get('voice=ko-KR-InJoonNeural&text=' + encodeURIComponent('계속 실패')));
console.log('badvoice', await get('voice=evil&text=x'));
console.log('empty   ', await get('voice=ko-KR-SunHiNeural&text='));
console.log('toolong ', await get('voice=ko-KR-SunHiNeural&text=' + '가'.repeat(601)));
console.log(seen.join('\n'));
srv.close(); wss.close(); process.exit(0);
