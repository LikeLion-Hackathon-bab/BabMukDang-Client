import type { PageArticleSummaryResponse } from '@/apis/dto'

// index.html 이 앱 JS 보다 먼저 보낸 홈 피드 첫 쪽 요청(public/feed-prefetch.js, C-PF8)
type FeedPrefetch = {
    url: string
    token: string
    at: number
    promise: Promise<PageArticleSummaryResponse | null>
}

declare global {
    interface Window {
        __bmdFeedPrefetch?: FeedPrefetch
    }
}

// 이보다 오래된 미리 받기는 쓰지 않는다(앱이 늦게 홈을 열었으면 새로 받는다)
const MAX_AGE_MS = 30_000

/**
 * 미리 받은 홈 피드 첫 쪽을 한 번만 꺼낸다. 없거나, 지금 토큰과 다르거나, 오래됐거나, 실패했으면 null.
 * null 이면 부르는 쪽이 평소대로 요청한다(401 이면 그쪽에서 갱신한다).
 */
export async function takeFeedPrefetch(
    url: string,
    token: string | null,
    now = Date.now()
): Promise<PageArticleSummaryResponse | null> {
    if (typeof window === 'undefined') return null
    const prefetch = window.__bmdFeedPrefetch
    if (!prefetch) return null
    delete window.__bmdFeedPrefetch
    if (prefetch.url !== url || prefetch.token !== token) return null
    if (now - prefetch.at > MAX_AGE_MS) return null
    const data = await prefetch.promise.catch(() => null)
    return data && Array.isArray(data.content) ? data : null
}
