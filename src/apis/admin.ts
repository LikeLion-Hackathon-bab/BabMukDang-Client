import { client } from './client'
import type { BaseResponse } from './dto'
import type { InquiryCategory, InquiryStatus } from './inquiry'
import type { ReportReason, ReportStatus, ReportTargetType } from './report'

// 최소 관리자 API(ROLE_ADMIN). 관리자가 아니면 403(ADMIN_ONLY 등)
const BASE = import.meta.env.VITE_BASE_API_URL

export interface SpringPage<T> {
    content: T[]
    totalElements: number
    totalPages?: number
    number: number
    size: number
    first?: boolean
    last: boolean
}

export type ModerationAction = 'DISMISS' | 'HIDE_CONTENT' | 'SUSPEND_MEMBER'
export type MemberStatus = 'ACTIVE' | 'SUSPENDED' | 'WITHDRAWN'
export type AuditAction =
    | 'REPORT_DISMISS'
    | 'CONTENT_HIDE'
    | 'CONTENT_RESTORE'
    | 'MEMBER_SUSPEND'
    | 'MEMBER_ACTIVATE'
    | 'APPEAL_ACCEPT'
    | 'APPEAL_REJECT'

export interface AdminReportSummary {
    reportId: number
    targetType: ReportTargetType
    targetId: number
    targetMemberId: number | null
    targetMemberName: string | null
    reason: ReportReason
    detail: string | null
    status: ReportStatus
    sameTargetCount: number
    version: number
    createdAt: string
    resolvedAt: string | null
}

export interface TargetPreview {
    exists: boolean
    text: string | null
    imageUrl: string | null
    hidden: boolean
    articleId: number | null
}

export interface TargetMember {
    memberId: number
    username: string
    status: MemberStatus
    role: string
}

export interface AuditLogItem {
    id: number
    adminId: number
    action: AuditAction
    targetType: string
    targetId: number
    reportId: number | null
    beforeState: string | null
    afterState: string | null
    reason: string | null
    createdAt: string
}

export interface AdminReportDetail {
    reportId: number
    reporterId: number
    targetType: ReportTargetType
    targetId: number
    reason: ReportReason
    detail: string | null
    status: ReportStatus
    version: number
    resolutionNote: string | null
    resolvedById: number | null
    createdAt: string
    resolvedAt: string | null
    sameTargetCount: number
    target: TargetPreview | null
    targetMember: TargetMember | null
    history: AuditLogItem[]
}

export interface ResolveRequest {
    action: ModerationAction
    note?: string
    version: number
}

export const getAdminMe = async (): Promise<BaseResponse<number>> => {
    const res = await client.get(`${BASE}/admin/me`)
    return res.data
}

export const getAdminReports = async (
    status: ReportStatus,
    page = 0,
    size = 20
): Promise<BaseResponse<SpringPage<AdminReportSummary>>> => {
    const res = await client.get(`${BASE}/admin/reports`, {
        params: { status, page, size }
    })
    return res.data
}

export const getAdminReport = async (
    reportId: number
): Promise<BaseResponse<AdminReportDetail>> => {
    const res = await client.get(`${BASE}/admin/reports/${reportId}`)
    return res.data
}

export const resolveReport = async (
    reportId: number,
    body: ResolveRequest
): Promise<BaseResponse<AdminReportDetail>> => {
    const res = await client.post(
        `${BASE}/admin/reports/${reportId}/resolve`,
        body
    )
    return res.data
}

export const setMemberStatus = async (
    memberId: number,
    body: { status: 'ACTIVE' | 'SUSPENDED'; reason: string }
): Promise<BaseResponse<TargetMember>> => {
    const res = await client.patch(
        `${BASE}/admin/members/${memberId}/status`,
        body
    )
    return res.data
}

export const setContentHidden = async (
    type: 'ARTICLE' | 'COMMENT',
    id: number,
    body: { hidden: boolean; reason: string }
): Promise<BaseResponse<TargetPreview>> => {
    const path = type === 'ARTICLE' ? 'articles' : 'comments'
    const res = await client.patch(`${BASE}/admin/${path}/${id}/status`, body)
    return res.data
}

export type AppealStatus = 'PENDING' | 'ACCEPTED' | 'REJECTED'

// 정지 이의 제기(C-UX14). suspendReason 은 정지할 때 관리자가 남긴 사유(관리자만 본다)
export interface AdminAppealItem {
    appealId: number
    memberId: number
    username: string | null
    memberStatus: MemberStatus | null
    reason: string
    status: AppealStatus
    createdAt: string
    suspendedAt: string | null
    suspendReason: string | null
    suspendReportId: number | null
    decisionNote: string | null
    decidedBy: number | null
    decidedAt: string | null
}

export const getSuspensionAppeals = async (
    status: AppealStatus,
    page = 0,
    size = 20
): Promise<BaseResponse<SpringPage<AdminAppealItem>>> => {
    const res = await client.get(`${BASE}/admin/suspension-appeals`, {
        params: { status, page, size }
    })
    return res.data
}

export const decideSuspensionAppeal = async (
    appealId: number,
    body: { accept: boolean; note?: string }
): Promise<BaseResponse<AdminAppealItem>> => {
    const res = await client.post(
        `${BASE}/admin/suspension-appeals/${appealId}/decision`,
        body
    )
    return res.data
}

export const getAuditLogs = async (
    page = 0,
    size = 20
): Promise<BaseResponse<SpringPage<AuditLogItem>>> => {
    const res = await client.get(`${BASE}/admin/audit-logs`, {
        params: { page, size }
    })
    return res.data
}

// 회원 문의 답변(TimeToEat #826). 답변 전(RECEIVED)은 먼저 온 것부터, 답변한 것(ANSWERED)은 최근 답변부터
export interface AdminInquiryItem {
    id: number
    memberId: number
    memberName: string | null
    category: InquiryCategory
    title: string
    status: InquiryStatus
    createdAt: string
    answeredAt: string | null
}
export interface AdminInquiryDetail extends AdminInquiryItem {
    content: string
    replyEmail: string | null
    appVersion: string | null
    answer: string | null
}
// 서버 Inquiry.ANSWER_MAX
export const INQUIRY_ANSWER_MAX = 2000

export const getAdminInquiries = async (
    status: InquiryStatus,
    page = 0,
    size = 20
): Promise<BaseResponse<SpringPage<AdminInquiryItem>>> => {
    const res = await client.get(`${BASE}/admin/inquiries`, {
        params: { status, page, size }
    })
    return res.data
}

export const getAdminInquiry = async (
    id: number
): Promise<BaseResponse<AdminInquiryDetail>> => {
    const res = await client.get(`${BASE}/admin/inquiries/${id}`)
    return res.data
}

/** 다시 보내면 답만 고친다. 회원 알림은 처음 답할 때 한 번 */
export const answerAdminInquiry = async (
    id: number,
    answer: string
): Promise<BaseResponse<AdminInquiryDetail>> => {
    const res = await client.put(`${BASE}/admin/inquiries/${id}/answer`, {
        answer
    })
    return res.data
}
