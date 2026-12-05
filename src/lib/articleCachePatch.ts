/*
 * 좋아요 결과를 캐시에 있는 같은 글 모두에 반영한다(ST-08).
 * 홈 피드(pages[]), 글 상세, 작성자·내 글 목록, 친구 식사 등 캐시 모양이 제각각이라
 * articleId 가 같고 likeCount 를 가진 객체를 찾아 고친다. 바뀐 것이 없으면 같은 참조를 돌려준다.
 */
export type LikePatch = { liked: boolean; likeCount: number }

const MAX_DEPTH = 6

export function patchArticleLike<T>(
    data: T,
    articleId: number,
    patch: LikePatch,
    depth = 0
): T {
    if (!data || typeof data !== 'object' || depth > MAX_DEPTH) return data
    if (Array.isArray(data)) {
        let changed = false
        const next = data.map(item => {
            const patched = patchArticleLike(item, articleId, patch, depth + 1)
            if (patched !== item) changed = true
            return patched
        })
        return (changed ? next : data) as T
    }
    const obj = data as Record<string, unknown>
    if (obj.articleId === articleId && 'likeCount' in obj) {
        if (obj.likeCount === patch.likeCount && obj.likedByMe === patch.liked)
            return data
        return {
            ...obj,
            likeCount: patch.likeCount,
            likedByMe: patch.liked
        } as T
    }
    let changed = false
    const next: Record<string, unknown> = {}
    for (const [key, value] of Object.entries(obj)) {
        const patched = patchArticleLike(value, articleId, patch, depth + 1)
        if (patched !== value) changed = true
        next[key] = patched
    }
    return (changed ? next : data) as T
}

/** 글 정보를 담는 쿼리 키의 첫 칸. 좋아요 결과를 이 캐시들에 반영한다. */
export const ARTICLE_LIST_ROOTS = new Set([
    'homeArticles',
    'article',
    'articlesByAuthor',
    'articlesByMember',
    'myArticles',
    'friends'
])
