import { apiErrorOf } from './serverCopy'
import type { AuditAction, MemberStatus } from '@/apis/admin'

export const ADMIN_FORBIDDEN_MESSAGE = '관리자만 볼 수 있어요.'
export const REPORT_CONFLICT_MESSAGE =
    '다른 관리자가 먼저 처리했어요. 새로 고칠게요.'

/** 관리자 API가 403(관리자 아님)으로 막았는지 */
export function isAdminForbidden(error: unknown): boolean {
    return apiErrorOf(error).status === 403
}

/** 다른 관리자가 먼저 처리했거나 버전이 달라 다시 받아야 하는지 */
export function isReportConflict(error: unknown): boolean {
    const { code } = apiErrorOf(error)
    return code === 'REPORT_CONFLICT' || code === 'REPORT_ALREADY_RESOLVED'
}

export const MEMBER_STATUS_LABEL: Record<MemberStatus, string> = {
    ACTIVE: '이용 중',
    SUSPENDED: '정지됨',
    WITHDRAWN: '탈퇴함'
}

export const AUDIT_ACTION_LABEL: Record<AuditAction, string> = {
    REPORT_DISMISS: '신고 기각',
    CONTENT_HIDE: '글 숨김',
    CONTENT_RESTORE: '글 복구',
    MEMBER_SUSPEND: '회원 정지',
    MEMBER_ACTIVATE: '정지 해제',
    APPEAL_ACCEPT: '이의 제기 받아들임',
    APPEAL_REJECT: '이의 제기 유지'
}

// 가게(사장님) 관리 기록
export const OWNER_AUDIT_LABEL: Record<string, string> = {
    OWNER_APPROVE: '가게 승인',
    OWNER_REJECT: '가게 거절',
    OWNER_NEWS_HIDE: '가게 소식 내림',
    MERCHANT_SUSPEND: '가게 정지',
    MERCHANT_ACTIVATE: '가게 정지 해제'
}

export function auditActionLabel(action: string): string {
    return (
        AUDIT_ACTION_LABEL[action as AuditAction] ??
        OWNER_AUDIT_LABEL[action] ??
        action
    )
}

// 관리자 처리 실패 문구. 충돌(409)은 isReportConflict 로 따로 다룬다.
export function moderationErrorMessage(error: unknown): string {
    const { code, status } = apiErrorOf(error)
    switch (code) {
        case 'MODERATION_REASON_REQUIRED':
            return '처리 사유를 적어 주세요.'
        case 'MODERATION_ACTION_NOT_ALLOWED':
            return '이 대상에는 할 수 없는 처리예요.'
        case 'MODERATION_ADMIN_TARGET':
            return '관리자 계정은 처리할 수 없어요.'
        case 'MODERATION_TARGET_GONE':
            return '대상이 이미 지워졌어요.'
        case 'REPORT_CONFLICT':
        case 'REPORT_ALREADY_RESOLVED':
            return REPORT_CONFLICT_MESSAGE
    }
    if (status === 403) return ADMIN_FORBIDDEN_MESSAGE
    if (status === 400) return '입력한 내용을 다시 확인해 주세요.'
    return '처리하지 못했어요. 잠시 후 다시 시도해 주세요.'
}

/** 이의 제기 처리 실패 문구(C-UX14) */
export function appealDecisionErrorMessage(error: unknown): string {
    const { code, status } = apiErrorOf(error)
    if (code === 'APPEAL_ALREADY_DECIDED')
        return '다른 관리자가 먼저 처리했어요. 목록을 새로 고칠게요.'
    if (code === 'MODERATION_REASON_REQUIRED')
        return '받아들이지 않을 때는 회원에게 보일 답을 적어 주세요.'
    if (code === 'APPEAL_NOTE_TOO_LONG') return '답은 300자까지 적을 수 있어요.'
    if (status === undefined) return '인터넷 연결을 확인한 뒤 다시 해 주세요.'
    return '처리하지 못했어요. 잠시 후 다시 해 주세요.'
}

/** 문의 답변 저장 실패 문구(TimeToEat #826) */
export function inquiryAnswerErrorMessage(error: unknown): string {
    const { code, status } = apiErrorOf(error)
    if (code === 'INVALID_INQUIRY_ANSWER')
        return '답변은 1자 이상 2000자 이하로 적어 주세요.'
    if (code === 'INQUIRY_NOT_FOUND')
        return '문의를 찾을 수 없어요. 회원이 탈퇴했을 수 있어요.'
    if (status === 403) return ADMIN_FORBIDDEN_MESSAGE
    if (status === undefined) return '인터넷 연결을 확인한 뒤 다시 해 주세요.'
    return '저장하지 못했어요. 잠시 후 다시 해 주세요.'
}

/**
 * 문의 답변 API 가 아직 없는 옛 서버인지(TimeToEat #826 전). 그런 서버는 모르는 경로에 404 를 준다.
 * 새 서버의 404 는 INQUIRY_NOT_FOUND 라 없는 문의와 구분한다
 */
export function isInquiryApiMissing(error: unknown): boolean {
    const { code, status } = apiErrorOf(error)
    return status === 404 && code !== 'INQUIRY_NOT_FOUND'
}

export const INQUIRY_API_MISSING = {
    title: '아직 문의 답변을 쓸 수 없어요.',
    description: '서버가 새 버전으로 바뀌면 여기서 답할 수 있어요.'
} as const
