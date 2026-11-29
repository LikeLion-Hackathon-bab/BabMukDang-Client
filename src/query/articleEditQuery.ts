import { useMutation, useQueryClient } from '@tanstack/react-query'
import { editArticle } from '@/apis/article'
import { presignArticle, uploadArticleS3 } from '@/apis/upload'
import type {
    ArticleEditRequest,
    ArticleEditResponse,
    RestaurantInfo
} from '@/apis/dto'
import { compressImage } from '@/lib/compressImage'
import { articleTagsKey } from './articleTagQuery'

export type EditArticleVars = {
    articleId: number
    version: number
    // 지금 사진 주소. 사진을 바꾸지 않으면 그대로 보낸다.
    imageUrl: string
    // 새로 고른 사진. 있으면 먼저 올리고 그 주소로 바꾼다.
    newPhoto?: { file: File; method: 'ALBUM' | 'CAMERA' } | null
    mealTime: string
    restaurant: RestaurantInfo | null
    taggedMemberIds: number[]
}

// 저장이 실패해 다시 누르면 이미 올린 새 사진을 다시 올리지 않는다(글 작성과 같은 방식).
const uploaded = new WeakMap<File, string>()

export const buildEditRequest = (
    vars: EditArticleVars,
    newImageUrl?: string
): ArticleEditRequest => ({
    version: vars.version,
    imageUrl: newImageUrl ?? vars.imageUrl,
    ...(newImageUrl && vars.newPhoto ? { method: vars.newPhoto.method } : {}),
    mealTime: vars.mealTime,
    restaurant: vars.restaurant,
    taggedMemberIds: vars.taggedMemberIds
})

// 글 고치기. 끝나면 글·피드·태그·메뉴 인식·내 글 목록을 다시 받는다.
export const useEditArticle = () => {
    const cache = useQueryClient()
    return useMutation<ArticleEditResponse, Error, EditArticleVars>({
        mutationFn: async vars => {
            let newImageUrl: string | undefined
            if (vars.newPhoto) {
                const file = vars.newPhoto.file
                newImageUrl = uploaded.get(file)
                if (!newImageUrl) {
                    const upload = await compressImage(file)
                    const { putUrl, cdnUrl } = await presignArticle(upload)
                    await uploadArticleS3({ putUrl, file: upload })
                    uploaded.set(file, cdnUrl)
                    newImageUrl = cdnUrl
                }
            }
            return editArticle(
                vars.articleId,
                buildEditRequest(vars, newImageUrl)
            )
        },
        onSuccess: (_, vars) => {
            cache.invalidateQueries({ queryKey: ['article', vars.articleId] })
            cache.invalidateQueries({
                queryKey: articleTagsKey(vars.articleId)
            })
            cache.invalidateQueries({
                queryKey: ['mealSuggestion', vars.articleId]
            })
            cache.invalidateQueries({ queryKey: ['homeArticles'] })
            cache.invalidateQueries({ queryKey: ['myArticles'] })
            cache.invalidateQueries({ queryKey: ['articlesByAuthor'] })
            cache.invalidateQueries({ queryKey: ['articlesByMember'] })
            cache.invalidateQueries({ queryKey: ['friends', 'meals'] })
        }
    })
}
