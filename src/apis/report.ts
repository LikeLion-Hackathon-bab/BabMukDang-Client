import { client } from './client'
import type { BaseResponse } from './dto'

// 신고·차단 API(Spring report-block). 응답은 모두 BaseResponse 이고 오류는 code 로 나눈다.
const BASE = import.meta.env.VITE_BASE_API_URL

export type ReportTargetType =
    | 'MEMBER'
    | 'ARTICLE'
    | 'COMMENT'
    | 'POST'
    | 'OWNER_NEWS'
export type ReportReason =
    | 'SPAM'
    | 'ABUSE'
    | 'SEXUAL'
    | 'FRAUD'
    | 'PRIVACY'
    | 'ETC'
    // 밥약에서 만난 사람 신고(E-06)
    | 'NO_SHOW'
    | 'MEETING_MISCONDUCT'
    | 'MINOR_SUSPECTED'
export type ReportStatus = 'RECEIVED' | 'DISMISSED' | 'ACTIONED'

export interface ReportRequest {
    targetType: ReportTargetType
    targetId: number
    reason: ReportReason
    detail?: string
}

export interface ReportResponse {
    reportId: number
    targetType: ReportTargetType
    targetId: number
    reason: ReportReason
    status: ReportStatus
    createdAt: string
    resolvedAt: string | null
}

export interface BlockedMember {
    memberId: number
    username: string
    profileImageUrl: string | null
    blockedAt: string
}

export const createReport = async (
    body: ReportRequest
): Promise<BaseResponse<ReportResponse>> => {
    const res = await client.post(`${BASE}/reports`, body)
    return res.data
}

export const getMyReports = async (): Promise<
    BaseResponse<ReportResponse[]>
> => {
    const res = await client.get(`${BASE}/reports/me`)
    return res.data
}

export const getBlocks = async (): Promise<BaseResponse<BlockedMember[]>> => {
    const res = await client.get(`${BASE}/blocks`)
    return res.data
}

// 여러 번 눌러도 1건(204)
export const blockMember = async (memberId: number): Promise<void> => {
    await client.put(`${BASE}/blocks/${memberId}`)
}

// 차단한 적 없어도 204
export const unblockMember = async (memberId: number): Promise<void> => {
    await client.delete(`${BASE}/blocks/${memberId}`)
}
