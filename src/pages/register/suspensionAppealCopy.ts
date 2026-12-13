// 정지 안내·이의 제기 화면 문구(C-UX14)
import { isAxiosError } from 'axios'

export const APPEAL_MIN = 10
export const APPEAL_MAX = 1000

export const appealLength = (text: string) => [...text.trim()].length

/** 보낼 수 있는 길이인지. 아니면 안내 문구 */
export function appealInputError(text: string): string | null {
    const n = appealLength(text)
    if (n < APPEAL_MIN) return `이유를 ${APPEAL_MIN}자 이상 적어 주세요.`
    if (n > APPEAL_MAX) return `${APPEAL_MAX}자까지 적을 수 있어요.`
    return null
}

export function appealSendError(error: unknown): string {
    if (!isAxiosError(error) || !error.response)
        return '인터넷 연결을 확인한 뒤 다시 보내 주세요.'
    const code = (error.response.data as { code?: string } | undefined)?.code
    if (code === 'APPEAL_ALREADY_SENT')
        return '이번 정지에 대한 이의 제기는 이미 보냈어요.'
    if (code === 'APPEAL_REASON_INVALID')
        return `이유를 ${APPEAL_MIN}자 이상 ${APPEAL_MAX}자 이하로 적어 주세요.`
    if (code === 'APPEAL_NOT_SUSPENDED')
        return '정지가 풀린 계정이에요. 다시 로그인해 주세요.'
    if (error.response.status === 401)
        return '확인 시간이 지났어요. 카카오로 다시 로그인한 뒤 보내 주세요.'
    return '이의 제기를 보내지 못했어요. 잠시 후 다시 보내 주세요.'
}

/** 서버 시각(KST, 시간대 없음) → 2026년 12월 13일 */
export function appealDate(value: string | null | undefined): string {
    const m = value?.match(/^(\d{4})-(\d{2})-(\d{2})/)
    if (!m) return ''
    return `${Number(m[1])}년 ${Number(m[2])}월 ${Number(m[3])}일`
}
