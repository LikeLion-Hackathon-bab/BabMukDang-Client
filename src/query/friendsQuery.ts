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
 * 친구 끊기. 성공하면 친구 목록·홈 피드·그 친구 글 목록을 다시 받는다(끊은 친구 글이 남아 보이지 않게).
 */
export const useRemoveFriend = (
    onSuccess: () => void,
    onError: (e: Error) => void
) => {
    const cache = useQueryClient()
    return useMutation({
        mutationFn: (memberId: number) => removeFriend(memberId),
        onSuccess: (_data, memberId) => {
            cache.invalidateQueries({ queryKey: ['friends'] })
            cache.invalidateQueries({ queryKey: ['homeArticles'] })
            cache.removeQueries({ queryKey: ['articlesByMember', memberId] })
            onSuccess()
        },
        onError
    })
}
