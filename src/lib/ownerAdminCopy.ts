import { apiErrorOf } from './serverCopy'
import { ADMIN_FORBIDDEN_MESSAGE } from './adminCopy'
import type {
    BusinessStatus,
    MerchantStatus,
    OwnerApplicationStatus,
    OwnerNewsKind,
    OwnerNewsStatus
} from '@/apis/adminOwner'

// 사장님 가게 신청·소식 운영 화면 문구(C-OW2)
export const OWNER_APPLICATION_STATUS_LABEL: Record<
    OwnerApplicationStatus,
    string
> = {
    PENDING: '대기',
    APPROVED: '승인',
    REJECTED: '거절'
}

export const MERCHANT_STATUS_LABEL: Record<MerchantStatus, string> = {
    PENDING: '확인 중',
    APPROVED: '운영 중',
    REJECTED: '거절됨',
    SUSPENDED: '정지됨'
}

export const BUSINESS_STATUS_LABEL: Record<BusinessStatus, string> = {
    UNCHECKED: '국세청 확인 안 함',
    ACTIVE: '국세청 확인: 계속사업자',
    CLOSED: '국세청 확인: 휴·폐업'
}

export const OWNER_NEWS_STATUS_LABEL: Record<OwnerNewsStatus, string> = {
    POSTED: '게시 중',
    HIDDEN: '내림',
    DELETED: '지움'
}

export const OWNER_NEWS_KIND_LABEL: Record<OwnerNewsKind, string> = {
    COMMERCIAL_NEWS: '상권',
    DISCOUNT_NEWS: '할인',
    MEAL_NEWS: '식사'
}

// 카카오맵 가게 주소만 연다(서버도 같은 모양만 받는다)
const KAKAO_PLACE = /^https:\/\/place\.map\.kakao\.com\/\d+$/

export function kakaoPlaceLink(url: string | null | undefined): string | null {
    if (!url) return null
    const trimmed = url.trim().replace(/^http:\/\//, 'https://')
    return KAKAO_PLACE.test(trimmed) ? trimmed : null
}

export function ownerAdminErrorMessage(error: unknown): string {
    const { code, status } = apiErrorOf(error)
    switch (code) {
        case 'MODERATION_REASON_REQUIRED':
            return '처리 사유를 적어 주세요.'
        case 'MODERATION_ACTION_NOT_ALLOWED':
            return '지금 상태에서는 할 수 없는 처리예요. 새로 고쳐 볼게요.'
        case 'OWNER_APPLICATION_DECIDED':
            return '다른 관리자가 먼저 처리했어요. 새로 고쳐 볼게요.'
        case 'OWNER_APPLICANT_UNAVAILABLE':
            return '신청한 회원이 정지·탈퇴했거나 이미 다른 가게에 연결돼 승인할 수 없어요.'
        case 'OWNER_APPLICATION_NOT_FOUND':
        case 'OWNER_NEWS_NOT_FOUND':
        case 'OWNER_MERCHANT_NOT_FOUND':
            return '이미 지워졌어요. 새로 고쳐 볼게요.'
    }
    if (status === 403) return ADMIN_FORBIDDEN_MESSAGE
    if (status === 400) return '입력한 내용을 다시 확인해 주세요.'
    return '처리하지 못했어요. 잠시 후 다시 시도해 주세요.'
}
