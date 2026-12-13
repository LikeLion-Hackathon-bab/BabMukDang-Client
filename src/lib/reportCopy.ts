import { apiErrorOf } from './serverCopy'
import { kstParts, parseServerTime } from './serverTime'
import type {
    ReportReason,
    ReportStatus,
    ReportTargetType
} from '@/apis/report'

// 신고 사유 화면 문구(API.md 제안 그대로). 배열 순서가 화면 순서다.
export const REPORT_REASONS: { value: ReportReason; label: string }[] = [
    { value: 'SPAM', label: '스팸·광고' },
    { value: 'ABUSE', label: '욕설·비하·괴롭힘' },
    { value: 'SEXUAL', label: '음란·선정적인 내용' },
    { value: 'FRAUD', label: '사기·거래 유도' },
    { value: 'PRIVACY', label: '개인정보 노출' },
    { value: 'ETC', label: '기타(직접 입력)' }
]

// 밥약에서 만난 사람을 신고할 때만 앞에 더 보이는 사유(E-06). 오프라인 만남의 위험을 따로 모은다.
export const MEETING_REPORT_REASONS: { value: ReportReason; label: string }[] =
    [
        { value: 'NO_SHOW', label: '약속에 나오지 않았어요(노쇼)' },
        {
            value: 'MEETING_MISCONDUCT',
            label: '만남 중 불쾌하거나 위협적인 행동'
        },
        { value: 'MINOR_SUSPECTED', label: '미성년자로 의심돼요' }
    ]

export const REPORT_DETAIL_MAX = 500

export function reportReasonLabel(reason: ReportReason): string {
    return (
        [...MEETING_REPORT_REASONS, ...REPORT_REASONS].find(
            r => r.value === reason
        )?.label ?? reason
    )
}

export const REPORT_TARGET_LABEL: Record<ReportTargetType, string> = {
    MEMBER: '회원',
    ARTICLE: '게시물',
    COMMENT: '댓글',
    POST: '공고',
    OWNER_NEWS: '가게 소식'
}

export const REPORT_STATUS_LABEL: Record<ReportStatus, string> = {
    RECEIVED: '접수됨',
    ACTIONED: '처리 완료: 조치함',
    DISMISSED: '처리 완료: 문제 없음'
}

export const REPORT_DONE_MESSAGE = '신고를 접수했어요. 확인 후 처리할게요.'

// 신고 실패를 화면 문구로. code 를 먼저 보고, 없으면 상태 코드로 나눈다.
export function reportErrorMessage(error: unknown): string {
    const { status, code } = apiErrorOf(error)
    switch (code) {
        case 'REPORT_DUPLICATE':
            return '이미 신고한 대상이에요.'
        case 'REPORT_TOO_MANY':
            return '신고를 너무 많이 했어요. 내일 다시 시도해 주세요.'
        case 'REPORT_SELF':
            return '나를 신고하거나 내 글을 신고할 수는 없어요.'
        case 'REPORT_DETAIL_REQUIRED':
            return '기타를 고르면 신고 내용을 적어 주세요.'
        case 'REPORT_TARGET_NOT_FOUND':
            return '이미 지워졌거나 볼 수 없는 대상이에요.'
    }
    if (status === 409) return '이미 신고한 대상이에요.'
    if (status === 429)
        return '신고를 너무 많이 했어요. 내일 다시 시도해 주세요.'
    if (status === 404) return '이미 지워졌거나 볼 수 없는 대상이에요.'
    if (status === 400) return '신고 내용을 다시 확인해 주세요.'
    return '신고하지 못했어요. 잠시 후 다시 시도해 주세요.'
}

export function blockErrorMessage(error: unknown): string {
    const { code, status } = apiErrorOf(error)
    if (code === 'BLOCK_SELF') return '나는 차단할 수 없어요.'
    if (code === 'BLOCK_MEMBER_NOT_FOUND' || status === 404)
        return '이미 없는 회원이에요.'
    return '차단하지 못했어요. 잠시 후 다시 시도해 주세요.'
}

export const BLOCK_CONFIRM_DESCRIPTION =
    '차단하면 서로의 글과 댓글이 보이지 않고, 친구 목록과 초대 대상에서도 빠져요.'

// 서버 시각 → '2026.11.29'(한국 날짜)
export function formatReportDate(value: string | null | undefined): string {
    if (!value) return ''
    const date = parseServerTime(value)
    if (Number.isNaN(date.getTime())) return value
    const { year, month, day } = kstParts(date)
    return `${year}.${month}.${day}`
}
