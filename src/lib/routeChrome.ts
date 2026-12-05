// 경로마다 머리줄(Header)·하단 탭을 그릴지 정하는 표(PF-01).
// 화면이 useEffect 에서 숨기면 첫 그림에 머리줄이 보였다가 사라지며 본문이 49px 튄다(CLS).
// Layout 이 첫 렌더에서 이 표로 먼저 정하고, 화면의 숨기기·보이기는 그 위에서 그대로 쓴다(둘 다 보일 때만 보인다).
// 표에는 "늘 숨기는" 화면만 둔다. 조건에 따라 숨기는 화면은 지금처럼 각 화면이 정한다.

const trim = (pathname: string) => pathname.replace(/\/+$/, '') || '/'

// 가입 화면(RegisterLayout): 머리줄·하단 탭 둘 다 숨긴다
const REGISTER_PATHS = [
    '/login',
    '/onboarding',
    '/onboarding/terms',
    '/invite',
    '/prefer-menu',
    '/allergic-menu',
    '/finish-register'
]

// 조율방(OnboardingLayout): /announcement/date/31, /invitation/waiting 처럼 두 번째 칸이 단계 이름이다
const ROOM_STAGE =
    /^\/[^/]+\/(waiting|location|menu|restaurant|exclude-menu|location-vote|finish|time|date)(\/[^/]+)?$/

// 머리줄 없이 각자 제목을 두는 탭 화면
const NO_HEADER_PATHS = ['/profile', '/meeting']

// 하단 탭을 숨기는 화면(글쓰기·상세·알림, 설정 아래 화면)
const NO_BOTTOM_NAV_PATHS = [
    '/upload',
    '/search-restaurant',
    '/noti',
    '/settings/withdraw',
    '/settings/notices',
    '/settings/version',
    '/settings/inquiries',
    '/settings/inquiries/new',
    '/settings/data-export'
]
const NO_BOTTOM_NAV_PATTERNS = [
    /^\/post\/[^/]+(\/edit)?$/,
    /^\/settings\/inquiries\/[^/]+$/
]

// 탭 화면 이름이 단계 이름과 겹치지 않게(예: /settings/notices 는 조율방이 아니다) 첫 칸을 본다
const isRoomStage = (p: string) =>
    /^\/(announcement|invitation)\//.test(p) && ROOM_STAGE.test(p)

/** 처음부터 머리줄을 그리지 않을 경로인가 */
export function hidesHeader(pathname: string) {
    const p = trim(pathname)
    return (
        REGISTER_PATHS.includes(p) ||
        NO_HEADER_PATHS.includes(p) ||
        isRoomStage(p)
    )
}

/** 처음부터 하단 탭을 그리지 않을 경로인가 */
export function hidesBottomNav(pathname: string) {
    const p = trim(pathname)
    return (
        REGISTER_PATHS.includes(p) ||
        isRoomStage(p) ||
        NO_BOTTOM_NAV_PATHS.includes(p) ||
        NO_BOTTOM_NAV_PATTERNS.some(r => r.test(p))
    )
}
