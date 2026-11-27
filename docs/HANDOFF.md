# 이어서 작업할 때 알아야 할 것

이 문서는 새 작업 세션(사람이든 AI 든)이 이 저장소만 보고 이어서 작업할 수 있도록 적어 둔 것입니다.

## 지금 상태

- 웹앱: Vercel 에 배포됨. 주소는 `android/app/src/main/res/values/strings.xml` 의 `launch_url`.
  저장소에 올리면 자동으로 다시 배포된다. "받은 글"은 Vercel Blob 저장소가 연결되어 있어야 동작한다.
- 안드로이드 앱: 버전은 `android/app/build.gradle` 의 `versionName`. 빌드한 파일은 `public/readforme.apk` 로 함께 배포된다.
- 기능 설명은 `README.md`, 시험 방법은 `tests/browser/README.md`.

## 저장소에 없는 것 (잃어버리면 안 되는 것)

- **안드로이드 서명 키** (`readforme.keystore`, 별칭 `readforme`, 암호는 따로 보관).
  저장소가 공개라 넣지 않았다. 소유자가 따로 보관한다.
  이 키로 서명해야 이미 설치된 앱 위에 업데이트가 된다.
  키의 SHA-256 지문은 `public/.well-known/assetlinks.json` 에 있는 값과 같아야 한다 (같은 키인지 확인하는 데 쓴다).
  키를 잃어버렸다면 새 키로 서명할 수밖에 없고, 그때는 사용자가 기존 앱을 지우고 새로 설치해야 한다
  (앱 안의 설정과 받은 글 주소가 초기화된다).

## 안드로이드 빌드 환경 만들기

Java 17 이상과 Gradle 8.13 이상이 필요하다.

```bash
# 1) SDK 명령줄 도구 (https://developer.android.com/studio 의 commandlinetools) 를 받아 풀고
export ANDROID_HOME=<SDK 폴더>
yes | $ANDROID_HOME/cmdline-tools/latest/bin/sdkmanager --licenses
$ANDROID_HOME/cmdline-tools/latest/bin/sdkmanager "platforms;android-35" "platforms;android-36" "build-tools;36.0.0"

# 2) 빌드 (서명 키는 환경 변수로)
cd android
READFORME_KEYSTORE=<키 파일> READFORME_KEYSTORE_PASSWORD=<암호> gradle assembleRelease
cp app/build/outputs/apk/release/app-release.apk ../public/readforme.apk

# 3) 확인
gradle testReleaseUnitTest          # 재생 서비스 자동 시험 (기기 불필요)
$ANDROID_HOME/build-tools/36.0.0/apksigner verify --print-certs app/build/outputs/apk/release/app-release.apk
```

- Maven Central 에 접속할 수 없는 환경에서는 미러를 쓴다:
  `MAVEN_MIRROR=https://maven-central.storage-download.googleapis.com/maven2`,
  시험에는 `ROBOLECTRIC_REPO` 도 같은 값으로 주고, 프록시가 있으면 `HTTPS_PROXY_HOST`/`HTTPS_PROXY_PORT` 를 준다.
- 새 버전을 낼 때는 `versionCode` 를 반드시 올린다 (안 올리면 업데이트 설치가 안 된다).
- 화면(웹)만 고친 경우에는 APK 를 다시 만들 필요가 없다. 앱이 배포된 웹앱을 불러온다.
  `public/sw.js` 의 캐시 이름(`fr-shell-vN`)은 화면 파일을 고칠 때마다 올린다.

## 구조에서 헷갈리기 쉬운 점

- 안드로이드 WebView 에는 Web Speech 가 없다. 앱 안에서는 `window.ReadForMeNative` 로 재생 서비스(`ReadService`)에
  읽기를 맡기고, 웹은 `NativePlayer`(`public/js/tts.js`)로 상태만 반영한다. 브라우저에서는 `Player` 가 직접 읽는다.
- 온라인 AI 목소리(`api/tts.js`)는 Microsoft Edge 의 비공식 경로(`msedge-tts`)다. 갑자기 안 되면 라이브러리부터 최신으로 올려 본다.
  목소리 목록은 `api/tts.js` 의 `VOICES` 와 `public/js/tts.js` 의 `CLOUD_VOICES` 두 곳을 같이 고친다.
- 받은 글 자동 읽기는 앱에서는 `ReadService` 가 직접 수신함을 확인한다(화면이 닫혀 있어도). 브라우저에서는 화면이 열려 있을 때만 된다.
- Vercel Blob 은 경로의 `%` 를 `%25` 로 바꿔 저장한다 (`lib/store.js` 의 `blobName`). 한글 제목과 관련된 부분이라 건드릴 때 주의.

## 아직 실제로 확인되지 않은 것

개발 환경에 안드로이드 기기가 없고 일부 외부 서버 접속이 막혀 있어, 아래는 자동 시험과 가짜 서버로만 확인했다.
실제 기기에서 문제가 보고되면 여기부터 의심한다.

- 온라인 AI 목소리가 실제 Microsoft 서버에서 나오는지, `ko-KR-HyunsuMultilingualNeural` 이 실제로 있는 목소리인지
- 백그라운드 재생, 알림창 조작과 위치 막대, 다른 음악 앱과의 오디오 포커스 주고받기
- 받은 글 기다리기가 화면이 꺼진 채 오래 유지되는지 (절전 설정의 영향), 배터리 사용량
- "목소리 더 받기"가 기기의 음성 설정 화면을 여는지 (제조사마다 화면이 다르다)
- 다른 앱에서 공유받기, 스캔 PDF 글자 인식, 실제 뉴스 사이트 링크의 본문 추출
