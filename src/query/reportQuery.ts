import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import {
    blockMember,
    createReport,
    getBlocks,
    getMyReports,
    unblockMember,
    type ReportRequest
} from '@/apis/report'

export const BLOCKS_KEY = ['blocks']
export const MY_REPORTS_KEY = ['myReports']

export const useMyReports = () =>
    useQuery({ queryKey: MY_REPORTS_KEY, queryFn: getMyReports })

export const useBlocks = (enabled = true) =>
    useQuery({ queryKey: BLOCKS_KEY, queryFn: getBlocks, enabled })

export const useCreateReport = () => {
    const cache = useQueryClient()
    return useMutation({
        mutationFn: (body: ReportRequest) => createReport(body),
        onSuccess: () => cache.invalidateQueries({ queryKey: MY_REPORTS_KEY })
    })
}

// 차단·해제 뒤 친구 목록·피드·프로필 글이 바뀌므로 같이 다시 받는다.
const AFFECTED_KEYS = [
    BLOCKS_KEY,
    ['friends'],
    ['homeArticles'],
    ['articlesByMember'],
    ['announcements'],
    ['invitations']
]

function useRefreshAfterBlock() {
    const cache = useQueryClient()
    return () =>
        Promise.all(
            AFFECTED_KEYS.map(queryKey => cache.invalidateQueries({ queryKey }))
        )
}

export const useBlockMember = () => {
    const refresh = useRefreshAfterBlock()
    return useMutation({
        mutationFn: (memberId: number) => blockMember(memberId),
        onSuccess: () => refresh()
    })
}

export const useUnblockMember = () => {
    const refresh = useRefreshAfterBlock()
    return useMutation({
        mutationFn: (memberId: number) => unblockMember(memberId),
        onSuccess: () => refresh()
    })
}
