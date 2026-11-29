# BabMukDang-Client

밥먹댕 웹 앱(PWA)이다. 카카오 로그인, 온보딩, 홈 피드, 공고와 개별 초대, 대기실 투표, 내 밥약, 프로필·챌린지·쿠폰 화면이 있다.

| 저장소 | 역할 |
|---|---|
| TimeToEat | Spring REST API, 카카오 로그인(쿠키), 밥약 저장 |
| BabMukDang-Socket | 대기실 Socket.IO, 사진 업로드 presign, 식당 검색 |
| **BabMukDang-Client** (이 저장소) | React 19, Vite 6, TypeScript, Tailwind 4, TanStack Query, Zustand, Socket.IO client |

## 로컬 실행

필요한 것: Node 22, npm. API와 대기실을 쓰려면 TimeToEat(`:8080`)과 BabMukDang-Socket(`:3000`)을 먼저 띄운다.

```bash
npm ci
cp .env.example .env.local   # 값 채우기: 아래 "환경변수"
npm run dev                  # http://localhost:3001
```

로컬에는 Vercel rewrite가 없으므로 API 주소를 절대 URL로 넣는다. Spring 쪽에도 맞춰야 하는 값이 있다.

- Spring `CORS_ALLOWED_ORIGINS=http://localhost:3001`
- Spring `CLIENT_LOGIN_REDIRECT=http://localhost:3001/`
- Spring `CLIENT_REDIRECT_PATH=http://localhost:8080/login/oauth2/code/kakao`(카카오 콘솔에도 같은 값 등록)
- Socket은 `http://localhost:3001`을 항상 허용한다.

로그인 쿠키는 `Secure; SameSite=None`이다. 브라우저가 `http://localhost`를 보안 출처로 보므로 로컬에서도 동작한다. `localhost:3001`과 `localhost:8080`은 같은 사이트라 쿠키가 같이 간다.

## 환경변수

Vite 빌드 때 번들에 박히는 공개 값이다. 비밀을 넣지 않는다(`ROOM_RESULT_KEY`, `JWT_SECRET` 등은 Client에 절대 넣지 않는다). 견본은 [.env.example](.env.example)이다.

| 이름 | 쓰는 곳 | 로컬 | 운영(Vercel) |
|---|---|---|---|
| `VITE_BASE_API_URL` | 모든 API 호출, `/auth/refresh` | `http://localhost:8080/api/v1` | `/api/v1` (상대 경로) |
| `VITE_SERVER_URL` | axios `client` baseURL, 카카오 로그인 시작 `/oauth2/authorization/kakao` | `http://localhost:8080` | **설정하지 않는다** |
| `VITE_WEBSOCKET_URL` | Socket.IO(`/announcement`, `/invitation`), 업로드 presign(`withCredentials: false`) | `http://localhost:3000` | `https://ws.<IP>.sslip.io` |
| `VITE_CDN_URL` | 메뉴 카테고리 `categories.json`, 메뉴 이미지 | 시험용 CDN 또는 로컬 정적 서버 | CloudFront 주소(`https://dxxxx.cloudfront.net`) |
| `VITE_KAKAO_MAP_JS_KEY` | 카카오 지도 SDK(공고 장소 고르기, 게시물 식당 검색) | 카카오 앱의 JavaScript 키 | 같은 키. Production·Preview 둘 다 넣는다. 없으면 지도 자리에 안내만 뜬다 |

- 운영에서 `VITE_SERVER_URL`을 비우는 이유: 비우면 API와 로그인이 같은 출처(`babmuckdang.vercel.app`)로 가고, `vercel.json` rewrite가 Spring으로 넘긴다. 절대 URL을 넣으면 rewrite를 건너뛰어 쿠키가 서드파티가 된다. 그러면 Safari 등에서 토큰 갱신이 실패해 `/login`으로 계속 돌아간다.
- `VITE_CDN_URL`의 `categories.json`은 `fetch`로 읽으므로 CDN에 Client 출처 CORS가 있어야 한다. `.avif`는 `Content-Type: image/avif`로 올린다.
- 카카오 지도 키(`VITE_KAKAO_MAP_JS_KEY`)와 Firebase(웹 푸시) 설정(`VITE_FIREBASE_*`)은 번들에 들어가는 공개 값이다(`.env.example`). Firebase 값을 비우면 웹 푸시를 켜지 않는다. 카카오 키를 비우면 지도 자리에 안내 문구가 뜬다. 카카오 콘솔 → 플랫폼 키 → JavaScript 키의 "JavaScript SDK 도메인"에 `http://localhost:3001`과 운영 주소를 등록해야 지도가 뜬다.

## 시험

```bash
npm run build            # tsc -b && vite build
npm run test:unit        # 순수 함수(서버 시각 KST 해석 등), node 환경
npm run test:auth        # 토큰 갱신 경합 회귀, jsdom
npm run test:stability   # 화면 안정성 회귀, jsdom
npm run lint             # base부터 있던 오류가 남아 있다(정리 작업 별도)
```

## 배포 흐름

| 단계 | 내용 |
|---|---|
| 연결 | Vercel 프로젝트 `babmuckdang`(Hobby, 무료)이 이 저장소와 Git 연동돼 있다. 워크플로가 필요 없다 |
| 미리보기 | PR마다 Vercel preview가 자동으로 빌드된다. 카카오 콜백이 운영 주소로 돌아오므로 로그인 흐름은 운영 주소에서 확인한다 |
| 운영 | 운영 브랜치 `archive/local/legacy/local-main-2025-08`에 병합하면 `https://babmuckdang.vercel.app`이 다시 배포된다 |
| 환경변수 | Vercel 프로젝트 설정에 위 표의 운영 값을 넣는다. 바꾼 뒤에는 다시 배포해야 번들에 반영된다 |
| 프록시 | `vercel.json`이 `/api/*`, `/oauth2/*`, `/login/oauth2/*`를 Spring(`https://api.<IP>.sslip.io`)으로, 나머지를 `/`(SPA)로 넘긴다 |

- 서버 IP가 바뀌면(EC2 stop/start) `vercel.json`의 rewrite 대상 세 줄과 Vercel 환경변수 `VITE_WEBSOCKET_URL`을 새 IP로 바꾸고 다시 배포한다. 카카오 Redirect URI는 Vercel 주소라 바꾸지 않는다.
- Spring에 `/api`, `/oauth2`, `/login/oauth2` 밖의 경로를 새로 쓰면 `vercel.json`에도 rewrite를 더한다. 코드에서 sslip 주소를 직접 부르지 않는다.
- PWA 서비스워커는 `/oauth2/`, `/login/oauth2/`, `/api/` 내비게이션을 `index.html`로 돌리지 않는다(`vite.config.ts`의 `navigateFallbackDenylist`). 같은 출처 프록시에서 로그인 콜백이 서버까지 가야 하기 때문이다.
- `.github/workflows/push-to-vercel-fork.yml`(main → 개인 fork 복사)은 해커톤 때 배포 방식이다. 지금 Vercel 운영 배포에는 쓰지 않는다.
- Vercel은 Hobby 무료 범위만 쓴다. Pro 체험이나 유료 추가 기능은 켜지 않는다.
