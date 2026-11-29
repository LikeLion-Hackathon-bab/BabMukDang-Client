// 필수 약관에 동의하지 않은 회원을 약관 화면으로 보내는 기준(E2E-01, TimeToEat#326).
import type { AgreementItem, AgreementStatus } from '@/apis/terms'

export const TERMS_AGREE_PATH = '/onboarding/terms'

const trim = (pathname: string) => pathname.replace(/\/+$/, '') || '/'

/** 로그인하지 않아도 열 수 있는 약관 보기 화면(/terms, /terms/SERVICE …) */
export const isPublicTermsPath = (pathname: string) =>
    /^\/terms(\/|$)/.test(trim(pathname))

/** 약관 동의 전에도 열 수 있는 화면 */
export const isTermsOpenPath = (pathname: string) => {
    const p = trim(pathname)
    return p === '/login' || p === TERMS_AGREE_PATH || isPublicTermsPath(p)
}

/** 미동의(false)일 때만 보낸다. 모르거나(확인 실패·로딩) 동의했으면 그대로 둔다. */
export const shouldSendToTerms = (
    allRequiredAgreed: boolean | undefined,
    pathname: string
) => allRequiredAgreed === false && !isTermsOpenPath(pathname)

/** 2026-11-29T21:30:00 → 2026년 11월 29일 */
export const formatAgreementDate = (changedAt: string | null | undefined) => {
    const m = changedAt?.match(/^(\d{4})-(\d{2})-(\d{2})/)
    if (!m) return ''
    return `${Number(m[1])}년 ${Number(m[2])}월 ${Number(m[3])}일`
}

/** 광고성 정보 수신 동의·철회 결과 안내(정보통신망법 제50조: 처리 결과와 날짜를 알린다) */
export const marketingResultNotice = (item: AgreementItem | undefined) => {
    if (!item) return null
    const date = formatAgreementDate(item.changedAt)
    return item.agreed
        ? `${date} 광고성 정보 수신에 동의했어요.`
        : `${date} 광고성 정보 수신 동의를 철회했어요.`
}

export const findAgreement = (
    status: AgreementStatus | undefined,
    type: AgreementItem['type']
) => status?.items.find(i => i.type === type)
