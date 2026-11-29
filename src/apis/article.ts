import { client } from './client'
import {
    ArticleDetailResponse,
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
    const res = await client.get(
        `${import.meta.env.VITE_BASE_API_URL}/articles/home`,
        { params: { page } }
    )
    return res.data as PageArticleSummaryResponse
}

export const getArticlesByAuthor = async (
    authorId: number
): Promise<PageArticleSummaryResponse> => {
    const res = await client.get(
        `${import.meta.env.VITE_BASE_API_URL}/articles/by-author/${authorId}`
    )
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

export const postArticleComment = async (
    articleId: number,
    data: CommentPostRequest
): Promise<void> => {
    const res = await client.post(
        `${import.meta.env.VITE_BASE_API_URL}/articles/${articleId}/comments`,
        data
    )
    return res.data as void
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

export const getMyArticles = async (): Promise<
    BaseResponse<PageArticleSummaryResponse>
> => {
    const res = await client.get(
        `${import.meta.env.VITE_BASE_API_URL}/members/me/articles`,
        {
            params: {
                page: 0
            }
        }
    )
    return res.data as BaseResponse<PageArticleSummaryResponse>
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
