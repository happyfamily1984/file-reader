# 브라우저 시험

기기 없이 화면 동작을 확인하는 Playwright 스크립트입니다. 음성은 가짜 `speechSynthesis` 로 대체합니다.
자동 시험 러너에 묶여 있지 않고, 하나씩 실행해 출력(읽은 문장, 화면 상태, `PAGEERROR`)을 눈으로 확인합니다.

```bash
npm install && npm run build
PORT=3111 node server.js &          # 시험 대상 서버
OUT=$(mktemp -d)                     # 화면 캡처를 둘 폴더

# 받은 글 시험(inbox.mjs)은 먼저 글 두 편을 넣어 둔다
curl -X POST "localhost:3111/api/inbox?id=testinbox1234567890&title=%EC%A3%BC%EA%B0%84%20%EB%B3%B4%EA%B3%A0%EC%84%9C" \
  -H "Content-Type: text/markdown" --data-binary $'# 주간 보고서\n\n**매출**이 늘었습니다.'
curl -X POST "localhost:3111/api/inbox?id=testinbox1234567890" -d '옛 글'

node tests/browser/ui.mjs $OUT        # 재생·반복·속도·성경 검색/범위·이어 읽기
node tests/browser/inbox.mjs $OUT     # 받은 글 목록·자동 읽기·삭제
node tests/browser/nav.cjs $OUT       # 메뉴 ↔ 읽기 화면, 뒤로 가기
node tests/browser/cloud.cjs $OUT     # 온라인 AI 목소리, 실패 시 기기 목소리 대체
node tests/browser/native.cjs         # 앱(APK) 재생 서비스와의 연결 (가짜 앱 환경)
node tests/browser/watch.cjs          # 앱이 스스로 읽기 시작한 받은 글을 화면이 가져오기
node tests/browser/mv.cjs $OUT        # "목소리 더 받기" 버튼
node tests/browser/pwa.mjs $OUT <아무 문서 파일>   # 서비스 워커, 오프라인, 공유받기
node tests/browser/run.mjs <샘플 파일 폴더>        # 폴더 안 파일을 하나씩 열어 뽑힌 글 출력
node tests/browser/ttsapi.mjs tests/browser/beep.mp3   # /api/tts 를 가짜 음성 서버로 시험 (서버 불필요)
```

`run.mjs` 에 쓸 샘플 파일(HWP, DOC, PPT, XLS, RTF, ODT, EPUB 등)은 저장소에 넣지 않았습니다.
Apache Tika·POI 저장소의 시험 문서나 직접 만든 문서를 폴더에 모아 넘기면 됩니다.

Playwright 가 전역에 설치된 환경을 가정합니다 (`require('playwright')`).
