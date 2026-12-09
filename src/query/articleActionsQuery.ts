import {
    useMutation,
    useQueryClient,
    type QueryClient
} from '@tanstack/react-query'
import {
    changeArticleVisibility,
    setArticleHiddenInMyFeed,
    updateArticleComment
} from '@/apis/article'
import type { ArticleSummaryResponse, ArticleVisibility } from '@/apis/dto'

// 댓글 고치기
export const useUpdateArticleComment = (articleId: number) => {
    const cache = useQueryClient()
    return useMutation({
        mutationFn: ({
            commentId,
            content
        }: {
            commentId: number
            content: string
        }) => updateArticleComment(articleId, commentId, content),
        onSuccess: () =>
            cache.invalidateQueries({
                queryKey: ['articleComments', articleId]
            })
    })
}

// 글 공개 범위 바꾸기. 피드·밥그릇·상세가 새 값을 다시 받게 한다.
export const useChangeArticleVisibility = () => {
    const cache = useQueryClient()
    return useMutation({
        mutationFn: ({
            articleId,
            visibility
        }: {
            articleId: number
            visibility: ArticleVisibility
        }) => changeArticleVisibility(articleId, visibility),
        onSuccess: (_d, { articleId }) => refreshArticleLists(cache, articleId)
    })
}

// 내 홈 피드에서 숨기기 / 되돌리기. 숨기면 응답을 기다리지 않고 피드에서 바로 뺀다.
export const useHideArticleInMyFeed = () => {
    const cache = useQueryClient()
    return useMutation({
        mutationFn: ({
            articleId,
            hidden
        }: {
            articleId: number
            hidden: boolean
        }) => setArticleHiddenInMyFeed(articleId, hidden),
        onMutate: async ({ articleId, hidden }) => {
            if (!hidden) return
            // 받아 오던 홈 피드가 끝나며 숨긴 카드를 다시 넣지 않게 먼저 멈춘다.
            await cache.cancelQueries({ queryKey: ['homeArticles'] })
            removeFromHomeFeed(cache, articleId)
        },
        onSettled: (_d, _e, { articleId }) =>
            refreshArticleLists(cache, articleId)
    })
}

// 숨기기 되돌리기. 숨긴 카드는 이미 화면에서 빠져 그 컴포넌트가 없을 수 있어,
// 컴포넌트에 묶인 mutate 대신 이 함수를 안내 토스트 버튼에서 부른다.
export const useUndoHideInMyFeed = () => {
    const cache = useQueryClient()
    return (articleId: number) =>
        setArticleHiddenInMyFeed(articleId, false).finally(() =>
            refreshArticleLists(cache, articleId)
        )
}

// 글이 보이는 목록을 다시 받게 한다. 친구 프로필 글 목록 키는 'articlesByMember' 다(C-CL6).
// 예전 'articlesByAuthor' 는 어느 쿼리도 쓰지 않아 친구 프로필 목록이 낡은 채 남았다.
function refreshArticleLists(cache: QueryClient, articleId: number) {
    cache.invalidateQueries({ queryKey: ['homeArticles'] })
    cache.invalidateQueries({ queryKey: ['myArticles'] })
    cache.invalidateQueries({ queryKey: ['articlesByMember'] })
    cache.invalidateQueries({ queryKey: ['article', articleId] })
}

type FeedPage = { content: ArticleSummaryResponse[] }
// 홈 피드 캐시는 한 쪽(Page) 이거나 이어 불러오기(pages[]) 모양이다. 둘 다 다룬다.
function removeFromHomeFeed(cache: QueryClient, articleId: number) {
    const drop = (page: FeedPage): FeedPage => ({
        ...page,
        content: page.content.filter(item => item.articleId !== articleId)
    })
    cache.setQueriesData<unknown>(
        { queryKey: ['homeArticles'] },
        (old: unknown) => {
            if (!old || typeof old !== 'object') return old
            if (
                'pages' in old &&
                Array.isArray((old as { pages: unknown }).pages)
            ) {
                const o = old as { pages: FeedPage[] }
                return { ...o, pages: o.pages.map(drop) }
            }
            if ('content' in old && Array.isArray((old as FeedPage).content)) {
                return drop(old as FeedPage)
            }
            return old
        }
    )
}
