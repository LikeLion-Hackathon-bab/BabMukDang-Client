// 가입 입력(이름·선호·알레르기)을 마치지 않은 회원이 주소로 다른 화면에 들어오는 것을 막는 기준.
import type {
    PreferenceMetaResponse,
    PreferenceSummaryResponse
} from '@/apis/dto'

/** 로그인·가입 화면. 가입을 마치지 않아도 열 수 있다. */
const OPEN_PATHS = [
    '/login',
    '/onboarding/terms',
    '/invite',
    '/onboarding',
    '/prefer-menu',
    '/allergic-menu',
    '/finish-register'
]

export const isRegisterPath = (pathname: string) => {
    const p = pathname.replace(/\/+$/, '') || '/'
    // 약관 보기(/terms, /terms/SERVICE)는 가입 전에도 연다.
    return OPEN_PATHS.includes(p) || /^\/terms(\/|$)/.test(p)
}

/**
 * 가입 저장을 한 적이 있는지.
 * 가입 저장은 선호를 하나도 고르지 않아도 onboardedAt 을 남긴다.
 * onboardedAt 없이 취향만 들어 있는 회원(DB에 직접 넣은 계정)은 마친 것으로 본다.
 */
export const hasOnboarded = (
    meta: Pick<PreferenceMetaResponse, 'onboardedAt'> | null | undefined,
    summary?: PreferenceSummaryResponse | null
) => {
    if (meta?.onboardedAt) return true
    if (!summary) return false
    return (
        (summary.likes?.length ?? 0) +
            (summary.dislikes?.length ?? 0) +
            (summary.allergies?.length ?? 0) >
        0
    )
}

/** 가입을 마치지 않은 회원을 /onboarding 으로 보내야 하는지 */
export const shouldSendToOnboarding = (
    onboarded: boolean | undefined,
    pathname: string
) => onboarded === false && !isRegisterPath(pathname)
