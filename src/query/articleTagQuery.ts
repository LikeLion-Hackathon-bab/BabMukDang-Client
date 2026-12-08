import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import {
    acceptArticleTag,
    getArticleTags,
    rejectArticleTag,
    removeArticleTag
} from '@/apis/article'

export const articleTagsKey = (articleId: number) => ['articleTags', articleId]

export const useArticleTags = (articleId: number, enabled = true) =>
    useQuery({
        queryKey: articleTagsKey(articleId),
        queryFn: () => getArticleTags(articleId),
        enabled: enabled && Number.isInteger(articleId) && articleId > 0
    })

export type ArticleTagAction = 'accept' | 'reject' | 'remove'

// 수락·거절·해제·빼기. 끝나면 태그 목록, 글(함께한 친구), 피드, 밥 상태를 다시 받는다.
export const useArticleTagAction = (articleId: number) => {
    const cache = useQueryClient()
    return useMutation({
        mutationFn: async ({
            tagId,
            action
        }: {
            tagId: number
            action: ArticleTagAction
        }) => {
            if (action === 'accept') await acceptArticleTag(tagId)
            else if (action === 'reject') await rejectArticleTag(tagId)
            else await removeArticleTag(tagId)
        },
        onSettled: () => {
            cache.invalidateQueries({ queryKey: articleTagsKey(articleId) })
            cache.invalidateQueries({ queryKey: ['article', articleId] })
            cache.invalidateQueries({ queryKey: ['homeArticles'] })
            cache.invalidateQueries({ queryKey: ['myMealStatus'] })
            cache.invalidateQueries({ queryKey: ['friends', 'meals'] })
        }
    })
}
