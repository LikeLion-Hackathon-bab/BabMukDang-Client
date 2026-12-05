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

/** 이번 저장 전에 동의해 둔 적이 있는지(약관이 바뀌어 지금 버전 동의가 아니어도 포함) */
export const hadAgreed = (item: AgreementItem | undefined) =>
    !!item && (item.agreed || !!item.agreedVersion)

/**
 * 광고성 정보 수신 동의·거부·철회 결과 안내(정보통신망법 제50조 제8항: 처리 결과와 날짜를 알린다).
 * before: 저장 전 상태. 동의해 둔 적이 없으면(가입 때 고르지 않음) '철회'가 아니라 '동의하지 않음'으로 쓴다(A-01).
 */
export const marketingResultNotice = (
    item: AgreementItem | undefined,
    before?: AgreementItem
) => {
    if (!item) return null
    const date = formatAgreementDate(item.changedAt)
    const result = item.agreed
        ? '광고성 정보 수신에 동의했어요.'
        : hadAgreed(before)
          ? '광고성 정보 수신 동의를 철회했어요.'
          : '광고성 정보 수신에 동의하지 않았어요.'
    return `${date} ${result}`.trim()
}

/**
 * 약관·동의 화면의 선택 동의 상태 한 줄. 서버는 마지막 기록만 주므로
 * 동의하지 않은 상태가 철회인지 처음부터 안 한 것인지 모른다. 그래서 상태만 쓴다(A-01).
 */
export const agreementStateLabel = (item: AgreementItem) => {
    if (!item.changedAt) return '동의하지 않음'
    const date = formatAgreementDate(item.changedAt)
    return item.agreed ? `${date} 동의` : `동의하지 않음 (${date} 기준)`
}

export const findAgreement = (
    status: AgreementStatus | undefined,
    type: AgreementItem['type']
) => status?.items.find(i => i.type === type)
