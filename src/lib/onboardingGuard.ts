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

/** 가입을 마친 회원이 다시 들어오면 안 되는 가입 입력 단계(로그인 포함). 완료 화면·초대 링크는 뺀다(A-03) */
const SIGNUP_STEP_PATHS = [
    '/login',
    '/onboarding',
    '/prefer-menu',
    '/allergic-menu'
]

/**
 * 가입을 마친 회원을 가입 단계에서 홈으로 보내야 하는지(A-03).
 * 약관 동의 화면(/onboarding/terms)은 약관이 바뀐 기존 회원도 쓰므로 필수 약관에 모두 동의했을 때만 보낸다.
 * 로그인하지 않았으면 남은 값(로그아웃 직후 등)으로 판단하지 않는다.
 */
export const shouldLeaveSignup = (
    onboarded: boolean | undefined,
    pathname: string,
    opts: {
        loggedIn: boolean
        allRequiredAgreed: boolean | undefined
        /** 시연 빌드는 로그인 화면에서 시연 계정을 바꿔 들어가므로 로그인 화면은 그대로 둔다 */
        demoLogin?: boolean
    }
) => {
    if (!opts.loggedIn || onboarded !== true) return false
    const p = pathname.replace(/\/+$/, '') || '/'
    if (p === '/onboarding/terms') return opts.allRequiredAgreed === true
    if (p === '/login' && opts.demoLogin) return false
    return SIGNUP_STEP_PATHS.includes(p)
}

/**
 * 서버가 이미 가입한 회원의 가입 저장을 막았다(A-03).
 * 409 는 다른 이유(이름 중복 등)로도 오므로 서버 code 까지 본다.
 */
export const isAlreadyOnboardedError = (e: unknown) => {
    const res = (
        e as {
            response?: { status?: number; data?: { code?: string } | null }
        } | null
    )?.response
    return res?.status === 409 && res.data?.code === 'ONBOARDING_ALREADY_DONE'
}
