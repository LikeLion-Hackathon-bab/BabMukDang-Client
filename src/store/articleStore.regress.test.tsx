import { describe, expect, it } from 'vitest'
import { useArticleStore } from './articleStore'

describe('글 올리기 공개 범위(#347)', () => {
    it('기본은 친구 공개, 나만 보기로 바꾸면 고른 태그를 비우고 요청에 태그를 싣지 않는다', () => {
        const s = useArticleStore.getState()
        s.setTaggedMemberIds([5, 6])
        expect(useArticleStore.getState().visibility).toBe('FRIENDS')
        expect(s.buildRequest?.('https://cdn/x.jpg').taggedMemberIds).toEqual([
            5, 6
        ])

        useArticleStore.getState().setVisibility('PRIVATE')
        expect(useArticleStore.getState().taggedMemberIds).toEqual([])
        const req = useArticleStore
            .getState()
            .buildRequest?.('https://cdn/x.jpg')
        expect(req?.visibility).toBe('PRIVATE')
        expect(req?.taggedMemberIds).toEqual([])

        useArticleStore.getState().setVisibility('FRIENDS')
        expect(
            useArticleStore.getState().buildRequest?.('https://cdn/x.jpg')
                .visibility
        ).toBe('FRIENDS')
    })
})
