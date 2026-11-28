import { beforeEach, describe, expect, it, vi } from 'vitest'

const put = vi.fn()
const del = vi.fn()
const post = vi.fn()
vi.mock('./client', () => ({
    client: {
        put: (...a: unknown[]) => put(...a),
        delete: (...a: unknown[]) => del(...a),
        post: (...a: unknown[]) => post(...a)
    }
}))

import { likeArticle } from './article'

describe('좋아요는 원하는 상태를 보낸다(더블탭에도 좋아요 유지)', () => {
    beforeEach(() => {
        put.mockReset().mockResolvedValue({
            data: { liked: true, likeCount: 1 }
        })
        del.mockReset().mockResolvedValue({
            data: { liked: false, likeCount: 0 }
        })
        post.mockReset()
    })

    it('좋아요는 PUT', async () => {
        expect(await likeArticle(7, true)).toEqual({
            liked: true,
            likeCount: 1
        })
        expect(put).toHaveBeenCalledWith(
            expect.stringMatching(/\/articles\/7\/like$/)
        )
        expect(del).not.toHaveBeenCalled()
        expect(post).not.toHaveBeenCalled()
    })

    it('취소는 DELETE', async () => {
        expect(await likeArticle(7, false)).toEqual({
            liked: false,
            likeCount: 0
        })
        expect(del).toHaveBeenCalledWith(
            expect.stringMatching(/\/articles\/7\/like$/)
        )
        expect(put).not.toHaveBeenCalled()
    })

    it('두 번 눌러 같은 요청이 두 번 가도 둘 다 PUT(토글 POST 는 쓰지 않음)', async () => {
        await Promise.all([likeArticle(7, true), likeArticle(7, true)])
        expect(put).toHaveBeenCalledTimes(2)
        expect(post).not.toHaveBeenCalled()
    })
})
