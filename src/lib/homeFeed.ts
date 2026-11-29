import type {
    ArticleSummaryResponse,
    PageArticleSummaryResponse
} from '@/apis/dto'

// 홈 피드는 10건씩 이어서 불러온다(쪽 번호 방식).
export type HomeFeedData = { pages: PageArticleSummaryResponse[] }

// 다음에 부를 쪽 번호. 마지막 쪽이면 undefined.
export const nextHomePage = (last: PageArticleSummaryResponse) =>
    last.last ? undefined : last.number + 1

// 불러온 쪽들을 한 목록으로 잇는다. 쪽을 넘기는 사이에 새 글이 올라오면 앞쪽 마지막 글이
// 다음 쪽 첫 줄에 다시 온다. 같은 글은 먼저 나온 한 번만 남긴다.
export const mergeHomePages = (
    pages: PageArticleSummaryResponse[] | undefined
): ArticleSummaryResponse[] => {
    const seen = new Set<number>()
    const merged: ArticleSummaryResponse[] = []
    for (const page of pages ?? []) {
        for (const post of page.content) {
            if (seen.has(post.articleId)) continue
            seen.add(post.articleId)
            merged.push(post)
        }
    }
    return merged
}

// 홈 캐시에서 글 하나를 찾는다(댓글 화면이 태그 목록을 가져올 때 쓴다).
export const findInHomeFeed = (
    data: HomeFeedData | undefined,
    articleId: number
): ArticleSummaryResponse | undefined => {
    for (const page of data?.pages ?? []) {
        const found = page.content.find(post => post.articleId === articleId)
        if (found) return found
    }
    return undefined
}
