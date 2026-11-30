import { useInfiniteQuery } from '@tanstack/react-query'
import { getMyArticles } from '@/apis'
import { BaseResponse, PageArticleSummaryResponse } from '@/apis/dto'
import type { MyArticlesQuery } from '@/apis/article'

// 지난 밥 인증 내역: 서버 기본 쪽 크기가 10이라 첫 쪽만 받으면 11번째 글부터 보이지 않았다.
// 3열 그리드 10줄을 한 번에 받고, 끝에 닿으면 다음 쪽을 이어 받는다.
export const MY_ARTICLES_PAGE_SIZE = 30

export type MyArticlesFilter = Pick<MyArticlesQuery, 'type' | 'from' | 'to'>

// 작성/태그(type)와 기간(from·to)은 그대로 넘기고 쪽(page·size)만 붙인다.
export const getMyArticlesPage = (
    page: number,
    { type = 'written', from, to }: MyArticlesFilter = {}
): Promise<BaseResponse<PageArticleSummaryResponse>> =>
    getMyArticles({ type, from, to, page, size: MY_ARTICLES_PAGE_SIZE })

// 글을 지우면 ['myArticles'] 로 무효화하므로(PostCardHeader) 같은 접두어를 쓴다.
// 종류·기간마다 따로 쌓아 탭이나 기간을 바꿔도 다른 목록의 쪽이 섞이지 않는다.
export const useMyArticlesInfinite = ({
    type = 'written',
    from,
    to
}: MyArticlesFilter = {}) =>
    useInfiniteQuery({
        queryKey: ['myArticles', 'pages', type, from ?? null, to ?? null],
        queryFn: ({ pageParam }) =>
            getMyArticlesPage(pageParam, { type, from, to }),
        initialPageParam: 0,
        getNextPageParam: last => {
            const p = last?.data
            if (!p || p.last || p.content.length === 0) return undefined
            return p.number + 1
        }
    })
