// E2E-07: 태그 수락·거절·해제. 태그된 사람은 대기 중이면 수락·거절, 수락했으면 해제를 본다.
// 수락한 태그는 ⋯ 메뉴로 푼다. 글쓴이는 수락 대기만 한 줄로 본다(빼기는 수정하기). 끝난 태그는 안내 문구만.
import {
    act,
    cleanup,
    fireEvent,
    render,
    renderHook,
    screen
} from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import type { ArticleTagResponse } from '@/apis/article'

let me = '3'
let tags: ArticleTagResponse[] | undefined = []
let loadError: unknown = null
const refetch = vi.fn()
const mutate = vi.fn()
vi.mock('@/store', () => ({ useAuthStore: () => ({ userId: me }) }))
vi.mock('@/query', () => ({
    useArticleTags: () => ({ data: tags, error: loadError, refetch }),
    useArticleTagAction: () => ({ mutate, isPending: false })
}))

import {
    pendingTagCopy,
    TagRequestPanel,
    useMyTagRemoval
} from './TagRequestPanel'

const tag = (
    memberId: number,
    status: ArticleTagResponse['status'],
    tagId = memberId * 10
): ArticleTagResponse => ({
    tagId,
    articleId: 1,
    memberId,
    username: `친구${memberId}`,
    profileImageUrl: null,
    status
})

const panel = () =>
    render(
        <TagRequestPanel
            articleId={1}
            authorId={2}
            authorUsername="글쓴이"
        />
    )

beforeEach(() => {
    mutate.mockReset()
    loadError = null
    vi.spyOn(window, 'confirm').mockReturnValue(true)
})
afterEach(() => {
    cleanup()
    vi.restoreAllMocks()
})

describe('태그된 사람', () => {
    it('대기 중이면 수락·거절을 보여 주고 누르면 그 태그로 보낸다', () => {
        me = '3'
        tags = [tag(3, 'PENDING')]
        panel()
        expect(
            screen.getByText(/글쓴이님이 함께 먹은 사람으로 나를 태그했어요/)
        ).toBeTruthy()
        fireEvent.click(screen.getByRole('button', { name: '수락' }))
        expect(mutate.mock.calls[0][0]).toEqual({ tagId: 30, action: 'accept' })
        fireEvent.click(screen.getByRole('button', { name: '거절' }))
        expect(mutate.mock.calls[1][0]).toEqual({ tagId: 30, action: 'reject' })
    })

    it('수락했으면 카드 없이 ⋯ 메뉴로 풀고, 확인 창에서 취소하면 보내지 않는다', async () => {
        me = '3'
        tags = [tag(3, 'ACCEPTED')]
        const { container } = panel()
        expect(container.textContent).toBe('')
        cleanup()
        // 앱 확인창(useConfirm 의 ask)에서 취소하면 보내지 않고, 태그 빼기를 누르면 보낸다(DS-21)
        const ask = vi
            .fn()
            .mockResolvedValueOnce(false)
            .mockResolvedValueOnce(true)
        const { result } = renderHook(() => useMyTagRemoval(1, 2, vi.fn(), ask))
        expect(result.current).toBeTypeOf('function')
        await act(async () => {
            await result.current!()
        })
        expect(mutate).not.toHaveBeenCalled()
        expect(ask.mock.calls[0][0].confirmText).toBe('태그 빼기')
        await act(async () => {
            await result.current!()
        })
        expect(mutate.mock.calls[0][0]).toEqual({ tagId: 30, action: 'remove' })
    })

    it('수락한 태그가 없거나 글쓴이면 ⋯ 메뉴에 태그 빼기가 없다', () => {
        me = '3'
        tags = [tag(3, 'PENDING')]
        expect(
            renderHook(() => useMyTagRemoval(1, 2, vi.fn(), vi.fn())).result
                .current
        ).toBeUndefined()
        me = '2'
        tags = [tag(3, 'ACCEPTED')]
        expect(
            renderHook(() => useMyTagRemoval(1, 2, vi.fn(), vi.fn())).result
                .current
        ).toBeUndefined()
    })

    it('끝난 태그는 버튼 없이 안내만', () => {
        me = '3'
        tags = [tag(3, 'DECLINED')]
        panel()
        expect(screen.getByRole('status').textContent).toContain('거절했어요')
        expect(screen.queryAllByRole('button')).toHaveLength(0)
    })

    it('태그되지 않은 친구에게는 아무것도 안 보인다', () => {
        me = '9'
        tags = [tag(3, 'ACCEPTED')]
        const { container } = panel()
        expect(container.textContent).toBe('')
    })
})

describe('글쓴이', () => {
    it('수락을 기다리는 친구가 있을 때만 한 줄로 알린다', () => {
        me = '2'
        tags = [tag(3, 'PENDING'), tag(4, 'ACCEPTED'), tag(5, 'DECLINED')]
        panel()
        expect(
            screen.getByText('친구3님이 수락하면 함께 먹은 기록에 들어가요.')
        ).toBeTruthy()
        expect(screen.queryAllByRole('button')).toHaveLength(0)
        cleanup()
        tags = [tag(4, 'ACCEPTED')]
        const { container } = panel()
        expect(container.textContent).toBe('')
    })

    it('여럿이면 첫째 이름 외 N명', () => {
        expect(pendingTagCopy(['가', '나', '다'])).toBe(
            '가님 외 2명이 수락하면 함께 먹은 기록에 들어가요.'
        )
        expect(pendingTagCopy([])).toBeNull()
    })
})

describe('태그 목록을 못 받았을 때', () => {
    it('404는 조용히 숨기고, 그 밖의 실패는 다시 시도 버튼을 보여 준다', () => {
        me = '3'
        tags = undefined
        loadError = { isAxiosError: true, response: { status: 404, data: {} } }
        const { container } = panel()
        expect(container.textContent).toBe('')
        cleanup()
        loadError = { isAxiosError: true, response: { status: 500, data: {} } }
        panel()
        expect(screen.getByText('태그 정보를 불러오지 못했어요.')).toBeTruthy()
    })
})
