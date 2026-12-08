import {
    useMutation,
    useQuery,
    useQueryClient,
    type QueryClient
} from '@tanstack/react-query'
import { useRef } from 'react'
import {
    MEMBER_SEARCH_MAX,
    MEMBER_SEARCH_MIN,
    acceptFriendRequest,
    cancelFriendRequest,
    declineFriendRequest,
    getFriendMeals,
    getFriendRelation,
    getFriendRequestCount,
    getFriendRequests,
    getFriendSuggestions,
    removeFriend,
    searchMembers,
    sendFriendRequest,
    type FriendRelation,
    type FriendRelationResponse,
    type FriendRequestBox,
    type FriendRequestItem,
    type MemberWithRelation
} from '../apis/friends'
import type { BaseResponse, FriendMealFilter } from '../apis/dto'
import {
    friendErrorMessage,
    isReversePending,
    type FriendAction
} from '@/lib/friendRequestCopy'
import { apiErrorOf } from '@/lib/serverCopy'
import { useNoticeStore } from '@/store/noticeStore'

/**
 * 친구들의 식사 상태를 조회하는 쿼리
 */
export const useFriendMeals = (filter: FriendMealFilter['filter'] = 'ALL') => {
    return useQuery({
        queryKey: ['friends', 'meals', filter],
        queryFn: () => getFriendMeals(filter),
        staleTime: 5 * 60 * 1000, // 5분
        gcTime: 10 * 60 * 1000 // 10분
    })
}

/**
 * 친구들의 식사 상태를 조회하는 쿼리 (필터 없음)
 */
export const useAllFriendMeals = () => {
    return useQuery({
        queryKey: ['friends', 'meals', 'ALL'],
        queryFn: () => getFriendMeals('ALL'),
        staleTime: 5 * 60 * 1000, // 5분
        gcTime: 10 * 60 * 1000 // 10분
    })
}

/**
 * 친구 끊기. 끝나면(이미 친구가 아니었어도) 친구 목록·홈 피드·초대장과 그 친구 프로필·글을 다시 받는다.
 * 끊은 친구의 글·알레르기 정보가 캐시에 남아 보이지 않게 한다.
 */
export const useRemoveFriend = (
    onSuccess: () => void,
    onError: (e: Error) => void
) => {
    const cache = useQueryClient()
    const refresh = (memberId: number) => {
        for (const queryKey of [['friends'], ['homeArticles'], ['invitations']])
            cache.invalidateQueries({ queryKey })
        // 지금 보고 있는 친구 프로필·글은 곧 화면을 떠나므로 다시 받지 않고 낡음 표시만 한다
        for (const queryKey of [
            ['memberProfile', memberId],
            ['memberProfileDetail', memberId],
            ['articlesByMember', memberId],
            ['articlesByAuthor', memberId]
        ])
            cache.invalidateQueries({ queryKey, refetchType: 'none' })
    }
    return useMutation({
        mutationFn: (memberId: number) => removeFriend(memberId),
        onSuccess: (_data, memberId) => {
            refresh(memberId)
            onSuccess()
        },
        onError: (e, memberId) => {
            refresh(memberId)
            onError(e)
        }
    })
}

// ── 회원 검색·친구 요청 ──
// 키는 모두 ['friends', …] 아래에 둔다. 차단·친구 끊기가 ['friends'] 를 무효화하므로 검색·요청함·추천도 같이 새로 받는다.
export const FRIEND_KEYS = {
    all: ['friends'] as const,
    search: (q: string) => ['friends', 'search', q] as const,
    relation: (memberId: number) => ['friends', 'relation', memberId] as const,
    requests: (box: FriendRequestBox) => ['friends', 'requests', box] as const,
    requestCount: ['friends', 'requestCount'] as const,
    suggestions: ['friends', 'suggestions'] as const
}

/** 서버 규칙과 같게 앞뒤 공백을 뺀 2~20자만 검색한다. 서버처럼 글자(코드 포인트) 수로 센다(이모지 1개 = 1자) */
export const isSearchableQuery = (q: string) => {
    const n = Array.from(q).length
    return n >= MEMBER_SEARCH_MIN && n <= MEMBER_SEARCH_MAX
}

/**
 * 회원 검색. q 가 키에 들어가므로 화면에는 늘 지금 검색어의 결과만 보인다(늦게 온 앞 검색어 응답은 그 키에만 쌓인다).
 * 검색어가 바뀌면 react-query 가 앞 요청의 signal 을 끊는다.
 */
export const useMemberSearch = (q: string) =>
    useQuery({
        queryKey: FRIEND_KEYS.search(q),
        queryFn: ({ signal }) => searchMembers(q, signal),
        enabled: isSearchableQuery(q),
        staleTime: 30 * 1000,
        retry: false
    })

export const useFriendRelation = (memberId: number, enabled = true) =>
    useQuery({
        queryKey: FRIEND_KEYS.relation(memberId),
        queryFn: () => getFriendRelation(memberId),
        enabled: enabled && Number.isInteger(memberId) && memberId > 0,
        retry: false
    })

export const useFriendRequests = (box: FriendRequestBox) =>
    useQuery({
        queryKey: FRIEND_KEYS.requests(box),
        queryFn: () => getFriendRequests(box)
    })

/** 받은 요청 수(뱃지). 없는 서버(구버전)면 조용히 0으로 본다 */
export const useFriendRequestCount = () =>
    useQuery({
        queryKey: FRIEND_KEYS.requestCount,
        queryFn: getFriendRequestCount,
        staleTime: 30 * 1000,
        retry: false
    })

export const useFriendSuggestions = () =>
    useQuery({
        queryKey: FRIEND_KEYS.suggestions,
        queryFn: getFriendSuggestions,
        staleTime: 5 * 60 * 1000,
        retry: false
    })

export type FriendActionInput = {
    action: FriendAction
    memberId: number
    /** accept·decline·cancel 에 필요 */
    requestId?: number | null
    /** 안내 문구용 */
    nickname?: string
}

type RelationPatch = { relation: FriendRelation; requestId: number | null }

/** 캐시에 있는 검색 결과·추천·관계에서 한 사람의 관계를 바로 바꾼다(다시 받기 전 버튼 깜빡임 방지) */
function patchRelation(
    cache: QueryClient,
    memberId: number,
    patch: RelationPatch
) {
    const patchList = (res: BaseResponse<MemberWithRelation[]> | undefined) =>
        res && {
            ...res,
            data: res.data.map(m =>
                m.memberId === memberId ? { ...m, ...patch } : m
            )
        }
    cache.setQueriesData({ queryKey: ['friends', 'search'] }, patchList)
    cache.setQueriesData({ queryKey: FRIEND_KEYS.suggestions }, patchList)
    cache.setQueryData<BaseResponse<FriendRelationResponse>>(
        FRIEND_KEYS.relation(memberId),
        res => res && { ...res, data: { ...res.data, ...patch } }
    )
}

/** 처리된(수락·거절·취소·닫힘) 요청을 요청함에서 바로 뺀다 */
function dropRequest(cache: QueryClient, requestId: number | null | undefined) {
    if (!requestId) return
    cache.setQueriesData<BaseResponse<FriendRequestItem[]>>(
        { queryKey: ['friends', 'requests'] },
        res =>
            res && {
                ...res,
                data: res.data.filter(r => r.requestId !== requestId)
            }
    )
}

const SUCCESS_NOTICE: Record<FriendAction, (name?: string) => string> = {
    send: () => '친구 요청을 보냈어요.',
    accept: name =>
        name ? `${name}님과 친구가 됐어요.` : '친구 요청을 수락했어요.',
    decline: () => '친구 요청을 거절했어요.',
    cancel: () => '친구 요청을 취소했어요.'
}

/**
 * 친구 요청 보내기·수락·거절·취소. 한 버튼(행)마다 하나씩 쓴다.
 * - 진행 중에는 run 이 다시 보내지 않는다(같은 프레임의 두 번째 누름은 isPending 전에 오므로 ref 로 막는다).
 * - 결과 안내는 화면을 옮겨도 남는 전역 토스트로 띄운다(요청함 행은 성공하면 바로 사라진다).
 * - 409 REVERSE_PENDING 이면 관계를 다시 받아 수락 버튼으로 바꾼다.
 * - 끝나면(실패해도) ['friends'] 를 무효화해 친구 목록·요청함·뱃지·검색 결과를 서버 값으로 맞춘다.
 */
export const useFriendAction = () => {
    const cache = useQueryClient()
    const show = useNoticeStore(state => state.show)
    const inFlight = useRef(false)
    const mutation = useMutation({
        mutationFn: async ({
            action,
            memberId,
            requestId
        }: FriendActionInput): Promise<RelationPatch> => {
            if (action === 'send') {
                const res = await sendFriendRequest(memberId)
                return { relation: 'SENT', requestId: res.data.requestId }
            }
            if (!requestId) throw new Error('requestId 없음')
            if (action === 'accept') {
                await acceptFriendRequest(requestId)
                return { relation: 'FRIEND', requestId: null }
            }
            if (action === 'decline') await declineFriendRequest(requestId)
            else await cancelFriendRequest(requestId)
            return { relation: 'NONE', requestId: null }
        },
        onSuccess: (patch, input) => {
            patchRelation(cache, input.memberId, patch)
            if (input.action !== 'send') dropRequest(cache, input.requestId)
            if (input.action === 'accept')
                // 이제 친구라 프로필 상세·글·홈 피드가 보인다
                for (const queryKey of [
                    ['memberProfileDetail', input.memberId],
                    ['articlesByMember', input.memberId],
                    ['homeArticles']
                ])
                    cache.invalidateQueries({ queryKey })
            show(SUCCESS_NOTICE[input.action](input.nickname))
        },
        onError: async (error, input) => {
            show(friendErrorMessage(error, input.action))
            const { code } = apiErrorOf(error)
            if (isReversePending(error)) {
                try {
                    const res = await cache.fetchQuery({
                        queryKey: FRIEND_KEYS.relation(input.memberId),
                        queryFn: () => getFriendRelation(input.memberId),
                        staleTime: 0
                    })
                    patchRelation(cache, input.memberId, res.data)
                } catch {
                    // 관계를 못 받으면 아래 무효화로 다시 맞춘다
                }
            } else if (code === 'FRIEND_ALREADY_FRIEND')
                patchRelation(cache, input.memberId, {
                    relation: 'FRIEND',
                    requestId: null
                })
            else if (
                code === 'FRIEND_REQUEST_CLOSED' ||
                code === 'FRIEND_REQUEST_NOT_FOUND'
            )
                dropRequest(cache, input.requestId)
        },
        onSettled: () => {
            inFlight.current = false
            return cache.invalidateQueries({ queryKey: FRIEND_KEYS.all })
        }
    })
    const run = (input: FriendActionInput) => {
        if (inFlight.current || mutation.isPending) return
        inFlight.current = true
        mutation.mutate(input)
    }
    return { run, isPending: mutation.isPending, variables: mutation.variables }
}
