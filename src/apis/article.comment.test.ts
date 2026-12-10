import { beforeEach, describe, expect, it, vi } from 'vitest'

const post = vi.fn()
vi.mock('./client', () => ({
    client: { post: (...a: unknown[]) => post(...a) }
}))

import { postArticleComment } from './article'

// 댓글 작성 키는 Idempotency-Key 헤더로 보낸다(C-SP6, 서버 계약)
describe('postArticleComment', () => {
    beforeEach(() => post.mockReset().mockResolvedValue({ data: 11 }))

    it('키가 있으면 Idempotency-Key 헤더로 보낸다', async () => {
        await postArticleComment(7, { content: '안녕' }, 'key-12345678')
        expect(post).toHaveBeenCalledWith(
            expect.stringMatching(/\/articles\/7\/comments$/),
            { content: '안녕' },
            { headers: { 'Idempotency-Key': 'key-12345678' } }
        )
    })

    it('키가 없으면 헤더 없이 지금처럼 보낸다', async () => {
        await postArticleComment(7, { content: '안녕' })
        expect(post).toHaveBeenCalledWith(
            expect.stringMatching(/\/articles\/7\/comments$/),
            { content: '안녕' },
            undefined
        )
    })
})
