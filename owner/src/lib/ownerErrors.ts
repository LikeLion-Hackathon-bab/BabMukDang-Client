import { isAxiosError } from 'axios'
import { isTimeoutError } from '@/apis/timeouts'

// 서버 오류 코드 → 사장님이 읽을 문장
const MESSAGES: Record<string, string> = {
    OWNER_INVALID_INPUT: '입력한 내용을 다시 확인해 주세요.',
    OWNER_INVALID_BUSINESS_NUMBER:
        '사업자등록번호가 맞지 않아요. 숫자 10자리를 다시 확인해 주세요.',
    OWNER_IMAGE_NOT_ALLOWED: '사진을 다시 올려 주세요.',
    OWNER_TERMS_REQUIRED: '사장님 약관에 동의해 주세요.',
    OWNER_LINK_NOT_ALLOWED:
        '인터넷 주소는 넣을 수 없어요. 주소를 빼고 다시 써 주세요.',
    OWNER_BUSINESS_CLOSED:
        '폐업한 사업자로 확인돼요. 사업자등록번호를 확인해 주세요.',
    OWNER_INVALID_PERIOD:
        '게시 기간을 확인해 주세요. 끝나는 때는 지금보다 뒤, 최대 60일까지예요.',
    OWNER_INVALID_KIND: '소식 종류를 골라 주세요.',
    OWNER_APPLICATION_PENDING: '이미 신청했어요. 확인이 끝나면 알려 드릴게요.',
    OWNER_ALREADY_OWNER: '이미 가게가 등록되어 있어요.',
    OWNER_NOT_APPROVED: '가게 승인 뒤에 쓸 수 있어요.',
    OWNER_MERCHANT_SUSPENDED: '가게가 이용 정지 상태예요. 문의해 주세요.',
    OWNER_TOO_MANY_NEWS:
        '게시 중인 소식은 10개까지예요. 끝난 소식을 지우거나 기간이 끝나면 다시 올려 주세요.',
    OWNER_NEWS_CONFLICT:
        '다른 곳에서 먼저 고쳤어요. 최신 내용을 불러온 뒤 다시 고쳐 주세요.',
    OWNER_NEWS_HIDDEN:
        '운영자가 내린 소식은 고칠 수 없어요. 지우고 새로 올려 주세요.',
    NOT_MERCHANT_STAFF: '가게 승인 뒤에 쓸 수 있어요.'
}

export function ownerErrorCode(error: unknown): string | null {
    if (!isAxiosError(error)) return null
    const code = (error.response?.data as { code?: unknown } | undefined)?.code
    return typeof code === 'string' ? code : null
}

export function ownerErrorMessage(error: unknown, fallback: string): string {
    if (isTimeoutError(error))
        return '응답이 늦어요. 잠시 후 다시 시도해 주세요.'
    if (isAxiosError(error) && !error.response)
        return '인터넷 연결을 확인한 뒤 다시 시도해 주세요.'
    const code = ownerErrorCode(error)
    if (code && MESSAGES[code]) return MESSAGES[code]
    if (isAxiosError(error) && error.response?.status === 404)
        return '찾을 수 없어요. 이미 지운 소식일 수 있어요.'
    return fallback
}
