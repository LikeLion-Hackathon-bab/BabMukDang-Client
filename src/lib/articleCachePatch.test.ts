import { describe, expect, it } from 'vitest'
import { patchArticleLike } from './articleCachePatch'

const card = (articleId: number, likeCount = 3, likedByMe = false) => ({
    articleId,
    likeCount,
    likedByMe,
    commentCount: 0
})

describe('좋아요 결과를 캐시에 반영(ST-08)', () => {
    it('홈 피드(pages[].content[])의 같은 글만 고친다', () => {
        const feed = {
            pages: [{ content: [card(1), card(2)] }, { content: [card(3)] }],
            pageParams: [0, 1]
        }
        const next = patchArticleLike(feed, 2, { liked: true, likeCount: 4 })
        expect(next.pages[0].content[1]).toMatchObject({
            likeCount: 4,
            likedByMe: true
        })
        expect(next.pages[0].content[0]).toBe(feed.pages[0].content[0])
        expect(next.pages[1]).toBe(feed.pages[1])
    })

    it('글 상세({data:{...}})도 고친다', () => {
        const detail = { code: 200, data: card(7, 0) }
        const next = patchArticleLike(detail, 7, { liked: true, likeCount: 1 })
        expect(next.data).toMatchObject({ likeCount: 1, likedByMe: true })
    })

    it('같은 글이 없거나 값이 같으면 같은 참조를 돌려준다', () => {
        const feed = { pages: [{ content: [card(1)] }] }
        expect(patchArticleLike(feed, 9, { liked: true, likeCount: 1 })).toBe(
            feed
        )
        expect(patchArticleLike(feed, 1, { liked: false, likeCount: 3 })).toBe(
            feed
        )
    })

    it('글이 아닌 값(댓글 수만 있는 객체 등)은 건드리지 않는다', () => {
        const other = { articleId: 1, commentCount: 2 }
        expect(patchArticleLike(other, 1, { liked: true, likeCount: 1 })).toBe(
            other
        )
    })
})
