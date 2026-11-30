import type { InvitationStatus } from '@/apis/invitation'
import { formatServerMeetingTime, parseServerTime } from '@/lib/serverTime'

// 초대 상태 표시(TimeToEat #344). 서버가 마감 지난 대기 초대를 EXPIRED로 주지만,
// 화면을 열어 둔 사이 마감이 지날 수 있어 화면에서도 마감 시각을 본다.
export function effectiveStatus(
    status: InvitationStatus,
    expiresAt: string | undefined,
    now: Date
): InvitationStatus {
    if (status !== 'PENDING' || !expiresAt) return status
    const due = parseServerTime(expiresAt)
    if (Number.isNaN(due.getTime())) return status
    return due.getTime() <= now.getTime() ? 'EXPIRED' : status
}

// 남은 시간: '23시간 남음', '45분 남음', 1분 안쪽은 '곧 마감'.
export function remainingText(expiresAt: string, now: Date): string {
    const due = parseServerTime(expiresAt)
    const ms = due.getTime() - now.getTime()
    if (Number.isNaN(ms) || ms <= 0) return '기한 지남'
    const minutes = Math.floor(ms / 60000)
    if (minutes < 1) return '곧 마감'
    if (minutes < 60) return `${minutes}분 남음`
    return `${Math.floor(minutes / 60)}시간 남음`
}

export const STATUS_LABEL: Record<InvitationStatus, string> = {
    PENDING: '답을 기다리는 중',
    APPROVED: '수락했어요',
    REJECTED: '거절했어요',
    CANCELLED: '취소된 초대',
    EXPIRED: '기한이 지났어요'
}

// 받은 초대장을 열었을 때 더는 답할 수 없는 이유
export function closedReason(
    status: InvitationStatus,
    role: 'SENT' | 'RECEIVED'
): string {
    switch (status) {
        case 'CANCELLED':
            return role === 'RECEIVED'
                ? '보낸 친구가 취소한 초대장이에요.'
                : '취소한 초대장이에요.'
        case 'EXPIRED':
            return '응답 기한이 지난 초대장이에요.'
        case 'APPROVED':
            return role === 'RECEIVED'
                ? '이미 수락한 초대장이에요.'
                : '친구가 수락한 초대장이에요.'
        case 'REJECTED':
            return role === 'RECEIVED'
                ? '이미 거절한 초대장이에요.'
                : '친구가 거절한 초대장이에요.'
        default:
            return ''
    }
}

// '11월 30일 오후 1:05까지'
export function deadlineText(expiresAt: string): string {
    return `${formatServerMeetingTime(expiresAt)}까지`
}
