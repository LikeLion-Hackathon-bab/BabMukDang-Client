import { client } from './client'
import { useAuthStore } from '@/store'
import { takeFeedPrefetch } from '@/lib/feedPrefetch'
import {
    ArticleDetailResponse,
    ArticleEditRequest,
    ArticleEditResponse,
    ArticlePostRequest,
    ArticleVisibility,
    CommentPostRequest,
    CommentResponse,
    LikePostResponse,
    PageArticleSummaryResponse,
    BaseResponse
} from './dto'

export const getArticle = async (
    articleId: number
): Promise<ArticleDetailResponse> => {
    const res = await client.get(
        `${import.meta.env.VITE_BASE_API_URL}/articles/${articleId}`
    )
    return res.data as ArticleDetailResponse
}

export const getArticleComments = async (
    articleId: number
): Promise<CommentResponse[]> => {
    const res = await client.get(
        `${import.meta.env.VITE_BASE_API_URL}/articles/${articleId}/comments`
    )
    return res.data as CommentResponse[]
}

// 한 번에 10건씩 온다. page 는 0부터.
export const getHomeArticles = async (
    page = 0
): Promise<PageArticleSummaryResponse> => {
    const url = `${import.meta.env.VITE_BASE_API_URL}/articles/home`
    // 첫 쪽은 index.html 이 앱 JS 보다 먼저 보낸 요청 결과가 있으면 쓴다(C-PF8)
    if (page === 0) {
        const early = await takeFeedPrefetch(
            `${url}?page=0`,
            useAuthStore.getState().accessToken
        )
        if (early) return early
    }
    const res = await client.get(url, { params: { page } })
    return res.data as PageArticleSummaryResponse
}

export const postArticle = async (data: ArticlePostRequest): Promise<void> => {
    const res = await client.post(
        `${import.meta.env.VITE_BASE_API_URL}/articles`,
        data
    )
    return res.data as void
}

// 좋아요는 원하는 상태를 보낸다(PUT 좋아요 / DELETE 취소). 같은 요청이 두 번 가도 결과가 같아서
// 빠른 더블탭이나 재시도 때 좋아요가 취소되지 않는다.
export const likeArticle = async (
    articleId: number,
    like: boolean
): Promise<LikePostResponse> => {
    const url = `${import.meta.env.VITE_BASE_API_URL}/articles/${articleId}/like`
    const res = like ? await client.put(url) : await client.delete(url)
    return res.data
}

// 같은 Idempotency-Key 로 다시 보내면 서버가 처음 만든 댓글을 돌려준다(응답이 끊겨 다시 눌러도 1건, C-SP6)
export const postArticleComment = async (
    articleId: number,
    data: CommentPostRequest,
    idempotencyKey?: string
): Promise<void> => {
    const res = await client.post(
        `${import.meta.env.VITE_BASE_API_URL}/articles/${articleId}/comments`,
        data,
        idempotencyKey
            ? { headers: { 'Idempotency-Key': idempotencyKey } }
            : undefined
    )
    return res.data as void
}

// 글 고치기(글쓴이만). version 이 다르면 409 ARTICLE_EDIT_CONFLICT.
export const editArticle = async (
    articleId: number,
    data: ArticleEditRequest
): Promise<ArticleEditResponse> => {
    const res = await client.put(
        `${import.meta.env.VITE_BASE_API_URL}/articles/${articleId}`,
        data
    )
    return res.data as ArticleEditResponse
}

export const deleteArticle = async (articleId: number): Promise<void> => {
    const res = await client.delete(
        `${import.meta.env.VITE_BASE_API_URL}/articles/${articleId}`
    )
    return res.data
}

export const deleteArticleComment = async (
    commentId: number
): Promise<void> => {
    const res = await client.delete(
        `${import.meta.env.VITE_BASE_API_URL}/articles/comments/${commentId}`
    )
    return res.data as void
}

export const getArticlesByMember = async (
    memberId: number
): Promise<BaseResponse<PageArticleSummaryResponse>> => {
    const res = await client.get(
        `${import.meta.env.VITE_BASE_API_URL}/members/${memberId}/articles`,
        {
            params: {
                page: 0
            }
        }
    )
    return res.data as BaseResponse<PageArticleSummaryResponse>
}

/** type: 내가 쓴 글(written, 기본)·내가 태그된 글(tagged). from·to 는 한국 날짜(양끝 포함), 없으면 전체 */
export interface MyArticlesQuery {
    type?: 'written' | 'tagged'
    from?: string
    to?: string
    // 쪽 번호(0부터)·쪽 크기. 크기를 안 주면 서버 기본(10)
    page?: number
    size?: number
}

export const getMyArticles = async (
    query: MyArticlesQuery = {}
): Promise<BaseResponse<PageArticleSummaryResponse>> => {
    const res = await client.get(
        `${import.meta.env.VITE_BASE_API_URL}/members/me/articles`,
        {
            params: {
                page: query.page ?? 0,
                size: query.size,
                type: query.type,
                from: query.from,
                to: query.to
            }
        }
    )
    return res.data as BaseResponse<PageArticleSummaryResponse>
}

// 글 태그(수락·거절·해제). 태그는 처음에 PENDING 이고, 태그된 사람이 수락해야 식사 기록에 들어간다.
export type ArticleTagStatus =
    | 'PENDING'
    | 'ACCEPTED'
    | 'DECLINED'
    | 'REMOVED'
    | 'WITHDRAWN'

export interface ArticleTagResponse {
    tagId: number
    articleId: number
    memberId: number
    username: string
    profileImageUrl: string | null
    status: ArticleTagStatus
}

// 보는 사람에 따라 다르다: 글쓴이는 전부, 태그된 사람은 수락된 것과 자기 것, 친구는 수락된 것만.
export const getArticleTags = async (
    articleId: number
): Promise<ArticleTagResponse[]> => {
    const res = await client.get(
        `${import.meta.env.VITE_BASE_API_URL}/articles/${articleId}/tags`
    )
    return res.data as ArticleTagResponse[]
}

export const acceptArticleTag = async (
    tagId: number
): Promise<ArticleTagResponse> => {
    const res = await client.post(
        `${import.meta.env.VITE_BASE_API_URL}/article-tags/${tagId}/accept`
    )
    return res.data as ArticleTagResponse
}

export const rejectArticleTag = async (
    tagId: number
): Promise<ArticleTagResponse> => {
    const res = await client.post(
        `${import.meta.env.VITE_BASE_API_URL}/article-tags/${tagId}/reject`
    )
    return res.data as ArticleTagResponse
}

// 태그된 사람이 부르면 태그 해제, 글쓴이가 부르면 태그 빼기
export const removeArticleTag = async (tagId: number): Promise<void> => {
    await client.delete(
        `${import.meta.env.VITE_BASE_API_URL}/article-tags/${tagId}`
    )
}

// 댓글 고치기(쓴 사람만). 고친 댓글을 돌려준다.
export const updateArticleComment = async (
    articleId: number,
    commentId: number,
    content: string
): Promise<CommentResponse> => {
    const res = await client.patch(
        `${import.meta.env.VITE_BASE_API_URL}/articles/${articleId}/comments/${commentId}`,
        { content }
    )
    return res.data as CommentResponse
}

// 글 공개 범위 바꾸기(글쓴이만)
export const changeArticleVisibility = async (
    articleId: number,
    visibility: ArticleVisibility
): Promise<void> => {
    await client.patch(
        `${import.meta.env.VITE_BASE_API_URL}/articles/${articleId}/visibility`,
        { visibility }
    )
}

// 내 홈 피드에서 숨기기 / 되돌리기. 여러 번 보내도 결과가 같다.
export const setArticleHiddenInMyFeed = async (
    articleId: number,
    hidden: boolean
): Promise<void> => {
    const url = `${import.meta.env.VITE_BASE_API_URL}/articles/${articleId}/hide`
    if (hidden) await client.post(url)
    else await client.delete(url)
}
