import {
    useInfiniteQuery,
    useMutation,
    useQuery,
    useQueryClient
} from '@tanstack/react-query'
import {
    answerAdminInquiry,
    decideSuspensionAppeal,
    getAdminInquiries,
    getAdminInquiry,
    getSuspensionAppeals,
    type AppealStatus,
    getAdminMe,
    getAdminReport,
    getAdminReports,
    getAuditLogs,
    resolveReport,
    setContentHidden,
    setMemberStatus,
    type ResolveRequest
} from '@/apis/admin'
import type { InquiryStatus } from '@/apis/inquiry'
import type { ReportStatus } from '@/apis/report'

export const ADMIN_ME_KEY = ['adminMe']
const PAGE_SIZE = 20

// 관리자인지(200)만 본다. 403이면 관리자 아님이라 다시 묻지 않는다.
export const useAdminMe = () =>
    useQuery({
        queryKey: ADMIN_ME_KEY,
        queryFn: getAdminMe,
        retry: false,
        staleTime: 5 * 60 * 1000
    })

export const useAdminReports = (status: ReportStatus, enabled = true) =>
    useInfiniteQuery({
        queryKey: ['adminReports', status],
        queryFn: ({ pageParam }) =>
            getAdminReports(status, pageParam, PAGE_SIZE),
        initialPageParam: 0,
        getNextPageParam: last =>
            last.data.last ? undefined : last.data.number + 1,
        enabled,
        retry: false
    })

export const useAdminReport = (reportId: number, enabled = true) =>
    useQuery({
        queryKey: ['adminReport', reportId],
        queryFn: () => getAdminReport(reportId),
        enabled: enabled && Number.isInteger(reportId) && reportId > 0,
        // 다른 운영자가 먼저 처리했을 수 있어 들어올 때마다 새 버전을 받는다(C-SP3)
        staleTime: 0,
        retry: false
    })

export const useAuditLogs = (enabled = true) =>
    useInfiniteQuery({
        queryKey: ['auditLogs'],
        queryFn: ({ pageParam }) => getAuditLogs(pageParam, PAGE_SIZE),
        initialPageParam: 0,
        getNextPageParam: last =>
            last.data.last ? undefined : last.data.number + 1,
        enabled,
        retry: false
    })

// 처리 뒤 상세·목록·기록을 같이 새로 받는다
function useRefreshReport(reportId: number) {
    const cache = useQueryClient()
    return () =>
        Promise.all([
            cache.invalidateQueries({ queryKey: ['adminReport', reportId] }),
            cache.invalidateQueries({ queryKey: ['adminReports'] }),
            cache.invalidateQueries({ queryKey: ['auditLogs'] })
        ])
}

export const useResolveReport = (reportId: number) => {
    const refresh = useRefreshReport(reportId)
    return useMutation({
        mutationFn: (body: ResolveRequest) => resolveReport(reportId, body),
        onSuccess: () => refresh()
    })
}

export const useSetMemberStatus = (reportId: number) => {
    const refresh = useRefreshReport(reportId)
    return useMutation({
        mutationFn: (vars: {
            memberId: number
            status: 'ACTIVE' | 'SUSPENDED'
            reason: string
        }) =>
            setMemberStatus(vars.memberId, {
                status: vars.status,
                reason: vars.reason
            }),
        onSuccess: () => refresh()
    })
}

export const useSetContentHidden = (reportId: number) => {
    const refresh = useRefreshReport(reportId)
    return useMutation({
        mutationFn: (vars: {
            type: 'ARTICLE' | 'COMMENT'
            id: number
            hidden: boolean
            reason: string
        }) =>
            setContentHidden(vars.type, vars.id, {
                hidden: vars.hidden,
                reason: vars.reason
            }),
        onSuccess: () => refresh()
    })
}

// 정지 이의 제기 목록(C-UX14). 대기 중은 먼저 온 것부터
export const useSuspensionAppeals = (status: AppealStatus, enabled = true) =>
    useInfiniteQuery({
        queryKey: ['suspensionAppeals', status],
        queryFn: ({ pageParam }) =>
            getSuspensionAppeals(status, pageParam, PAGE_SIZE),
        initialPageParam: 0,
        getNextPageParam: last =>
            last.data.last ? undefined : last.data.number + 1,
        enabled,
        retry: false
    })

export const useDecideAppeal = () => {
    const cache = useQueryClient()
    return useMutation({
        mutationFn: (vars: {
            appealId: number
            accept: boolean
            note?: string
        }) =>
            decideSuspensionAppeal(vars.appealId, {
                accept: vars.accept,
                note: vars.note || undefined
            }),
        onSettled: () =>
            Promise.all([
                cache.invalidateQueries({ queryKey: ['suspensionAppeals'] }),
                cache.invalidateQueries({ queryKey: ['auditLogs'] })
            ])
    })
}

// 회원 문의(TimeToEat #826)
export const useAdminInquiries = (status: InquiryStatus, enabled = true) =>
    useInfiniteQuery({
        queryKey: ['adminInquiries', status],
        queryFn: ({ pageParam }) =>
            getAdminInquiries(status, pageParam, PAGE_SIZE),
        initialPageParam: 0,
        getNextPageParam: last =>
            last.data.last ? undefined : last.data.number + 1,
        enabled,
        retry: false
    })

export const useAdminInquiry = (id: number, enabled = true) =>
    useQuery({
        queryKey: ['adminInquiry', id],
        queryFn: () => getAdminInquiry(id),
        enabled: enabled && Number.isFinite(id) && id > 0,
        retry: false
    })

export const useAnswerInquiry = (id: number) => {
    const cache = useQueryClient()
    return useMutation({
        mutationFn: (answer: string) => answerAdminInquiry(id, answer),
        onSuccess: res => cache.setQueryData(['adminInquiry', id], res),
        onSettled: () =>
            cache.invalidateQueries({ queryKey: ['adminInquiries'] })
    })
}
