// TM-2 회귀: 운영 배포 중(2026-11-30 06:08 KST) 홈에서 누른 좋아요가 502 로 끝나 실패 안내가 떴다.
// 좋아요는 PUT/DELETE 라 다시 보내도 결과가 같으므로, 잠깐 실패하면 다시 보내고 안내는 띄우지 않는다.
import {
    cleanup,
    fireEvent,
    render,
    screen,
    waitFor
} from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { MemoryRouter } from 'react-router-dom'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { AxiosError, AxiosHeaders } from 'axios'

const likeArticle = vi.fn()
vi.mock('@/apis', () => ({
    likeArticle: (...a: unknown[]) => likeArticle(...a)
}))

vi.mock('@/assets/icons', async importOriginal => {
    const actual = await importOriginal<Record<string, unknown>>()
    const I = () => <svg />
    return Object.fromEntries(Object.keys(actual).map(k => [k, I]))
})

import { PostCardContent } from './PostCardContent'

const httpError = (status: number) =>
    new AxiosError('x', 'ERR_BAD_RESPONSE', undefined, undefined, {
        status,
        statusText: '',
        headers: {},
        config: { headers: new AxiosHeaders() },
        data: null
    })

const renderCard = () =>
    render(
        <QueryClientProvider client={new QueryClient()}>
            <MemoryRouter>
                <PostCardContent
                    postImageUrl="http://cdn.qa.test/a.png"
                    postId={1}
                    mealTime="08:00:00"
                    likedByMe={false}
                    likeCount={0}
                    commentCount={3}
                />
            </MemoryRouter>
        </QueryClientProvider>
    )

describe('홈 카드 좋아요(TM-2)', () => {
    beforeEach(() => {
        likeArticle.mockReset()
    })
    afterEach(cleanup)

    it('배포 중 502 가 한 번 나도 다시 보내 좋아요가 된다', async () => {
        likeArticle
            .mockRejectedValueOnce(httpError(502))
            .mockResolvedValueOnce({ liked: true, likeCount: 1 })
        renderCard()
        fireEvent.click(screen.getByRole('button', { name: '좋아요 0개' }))
        await waitFor(
            () =>
                expect(
                    screen
                        .getByRole('button', { name: '좋아요 1개' })
                        .getAttribute('aria-pressed')
                ).toBe('true'),
            { timeout: 3000 }
        )
        expect(likeArticle).toHaveBeenCalledTimes(2)
        expect(likeArticle).toHaveBeenNthCalledWith(2, 1, true)
        expect(screen.queryByText(/좋아요를 반영하지 못했어요/)).toBeNull()
    })

    it('502 가 세 번 이어지면 안내는 한 번만', async () => {
        likeArticle.mockImplementation(() => Promise.reject(httpError(502)))
        renderCard()
        fireEvent.click(screen.getByRole('button', { name: '좋아요 0개' }))
        await screen.findByText(
            '좋아요를 반영하지 못했어요. 다시 눌러 주세요.',
            undefined,
            { timeout: 5000 }
        )
        expect(likeArticle).toHaveBeenCalledTimes(3)
        expect(
            screen.getAllByText('좋아요를 반영하지 못했어요. 다시 눌러 주세요.')
        ).toHaveLength(1)
    }, 8000)

    it('400 같은 오류는 다시 보내지 않고 바로 알린다', async () => {
        likeArticle.mockRejectedValueOnce(httpError(400))
        renderCard()
        fireEvent.click(screen.getByRole('button', { name: '좋아요 0개' }))
        await screen.findByText('좋아요를 반영하지 못했어요. 다시 눌러 주세요.')
        expect(likeArticle).toHaveBeenCalledTimes(1)
    })
})
