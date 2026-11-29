import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { getFriendMeals, removeFriend } from '../apis/friends'
import { FriendMealFilter } from '../apis/dto'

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
