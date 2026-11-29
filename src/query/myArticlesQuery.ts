import { useInfiniteQuery } from '@tanstack/react-query'
import { client } from '@/apis/client'
import { BaseResponse, PageArticleSummaryResponse } from '@/apis/dto'

// 지난 밥 인증 내역: 서버 기본 쪽 크기가 10이라 첫 쪽만 받으면 11번째 글부터 보이지 않았다.
// 3열 그리드 10줄을 한 번에 받고, 끝에 닿으면 다음 쪽을 이어 받는다.
export const MY_ARTICLES_PAGE_SIZE = 30

export const getMyArticlesPage = async (
    page: number
): Promise<BaseResponse<PageArticleSummaryResponse>> => {
    const res = await client.get(
        `${import.meta.env.VITE_BASE_API_URL}/members/me/articles`,
        { params: { page, size: MY_ARTICLES_PAGE_SIZE } }
    )
    return res.data as BaseResponse<PageArticleSummaryResponse>
}

// 글을 지우면 ['myArticles'] 로 무효화하므로(PostCardHeader) 같은 접두어를 쓴다.
export const useMyArticlesInfinite = () =>
    useInfiniteQuery({
        queryKey: ['myArticles', 'pages'],
        queryFn: ({ pageParam }) => getMyArticlesPage(pageParam),
        initialPageParam: 0,
        getNextPageParam: last => {
            const p = last?.data
            if (!p || p.last || p.content.length === 0) return undefined
            return p.number + 1
        }
    })
