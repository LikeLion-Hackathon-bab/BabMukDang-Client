// 탭바 보이기 규칙을 한곳에 둔다(DF2-3).
// - 입력하고 보내야 끝나는 화면은 탭바를 숨긴다. 탭을 잘못 눌러 쓰던 내용을 잃지 않게.
// - 그냥 보는 하위 화면은 탭바를 두고, 그 화면이 속한 탭을 켠다. 지금 어디인지 알 수 있게.
// 조율방·가입·댓글처럼 화면이 직접 숨기는 곳은 그대로 둔다(store.visible).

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
