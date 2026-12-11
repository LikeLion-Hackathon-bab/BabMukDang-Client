import { meetingDetailFromLink } from '@/components/features/meeting/meetingLink'
// 머리줄·탭바 보이기 규칙을 한곳에 둔다(DF2-3, PF-01).
// - 입력하고 보내야 끝나는 화면은 탭바를 숨긴다. 탭을 잘못 눌러 쓰던 내용을 잃지 않게.
// - 그냥 보는 하위 화면은 탭바를 두고, 그 화면이 속한 탭을 켠다. 지금 어디인지 알 수 있게.
// - 조율방·가입·댓글처럼 화면이 직접 숨기는 곳(store.visible)도 여기 적어 둔다. 화면이 useEffect 에서
//   숨기기 전 첫 그림에 머리줄·탭바가 보였다 사라지며 본문이 튀지 않게(CLS) Layout 이 첫 렌더부터 이 표를 본다.

const TASK_SCREENS: RegExp[] = [
    /^\/upload$/,
    /^\/post\/[^/]+\/edit$/,
    /^\/profile-edit$/,
    /^\/send-invitation\/[^/]+$/,
    /^\/send-group-invitation$/,
    /^\/settings\/inquiries\/new$/,
    /^\/settings\/withdraw$/,
    /^\/settings\/data-export$/,
    // 가게 직원이 쿠폰 번호를 넣고 승인하는 화면
    /^\/merchant$/
]

/** 입력·전송 과업 화면이면 true(탭바 숨김) */
export function isTaskScreen(pathname: string): boolean {
    const path = trimSlash(pathname)
    return TASK_SCREENS.some(re => re.test(path))
}

const SECTIONS: Array<{ tab: string; prefixes: string[] }> = [
    { tab: '/', prefixes: ['/recommend', '/post'] },
    { tab: '/matching', prefixes: ['/read-invitation', '/invitation-group'] },
    {
        tab: '/profile',
        prefixes: [
            '/coupon',
            '/profile-edit',
            '/settings',
            '/terms',
            '/challenge',
            '/bob-check-history',
            '/my-stats',
            '/credits',
            '/friend-profile',
            '/members',
            '/friends'
        ]
    }
]

/** 하위 화면이 속한 탭 경로. 탭 첫 화면이거나 속한 탭이 없으면 null */
export function sectionTabOf(pathname: string): string | null {
    const path = trimSlash(pathname)
    for (const s of SECTIONS) {
        if (s.prefixes.some(p => path === p || path.startsWith(`${p}/`)))
            return s.tab
    }
    return null
}

function trimSlash(p: string): string {
    return p.length > 1 && p.endsWith('/') ? p.slice(0, -1) : p
}

// 가입 화면(RegisterLayout): 머리줄·탭바 둘 다 없다
const REGISTER_PATHS = [
    '/login',
    '/onboarding',
    '/onboarding/terms',
    '/invite',
    '/prefer-menu',
    '/allergic-menu',
    '/finish-register'
]

// 조율방(OnboardingLayout): /announcement/date/31, /invitation/waiting 처럼 두 번째 칸이 단계 이름이다.
// 첫 칸도 본다(/settings/notices 는 조율방이 아니다).
const ROOM_STAGE =
    /^\/(announcement|invitation)\/(waiting|location|menu|restaurant|exclude-menu|location-vote|finish|time|date)(\/[^/]+)?$/

// 머리줄 없이 각자 제목을 두는 탭 화면
const NO_HEADER_PATHS = ['/profile', '/meeting']

// 화면이 늘 직접 탭바를 숨기는 곳(알림함, 게시물·댓글, 글쓰기 2단계 가게 고르기)
const SELF_HIDDEN_SCREENS: RegExp[] = [
    /^\/noti$/,
    /^\/post\/[^/]+$/,
    /^\/search-restaurant$/
]

const isRegisterOrRoom = (path: string) =>
    REGISTER_PATHS.includes(path) || ROOM_STAGE.test(path)

/** 처음부터 머리줄을 그리지 않을 경로인가(PF-01) */
export function hidesHeader(pathname: string, search = ''): boolean {
    const path = trimSlash(pathname)
    // 밥약 상세(/meeting?detail=…)는 다른 하위 화면처럼 공통 머리를 쓴다(DS-27).
    // 알림이 여는 /meeting?type=…&id=… 도 같은 상세다(C-GP1). 처음부터 머리를 그려야 제목·뒤로 버튼이 맞는다
    if (path === '/meeting') {
        const q = new URLSearchParams(search)
        if (
            q.has('detail') ||
            meetingDetailFromLink(q.get('type'), q.get('id'))
        )
            return false
    }
    return isRegisterOrRoom(path) || NO_HEADER_PATHS.includes(path)
}

/** 처음부터 탭바를 그리지 않을 경로인가. 입력·전송 화면 + 화면이 늘 숨기는 곳(PF-01) */
export function hidesBottomNav(pathname: string): boolean {
    const path = trimSlash(pathname)
    return (
        isTaskScreen(path) ||
        isRegisterOrRoom(path) ||
        SELF_HIDDEN_SCREENS.some(re => re.test(path))
    )
}
