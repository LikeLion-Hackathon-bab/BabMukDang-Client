# Git 컨벤션

> 커밋·브랜치·이슈·PR 규칙이에요. TEAM-HASHI/HASHI-SERVER의 규칙을 이 저장소에 맞게 옮겼어요.

---

## 1. 커밋 메시지

```bash
git commit -m "<type>(<scope>): <subject> (결함 번호)"
```

- **type**: 커밋 종류 (필수)
- **scope**: 바꾼 영역 (선택, 아래 표)
- **subject**: 짧은 설명 (필수)
- body: 무엇을, 왜 바꿨는지 (선택)

### Type

| Type | 설명 | 예시 |
| --- | --- | --- |
| `feat` | 새 기능 | `feat(matching): 대기실 매칭 취소 버튼 연결` |
| `fix` | 버그 수정 | `fix(auth): 만료 직후 새로고침 시 401 화면 수정` |
| `docs` | 문서 | `docs(readme): 로컬 실행 방법 추가` |
| `refactor` | 동작은 그대로, 구조만 정리 | `refactor(matching): 상태 계산을 함수로 분리` |
| `perf` | 성능 | `perf(auth): 목록 조회 쿼리 줄이기` |
| `test` | 테스트 | `test(matching): 마지막 자리 경합 시험 추가` |
| `build` | 빌드·의존성 | `build(deps): vite-plugin-pwa 설정 정리` |
| `ci` | CI·배포 설정 | `ci(github): 운영 배포를 SSM으로` |
| `chore` | 기타(소스 변경 없음) | `chore: .gitignore 정리` |
| `revert` | 되돌리기 | `revert: fix(auth) 되돌림` |

### 작성 규칙

- subject는 50자 이내, 마침표 없이, "추가함" 말고 "추가"처럼 씁니다.
- body에는 무엇을, 왜 바꿨는지 씁니다. 어떻게는 코드에 있어요.
- 이슈가 꺼져 있으니 결함 번호(예: F32)를 subject 끝 괄호에 붙입니다.
- 커밋 메시지에 `Co-Authored-By` 줄을 넣지 않습니다.

```text
✅ fix(auth): 만료 직후 새로고침 시 401 화면 수정
❌ 수정함   ❌ Update code   ❌ feat: 작업   ❌ 버그수정.
```

### 커밋 단위

1. scope 하나에 커밋 하나. 한 영역 안에서 끝냅니다.
2. type 하나로 설명되면 적당합니다. 두 개가 필요하면 나눕니다.
3. 커밋마다 빌드와 테스트가 통과해야 합니다.
4. 여러 영역에 걸치면 불리는 쪽을 먼저, 부르는 쪽을 나중에 커밋합니다.

---

## 2. Scope

| scope | 범위 |
| --- | --- |
| `auth` | 로그인·토큰 갱신 (apis/client.ts, auth) |
| `register` | 온보딩·가입 (pages/register) |
| `home` | 홈·피드·업로드·댓글 (pages/home) |
| `matching` | 공고·초대·대기실·투표 (pages/match, match-onboarding) |
| `meeting` | 내 밥약 |
| `profile` | 프로필·챌린지·쿠폰 (pages/profile) |
| `noti` | 알림함·동네소식 |
| `recommend` | AI 메뉴 추천 |
| `socket` | 소켓 연결·이벤트 (contexts) |
| `ui` | 공통 컴포넌트·모달·레이아웃 (components/shared, layout, modals) |
| `style` | 글꼴·색·디자인 토큰 (tailwind, css) |
| `push` | 웹 푸시 (firebase) |
| `config` | 빌드·Vercel·환경변수 |

---

## 3. 브랜치

```text
feat/{결함·기능 번호}/{기능명}   예: feat/f46/matching-cancel
fix/{결함·기능 번호}/{버그명}    예: fix/f32/last-seat-race
docs/{주제}                      예: docs/git-convention
chore/{주제}                     예: chore/gitignore
```

- 소문자로 씁니다. 이 저장소는 이슈가 꺼져 있어서 이슈 번호 대신 기능표의 결함·기능 번호(F32, D13 등)를 넣습니다.
- 한 브랜치에는 한 가지 일만 담습니다.
- 작업 브랜치는 `main`에 바로 병합하지 않습니다. 지금은 통합 PR의 브랜치(`fix/hackathon-three-friends`)로 PR을 보내고, 통합 PR이 `archive/local/legacy/local-main-2025-08`에 병합됩니다.
- 병합한 브랜치는 지웁니다.

---

## 4. 이슈 / PR

- PR 제목: `[Type] 작업 내용` (커밋의 `type(scope): subject`와 달라요)
- PR 템플릿의 모든 항목을 채웁니다.
- 리뷰 승인 1명 이상, CI 통과 뒤 병합합니다.
- `Closes #N`은 기본 브랜치에 병합될 때만 이슈를 닫습니다. 통합 브랜치로 가는 PR은 `Refs #N`으로 쓰고, `Closes` 줄은 통합 PR에 모읍니다.
- 이 저장소는 이슈 기능이 꺼져 있어요. 버그는 PR 본문에 재현 조건, 기대값, 실제값을 적고, 서버 이슈는 `LikeLion-Hackathon-bab/TimeToEat#번호`처럼 저장소 이름까지 씁니다.

템플릿 파일은 `.github/`에 있어요(`pull_request_template.md`).
