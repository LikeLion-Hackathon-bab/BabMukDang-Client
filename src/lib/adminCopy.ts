import { apiErrorOf } from './serverCopy'
import type { AuditAction, MemberStatus, ModerationAction } from '@/apis/admin'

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

export const MODERATION_ACTION_LABEL: Record<ModerationAction, string> = {
    DISMISS: '문제 없음(기각)',
    HIDE_CONTENT: '숨기기',
    SUSPEND_MEMBER: '작성자 정지'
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
    MEMBER_ACTIVATE: '정지 해제'
}

export function auditActionLabel(action: string): string {
    return AUDIT_ACTION_LABEL[action as AuditAction] ?? action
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
